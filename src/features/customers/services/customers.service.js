import * as Crypto from "expo-crypto";

import { supabase } from "../../../database/supabase/client";

import {
    lookupSupplierDocument,
    normalizeSupplier,
    supplierDocumentTypes,
} from "../../suppliers/services/suppliers.service";

const ENTITY = "customers";

export const customerDocumentTypes =
    supplierDocumentTypes.filter(
        (item) => ["RUC", "DNI"].includes(item.value)
    );

const errorMessages = {
    access_denied: "No tienes permisos para administrar clientes.",
    license_required: "Necesitas una licencia activa.",
    version_conflict: "El cliente cambió en otro dispositivo. Actualiza los datos.",
    mutation_id_conflict: "La operación ya fue registrada.",
    record_unavailable: "No encontramos el cliente.",
    record_archived: "Este cliente fue eliminado.",
    invalid_input: "Revisa los datos ingresados.",
    authentication_required: "Debes iniciar sesión nuevamente.",
};

// COMUNICACIÓN CON LAS EDGE FUNCTIONS

async function invoke(functionName, body) {
    if (!body.business_id) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } = await supabase.functions.invoke(
        functionName,
        { body }
    );

    if (error || data?.error) {
        let code = data?.error;

        try {
            const response = await error?.context?.json();
            code = response?.error || code;
        } catch {}

        throw new Error(
            errorMessages[code] ||
            "No se pudo completar la operación. Revisa los datos ingresados."
        );
    }

    return data;
}

function request(businessId, action, payload = {}) {
    return invoke("mype-api", {
        business_id: businessId,
        action,
        payload,
    });
}

// CONSULTAR RUC O DNI

export function lookupCustomerDocument(type, document) {
    return lookupSupplierDocument(type, document);
}

// VALIDAR DATOS

export function normalizeCustomer(form) {
    return normalizeSupplier(form);
}

// LISTAR CLIENTES

export async function getCustomers(businessId) {
    const customers = [];
    let afterId = null;

    do {
        const response = await request(
            businessId,
            "entity.list",
            {
                entity: ENTITY,
                limit: 100,
                after_id: afterId,
            }
        );

        if (!Array.isArray(response?.rows)) {
            throw new Error("No se pudo consultar los clientes.");
        }

        customers.push(
            ...response.rows.filter(
                (customer) => !customer.deleted_at
            )
        );

        if (!response.has_more) break;

        if (
            !response.next_id ||
            response.next_id === afterId
        ) {
            throw new Error(
                "No se pudo completar la consulta."
            );
        }

        afterId = response.next_id;
    } while (true);

    return customers.sort(
        (a, b) => a.name.localeCompare(b.name)
    );
}

// OBTENER CLIENTE

export async function getCustomerById(businessId, id) {
    const customer = await request(
        businessId,
        "entity.get",
        {
            entity: ENTITY,
            id,
        }
    );

    if (!customer || customer.deleted_at) {
        throw new Error("El cliente no está disponible.");
    }

    return customer;
}

// CREAR CLIENTE

export function createCustomer(
    businessId,
    form,
    id = Crypto.randomUUID(),
    mutationId = Crypto.randomUUID()
) {
    return request(
        businessId,
        "entity.save",
        {
            entity: ENTITY,
            id,
            expected_version: 0,
            mutation_id: mutationId,
            data: normalizeCustomer(form),
        }
    );
}

// ACTUALIZAR CLIENTE

export function updateCustomer(
    businessId,
    customer,
    form,
    mutationId = Crypto.randomUUID()
) {
    return request(
        businessId,
        "entity.save",
        {
            entity: ENTITY,
            id: customer.id,
            expected_version: customer.version,
            mutation_id: mutationId,
            data: normalizeCustomer(form),
        }
    );
}

// ELIMINAR CLIENTE

export function deleteCustomer(businessId, customer) {
    return request(
        businessId,
        "entity.archive",
        {
            entity: ENTITY,
            id: customer.id,
            expected_version: customer.version,
            mutation_id: Crypto.randomUUID(),
        }
    );
}

// RESUMEN DE COMPRAS DEL CLIENTE

export async function getCustomerSummary(
    businessId,
    customerId
) {
    if (!customerId) {
        throw new Error("No se encontró el cliente.");
    }

    const data = await invoke(
        "mype-customer-insights",
        {
            business_id: businessId,
            customer_id: customerId,
        }
    );

    if (data?.customer_id !== customerId) {
        throw new Error(
            "No se pudo obtener el resumen del cliente."
        );
    }

    return {
        customerId: data.customer_id,

        purchaseCount: Number(
            data.purchase_count ?? 0
        ),

        repeatPurchases: Number(
            data.repeat_purchases ?? 0
        ),

        firstPurchaseDate:
            data.first_purchase_date || null,

        lastPurchaseDate:
            data.last_purchase_date || null,

        totals: Array.isArray(data.totals)
            ? data.totals.map((item) => ({
                currency: item.currency,
                totalMinor: Number(item.total_minor),
            }))
            : [],
    };
}

// FORMATEAR IMPORTE

export function formatCustomerMoney(
    amountMinor,
    currency = "PEN"
) {
    const amount = Number(amountMinor) / 100;

    if (currency === "PEN") {
        return `S/ ${amount.toLocaleString("es-PE", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;
    }

    return new Intl.NumberFormat("es-PE", {
        style: "currency",
        currency,
    }).format(amount);
}

// FORMATEAR FECHA

export function formatCustomerDate(value) {
    if (!value) return "Sin compras";

    const [year, month, day] = value
        .slice(0, 10)
        .split("-");

    return `${day}/${month}/${year}`;
}