import { invokeCloud } from "../../../sync/client";
import * as Crypto from "expo-crypto";
import { allowCamera } from "../../../lib/cameraPermission";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";


import { getCategories } from "./products.service";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// API

const invoke = async (businessId, action, payload = {}) => {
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

        const messages = {
            access_denied: "No tienes acceso a este negocio.",
            license_required: "Necesitas una licencia activa.",
            unit_unavailable: "La unidad no está disponible para tu negocio.",
            asset_unavailable: "La imagen todavía no está disponible.",
            upload_unavailable: "No se pudo preparar la carga de la imagen.",
        };

        throw new Error(
            messages[code] || "No se pudo completar la consulta."
        );
    }

    return data;
};

// CATEGORÍAS Y UNIDADES DE MEDIDA

export const getProductOptions = async (businessId) => {
    const [options, categories] = await Promise.all([
        invoke(businessId, "products.options"),
        getCategories(businessId),
    ]);

    return {
        businessType: options.business_type,
        units: options.units ?? [],
        suggestions: options.category_suggestions ?? [],
        categories,
    };
};

// SELECCIONAR IMAGEN

export const pickProductImage = async (source = "gallery") => {
    const pickerOptions = {
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
        exif: false,
    };

    let result;

    if (source === "camera") {
        if (!await allowCamera()) return null;
        result = await ImagePicker.launchCameraAsync(
            pickerOptions
        );
    } else {
        result = await ImagePicker.launchImageLibraryAsync(
            pickerOptions
        );
    }

    if (result.canceled || !result.assets?.length) {
        return null;
    }

    const asset = result.assets[0];

    // REDIMENSIONAR IMAGEN

    const context = ImageManipulator.manipulate(asset.uri);

    if (Math.max(asset.width, asset.height) > 1200) {
        context.resize(
            asset.width >= asset.height
                ? { width: 1200 }
                : { height: 1200 }
        );
    }

    // COMPRIMIR IMAGEN

    const rendered = await context.renderAsync();

    const saved = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.82,
    });

    // VALIDAR ARCHIVO

    const file = new File(saved.uri);

    if (
        !file.exists ||
        file.size <= 0 ||
        file.size > MAX_IMAGE_BYTES
    ) {
        throw new Error(
            "La imagen debe pesar como máximo 5 MB."
        );
    }

    return {
        id: Crypto.randomUUID(),
        uri: saved.uri,
        extension: "jpg",
    };
};
