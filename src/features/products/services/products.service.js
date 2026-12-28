import * as Crypto from "expo-crypto";
import { supabase } from "../../../database/supabase/client";

const errors = {
    duplicate_sku: "Ya existe un producto con ese SKU.",
    duplicate_barcode: "Ya existe un producto con ese código de barras.",
    duplicate_product: "Ya existe un producto con los mismos datos.",
    invalid_initial_stock: "El stock inicial no es válido.",
    invalid_import_size: "Puedes importar hasta 100 productos por operación.",
    access_denied: "No tienes permisos para realizar esta operación.",
    license_required: "Necesitas una licencia activa.",
    mutation_id_conflict: "La operación no coincide con el intento anterior.",
};

const invoke = async (businessId, action, payload = {}) => {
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
        let code = data?.error || error?.message;

        try {
            const response = await error?.context?.json();
            code = response?.error || code;
        } catch {}

        throw new Error(
            errors[code] || "No se pudo completar la operación."
        );
    }

    return data;
};

export const getProducts = (
    businessId,
    {
        search = "",
        filter = "all",
        categoryId = null,
        cursor = null,
        limit = 30,
    } = {}
) => {
    return invoke(businessId, "products.list", {
        search,
        filter,
        category_id: categoryId,
        cursor,
        limit,
    });
};

export const getAllProducts = async (businessId) => {
    const products = [];

    let cursor = null;
    let hasMore = true;

    while (hasMore) {
        const result = await getProducts(businessId, {
            cursor,
            limit: 100,
        });

        products.push(...result.rows);

        hasMore = result.has_more;

        if (hasMore && !result.next_cursor) {
            throw new Error("No se pudo completar la exportación.");
        }

        cursor = result.next_cursor;
    }

    return products;
};

export const getCategories = async (businessId) => {
    const categories = [];

    let afterId = null;
    let hasMore = true;

    while (hasMore) {
        const result = await invoke(
            businessId,
            "entity.list",
            {
                entity: "categories",
                after_id: afterId,
                limit: 100,
            }
        );

        categories.push(...result.rows);

        hasMore = result.has_more && Boolean(result.next_id);
        afterId = result.next_id;
    }

    return categories.sort((a, b) =>
        a.name.localeCompare(b.name)
    );
};

export const createProducts = (
    businessId,
    { mutationId, rows }
) => {
    return invoke(businessId, "products.import", {
        mutation_id: mutationId,
        rows,
    });
};

export const formatMoney = (amountMinor = 0) => {
    return `S/ ${(Number(amountMinor) / 100).toFixed(2)}`;
};

const normalizeDecimal = (value, precision, label) => {
    const text = String(value ?? "")
        .trim()
        .replace(",", ".");

    const pattern = new RegExp(
        `^\\d{1,12}(\\.\\d{1,${precision}})?$`
    );

    if (!pattern.test(text)) {
        throw new Error(`${label} no es válido.`);
    }

    return text;
};

const toMoneyMinor = (value, label) => {
    const text = normalizeDecimal(value, 2, label);

    const [integer, decimals = ""] = text.split(".");

    const amount =
        Number(integer) * 100 +
        Number(decimals.padEnd(2, "0"));

    if (!Number.isSafeInteger(amount) || amount > 999999999999) {
        throw new Error(`${label} supera el importe permitido.`);
    }

    return amount;
};

export const normalizeProduct = (form) => {
    const name = String(form.name ?? "").trim();

    if (!name || name.length > 200) {
        throw new Error("Ingresa un nombre de producto válido.");
    }

    const trackInventory = form.trackInventory ?? true;

    const initialStock = normalizeDecimal(
        form.stock || "0",
        3,
        "Stock inicial"
    );

    const minimumStock =
        String(form.minimumStock ?? "").trim() !== ""
            ? normalizeDecimal(
                form.minimumStock,
                3,
                "Stock mínimo"
            )
            : null;

    if (
        !trackInventory &&
        (Number(initialStock) !== 0 || minimumStock !== null)
    ) {
        throw new Error(
            "Un producto sin control de stock no puede tener existencias."
        );
    }

    const optionalText = (value) => {
        return String(value ?? "").trim() || null;
    };

    return {
        id: Crypto.randomUUID(),

        name,
        sku: optionalText(form.sku),
        barcode: optionalText(form.barcode),
        category_name: optionalText(form.category),
        description: optionalText(form.description),

        unit: optionalText(form.unit) || "unidad",

        price_minor: toMoneyMinor(
            form.price,
            "Precio de venta"
        ),

        cost_minor: toMoneyMinor(
            form.cost || "0",
            "Costo"
        ),

        initial_stock: initialStock,
        minimum_stock: minimumStock,

        track_inventory: trackInventory,
        is_active: form.active ?? true,
    };
};