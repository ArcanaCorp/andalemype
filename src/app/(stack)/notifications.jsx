import {
    ActivityIndicator,
    FlatList,
    StyleSheet,
    View,
} from "react-native";

import { useRouter } from "expo-router";

import {
    Bell,
    Settings,
    TriangleAlert,
    BellRing,
} from "lucide-react-native";

import Screen from "../../components/ui/Screen";
import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";
import ChipGroup from "../../components/ui/ChipGroup";

import { useToast } from "../../components/ui/Toast";
import { tokens } from "../../theme/tokens";

import { useBusiness } from "../../features/business/hooks/useBusiness";

import { useNotifications } from "../../features/notifications/hooks/useNotifications";

import NotificationCard from "../../features/notifications/components/NotificationCard";

const FILTERS = [
    {
        label: "Todas",
        value: "all",
    },
    {
        label: "No leídas",
        value: "unread",
    },
    {
        label: "Vigentes",
        value: "active",
    },
    {
        label: "Resueltas",
        value: "resolved",
    },
    {
        label: "Stock bajo",
        value: "low_stock",
    },
    {
        label: "Agotados",
        value: "out_of_stock",
    },
];

const EMPTY_MESSAGES = {
    all: "No tienes notificaciones.",
    unread: "No tienes notificaciones sin leer.",
    active: "No tienes alertas vigentes.",
    resolved: "No tienes alertas resueltas.",
    low_stock: "No tienes alertas de stock bajo.",
    out_of_stock: "No tienes alertas de productos agotados.",
};

function NotificationSummary({
    label,
    value,
    icon: Icon,
}) {
    return (
        <View style={styles.summaryCard}>
            <View style={styles.summaryHeading}>
                <Text
                    size="sm"
                    color="textSecondary"
                    style={styles.summaryLabel}
                >
                    {label}
                </Text>

                <Icon
                    size={tokens.iconSize.md}
                    color={tokens.colors.primary}
                />
            </View>

            <Text size="2xl" weight="bold">
                {value}
            </Text>
        </View>
    );
}

function NotificationInbox({ businessId }) {
    const router = useRouter();
    const toast = useToast();

    const {
        notifications,
        filteredNotifications,

        filter,
        setFilter,

        unreadCount,
        activeCount,

        loading,
        error,
        readingId,

        refresh,
        markAsRead,
    } = useNotifications(businessId);

    const handleNotificationPress = async (
        notification
    ) => {
        const result =
            await markAsRead(notification);

        if (!result.success) {
            toast.warning(
                result.error ||
                    "No se pudo actualizar la notificación."
            );
        }
    };

    const renderHeader = () => (
        <View style={styles.listHeader}>
            {/* ENCABEZADO */}
            <View style={styles.header}>
                <View style={styles.headerRow}>
                    <View style={styles.heading}>
                        <Text size="3xl" weight="bold">
                            Notificaciones
                        </Text>

                        <Text
                            size="sm"
                            color="textSecondary"
                        >
                            Consulta las alertas de tu negocio.
                        </Text>
                    </View>

                    <Button
                        variant="ghostSecondary"
                        icon={Settings}
                        iconOnly
                        accessibilityLabel="Configurar notificaciones"
                        onPress={() =>
                            router.push(
                                "/(stack)/settings/notifications"
                            )
                        }
                    />
                </View>
            </View>

            {/* RESUMEN */}
            <View style={styles.summary}>
                <NotificationSummary
                    label="No leídas"
                    value={
                        loading && !notifications.length
                            ? "—"
                            : unreadCount
                    }
                    icon={BellRing}
                />

                <NotificationSummary
                    label="Alertas vigentes"
                    value={
                        loading && !notifications.length
                            ? "—"
                            : activeCount
                    }
                    icon={TriangleAlert}
                />
            </View>

            {/* FILTROS */}
            <View style={styles.filters}>
                <ChipGroup
                    options={FILTERS}
                    value={filter}
                    onChange={setFilter}
                />
            </View>

            {/* ERROR DURANTE ACTUALIZACIÓN */}
            {error && notifications.length > 0 && (
                <View style={styles.errorCard}>
                    <Text
                        size="sm"
                        color="textSecondary"
                    >
                        No se pudieron actualizar las alertas.
                    </Text>

                    <Button
                        variant="link"
                        disabled={loading}
                        onPress={refresh}
                    >
                        Reintentar
                    </Button>
                </View>
            )}
        </View>
    );

    const renderEmpty = () => {
        if (loading) {
            return (
                <View style={styles.empty}>
                    <ActivityIndicator
                        color={tokens.colors.primary}
                    />

                    <Text color="textSecondary">
                        Cargando notificaciones...
                    </Text>
                </View>
            );
        }

        if (error) {
            return (
                <View style={styles.empty}>
                    <TriangleAlert
                        size={tokens.iconSize.xl}
                        color={tokens.colors.gray}
                    />

                    <Text weight="semibold">
                        No se pudieron cargar las notificaciones
                    </Text>

                    <Text
                        size="sm"
                        color="textSecondary"
                        style={styles.centerText}
                    >
                        {error}
                    </Text>

                    <Button
                        variant="outline"
                        onPress={refresh}
                    >
                        Reintentar
                    </Button>
                </View>
            );
        }

        return (
            <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                    <Bell
                        size={tokens.iconSize.xl}
                        color={tokens.colors.gray}
                    />
                </View>

                <Text size="lg" weight="semibold">
                    {EMPTY_MESSAGES[filter] ||
                        EMPTY_MESSAGES.all}
                </Text>

                <Text
                    size="sm"
                    color="textSecondary"
                    style={styles.centerText}
                >
                    {filter === "all"
                        ? "Las nuevas alertas de tu negocio aparecerán aquí."
                        : "No hay alertas que coincidan con este filtro."}
                </Text>

                {filter !== "all" && (
                    <Button
                        variant="link"
                        onPress={() => setFilter("all")}
                    >
                        Ver todas las notificaciones
                    </Button>
                )}
            </View>
        );
    };

    return (
        <Screen>
            <FlatList
                style={styles.screen}
                contentContainerStyle={styles.container}
                data={filteredNotifications}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={renderHeader}
                ListEmptyComponent={renderEmpty}
                refreshing={loading}
                onRefresh={refresh}
                ItemSeparatorComponent={() => (
                    <View style={styles.separator} />
                )}
                renderItem={({ item }) => (
                    <View style={styles.notificationItem}>
                        <NotificationCard
                            notification={item}
                            loading={
                                readingId === item.id
                            }
                            disabled={
                                loading ||
                                Boolean(readingId)
                            }
                            onPress={handleNotificationPress}
                        />
                    </View>
                )}
            />
        </Screen>
    );
}

