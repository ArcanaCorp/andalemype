import { invokeCloud } from "../../../sync/client";
import * as Crypto from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";

import { supabase } from "../../../database/supabase/client";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const errorMessages = {
    access_denied: "No tienes permisos para editar este negocio.",
    license_required: "Necesitas una licencia activa.",
    version_conflict: "Los datos cambiaron en otro dispositivo. Actualiza la información.",
    invalid_business_name: "Ingresa un nombre comercial válido.",
    invalid_business_type: "Selecciona un tipo de negocio válido.",
    invalid_ruc: "El RUC debe tener 11 dígitos y comenzar con 10 o 20.",
    invalid_tax_identity: "Los datos fiscales no son válidos.",
    duplicate_tax_id: "Este RUC ya está registrado en otro negocio.",
    ruc_not_found: "No encontramos el RUC ingresado.",
    ruc_not_verified: "No se pudo verificar el RUC.",
    ruc_service_unavailable: "El servicio de consulta de RUC no está disponible.",
    invalid_timezone: "La zona horaria no es válida.",
    invalid_country: "El código de país no es válido o no corresponde al RUC.",
    country_locked_by_tax_id: "No puedes cambiar el país mientras tengas un RUC registrado.",
    upload_unavailable: "No se pudo subir la imagen.",
    asset_unavailable: "La imagen no está disponible.",
    authentication_required: "Debes iniciar sesión nuevamente.",
};

async function invoke(
    businessId,
    action,
    payload = {},
    functionName = "mype-api"
) {
    if (!businessId) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } = await invokeCloud(
        functionName,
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

// INFORMACIÓN COMERCIAL

export function updateBusinessInformation(
    businessId,
    expectedUpdatedAt,
    data
) {
    return invoke(businessId, "business.update", {
        mutation_id: Crypto.randomUUID(),
        expected_updated_at: expectedUpdatedAt,
        data,
    });
}

// DATOS DE CONTACTO Y PREFERENCIAS

export function updateBusinessSettings(
    businessId,
    expectedVersion,
    data
) {
    return invoke(businessId, "entity.save", {
        entity: "business_settings",
        expected_version: expectedVersion,
        mutation_id: Crypto.randomUUID(),
        data,
    });
}

// UBICACIÓN

export function updateBusinessLocation(
    businessId,
    expectedUpdatedAt,
    data
) {
    return invoke(
        businessId,
        "location.update",
        {
            mutation_id: Crypto.randomUUID(),
            expected_updated_at: expectedUpdatedAt,
            data,
        },
        "mype-business-profile"
    );
}

// VALIDACIÓN DE RUC

export function isValidRuc(ruc) {
    return /^(10|20)\d{9}$/.test(String(ruc ?? ""));
}

export async function validateBusinessRuc(businessId, ruc) {
    if (!isValidRuc(ruc)) {
        throw new Error(errorMessages.invalid_ruc);
    }

    return invoke(
        businessId,
        "tax.lookup",
        { ruc },
        "mype-business-profile"
    );
}

// ACTUALIZACIÓN DEL RUC Y RAZÓN SOCIAL

export async function updateBusinessRuc(
    businessId,
    expectedUpdatedAt,
    ruc
) {
    if (!isValidRuc(ruc)) {
        throw new Error(errorMessages.invalid_ruc);
    }

    return invoke(
        businessId,
        "tax.update",
        {
            ruc,
            mutation_id: Crypto.randomUUID(),
            expected_updated_at: expectedUpdatedAt,
        },
        "mype-business-profile"
    );
}

// SELECCIONAR LOGO

export async function pickBusinessLogo() {
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
        exif: false,
    });

    if (result.canceled || !result.assets?.length) {
        return null;
    }

    const asset = result.assets[0];
    const context = ImageManipulator.manipulate(asset.uri);

    if (Math.max(asset.width, asset.height) > 1200) {
        context.resize(
            asset.width >= asset.height
                ? { width: 1200 }
                : { height: 1200 }
        );
    }

    const rendered = await context.renderAsync();

    const image = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.85,
    });

    const file = new File(image.uri);

    if (
        !file.exists ||
        !file.size ||
        file.size > MAX_IMAGE_BYTES
    ) {
        throw new Error("La imagen debe pesar como máximo 5 MB.");
    }

    return {
        id: Crypto.randomUUID(),
        uri: image.uri,
        extension: "jpg",
    };
}

// SUBIR LOGO

export async function uploadBusinessLogo(businessId, image) {
    const payload = {
        kind: "logos",
        id: image.id,
        extension: image.extension,
    };

    const expectedPath =
        `${businessId}/logos/${image.id}.${image.extension}`;

    const signed = await invoke(
        businessId,
        "asset.upload",
        payload
    );

    if (
        signed.bucket !== "mype-assets" ||
        signed.path !== expectedPath ||
        !signed.token
    ) {
        throw new Error("No se pudo autorizar la carga del logo.");
    }

    const file = new File(image.uri);

    if (
        !file.exists ||
        !file.size ||
        file.size > MAX_IMAGE_BYTES
    ) {
        throw new Error("La imagen seleccionada no es válida.");
    }

    const bytes = await file.arrayBuffer();

    const { error } = await supabase.storage
        .from(signed.bucket)
        .uploadToSignedUrl(
            signed.path,
            signed.token,
            bytes,
            {
                contentType: "image/jpeg",
                upsert: false,
            }
        );

    if (error) {
        throw new Error("No se pudo subir el logo.");
    }

    return expectedPath;
}

// ACTUALIZAR LOGO

export async function updateBusinessLogo(
    businessId,
    expectedVersion,
    image
) {
    const logoPath = await uploadBusinessLogo(
        businessId,
        image
    );

    return updateBusinessSettings(
        businessId,
        expectedVersion,
        {
            logo_path: logoPath,
        }
    );
}

// ELIMINAR LOGO

export function removeBusinessLogo(
    businessId,
    expectedVersion
) {
    return updateBusinessSettings(
        businessId,
        expectedVersion,
        {
            logo_path: null,
        }
    );
}