import { supabase } from "../../../database/supabase/client";

export const SALES_PAGE_SIZE = 30;

export const SALES_PERIODS = [
    { label: "Hoy", value: "today" },
    { label: "Ayer", value: "yesterday" },
    { label: "7 días", value: "last_7_days" },
    { label: "30 días", value: "last_30_days" },
    { label: "Este mes", value: "this_month" },
    { label: "90 días", value: "last_90_days" },
];

export const SALES_STATUS = [
    { label: "Todas", value: "all" },
    { label: "Completadas", value: "completed" },
    { label: "Anuladas", value: "voided" },
];

async function request(
    businessId,
    action,
    payload = {}
) {
    if (!businessId) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } =
        await supabase.functions.invoke("mype-api", {
            body: {
                business_id: businessId,
                action,
                payload,
            },
        });

    if (error) {
        let response = null;

        try {
            response = await error.context?.json?.();
        } catch {}

        throw new Error(
            response?.error ||
            error.message ||
            "No se pudo completar la operación."
        );
    }

    if (data?.error) {
        throw new Error(data.error);
    }

    return data;
}

// FORMATEAR FECHA DEL NEGOCIO

function getBusinessDate(
    timezone = "America/Lima"
) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());

    const values = Object.fromEntries(
        parts.map((part) => [
            part.type,
            part.value,
        ])
    );

    return `${values.year}-${values.month}-${values.day}`;
}

function addDays(date, days) {
    const result = new Date(
        `${date}T00:00:00.000Z`
    );

    result.setUTCDate(
        result.getUTCDate() + days
    );

    return result.toISOString().slice(0, 10);
}

// RANGOS DE FECHAS

export function getSalesDateRange(
    period,
    timezone = "America/Lima"
) {
    const today = getBusinessDate(timezone);

    switch (period) {
        case "yesterday": {
            const yesterday = addDays(today, -1);

            return {
                from: yesterday,
                to: yesterday,
            };
        }

        case "last_7_days":
            return {
                from: addDays(today, -6),
                to: today,
            };

        case "last_30_days":
            return {
                from: addDays(today, -29),
                to: today,
            };

        case "last_90_days":
            return {
                from: addDays(today, -89),
                to: today,
            };

        case "this_month":
            return {
                from: `${today.slice(0, 7)}-01`,
                to: today,
            };

        default:
            return {
                from: today,
                to: today,
            };
    }
}

// NORMALIZAR BÚSQUEDA

function normalizeSearch(value = "") {
    const search = String(value)
        .trim()
        .slice(0, 100);

    const noteNumber = search.match(
        /^(?:NV-|#)\s*(\d+)$/i
    );

    if (noteNumber) {
        return noteNumber[1]
            .replace(/^0+(?=\d)/, "");
    }

    return search;
}

// OBTENER HISTORIAL

export async function getSales(
    businessId,
    {
        from,
        to,
        status = "all",
        search = "",
        paymentMethodId = null,
        limit = SALES_PAGE_SIZE,
        offset = 0,
    }
) {
    const data = await request(
        businessId,
        "reports.sales",
        {
            from,
            to,
            status,

            search: normalizeSearch(search),

            payment_method_id: paymentMethodId,

            limit,
            offset,
        }
    );

    const rows = Array.isArray(data?.rows)
        ? data.rows
        : [];

    const count = Number(data?.count ?? 0);

    const nextOffset =
        offset + rows.length;

    return {
        rows,

        count,

        completedCount:
            Number(data?.completedCount ?? 0),

        totalMinor:
            Number(data?.totalMinor ?? 0),

        averageMinor:
            Number(data?.averageMinor ?? 0),

        offset,
        nextOffset,

        hasMore:
            rows.length > 0 &&
            nextOffset < count,
    };
}

// OBTENER DETALLE

export async function getSaleDetail(
    businessId,
    saleId
) {
    if (!saleId) {
        throw new Error("No se encontró la venta.");
    }

    const data = await request(
        businessId,
        "sale.get",
        {
            id: saleId,
        }
    );

    if (!data?.sale) {
        throw new Error(
            "La venta no está disponible."
        );
    }

    return data;
}

// OBTENER NOTA DE VENTA

export async function getSaleNote(
    businessId,
    saleId
) {
    return request(
        businessId,
        "note.get",
        {
            sale_id: saleId,
        }
    );
}

// MÉTODOS DE PAGO PARA FILTRAR

export async function getSalesPaymentMethods(
    businessId
) {
    const methods = new Map();

    let afterId = null;

    while (true) {
        const data = await request(
            businessId,
            "entity.list",
            {
                entity: "payment_methods",
                include_archived: true,
                limit: 100,
                after_id: afterId,
            }
        );

        const rows = Array.isArray(data?.rows)
            ? data.rows
            : [];

        for (const method of rows) {
            methods.set(method.id, method);
        }

        if (!data?.has_more) break;

        if (
            !data.next_id ||
            data.next_id === afterId
        ) {
            throw new Error(
                "No se pudieron cargar los métodos de pago."
            );
        }

        afterId = data.next_id;
    }

    return Array.from(methods.values()).sort(
        (a, b) =>
            Number(a.sort_order ?? 0) -
                Number(b.sort_order ?? 0) ||
            a.name.localeCompare(b.name)
    );
}

// FORMATEAR MONEDA

export function formatSaleMoney(
    amountMinor,
    currency = "PEN"
) {
    if (amountMinor == null) return "—";

    const amount = Number(amountMinor);

    if (!Number.isFinite(amount)) return "—";

    return new Intl.NumberFormat("es-PE", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(amount / 100);
}

// FORMATEAR FECHA Y HORA

export function formatSaleDate(
    value,
    timezone = "America/Lima"
) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("es-PE", {
        timeZone: timezone,
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    }).format(date);
}

// FORMATEAR CANTIDAD

export function formatSaleQuantity(value) {
    return new Intl.NumberFormat("es-PE", {
        maximumFractionDigits: 3,
    }).format(Number(value));
}