export default function Notifications() {
    const { businessId } = useBusiness();

    if (!businessId) {
        return (
            <Screen>
                <View style={styles.center}>
                    <ActivityIndicator
                        color={tokens.colors.primary}
                    />

                    <Text color="textSecondary">
                        Cargando negocio...
                    </Text>
                </View>
            </Screen>
        );
    }

    return (
        <NotificationInbox
            key={businessId}
            businessId={businessId}
        />
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
    },

    container: {
        flexGrow: 1,
        paddingBottom: tokens.spacing[8],
    },

    listHeader: {
        gap: tokens.spacing[4],
        marginBottom: tokens.spacing[4],
    },

    header: {
        backgroundColor: tokens.colors.white,
        padding: tokens.spacing[4],
    },

    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing[3],
    },

    heading: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    summary: {
        flexDirection: "row",
        paddingHorizontal: tokens.spacing[4],
        gap: tokens.spacing[3],
    },

    summaryCard: {
        flex: 1,
        minWidth: 0,
        padding: tokens.spacing[4],
        gap: tokens.spacing[2],
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        borderRadius: tokens.radius.lg,
        backgroundColor: tokens.colors.white,
    },

    summaryHeading: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing[2],
    },

    summaryLabel: {
        flex: 1,
    },

    filters: {
        paddingHorizontal: tokens.spacing[4],
    },

    notificationItem: {
        paddingHorizontal: tokens.spacing[4],
    },

    separator: {
        height: tokens.spacing[3],
    },

    empty: {
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[8],
        gap: tokens.spacing[3],
    },

    emptyIcon: {
        width: tokens.size.touch,
        height: tokens.size.touch,
        borderRadius: tokens.radius.full,
        alignItems: "center",
        justifyContent: "center",
    },

    errorCard: {
        marginHorizontal: tokens.spacing[4],
        padding: tokens.spacing[4],
        gap: tokens.spacing[2],
        backgroundColor: tokens.colors.white,
        borderRadius: tokens.radius.lg,
    },

    centerText: {
        textAlign: "center",
    },

    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: tokens.spacing[3],
    },
});