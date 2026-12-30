import { invokeCloud } from "../../../sync/client";
import * as Crypto from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";

import { supabase } from "../../../database/supabase/client";

const ENTITY = "payment_methods";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const paymentTypes = [
    { label: "Efectivo", value: "cash" },
    { label: "Yape", value: "yape" },
    { label: "Plin", value: "plin" },
    { label: "Tarjeta", value: "card" },
    { label: "Transferencia bancaria", value: "bank_transfer" },
    { label: "Otro", value: "other" },
];

export const getPaymentTypeLabel = (kind) => {
    return paymentTypes.find(
        (item) => item.value === kind
    )?.label || kind;
};

const errorMessages = {
    access_denied: "No tienes permisos para administrar métodos de pago.",
    license_required: "Necesitas una licencia activa.",
    version_conflict: "El método de pago cambió en otro dispositivo. Actualiza los datos.",
    mutation_id_conflict: "La operación ya fue registrada.",
    record_unavailable: "No se encontró el método de pago.",
    record_archived: "Este método de pago fue eliminado.",
    invalid_field: "Uno de los campos no es válido.",
    invalid_input: "Revisa los datos ingresados.",
    upload_unavailable: "No se pudo cargar el código QR.",
    asset_unavailable: "La imagen no está disponible.",
    authentication_required: "Debes iniciar sesión nuevamente.",
};

async function invoke(businessId, action, payload = {}) {
    if (!businessId) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } = await invokeCloud(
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
            "No se pudo completar la operación. Revisa los datos y que el nombre no esté repetido."
        );
    }

    return data;
}

// LISTAR TODOS LOS MÉTODOS DE PAGO

export async function getPaymentMethods(businessId) {
    const methods = [];
    let afterId = null;

    do {
        const response = await invoke(
            businessId,
            "entity.list",
            {
                entity: ENTITY,
                after_id: afterId,
                limit: 100,
            }
        );

        if (!Array.isArray(response?.rows)) {
            throw new Error("La respuesta de métodos de pago no es válida.");
        }

        methods.push(
            ...response.rows.filter((item) => !item.deleted_at)
        );

        if (!response.has_more) {
            break;
        }

        if (!response.next_id || response.next_id === afterId) {
            throw new Error("No se pudo completar la consulta.");
        }

        afterId = response.next_id;
    } while (true);

    return methods.sort(
        (a, b) =>
            a.sort_order - b.sort_order ||
            a.name.localeCompare(b.name)
    );
}

// OBTENER UN MÉTODO DE PAGO

export async function getPaymentMethod(businessId, id) {
    const method = await invoke(
        businessId,
        "entity.get",
        {
            entity: ENTITY,
            id,
        }
    );

    if (!method || method.deleted_at) {
        throw new Error("El método de pago no está disponible.");
    }

    return method;
}

// VALIDACIÓN DE DATOS

export function normalizePaymentMethod(form) {
    const name = String(form.name ?? "").trim();

    if (!name || name.length > 100) {
        throw new Error("Ingresa un nombre válido para el método de pago.");
    }

    if (!paymentTypes.some((item) => item.value === form.kind)) {
        throw new Error("Selecciona un tipo de pago válido.");
    }

    const optional = (value) => {
        return String(value ?? "").trim() || null;
    };

    const isWallet = ["yape", "plin"].includes(form.kind);
    const isTransfer = form.kind === "bank_transfer";
    const isOther = form.kind === "other";

    const acceptsQr = isWallet || isTransfer || isOther;

    const data = {
        kind: form.kind,
        name,

        holder_name:
            isWallet || isTransfer || isOther
                ? optional(form.holder_name)
                : null,

        account_number:
            isTransfer || isOther
                ? optional(form.account_number)
                : null,

        phone:
            isWallet || isOther
                ? optional(form.phone)
                : null,

        bank_name:
            isTransfer || isOther
                ? optional(form.bank_name)
                : null,

        instructions: optional(form.instructions),

        qr_path: acceptsQr
            ? form.qr_path || null
            : null,

        is_active: form.is_active !== false,
        sort_order: form.sort_order ?? 0,
    };

    const limits = {
        holder_name: 200,
        account_number: 100,
        phone: 40,
        bank_name: 100,
        instructions: 1000,
    };

    Object.entries(limits).forEach(([field, limit]) => {
        if (data[field]?.length > limit) {
            throw new Error("Uno de los campos supera la longitud permitida.");
        }
    });

    return data;
}

// CREAR MÉTODO DE PAGO

