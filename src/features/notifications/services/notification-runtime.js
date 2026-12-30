import { isRunningInExpoGo } from "expo";
import { Platform } from "react-native";

export const supportsPush = Platform.OS !== "web" && !isRunningInExpoGo();

// SDK 58's package entry point runs push auto-registration on import. Expo Go
// supports local alerts only. Keep these SDK-specific imports isolated here.
const localOnly = () => ({
    ...require("expo-notifications/build/NotificationsHandler"),
    ...require("expo-notifications/build/NotificationPermissions"),
    ...require("expo-notifications/build/NotificationPermissions.types"),
    ...require("expo-notifications/build/NotificationChannelManager.types"),
    ...require("expo-notifications/build/getNotificationChannelAsync"),
    ...require("expo-notifications/build/setNotificationChannelAsync"),
    ...require("expo-notifications/build/scheduleNotificationAsync"),
});

export const Notifications = supportsPush ? require("expo-notifications") : localOnly();
