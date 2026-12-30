import { Platform } from "react-native";
import { Notifications } from "./notification-runtime";

const { AndroidImportance, IosAuthorizationStatus } = Notifications;

export const NOTIFICATION_CHANNELS = {
    GENERAL: "mype-general",
    INVENTORY: "mype-inventory",
    SALES: "mype-sales",
};

const shown = new Set();
Notifications.setNotificationHandler({
    handleNotification: async notification => {
        const event = notification.request.content.data?.event;
        const visible = !event || !shown.has(event);
        if (event) {
            shown.add(event);
            if (shown.size > 100) shown.delete(shown.values().next().value);
        }
        return {
            shouldShowBanner: visible,
            shouldShowList: visible,
            shouldPlaySound: visible,
            shouldSetBadge: false,
        };
    },
});

export async function showStockAlerts(businessId, alerts) {
    if (!(await getNotificationPermission()).granted) return;
    for (const item of alerts.slice(-3)) {
        if (!["low_stock","out_of_stock"].includes(item.kind)) continue;
        await sendLocalNotification({ title:item.title, body:item.description,
            data:{ businessId, event:"stock:" + item.id }, channelId:NOTIFICATION_CHANNELS.INVENTORY });
    }
}

export async function configureNotificationChannels() {
    if (Platform.OS !== "android") return;

    const channels = [
        {
            id: NOTIFICATION_CHANNELS.GENERAL,
            name: "Notificaciones generales",
            description: "Avisos generales de Ándale MYPE!",
        },
        {
            id: NOTIFICATION_CHANNELS.INVENTORY,
            name: "Inventario",
            description: "Alertas de stock bajo y productos agotados",
        },
        {
            id: NOTIFICATION_CHANNELS.SALES,
            name: "Ventas",
            description: "Avisos y resúmenes de ventas",
        },
    ];

    for (const channel of channels) {
        await Notifications.setNotificationChannelAsync(
            channel.id,
            {
                name: channel.name,
                description: channel.description,
                importance: AndroidImportance.HIGH,
                sound: "default",
                enableVibrate: true,
                vibrationPattern: [0, 250, 250, 250],
            }
        );
    }
}

function normalizePermission(permission) {
    const granted =
        permission.granted ||
        permission.ios?.status ===
            IosAuthorizationStatus.PROVISIONAL;

    return {
        granted,
        canAskAgain: permission.canAskAgain,
        status: permission.status,
    };
}

export async function getNotificationPermission() {
    const permission =
        await Notifications.getPermissionsAsync();

    return normalizePermission(permission);
}

export async function requestNotificationPermission() {
    await configureNotificationChannels();

    const current =
        await getNotificationPermission();

    if (current.granted || !current.canAskAgain) {
        return current;
    }

    const permission =
        await Notifications.requestPermissionsAsync();

    return normalizePermission(permission);
}

export async function sendLocalNotification({
    title,
    body,
    data = {},
    channelId = NOTIFICATION_CHANNELS.GENERAL,
}) {
    await configureNotificationChannels();

    const permission =
        await getNotificationPermission();

    if (!permission.granted) {
        throw new Error(
            "Debes permitir las notificaciones en tu dispositivo."
        );
    }

    if (Platform.OS === "android") {
        const channel =
            await Notifications.getNotificationChannelAsync(
                channelId
            );

        if (
            channel?.importance ===
            AndroidImportance.NONE
        ) {
            throw new Error(
                "El canal de notificaciones está desactivado."
            );
        }
    }

    return Notifications.scheduleNotificationAsync({
        content: {
            title,
            body,
            sound: "default",
            data,
        },
        trigger:
            Platform.OS === "android"
                ? { channelId }
                : null,
    });
}

export async function sendTestNotification() {
    const permission =
        await requestNotificationPermission();

    if (!permission.granted) {
        throw new Error(
            "Activa los permisos de notificaciones para realizar la prueba."
        );
    }

    return sendLocalNotification({
        title: "¡Ándale MYPE!",
        body: "Tus notificaciones locales funcionan correctamente.",
        data: {
            type: "test",
        },
        channelId: NOTIFICATION_CHANNELS.GENERAL,
    });
}
