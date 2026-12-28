import {
    ActivityIndicator,
    FlatList,
    Pressable,
    StyleSheet,
    View,
} from "react-native";

import { useRouter } from "expo-router";

import {
    Search,
    Plus,
    ReceiptText,
    ChevronRight,
    ShoppingCart,
} from "lucide-react-native";

import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import ChipGroup from "../../../components/ui/ChipGroup";

import { tokens } from "../../../theme/tokens";

import { useBusiness } from "../../../features/business/hooks/useBusiness";

import { useSales } from "../../../features/sales/hooks/useSales";

import {
    SALES_PERIODS,
    SALES_STATUS,
    formatSaleMoney,
    formatSaleDate,
} from "../../../features/sales/services/sales.service";

function SaleCard({
    sale,
    timezone,
    onPress,
}) {
    const voided =
        sale.status === "voided";

    return (
        <Pressable
            accessibilityRole="button"
            onPress={() => onPress(sale)}
            style={({ pressed }) => [
                styles.saleCard,
                pressed && styles.pressed,
            ]}
        >
            <View style={styles.saleIcon}>
                <ReceiptText
                    size={tokens.iconSize.xl}
                    color={
                        voided
                            ? tokens.colors.gray
                            : tokens.colors.primary
                    }
                />
            </View>

            <View style={styles.saleContent}>
                <Text weight="semibold">
                    Venta #{sale.sale_number}
                </Text>

                <Text
                    size="sm"
                    color="textSecondary"
                    numberOfLines={1}
                >
                    {sale.customer_snapshot?.name ||
                        "Venta sin cliente"}
                </Text>

                <Text
                    size="xs"
                    color="textSecondary"
                >
                    {formatSaleDate(
                        sale.occurred_at,
                        timezone
                    )}
                </Text>
            </View>

            <View style={styles.saleRight}>
                <Text weight="bold">
                    {formatSaleMoney(
                        sale.total_minor,
                        sale.currency_code
                    )}
                </Text>

                <Text
                    size="xs"
                    style={
                        voided
                            ? styles.voidedText
                            : styles.completedText
                    }
                >
                    {voided
                        ? "Anulada"
                        : "Completada"}
                </Text>
            </View>

            <ChevronRight
                size={tokens.iconSize.md}
                color={tokens.colors.gray}
            />
        </Pressable>
    );
}

