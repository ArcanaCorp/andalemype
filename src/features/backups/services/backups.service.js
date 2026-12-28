import * as Crypto from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";

import { File, Paths } from "expo-file-system";
import { supabase } from "../../../database/supabase/client";

export const MAX_BACKUPS = 10;

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const BACKUP_TABLES = [
    "catalog.categories",
    "catalog.products",
    "catalog.product_images",
    "catalog.storefronts",
    "commerce.business_settings",
    "commerce.customers",
    "commerce.suppliers",
    "commerce.payment_methods",
    "commerce.inventory_balances",
    "commerce.inventory_movements",
    "commerce.sales",
    "commerce.sale_items",
    "commerce.sale_payments",
    "commerce.sale_notes",
    "commerce.notification_preferences",
    "commerce.notifications",
];

const ERROR_MESSAGES = {
    backup_limit_reached:
        "Has alcanzado el límite de 10 copias de seguridad.",

    backup_too_large_use_sync:
        "La información supera el tamaño permitido para un respaldo manual.",

    record_unavailable:
        "La copia de seguridad no está disponible.",

    authentication_required:
        "Debes iniciar sesión nuevamente.",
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

        throw new Error(
            ERROR_MESSAGES[code] ||
                code ||
                "No se pudo completar la operación."
        );
    }

    if (data?.error) {
        throw new Error(
            ERROR_MESSAGES[data.error] ||
                data.error
        );
    }

    return data;
}

// CONSULTAR RESPALDOS

export async function getBackups(businessId) {
    const data = await request(
        businessId,
        "backup.list"
    );

    return Array.isArray(data) ? data : [];
}

// CREAR RESPALDO

export async function createBackup(
    businessId,
    label = "Copia de seguridad manual"
) {
    return request(
        businessId,
        "backup.create",
        {
            id: Crypto.randomUUID(),
            mutation_id: Crypto.randomUUID(),
            label: label.trim().slice(0, 100),
        }
    );
}

// OBTENER CONTENIDO

export async function getBackupById(
    businessId,
    backupId
) {
    return request(
        businessId,
        "backup.get",
        {
            id: backupId,
        }
    );
}

// ELIMINAR RESPALDO

export async function deleteBackup(
    businessId,
    backupId
) {
    return request(
        businessId,
        "backup.delete",
        {
            id: backupId,
            mutation_id: Crypto.randomUUID(),
        }
    );
}

// VALIDAR RESPALDO

export function validateBackup(
    snapshot,
    businessId
) {
    if (
        !snapshot ||
        typeof snapshot !== "object" ||
        Array.isArray(snapshot)
    ) {
        throw new Error(
            "El archivo no contiene una copia válida."
        );
    }

    if (snapshot.schema_version !== 1) {
        throw new Error(
            "La versión de esta copia no es compatible."
        );
    }

    if (snapshot.business_id !== businessId) {
        throw new Error(
            "La copia de seguridad pertenece a otro negocio."
        );
    }

    if (
        !snapshot.tables ||
        typeof snapshot.tables !== "object" ||
        Array.isArray(snapshot.tables)
    ) {
        throw new Error(
            "La copia no contiene los registros del negocio."
        );
    }

    for (const table of BACKUP_TABLES) {
        const records = snapshot.tables[table];

        if (!Array.isArray(records)) {
            throw new Error(
                `El respaldo está incompleto: ${table}.`
            );
        }

        const invalidRecord = records.some(
            (record) =>
                !record ||
                typeof record !== "object" ||
                Array.isArray(record) ||
                record.business_id !== businessId
        );

        if (invalidRecord) {
            throw new Error(
                "La copia contiene registros inválidos o de otro negocio."
            );
        }
    }

    return snapshot;
}

// OBTENER RESUMEN

