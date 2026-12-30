import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, Package, TriangleAlert, PackageX, Wallet, ShoppingCart, PackagePlus, ArrowLeftRight } from "lucide-react-native";
import { tokens } from "../../theme/tokens";
import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";

import SummaryCard from "../../features/dashboard/components/SummaryCard";
import SalesSummary from "../../features/dashboard/components/SalesSummary";
import RecentMovements from "../../features/dashboard/components/RecentMovements";

import { useBusiness } from "../../features/business/hooks/useBusiness";
import SyncStatus from "../../components/shared/SyncStatus";
import { useDashboard } from "../../features/dashboard/hooks/useDashboard";

export default function Home() {

    const router = useRouter();

    const { businessName } = useBusiness();

    const {
        dashboard,
        sales,
        inventory,
        alerts,
        recentMovements,
        isLoading,
        isRefreshing,
        error,
        refresh,
    } = useDashboard();

    const stats = inventory
        ? [
            [
                {
                    label: "Productos",
                    value: inventory.products,
                    icon: Package,
                    tone: "info",
                },
                {
                    label: "Stock bajo",
                    value: inventory.lowStock,
                    icon: TriangleAlert,
                    tone: "warning",
                },
            ],
            [
                {
                    label: "Agotados",
                    value: inventory.outOfStock,
                    icon: PackageX,
                    tone: "danger",
                },
                {
                    label: "Valor al costo",
                    value: inventory.totalValue,
                    icon: Wallet,
                    tone: "success",
                },
            ],
        ]
        : [];

    const shortcuts = [
        {
            label: "Nueva venta",
            icon: ShoppingCart,
            primary: true,
            route: "/(stack)/sales/new",
        },
        {
            label: "Nuevo producto",
            icon: PackagePlus,
            route: "/(stack)/product/new",
        },
        {
            label: "Nuevo movimiento",
            icon: ArrowLeftRight,
            route: "/(stack)/movements/new",
        },
    ];

    return (
        <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.container}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={refresh}
                    colors={[tokens.colors.primary]}
                    tintColor={tokens.colors.primary}
                />
            }
        >


            {/* ENCABEZADO */}

            <View style={styles.header}>

                <View style={styles.greeting}>
                    <Text size="sm" style={styles.secondary}>Bienvenido,</Text>
                    <Text size="3xl" weight="bold">{businessName || dashboard?.business?.display_name || "Mi negocio"}</Text>
                    <Text size="sm" style={styles.secondary}>Aquí tienes el resumen de tu negocio hoy.</Text>
                </View>

                <Button
                    variant="ghostSecondary"
                    icon={Bell}
                    iconOnly
                    accessibilityLabel="Notificaciones"
                    onPress={() => router.push("/(stack)/notifications")}
                />

            </View>

            {/* ESTADO DE CARGA */}

            {isLoading && (
                <View style={styles.center}>

                    <ActivityIndicator
                        color={tokens.colors.primary}
                    />

                    <Text
                        size="sm"
                        style={styles.secondary}
                    >
                        Cargando información de tu negocio...
                    </Text>

                </View>
            )}

            {/* ESTADO DE ERROR */}

            {!isLoading && error && (
                <View style={styles.section}>

                    <View style={styles.alertCard}>

                        <TriangleAlert
                            size={tokens.iconSize.lg}
                            color={tokens.colors.warningHover}
                        />

                        <View style={styles.alertContent}>
                            <Text weight="medium">
                                No se pudo actualizar el resumen
                            </Text>

                            <Text
                                size="sm"
                                style={styles.secondary}
                            >
                                {error}
                            </Text>
                        </View>

                    </View>

                    <Button
                        variant="ghostSecondary"
                        fullWidth
                        onPress={refresh}
                    >
                        Reintentar
                    </Button>

                </View>
            )}

            {/* DASHBOARD */}

            {!isLoading && dashboard && (

                <>

                    <SyncStatus />

                    {/* RESUMEN DE VENTAS */}

                    <View style={styles.section}>

                        <SalesSummary
                            total={sales.total}
                            count={sales.count}
                            average={sales.average}
                            onViewAll={() => router.push("/(stack)/sales")}
                        />

                    </View>

                    {/* ACCESOS RÁPIDOS */}

                    <View style={styles.section}>

                        <Text size="lg" weight="semibold">
                            Acciones rápidas
                        </Text>

                        <View style={styles.shortcutsRow}>

                            {shortcuts.map((item) => {

                                const Icon = item.icon;

                                return (
                                    <Pressable
                                        key={item.route}
                                        accessibilityRole="button"
                                        accessibilityLabel={item.label}
                                        style={({ pressed }) => [
                                            styles.shortcutCard,
                                            item.primary && styles.primaryShortcut,
                                            pressed && styles.pressed,
                                        ]}
                                        onPress={() => router.push(item.route)}
                                    >

                                        <View style={[styles.shortcutIcon, item.primary && styles.primaryIcon]}>
                                            <Icon
                                                size={tokens.iconSize.xl}
                                                color={item.primary ? tokens.colors.onPrimary : tokens.colors.icon}
                                            />
                                        </View>

                                        <Text
                                            size="xs"
                                            weight="semibold"
                                            color={item.primary ? "onPrimary" : "text"}
                                            style={styles.centerText}
                                        >
                                            {item.label}
                                        </Text>

                                    </Pressable>
                                );
                            })}

                        </View>

                    </View>

                    {/* ESTADÍSTICAS DE INVENTARIO */}

                    <View style={styles.section}>

                        <View style={styles.sectionHeader}>

                            <Text size="lg" weight="semibold">
                                Inventario
                            </Text>

                            <Button
                                variant="link"
                                onPress={() => router.navigate("/(tabs)/reports")}
                            >
                                Ver reportes
                            </Button>

                        </View>

                        {stats.map((row, index) => (

                            <View
                                key={index}
                                style={styles.gridRow}
                            >

                                {row.map((item) => (

                                    <SummaryCard
                                        key={item.label}
                                        label={item.label}
                                        value={item.value}
                                        icon={item.icon}
                                        tone={item.tone}
                                    />

                                ))}

                            </View>

                        ))}

                    </View>

                    {/* ALERTAS IMPORTANTES */}

                    <View style={styles.section}>

                        <View style={styles.sectionHeader}>

                            <Text
                                size="lg"
                                weight="semibold"
                            >
                                Alertas importantes
                            </Text>

                            <Button
                                variant="link"
                                onPress={() => router.push("/(stack)/notifications")}
                            >
                                Ver todas
                            </Button>

                        </View>

                        {alerts.length === 0 ? (

                            <View style={styles.alertCard}>

                                <Bell
                                    size={tokens.iconSize.lg}
                                    color={tokens.colors.gray}
                                />

                                <Text
                                    size="sm"
                                    style={styles.secondary}
                                >
                                    No tienes alertas pendientes.
                                </Text>

                            </View>

                        ) : (

                            alerts.slice(0, 3).map((alert) => (

                                <Pressable
                                    key={alert.id}
                                    accessibilityRole="button"
                                    style={({ pressed }) => [styles.alertCard, pressed && styles.pressed]}
                                    onPress={() => router.push("/(stack)/notifications")}
                                >

                                    <TriangleAlert
                                        size={tokens.iconSize.lg}
                                        color={alert.kind === "out_of_stock" ? tokens.colors.danger : tokens.colors.warningHover}
                                    />

                                    <View style={styles.alertContent}>

                                        <Text weight="medium">
                                            {alert.title}
                                        </Text>

                                        <Text
                                            size="sm"
                                            style={styles.secondary}
                                        >
                                            {alert.description}
                                        </Text>

                                    </View>

                                </Pressable>

                            ))

                        )}

                    </View>

                    {/* MOVIMIENTOS RECIENTES */}

                    <View style={styles.section}>

                        <RecentMovements
                            movements={recentMovements}
                            timezone={
                                dashboard.business?.timezone ||
                                "America/Lima"
                            }
                            onViewAll={() => router.navigate("/(tabs)/movements")}
                        />

                    </View>

                </>

            )}

        </ScrollView>
    );
}

