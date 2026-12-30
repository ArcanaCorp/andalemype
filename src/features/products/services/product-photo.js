import { File } from "expo-file-system";
import { supabase } from "../../../database/supabase/client";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
async function invoke(business_id, action, payload) {
    const { data, error } = await supabase.functions.invoke("mype-api", {
        body: { business_id, action, payload }, timeout: 15000
    });
    if (error || !data?.path) throw error || new Error("No se pudo autorizar la imagen.");
    return data;
}

// SUBIR IMAGEN A SUPABASE STORAGE

export const uploadProductImage = async (businessId, image) => {
    if (!image) return null;

    const payload = {
        kind: "products",
        id: image.id,
        extension: image.extension,
    };

    const expectedPath =
        `${businessId}/products/${image.id}.${image.extension}`;

    // VERIFICAR SI LA IMAGEN YA EXISTE

    const confirmExisting = async () => {
        try {
            const existing = await invoke(
                businessId,
                "asset.download",
                payload
            );

            return (
                existing?.path === expectedPath &&
                Boolean(existing?.url)
            );
        } catch {
            return false;
        }
    };

    // EVITAR DUPLICADOS EN REINTENTOS

    if (await confirmExisting()) {
        return expectedPath;
    }

    try {
        // SOLICITAR AUTORIZACIÓN DE CARGA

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
            throw new Error(
                "No se pudo autorizar la imagen."
            );
        }

        const file = new File(image.uri);

        if (
            !file.exists ||
            file.size <= 0 ||
            file.size > MAX_IMAGE_BYTES
        ) {
            throw new Error(
                "Selecciona nuevamente una imagen válida."
            );
        }

        const bytes = await file.arrayBuffer();

        // CARGAR ARCHIVO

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
            throw new Error("No se pudo subir la imagen.");
        }

        return expectedPath;
    } catch (error) {
        if (await confirmExisting()) {
            return expectedPath;
        }

        throw error;
    }
};