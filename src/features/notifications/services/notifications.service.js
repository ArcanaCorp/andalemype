import * as Crypto from "expo-crypto";
import { supabase } from "../../../database/supabase/client";

const FIELDS = [
    "stock_low",
    "stock_out",
    "sales_summary",
    "push_enabled",
];

async function request(businessId, action, payload = {}) {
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

    if (error) {
        const response = await error.context
            ?.json?.()
            .catch(() => null);

        if (response?.error === "version_conflict") {
            throw new Error(
                "Las preferencias cambiaron desde otro dispositivo. Intenta nuevamente."
            );
        }

        throw new Error(
            response?.error || error.message
        );
    }

    if (data?.error) {
        throw new Error(data.error);
    }

    return data;
}

export async function getNotificationPreferences(businessId) {
    const data = await request(
        businessId,
        "bootstrap"
    );

    if (!data?.preferences) {
        throw new Error(
            "No se encontraron las preferencias de notificaciones."
        );
    }

    return data.preferences;
}

export async function updateNotificationPreferences(
    businessId,
    preferences,
    version
) {
    if (version == null) {
        throw new Error(
            "No se encontró la versión de las preferencias."
        );
    }

    const data = Object.fromEntries(
        Object.entries(preferences).filter(
            ([key, value]) =>
                FIELDS.includes(key) &&
                typeof value === "boolean"
        )
    );

    if (Object.keys(data).length === 0) {
        throw new Error("No hay preferencias para actualizar.");
    }

    return request(businessId, "entity.save", {
        entity: "notification_preferences",
        mutation_id: Crypto.randomUUID(),
        expected_version: version,
        data,
    });
}