const styles = StyleSheet.create({

    screen: {
        flex: 1,
    },

    container: {
        paddingBottom: tokens.spacing[8],
        gap: tokens.spacing[6],
    },

    header: {
        flexDirection: "row",
        alignItems: "center",
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        backgroundColor: tokens.colors.surface,
    },

    greeting: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    secondary: {
        color: tokens.colors.textSecondary,
    },

    center: {
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[8],
        gap: tokens.spacing[3],
    },

    centerText: {
        textAlign: "center",
    },

    section: {
        gap: tokens.spacing[3],
        paddingHorizontal: tokens.spacing[4],
    },

    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },

    gridRow: {
        flexDirection: "row",
        gap: tokens.spacing[3],
    },

    shortcutsRow: {
        flexDirection: "row",
        gap: tokens.spacing[3],
    },

    shortcutCard: {
        flex: 1,
        minWidth: 0,
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[3],
        gap: tokens.spacing[2],
        backgroundColor: tokens.colors.surface,
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.hairline,
        borderColor: tokens.colors.border,
    },

    primaryShortcut: {
        backgroundColor: tokens.colors.primary,
        borderColor: tokens.colors.primary,
    },

    primaryIcon: {
        backgroundColor: "rgba(255,255,255,0.16)",
    },

    shortcutIcon: {
        padding: tokens.spacing[3],
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.colors.surfaceSecondary,
    },

    pressed: {
        opacity: 0.7,
    },

    alertCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
        padding: tokens.spacing[4],
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.surface,
    },

    alertContent: {
        flex: 1,
        gap: tokens.spacing[1],
    },

});
