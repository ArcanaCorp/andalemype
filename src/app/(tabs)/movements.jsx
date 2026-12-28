import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Plus, Search } from "lucide-react-native";

import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import ChipGroup from "../../components/ui/ChipGroup";
import BottomSheet from "../../components/ui/BottomSheet";
import { tokens } from "../../theme/tokens";
import { useMovements } from "../../features/movements/hooks/useMovements";
import { movementTypes } from "../../features/movements/services/movements.service";
import { formatMoney } from "../../features/products/services/products.service";

const filters = [
    { label: "Todos", value: "all" },
    { label: "Entradas", value: "in" },
    { label: "Salidas", value: "out" },
    { label: "Compras", value: "purchase" },
    { label: "Reposición", value: "restock" },
    { label: "Ventas", value: "sale" },
    { label: "Ajustes", value: "adjustment" },
    { label: "Correcciones", value: "correction" },
];

const dateLabel = (value) => new Date(value).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" });
const quantityLabel = (value) => (Number(value) > 0 ? "+" : "") + Number(value).toLocaleString("es-PE", { maximumFractionDigits: 3 });

export default function Movements() {
    const router = useRouter();
    const [filter, setFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState(null);
    const { movements, isLoading, isRefreshing, isLoadingMore, error, refresh, loadMore } = useMovements({ search, filter });
    const refreshRef = useRef(refresh);
    refreshRef.current = refresh;
    const focusedOnce = useRef(false);

    useFocusEffect(useCallback(() => {
        if (focusedOnce.current) refreshRef.current();
        focusedOnce.current = true;
        return () => setSelected(null);
    }, []));

    const renderItem = ({ item }) => {
        const incoming = Number(item.quantity_delta) > 0;
        const Icon = incoming ? ArrowDownLeft : ArrowUpRight;
        return (
            <Pressable style={styles.card} onPress={() => setSelected(item)} accessibilityRole="button">
                <View style={styles.icon}><Icon size={tokens.iconSize.lg} color={tokens.colors.primary} /></View>
                <View style={styles.info}>
                    <Text weight="semibold">{item.product_name}</Text>
                    <Text size="xs" color="textSecondary">{movementTypes[item.movement_type] || item.movement_type} · {item.product_sku || "Sin SKU"}</Text>
                    <Text size="xs" color="textSecondary">{dateLabel(item.occurred_at)}</Text>
                </View>
                <View style={styles.amount}>
                    <Text weight="bold">{quantityLabel(item.quantity_delta)}</Text>
                    <Text size="xs" color="textSecondary">Stock: {Number(item.stock_after)}</Text>
                </View>
            </Pressable>
        );
    };

    const field = (label, value) => (
        <View style={styles.detailRow}><Text size="sm" color="textSecondary">{label}</Text><Text weight="medium">{value}</Text></View>
    );

    return (
        <View style={styles.screen}>
            <FlatList
                data={movements}
                keyExtractor={(item) => item.id}
                renderItem={renderItem}
                contentContainerStyle={styles.container}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                onEndReached={loadMore}
                onEndReachedThreshold={0.4}
                refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => refresh()} tintColor={tokens.colors.primary} colors={[tokens.colors.primary]} />}
                ListHeaderComponent={
                    <View style={styles.header}>
                        <Text size="3xl" weight="bold">Movimientos</Text>
                        <Input placeholder="Buscar por nombre, SKU o categoría" icon={Search} value={search} onChangeText={setSearch} maxLength={200} />
                        <ChipGroup options={filters} value={filter} onChange={setFilter} />
                        {error && <><Text color="textSecondary">{error}</Text><Button variant="link" onPress={() => refresh()}>Reintentar</Button></>}
                    </View>
                }
                ListEmptyComponent={isLoading ? <ActivityIndicator color={tokens.colors.primary} /> : (
                    <View style={styles.empty}>
                        <ArrowLeftRight size={tokens.iconSize.xl} color={tokens.colors.gray} />
                        <Text weight="semibold">{error ? "No se pudo cargar el historial" : "No hay movimientos"}</Text>
                        <Text size="sm" color="textSecondary">Registra una operación o cambia los filtros.</Text>
                    </View>
                )}
                ListFooterComponent={isLoadingMore ? <ActivityIndicator color={tokens.colors.primary} /> : null}
            />
            <Button style={styles.floating} icon={Plus} iconOnly size="lg" accessibilityLabel="Nuevo movimiento" onPress={() => router.push("/(stack)/movements/new")} />
            <BottomSheet visible={Boolean(selected)} onClose={() => setSelected(null)} title="Detalle del movimiento">
                {selected && <ScrollView contentContainerStyle={styles.detail}>
                    <Text size="xl" weight="bold">{selected.product_name}</Text>
                    {field("Tipo", movementTypes[selected.movement_type] || selected.movement_type)}
                    {field("Cantidad", quantityLabel(selected.quantity_delta) + " " + selected.product_unit)}
                    {field("Stock anterior", String(Math.round((Number(selected.stock_after) - Number(selected.quantity_delta)) * 1000) / 1000))}
                    {field("Stock resultante", String(Number(selected.stock_after)))}
                    {field("Fecha", dateLabel(selected.occurred_at))}
                    {selected.supplier_name && field("Proveedor", selected.supplier_name)}
                    {selected.unit_cost_minor != null && field("Costo unitario", formatMoney(selected.unit_cost_minor))}
                    {selected.reason && field("Motivo", selected.reason)}
                </ScrollView>}
            </BottomSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    container: { paddingBottom: tokens.spacing[8] + tokens.size.touch, gap: tokens.spacing[3] },
    header: { gap: tokens.spacing[4], padding: tokens.spacing[4], backgroundColor: tokens.colors.white },
    card: { flexDirection: "row", alignItems: "center", gap: tokens.spacing[3], padding: tokens.spacing[4], marginHorizontal: tokens.spacing[4], borderRadius: tokens.radius.lg, borderColor: tokens.colors.border, borderWidth: tokens.borderWidth.hairline, backgroundColor: tokens.colors.surface },
    icon: { padding: tokens.spacing[3], borderRadius: tokens.radius.md, backgroundColor: tokens.colors.surfaceSecondary },
    info: { flex: 1, gap: tokens.spacing[1] },
    amount: { alignItems: "flex-end", gap: tokens.spacing[1] },
    empty: { alignItems: "center", gap: tokens.spacing[3], padding: tokens.spacing[6] },
    floating: { position: "absolute", bottom: tokens.spacing[5], right: tokens.spacing[5] },
    detail: { gap: tokens.spacing[3], padding: tokens.spacing[4] },
    detailRow: { flexDirection: "row", justifyContent: "space-between", gap: tokens.spacing[3], flexWrap: "wrap" },
});