function SalesContent({
    businessId,
    timezone,
}) {
    const router = useRouter();

    const {
        sales,
        summary,

        period,
        setPeriod,

        status,
        setStatus,

        search,
        setSearch,

        paymentMethodId,
        setPaymentMethodId,

        paymentOptions,
        paymentMethodsError,

        loading,
        loadingMore,
        hasMore,

        error,
        loadMoreError,

        refresh,
        loadMore,
        resetFilters,
    } = useSales(
        businessId,
        timezone
    );

    const handleSaleDetail = (sale) => {
        router.push({
            pathname: "/(stack)/sales/[id]",
            params: {
                id: sale.id,
            },
        });
    };

    const renderHeader = () => (
        <View style={styles.listHeader}>
            {/* ENCABEZADO */}
            <View style={styles.header}>
                <View style={styles.headerRow}>
                    <Text size="3xl" weight="bold">
                        Ventas
                    </Text>

                    <Button
                        size="sm"
                        icon={Plus}
                        onPress={() =>
                            router.push(
                                "/(stack)/sales/new"
                            )
                        }
                    >
                        Nueva venta
                    </Button>
                </View>

                <ChipGroup
                    options={SALES_PERIODS}
                    value={period}
                    onChange={setPeriod}
                />
            </View>

            {/* RESUMEN DE VENTAS */}
            <View style={styles.section}>
                <View style={styles.summaryCard}>
                    <Text
                        size="sm"
                        style={styles.summarySecondary}
                    >
                        Total vendido
                    </Text>

                    <Text
                        size="4xl"
                        weight="bold"
                        style={styles.summaryText}
                    >
                        {formatSaleMoney(
                            summary?.totalMinor
                        )}
                    </Text>

                    <View style={styles.summaryDivider} />

                    <View style={styles.summaryRow}>
                        <View style={styles.summaryItem}>
                            <Text
                                size="sm"
                                style={styles.summarySecondary}
                            >
                                Ventas completadas
                            </Text>

                            <Text
                                size="xl"
                                weight="bold"
                                style={styles.summaryText}
                            >
                                {summary?.completedCount ?? "—"}
                            </Text>
                        </View>

                        <View style={styles.summaryItem}>
                            <Text
                                size="sm"
                                style={styles.summarySecondary}
                            >
                                Promedio por venta
                            </Text>

                            <Text
                                size="xl"
                                weight="bold"
                                style={styles.summaryText}
                            >
                                {formatSaleMoney(
                                    summary?.averageMinor
                                )}
                            </Text>
                        </View>
                    </View>
                </View>
            </View>

            {/* BUSCADOR */}
            <View style={styles.section}>
                <Input
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Buscar cliente, DNI, RUC o N.º de venta"
                    icon={Search}
                    maxLength={100}
                    autoCorrect={false}
                />
            </View>

            {/* ESTADO */}
            <View style={styles.section}>
                <ChipGroup
                    options={SALES_STATUS}
                    value={status}
                    onChange={setStatus}
                />
            </View>

            {/* MÉTODOS DE PAGO */}
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Text
                        size="sm"
                        weight="medium"
                    >
                        Método de pago
                    </Text>

                    <Button
                        variant="link"
                        size="sm"
                        onPress={resetFilters}
                    >
                        Limpiar filtros
                    </Button>
                </View>

                <ChipGroup
                    options={paymentOptions}
                    value={paymentMethodId}
                    onChange={setPaymentMethodId}
                />

                {paymentMethodsError && (
                    <Text
                        color="textSecondary"
                        size="xs"
                    >
                        No se pudieron cargar todos los
                        métodos de pago.
                    </Text>
                )}
            </View>

            {/* HISTORIAL */}
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Text size="lg" weight="semibold">
                        Historial de ventas
                    </Text>

                    <Text
                        size="sm"
                        color="textSecondary"
                    >
                        {loading
                            ? "Cargando..."
                            : summary
                                ? `${summary.count} resultados`
                                : "—"}
                    </Text>
                </View>
            </View>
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
                        Cargando ventas...
                    </Text>
                </View>
            );
        }

        if (error) {
            return (
                <View style={styles.empty}>
                    <Text weight="semibold">
                        No se pudieron cargar las ventas
                    </Text>

                    <Text
                        color="textSecondary"
                        size="sm"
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
                <ShoppingCart
                    size={tokens.iconSize.xl}
                    color={tokens.colors.gray}
                />

                <Text
                    size="lg"
                    weight="semibold"
                >
                    No se encontraron ventas
                </Text>

                <Text
                    size="sm"
                    color="textSecondary"
                    style={styles.centerText}
                >
                    No hay ventas que coincidan
                    con los filtros seleccionados.
                </Text>

                <Button
                    variant="link"
                    onPress={resetFilters}
                >
                    Limpiar filtros
                </Button>
            </View>
        );
    };

    const renderFooter = () => {
        if (loading) return null;

        if (loadingMore) {
            return (
                <View style={styles.footer}>
                    <ActivityIndicator
                        color={tokens.colors.primary}
                    />

                    <Text
                        size="sm"
                        color="textSecondary"
                    >
                        Cargando más ventas...
                    </Text>
                </View>
            );
        }

        if (hasMore) {
            return (
                <View style={styles.footer}>
                    {loadMoreError && (
                        <Text
                            size="sm"
                            color="textSecondary"
                        >
                            {loadMoreError}
                        </Text>
                    )}

                    <Button
                        fullWidth
                        variant="outline"
                        onPress={loadMore}
                    >
                        {loadMoreError
                            ? "Reintentar"
                            : "Cargar más ventas"}
                    </Button>
                </View>
            );
        }

        return null;
    };

    return (
        <Screen>
            <FlatList
                style={styles.screen}
                contentContainerStyle={styles.container}
                data={sales}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={renderHeader}
                ListEmptyComponent={renderEmpty}
                ListFooterComponent={renderFooter}
                refreshing={loading}
                onRefresh={refresh}
                keyboardShouldPersistTaps="handled"
                ItemSeparatorComponent={() => (
                    <View style={styles.separator} />
                )}
                renderItem={({ item }) => (
                    <View style={styles.listItem}>
                        <SaleCard
                            sale={item}
                            timezone={timezone}
                            onPress={handleSaleDetail}
                        />
                    </View>
                )}
            />
        </Screen>
    );
}

export default function Sales() {
    const {
        businessId,
        business,
    } = useBusiness();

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
        <SalesContent
            key={businessId}
            businessId={businessId}
            timezone={
                business?.timezone ||
                "America/Lima"
            }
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
        padding: tokens.spacing[4],
        gap: tokens.spacing[4],
        backgroundColor: tokens.colors.white,
    },

    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing[3],
    },

    section: {
        paddingHorizontal: tokens.spacing[4],
        gap: tokens.spacing[2],
    },

    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing[2],
    },

    summaryCard: {
        padding: tokens.spacing[5],
        gap: tokens.spacing[3],
        backgroundColor: tokens.colors.black,
        borderRadius: tokens.radius.lg,
    },

    summaryText: {
        color: tokens.colors.white,
    },

    summarySecondary: {
        color: tokens.colors.white,
        opacity: 0.7,
    },

    summaryDivider: {
        height: tokens.borderWidth.hairline,
        backgroundColor: tokens.colors.white,
        opacity: 0.2,
    },

    summaryRow: {
        flexDirection: "row",
        gap: tokens.spacing[4],
    },

    summaryItem: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    listItem: {
        paddingHorizontal: tokens.spacing[4],
    },

    saleCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
        padding: tokens.spacing[3],
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.white,
    },

    saleIcon: {
        width: tokens.size.touch,
        height: tokens.size.touch,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: tokens.radius.lg,
    },

    saleContent: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    saleRight: {
        alignItems: "flex-end",
        gap: tokens.spacing[1],
    },

    completedText: {
        color: tokens.colors.gray,
    },

    voidedText: {
        color: tokens.colors.primary,
    },

    pressed: {
        opacity: 0.8,
    },

    separator: {
        height: tokens.spacing[3],
    },

    empty: {
        padding: tokens.spacing[6],
        gap: tokens.spacing[3],
        alignItems: "center",
        justifyContent: "center",
    },

    footer: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        alignItems: "center",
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