import * as Crypto from "expo-crypto";
import { supabase } from "../../../database/supabase/client";

const CATALOG_WEB_URL = process.env.EXPO_PUBLIC_CATALOG_WEB_URL;

const errorMessages = {
    access_denied: "No tienes permisos para administrar el catálogo.",
    license_required: "Necesitas una licencia activa.",
    version_conflict: "El registro cambió en otro dispositivo. Actualiza los datos.",
    mutation_id_conflict: "Esta operación ya fue registrada.",
    record_unavailable: "No encontramos el registro.",
    record_archived: "El registro ya no está disponible.",
    invalid_input: "Revisa la información ingresada.",
    authentication_required: "Debes iniciar sesión nuevamente.",
};

// COMUNICACIÓN CON MYPE API

async function invoke(businessId, action, payload = {}) {
    if (!businessId) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } = await supabase.functions.invoke(
        "mype-api",
        {
            body: {
                business_id: businessId,
                action,
                payload,
            },
        }
    );

    if (error || data?.error) {
        let code = data?.error;

        try {
            const response = await error?.context?.json();
            code = response?.error || code;
        } catch {}

        throw new Error(
            errorMessages[code] ||
            "No se pudo completar la operación."
        );
    }

    return data;
}

// OBTENER CONFIGURACIÓN DEL CATÁLOGO

export async function getCatalogSettings(businessId) {
    const data = await invoke(
        businessId,
        "bootstrap"
    );

    if (!data?.storefront || !data?.business) {
        throw new Error(
            "No se pudo obtener la configuración del catálogo."
        );
    }

    return {
        business: data.business,
        settings: data.settings,
        storefront: data.storefront,
    };
}

// OBTENER PRODUCTOS ACTIVOS

export async function getCatalogProducts(businessId) {
    const products = [];
    let cursor = null;

    do {
        const response = await invoke(
            businessId,
            "products.list",
            {
                filter: "active",
                limit: 100,
                cursor,
            }
        );

        if (!Array.isArray(response?.rows)) {
            throw new Error(
                "No se pudieron consultar los productos."
            );
        }

        products.push(...response.rows);

        if (!response.has_more) break;

        if (
            !response.next_cursor ||
            response.next_cursor.id === cursor?.id
        ) {
            throw new Error(
                "No se pudo completar la consulta de productos."
            );
        }

        cursor = response.next_cursor;
    } while (true);

    return products;
}

// ACTUALIZAR CONFIGURACIÓN

export function updateCatalogSettings(
    businessId,
    storefront,
    changes
) {
    return invoke(
        businessId,
        "entity.save",
        {
            entity: "storefronts",
            expected_version: storefront.version,
            mutation_id: Crypto.randomUUID(),
            data: changes,
        }
    );
}

// PUBLICAR O DESPUBLICAR CATÁLOGO

export function setCatalogPublished(
    businessId,
    storefront,
    published
) {
    return updateCatalogSettings(
        businessId,
        storefront,
        {
            is_published: Boolean(published),
        }
    );
}

// PUBLICAR O DESPUBLICAR PRODUCTO

export function setCatalogProductPublished(
    businessId,
    product,
    published
) {
    return invoke(
        businessId,
        "entity.save",
        {
            entity: "products",
            id: product.id,
            expected_version: product.version,
            mutation_id: Crypto.randomUUID(),
            data: {
                is_published: Boolean(published),
            },
        }
    );
}

// NORMALIZAR WHATSAPP

export function normalizeCatalogWhatsapp(
    value,
    countryCode = "PE"
) {
    const raw = String(value ?? "").trim();

    let phone = raw.replace(/[\s()+-]/g, "");

    if (phone.startsWith("00")) {
        phone = phone.slice(2);
    }

    // Número celular peruano sin código internacional.
    if (
        countryCode === "PE" &&
        /^9\d{8}$/.test(phone)
    ) {
        phone = `51${phone}`;
    }

    if (!/^[1-9]\d{7,14}$/.test(phone)) {
        return null;
    }

    if (
        countryCode === "PE" &&
        !/^519\d{8}$/.test(phone)
    ) {
        return null;
    }

    return phone;
}

// GENERAR ENLACE PÚBLICO

export function getCatalogPublicUrl(businessId) {
    if (!businessId || !CATALOG_WEB_URL) {
        return null;
    }

    try {
        const url = new URL(CATALOG_WEB_URL);

        if (url.protocol !== "https:") {
            return null;
        }

        url.searchParams.set("business", businessId);

        return url.toString();
    } catch {
        return null;
    }
}

// GENERAR ENLACE DE WHATSAPP

export function getCatalogWhatsappUrl(
    phone,
    message = "",
    countryCode = "PE"
) {
    const normalized = normalizeCatalogWhatsapp(
        phone,
        countryCode
    );

    if (!normalized) return null;

    return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

// FORMATEAR PRECIOS

export function formatCatalogMoney(amountMinor) {
    const amount = Number(amountMinor ?? 0) / 100;

    return `S/ ${amount.toFixed(2)}`;
}