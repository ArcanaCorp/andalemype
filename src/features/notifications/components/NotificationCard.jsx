import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    View,
} from "react-native";

import {
    Bell,
    TriangleAlert,
    PackageX,
    PackageCheck,
    CircleCheck,
} from "lucide-react-native";

import Text from "../../../components/ui/Text";
import { tokens } from "../../../theme/tokens";

import {
    formatNotificationDate,
} from "../services/notification-inbox.service";

const NOTIFICATION_TYPES = {
    low_stock: {
        icon: TriangleAlert,
        label: "Stock bajo",
    },

    out_of_stock: {
        icon: PackageX,
        label: "Agotado",
    },
};

export default function NotificationCard({
    notification,
    loading = false,
    disabled = false,
    onPress,
}) {
    const resolved =
        Boolean(notification.resolved_at);

    const unread =
        !notification.read_at;

    const config =
        NOTIFICATION_TYPES[notification.kind] || {
            icon: Bell,
            label: "Notificación",
        };

    const Icon =
        resolved
            ? PackageCheck
            : config.icon;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={
                `${notification.title}${unread ? ", no leída" : ", leída"}`
            }
            disabled={disabled || loading || !unread}
            onPress={() => onPress?.(notification)}
            style={({ pressed }) => [
                styles.card,

                unread && styles.unreadCard,

                pressed && styles.pressed,
            ]}
        >
            <View style={styles.iconContainer}>
                <Icon
                    size={tokens.iconSize.xl}
                    color={
                        resolved
                            ? tokens.colors.gray
                            : tokens.colors.primary
                    }
                />
            </View>

            <View style={styles.content}>
                {/* TÍTULO */}
                <View style={styles.titleRow}>
                    <Text
                        weight={
                            unread
                                ? "semibold"
                                : "medium"
                        }
                        style={styles.title}
                    >
                        {notification.title}
                    </Text>

                    {loading ? (
                        <ActivityIndicator
                            size="small"
                            color={tokens.colors.primary}
                        />
                    ) : unread ? (
                        <View style={styles.unreadDot} />
                    ) : null}
                </View>

                {/* DESCRIPCIÓN */}
                {notification.description && (
                    <Text
                        size="sm"
                        color="textSecondary"
                    >
                        {notification.description}
                    </Text>
                )}

                {/* FECHA Y ESTADO */}
                <View style={styles.footer}>
                    <Text
                        size="xs"
                        color="textSecondary"
                    >
                        {formatNotificationDate(
                            notification.created_at
                        )}
                    </Text>

                    <View style={styles.status}>
                        {resolved && (
                            <CircleCheck
                                size={tokens.iconSize.sm}
                                color={tokens.colors.gray}
                            />
                        )}

                        <Text
                            size="xs"
                            weight="medium"
                            style={
                                resolved
                                    ? styles.resolvedText
                                    : styles.activeText
                            }
                        >
                            {resolved
                                ? "Resuelta"
                                : config.label}
                        </Text>
                    </View>
                </View>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: tokens.spacing[3],
        padding: tokens.spacing[4],
        backgroundColor: tokens.colors.white,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        borderRadius: tokens.radius.lg,
    },

    unreadCard: {
        borderLeftColor: tokens.colors.primary,
        borderLeftWidth: tokens.borderWidth.thick ?? 3,
    },

    pressed: {
        opacity: 0.8,
    },

    iconContainer: {
        width: tokens.size.touch,
        height: tokens.size.touch,
        borderRadius: tokens.radius.lg,
        alignItems: "center",
        justifyContent: "center",
    },

    content: {
        flex: 1,
        gap: tokens.spacing[2],
    },

    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[2],
    },

    title: {
        flex: 1,
    },

    unreadDot: {
        width: tokens.spacing[2],
        height: tokens.spacing[2],
        borderRadius: tokens.radius.full,
        backgroundColor: tokens.colors.primary,
    },

    footer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: tokens.spacing[2],
    },

    status: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[1],
    },

    resolvedText: {
        color: tokens.colors.gray,
    },

    activeText: {
        color: tokens.colors.primary,
    },
});