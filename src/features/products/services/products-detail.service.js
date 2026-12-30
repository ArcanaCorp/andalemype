import { pendingPhotoUri } from "./pending-photo";
import { invokeCloud } from "../../../sync/client";
import * as Crypto from "expo-crypto";

const errorMessages = {
    stock_not_zero: "Debes ajustar el stock a cero antes de eliminar.",
    version_conflict: "El producto cambió en otro dispositivo. Recarga los datos.",
    mutation_id_conflict: "La operación ya fue registrada con otros datos.",
    duplicate_sku: "El SKU ya existe.",
    duplicate_barcode: "El código de barras ya existe.",
    inventory_mode_locked: "No puedes cambiar el control de inventario de un producto con movimientos.",
    category_unavailable: "La categoría ya no está disponible.",
    unit_unavailable: "La unidad no está disponible.",
    record_unavailable: "No se encontró el producto.",
    access_denied: "No tienes acceso a este negocio.",
    license_required: "Necesitas una licencia activa.",
    asset_unavailable: "La imagen no está disponible.",
};

// API

export const productRequest = async (
    businessId,
    action,
    payload = {}
) => {
    if (!businessId) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } = await invokeCloud("mype-api", {
        body: {
            business_id: businessId,
            action,
            payload,
        },
    });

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
};

// OBTENER PRODUCTO

export const getProduct = async (businessId, id) => {
    if (!id) {
        throw new Error("Falta el identificador del producto.");
    }

    const result = await productRequest(
        businessId,
        "products.list",
        {
            id,
            limit: 1,
        }
    );

    const product = result.rows?.[0];

    if (!product || product.id !== id) {
        throw new Error("Producto no encontrado.");
    }

    return product;
};

// ACTUALIZAR PRODUCTO

export const saveProduct = async (
    businessId,
    product,
    data,
    mutationId = Crypto.randomUUID()
) => {
    return productRequest(
        businessId,
        "entity.save",
        {
            entity: "products",
            id: product.id,
            expected_version: product.version,
            mutation_id: mutationId,
            data,
        }
    );
};

// ELIMINAR PRODUCTO

export const archiveProduct = async (
    businessId,
    product,
    mutationId = Crypto.randomUUID()
) => {
    return productRequest(
        businessId,
        "entity.archive",
        {
            entity: "products",
            id: product.id,
            expected_version: product.version,
            mutation_id: mutationId,
        }
    );
};

// OBTENER URL DE IMAGEN

export const getProductImageUrl = async (businessId, image) => {
    if (!businessId || !image?.id || !image?.object_path) {
        return null;
    }

    const extension = image.object_path.split(".").pop();

    const allowedExtensions = [
        "jpg",
        "jpeg",
        "png",
        "webp",
    ];

    const expectedPath =
        `${businessId}/products/${image.id}.${extension}`;

    if (
        expectedPath !== image.object_path ||
        !allowedExtensions.includes(extension)
    ) {
        return null;
    }

    const local = pendingPhotoUri(businessId, image.id);
    if (local) return local;

    const result = await productRequest(
        businessId,
        "asset.download",
        {
            kind: "products",
            id: image.id,
            extension,
        }
    );

    return result.path === expectedPath
        ? result.url
        : null;
};