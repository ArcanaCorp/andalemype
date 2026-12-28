import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

export const NOTIFICATION_CHANNELS = {
    GENERAL: "mype-general",
    INVENTORY: "mype-inventory",
    SALES: "mype-sales",
};

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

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
                importance: Notifications.AndroidImportance.HIGH,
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
            Notifications.IosAuthorizationStatus.PROVISIONAL;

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
            Notifications.AndroidImportance.NONE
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