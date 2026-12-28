import * as Crypto from "expo-crypto";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "../../../database/supabase/client";

const SALE_ERRORS = {
    invalid_sale: "Los datos de la venta no son válidos.",

    customer_unavailable: "El cliente seleccionado ya no está disponible.",

    product_unavailable: "Uno de los productos ya no está disponible.",

    invalid_sale_item: "Verifica los precios y cantidades.",

    insufficient_stock: "No hay suficiente stock para completar la venta.",

    invalid_discount: "El descuento no es válido.",

    invalid_payment: "Uno de los pagos no es válido.",

    payment_total_mismatch: "La suma de los pagos debe coincidir con el total.",

    payment_method_unavailable: "Uno de los métodos de pago ya no está disponible.",
};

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

        const code =
            response?.error || error.message;

        const err = new Error(
            SALE_ERRORS[code] ||
            code ||
            "No se pudo completar la operación."
        );

        const status = error.context?.status;

        err.rejected =
            (status === 400 || status === 409) &&
            Object.hasOwn( SALE_ERRORS, code );

        throw err;
    }

    if (data?.error) {
        throw new Error(data.error);
    }

    return data;
}

// OBTENER PRODUCTOS PARA VENTA

export async function getPosProducts(
    businessId,
    {
        search = "",
        cursor = null,
        limit = 30,
    } = {}
) {
    const data = await request(
        businessId,
        "products.list",
        {
            search: search.trim().slice(0, 200),
            filter: "active",
            cursor,
            limit,
        }
    );

    return {
        rows: data?.rows ?? [],
        cursor: data?.next_cursor ?? null,
        hasMore: Boolean(data?.has_more),
    };
}

// BUSCAR PRODUCTO POR CÓDIGO DE BARRAS

export async function findProductByCode(
    businessId,
    code
) {
    const normalized = String(code)
        .trim()
        .toLowerCase();

    if (!normalized) {
        throw new Error("Código no válido.");
    }

    const matches = new Map();

    let cursor = null;

    while (true) {
        const result = await getPosProducts(
            businessId,
            {
                search: normalized,
                cursor,
                limit: 100,
            }
        );

        for (const product of result.rows) {
            const barcode = String(
                product.barcode || ""
            ).toLowerCase();

            const sku = String(
                product.sku || ""
            ).toLowerCase();

            if (
                barcode === normalized ||
                sku === normalized
            ) {
                matches.set(
                    product.id,
                    product
                );
            }
        }

        if (!result.hasMore) break;

        if (
            !result.cursor ||
            result.cursor.id === cursor?.id
        ) {
            throw new Error(
                "No se pudo completar la búsqueda."
            );
        }

        cursor = result.cursor;
    }

    if (matches.size === 0) {
        throw new Error(
            "No se encontró un producto con ese código."
        );
    }

    if (matches.size > 1) {
        throw new Error(
            "Hay varios productos con ese código. Selecciónalo manualmente."
        );
    }

    return Array.from(matches.values())[0];
}

// CONSULTAR ENTIDADES

async function getAllRecords(
    businessId,
    entity
) {
    const records = new Map();

    let afterId = null;

    while (true) {
        const result = await request(
            businessId,
            "entity.list",
            {
                entity,
                limit: 100,
                after_id: afterId,
            }
        );

        for (const item of result?.rows ?? []) {
            records.set(item.id, item);
        }

        if (!result?.has_more) break;

        if (
            !result.next_id ||
            result.next_id === afterId
        ) {
            throw new Error(
                "No se pudieron cargar todos los registros."
            );
        }

        afterId = result.next_id;
    }

    return Array.from(records.values());
}

// CLIENTES

export async function getPosCustomers(businessId) {
    const customers = await getAllRecords(
        businessId,
        "customers"
    );

    return customers.sort(
        (a, b) => a.name.localeCompare(b.name)
    );
}

// MÉTODOS DE PAGO ACTIVOS

export async function getPosPaymentMethods(
    businessId
) {
    const methods = await getAllRecords(
        businessId,
        "payment_methods"
    );

    return methods
        .filter((method) => method.is_active)
        .sort(
            (a, b) =>
                Number(a.sort_order ?? 0) -
                Number(b.sort_order ?? 0)
        );
}

// CONVERTIR DECIMALES A ENTEROS

function parseScaled(
    value,
    decimals,
    label
) {
    let normalized = String(value)
        .trim()
        .replace(",", ".");

    if (normalized.startsWith(".")) {
        normalized = `0${normalized}`;
    }

    const pattern = new RegExp(
        `^\\d+(?:\\.\\d{0,${decimals}})?$`
    );

    if (!pattern.test(normalized)) {
        throw new Error(
            `${label}: ingresa un valor válido.`
        );
    }

    const [integer, fraction = ""] =
        normalized.split(".");

    const result = Number(
        integer +
        fraction.padEnd(decimals, "0")
    );

    if (!Number.isSafeInteger(result)) {
        throw new Error(
            `${label}: valor demasiado grande.`
        );
    }

    return result;
}

export function parseMoney(value) {
    return parseScaled(
        value,
        2,
        "Importe"
    );
}

export function parseQuantity(value) {
    return parseScaled(
        value,
        3,
        "Cantidad"
    );
}

// CALCULAR TOTAL POR PRODUCTO

