import * as Crypto from "expo-crypto";
import { supabase } from "../../../database/supabase/client";

const PAGE_SIZE = 100;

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

        throw new Error(
            response?.error ||
                error.message ||
                "No se pudo completar la operación."
        );
    }

    if (data?.error) {
        throw new Error(data.error);
    }

    return data;
}

// OBTENER NOTIFICACIONES POR PÁGINA

export async function getNotificationsPage(
    businessId,
    afterId = null
) {
    const data = await request(
        businessId,
        "entity.list",
        {
            entity: "notifications",
            limit: PAGE_SIZE,
            after_id: afterId,
        }
    );

    return {
        rows: Array.isArray(data?.rows)
            ? data.rows
            : [],

        nextId: data?.next_id ?? null,

        hasMore: Boolean(data?.has_more),
    };
}

// OBTENER TODAS LAS NOTIFICACIONES

export async function getNotifications(businessId) {
    const records = new Map();

    let afterId = null;
    let hasMore = true;

    while (hasMore) {
        const page = await getNotificationsPage(
            businessId,
            afterId
        );

        for (const notification of page.rows) {
            records.set(
                notification.id,
                notification
            );
        }

        if (page.hasMore) {
            if (
                !page.nextId ||
                page.nextId === afterId
            ) {
                throw new Error(
                    "No se pudo continuar cargando las notificaciones."
                );
            }
        }

        afterId = page.nextId;
        hasMore = page.hasMore;
    }

    return Array.from(records.values()).sort(
        (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
    );
}

// MARCAR COMO LEÍDA

export async function markNotificationAsRead(
    businessId,
    notificationId
) {
    if (!notificationId) {
        throw new Error(
            "No se encontró la notificación."
        );
    }

    return request(
        businessId,
        "notification.read",
        {
            id: notificationId,
            mutation_id: Crypto.randomUUID(),
        }
    );
}

// FORMATEAR FECHA

export function formatNotificationDate(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    const now = new Date();

    const yesterday = new Date(now);

    yesterday.setDate(
        yesterday.getDate() - 1
    );

    const time = date.toLocaleTimeString("es-PE", {
        hour: "numeric",
        minute: "2-digit",
    });

    if (
        date.toDateString() === now.toDateString()
    ) {
        return `Hoy, ${time}`;
    }

    if (
        date.toDateString() === yesterday.toDateString()
    ) {
        return `Ayer, ${time}`;
    }

    return new Intl.DateTimeFormat("es-PE", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    }).format(date);
}