export function getBackupSummary(snapshot) {
    const tables = snapshot.tables;

    return {
        products:
            tables["catalog.products"]
                ?.filter((item) => !item.deleted_at)
                .length || 0,

        categories:
            tables["catalog.categories"]
                ?.filter((item) => !item.deleted_at)
                .length || 0,

        customers:
            tables["commerce.customers"]
                ?.filter((item) => !item.deleted_at)
                .length || 0,

        suppliers:
            tables["commerce.suppliers"]
                ?.filter((item) => !item.deleted_at)
                .length || 0,

        sales:
            tables["commerce.sales"]?.length || 0,

        movements:
            tables["commerce.inventory_movements"]?.length || 0,

        paymentMethods:
            tables["commerce.payment_methods"]
                ?.filter((item) => !item.deleted_at)
                .length || 0,

        totalRecords: BACKUP_TABLES.reduce(
            (total, table) =>
                total + (tables[table]?.length || 0),
            0
        ),
    };
}

// DESCARGAR ARCHIVO

export async function downloadBackup(
    businessId,
    backup
) {
    const available = await Sharing.isAvailableAsync();

    if (!available) {
        throw new Error(
            "No se pueden compartir archivos en este dispositivo."
        );
    }

    const snapshot = await getBackupById(
        businessId,
        backup.id
    );

    validateBackup(snapshot, businessId);

    const backupDate = new Date(
        backup.created_at
    );

    const date = Number.isNaN(backupDate.getTime())
        ? new Date().toISOString().slice(0, 10)
        : backupDate.toISOString().slice(0, 10);

    const filename =
        `andale-mype-backup-${date}-${backup.id}.json`;

    const file = new File(
        Paths.cache,
        filename
    );

    const document = {
        format: "andale-mype-backup",
        format_version: 1,

        backup_id: backup.id,

        created_at: backup.created_at,
        exported_at: new Date().toISOString(),

        snapshot,
    };

    file.create({
        overwrite: true,
    });

    file.write(
        JSON.stringify(document)
    );

    await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        UTI: "public.json",
        dialogTitle: "Guardar copia de seguridad",
    });

    return {
        filename,
        uri: file.uri,
    };
}

// IMPORTAR Y COMPROBAR ARCHIVO

export async function importBackupFile(businessId) {
    const result =
        await DocumentPicker.getDocumentAsync({
            type: [
                "application/json",
                "application/octet-stream",
                "text/plain",
            ],
            copyToCacheDirectory: true,
            multiple: false,
        });

    if (result.canceled) {
        return null;
    }

    const asset = result.assets?.[0];

    if (!asset?.uri) {
        throw new Error(
            "No se pudo acceder al archivo seleccionado."
        );
    }

    if (
        typeof asset.size === "number" &&
        asset.size > MAX_FILE_SIZE
    ) {
        throw new Error(
            "El archivo supera el tamaño permitido."
        );
    }

    let content;

    try {
        const file = new File(asset.uri);

        if (
            typeof file.size === "number" &&
            file.size > MAX_FILE_SIZE
        ) {
            throw new Error("file_too_large");
        }

        content = await file.text();
    } catch (err) {
        if (err.message === "file_too_large") {
            throw new Error(
                "El archivo supera el tamaño permitido."
            );
        }

        throw new Error(
            "No se pudo leer el archivo. Intenta seleccionarlo desde el almacenamiento interno."
        );
    }

    let document;

    try {
        document = JSON.parse(
            content.replace(/^\uFEFF/, "")
        );
    } catch {
        throw new Error(
            "El archivo seleccionado no contiene un JSON válido."
        );
    }

    if (
        document?.format &&
        (
            document.format !== "andale-mype-backup" ||
            document.format_version !== 1
        )
    ) {
        throw new Error(
            "El formato del respaldo no es compatible."
        );
    }

    const snapshot =
        document?.snapshot ?? document;

    validateBackup(snapshot, businessId);

    return {
        filename: asset.name,

        createdAt:
            document?.created_at || null,

        schemaVersion:
            snapshot.schema_version,

        summary:
            getBackupSummary(snapshot),
    };
}