export function calculateLineTotal(
    quantity,
    price
) {
    const quantityMilli =
        parseQuantity(quantity);

    const priceMinor =
        parseMoney(price);

    if (
        quantityMilli <= 0 ||
        quantityMilli > 1000000000000
    ) {
        throw new Error(
            "La cantidad debe ser mayor que cero."
        );
    }

    if (priceMinor > 999999999999) {
        throw new Error(
            "El precio supera el límite permitido."
        );
    }

    const result = (
        BigInt(quantityMilli) *
        BigInt(priceMinor) +
        500n
    ) / 1000n;

    if (
        result > BigInt(Number.MAX_SAFE_INTEGER)
    ) {
        throw new Error(
            "El importe supera el límite permitido."
        );
    }

    return Number(result);
}

// CALCULAR TOTALES

export function calculatePosTotals(
    cart,
    discount,
    payments
) {
    const subtotalMinor = cart.reduce(
        (total, item) =>
            total + calculateLineTotal(
                item.quantity,
                item.price
            ),
        0
    );

    if (!Number.isSafeInteger(subtotalMinor)) {
        throw new Error("El subtotal es demasiado grande.");
    }

    const discountMinor = parseMoney(
        discount || "0"
    );

    if (discountMinor > subtotalMinor) {
        throw new Error(
            "El descuento no puede superar el subtotal."
        );
    }

    const totalMinor =
        subtotalMinor - discountMinor;

    const paidMinor = payments.reduce(
        (total, payment) =>
            total + parseMoney(
                payment.amount || "0"
            ),
        0
    );

    if (!Number.isSafeInteger(paidMinor)) {
        throw new Error("El importe pagado es demasiado grande.");
    }

    return {
        subtotalMinor,
        discountMinor,
        totalMinor,
        paidMinor,

        remainingMinor:
            totalMinor - paidMinor,
    };
}

// CONSTRUIR VENTA

export function buildSalePayload({
    cart,
    customer,
    discount,
    payments,
    notes,
}) {
    if (
        cart.length === 0 ||
        cart.length > 100
    ) {
        throw new Error(
            "Agrega entre 1 y 100 productos."
        );
    }

    if (payments.length > 20) {
        throw new Error(
            "Puedes registrar hasta 20 pagos."
        );
    }

    const totals = calculatePosTotals(
        cart,
        discount,
        payments
    );

    if (totals.remainingMinor !== 0) {
        throw new Error(
            "Los pagos deben coincidir con el total."
        );
    }

    const items = cart.map((item) => {
        const quantityMilli =
            parseQuantity(item.quantity);

        if (
            item.track_inventory &&
            quantityMilli >
                Math.round(Number(item.stock) * 1000)
        ) {
            throw new Error(
                `Stock insuficiente: ${item.name}.`
            );
        }

        return {
            id: Crypto.randomUUID(),
            product_id: item.id,
            quantity: quantityMilli / 1000,
            unit_price_minor: parseMoney(item.price),
        };
    });

    const paymentItems = payments.map((payment) => {
        const amountMinor =
            parseMoney(payment.amount || "0");

        if (amountMinor <= 0) {
            throw new Error(
                "Todos los pagos deben ser mayores que cero."
            );
        }

        return {
            id: Crypto.randomUUID(),

            payment_method_id:
                payment.method.id,

            amount_minor: amountMinor,

            reference:
                payment.reference?.trim() || null,
        };
    });

    return {
        id: Crypto.randomUUID(),
        mutation_id: Crypto.randomUUID(),
        note_id: Crypto.randomUUID(),

        customer_id:
            customer?.id || null,

        items,

        payments: paymentItems,

        discount_minor:
            totals.discountMinor,

        notes:
            notes?.trim().slice(0, 1000) || null,

        occurred_at: new Date().toISOString(),
    };
}

// PERSISTENCIA DE VENTA PENDIENTE

function pendingKey(businessId, userId) {
    if (!businessId || !userId) {
        throw new Error("No se encontró la sesión del negocio.");
    }

    return `mype:pending-sale:${businessId}:${userId}`;
}

export async function getPendingSale(
    businessId,
    userId
) {
    const value = await AsyncStorage.getItem(
        pendingKey(businessId, userId)
    );

    return value ? JSON.parse(value) : null;
}

export async function savePendingSale(
    businessId,
    userId,
    payload
) {
    const existing = await getPendingSale(
        businessId,
        userId
    );

    if (existing) {
        throw new Error(
            "Existe una venta pendiente de confirmar."
        );
    }

    await AsyncStorage.setItem(
        pendingKey(businessId, userId),
        JSON.stringify(payload)
    );
}

export async function clearPendingSale(
    businessId,
    userId
) {
    await AsyncStorage.removeItem(
        pendingKey(businessId, userId)
    );
}

// REGISTRAR VENTA

export async function registerPosSale(
    businessId,
    userId,
    payload
) {
    const { data, error } =
        await supabase.auth.getSession();

    if (
        error ||
        data?.session?.user?.id !== userId
    ) {
        throw new Error(
            "Debes iniciar sesión nuevamente."
        );
    }

    const result = await request(
        businessId,
        "sale.create",
        payload
    );

    if (
        !result?.sale ||
        result.sale.id !== payload.id
    ) {
        throw new Error(
            "No se pudo confirmar el registro de la venta."
        );
    }

    return result;
}