export function createPaymentMethod(
    businessId,
    form,
    id = Crypto.randomUUID(),
    mutationId = Crypto.randomUUID()
) {
    return invoke(
        businessId,
        "entity.save",
        {
            entity: ENTITY,
            id,
            expected_version: 0,
            mutation_id: mutationId,
            data: normalizePaymentMethod(form),
        }
    );
}

// EDITAR MÉTODO DE PAGO

export function updatePaymentMethod(
    businessId,
    method,
    form,
    mutationId = Crypto.randomUUID()
) {
    return invoke(
        businessId,
        "entity.save",
        {
            entity: ENTITY,
            id: method.id,
            expected_version: method.version,
            mutation_id: mutationId,
            data: normalizePaymentMethod(form),
        }
    );
}

// ACTIVAR O DESACTIVAR

export function setPaymentMethodStatus(
    businessId,
    method,
    isActive
) {
    return invoke(
        businessId,
        "entity.save",
        {
            entity: ENTITY,
            id: method.id,
            expected_version: method.version,
            mutation_id: Crypto.randomUUID(),
            data: {
                is_active: Boolean(isActive),
            },
        }
    );
}

// ELIMINACIÓN LÓGICA

export function deletePaymentMethod(businessId, method) {
    return invoke(
        businessId,
        "entity.archive",
        {
            entity: ENTITY,
            id: method.id,
            expected_version: method.version,
            mutation_id: Crypto.randomUUID(),
        }
    );
}

// SELECCIONAR IMAGEN DEL QR

export async function pickPaymentQr() {
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 1,
        exif: false,
    });

    if (result.canceled || !result.assets?.length) {
        return null;
    }

    const asset = result.assets[0];

    const context = ImageManipulator.manipulate(asset.uri);

    if (Math.max(asset.width, asset.height) > 1600) {
        context.resize(
            asset.width >= asset.height
                ? { width: 1600 }
                : { height: 1600 }
        );
    }

    const rendered = await context.renderAsync();

    const image = await rendered.saveAsync({
        format: SaveFormat.PNG,
    });

    const file = new File(image.uri);

    if (
        !file.exists ||
        !file.size ||
        file.size > MAX_IMAGE_BYTES
    ) {
        throw new Error("Selecciona una imagen válida de máximo 5 MB.");
    }

    return {
        id: Crypto.randomUUID(),
        uri: image.uri,
        extension: "png",
    };
}

// SUBIR QR

export async function uploadPaymentQr(businessId, image) {
    const payload = {
        kind: "payment-qr",
        id: image.id,
        extension: image.extension,
    };

    const expectedPath =
        `${businessId}/payment-qr/${image.id}.${image.extension}`;

    // Permite reutilizar la imagen si una carga anterior
    // llegó al servidor, pero se perdió la respuesta.
    try {
        const existing = await invoke(
            businessId,
            "asset.download",
            payload
        );

        if (
            existing?.path === expectedPath &&
            existing?.url
        ) {
            return expectedPath;
        }
    } catch {}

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
        throw new Error("No se pudo autorizar la carga del QR.");
    }

    const file = new File(image.uri);

    if (
        !file.exists ||
        !file.size ||
        file.size > MAX_IMAGE_BYTES
    ) {
        throw new Error("Selecciona nuevamente una imagen válida.");
    }

    const bytes = await file.arrayBuffer();

    const { error } = await supabase.storage
        .from(signed.bucket)
        .uploadToSignedUrl(
            signed.path,
            signed.token,
            bytes,
            {
                contentType: "image/png",
                upsert: false,
            }
        );

    if (error) {
        throw new Error("No se pudo subir la imagen del QR.");
    }

    return expectedPath;
}

// OBTENER URL TEMPORAL DEL QR

export async function getPaymentQrUrl(businessId, path) {
    if (!path) return null;

    const parts = path.split("/");

    if (
        parts.length !== 3 ||
        parts[0] !== businessId ||
        parts[1] !== "payment-qr"
    ) {
        throw new Error("La imagen del QR no es válida.");
    }

    const match = parts[2].match(
        /^([0-9a-f-]{36})\.(jpg|jpeg|png|webp)$/i
    );

    if (!match) {
        throw new Error("El archivo del QR no es válido.");
    }

    const [, id, extension] = match;

    const result = await invoke(
        businessId,
        "asset.download",
        {
            kind: "payment-qr",
            id,
            extension: extension.toLowerCase(),
        }
    );

    if (result.path !== path || !result.url) {
        throw new Error("No se pudo obtener la imagen.");
    }

    return result.url;
}