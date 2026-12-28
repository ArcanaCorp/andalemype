import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft, ChevronDown, Search } from "lucide-react-native";

import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import Input from "../../../components/ui/Input";
import Button from "../../../components/ui/Button";
import ChipGroup from "../../../components/ui/ChipGroup";
import BottomSheet from "../../../components/ui/BottomSheet";
import { useToast } from "../../../components/ui/Toast";
import { tokens } from "../../../theme/tokens";
import { useBusiness } from "../../../features/business/hooks/useBusiness";
import { useDebouncedValue, useMovementPages } from "../../../features/movements/hooks/useMovements";
import { createMovement, prepareMovement, getMovementProducts, getMovementSuppliers } from "../../../features/movements/services/movements.service";

const types = [
    { label: "Entrada", value: "entry" },
    { label: "Salida", value: "exit" },
    { label: "Compra", value: "purchase" },
    { label: "Reposición", value: "restock" },
    { label: "Ajuste", value: "adjustment" },
    { label: "Corrección", value: "correction" },
];
const directions = [{ label: "Aumentar", value: "in" }, { label: "Disminuir", value: "out" }];

const labels = {
    entry: "Cantidad que ingresa", exit: "Cantidad que sale",
    purchase: "Cantidad comprada", restock: "Cantidad repuesta",
    adjustment: "Stock real contado", correction: "Cantidad a corregir",
};

export default function MovementNew() {
    const router = useRouter();
    const toast = useToast();
    const { businessId } = useBusiness();
    const [type, setType] = useState("entry");
    const [direction, setDirection] = useState("in");
    const [product, setProduct] = useState(null);
    const [supplier, setSupplier] = useState(null);
    const [quantity, setQuantity] = useState("");
    const [cost, setCost] = useState("");
    const [reason, setReason] = useState("");
    const [sheet, setSheet] = useState(null);
    const [search, setSearch] = useState("");
    const [busy, setBusy] = useState(false);
    const [uncertain, setUncertain] = useState(false);
    const lock = useRef(false);
    const pending = useRef(null);
    const currentBusiness = useRef(businessId);
    currentBusiness.current = businessId;

    useEffect(() => {
        setProduct(null); setSupplier(null); setQuantity(""); setCost(""); setReason("");
        setType("entry"); setDirection("in"); setSheet(null); setUncertain(false);
        pending.current = null;
    }, [businessId]);

    const query = useDebouncedValue(search);
    const requestProducts = useCallback((cursor) => getMovementProducts(businessId, { search: query, cursor }), [businessId, query]);
    const requestSuppliers = useCallback((cursor) => getMovementSuppliers(businessId, { cursor }), [businessId]);
    const products = useMovementPages({ enabled: Boolean(businessId && sheet === "product"), scope: JSON.stringify([businessId, "product", query]), requestPage: requestProducts });
    const suppliers = useMovementPages({ enabled: Boolean(businessId && sheet === "supplier"), scope: JSON.stringify([businessId, "supplier"]), requestPage: requestSuppliers });

    const disabled = busy || uncertain;
    const stock = Number(product?.stock ?? 0);
    const parsedQuantity = /^\d+(?:[.,]\d{1,3})?$/.test(quantity.trim()) ? Number(quantity.replace(",", ".")) : NaN;
    const out = type === "exit" || (type === "correction" && direction === "out");
    const preview = product && Number.isFinite(parsedQuantity)
        ? Math.round((type === "adjustment" ? parsedQuantity : stock + (out ? -parsedQuantity : parsedQuantity)) * 1000) / 1000
        : null;

    const selectType = (value) => {
        if (disabled) return;
        setType(value); setQuantity(""); setDirection("in");
        if (value !== "purchase") { setSupplier(null); setCost(""); }
    };

    const openProduct = () => {
        setSearch(""); setSheet("product");
    };

    const chooseProduct = (item) => {
        if (!item.track_inventory || !item.is_active) {
            toast.warning("El producto no controla inventario.");
            return;
        }
        setProduct(item);
        setQuantity("");
        setCost(item.cost_minor == null ? "" : (Number(item.cost_minor) / 100).toFixed(2));
        setSheet(null);
    };

    const handleSave = async () => {
        if (!businessId || lock.current) return;
        const targetBusiness = businessId;
        lock.current = true;
        setBusy(true);
        try {
            if (!pending.current) {
                pending.current = { businessId, payload: prepareMovement({ product, type, quantity, direction, reason, supplier, cost }) };
            }
            const request = pending.current;
            if (request.businessId !== targetBusiness) throw new Error("El negocio cambió.");
            const data = await createMovement(targetBusiness, request.payload);
            if (currentBusiness.current !== targetBusiness) return;
            pending.current = null;
            setUncertain(false);
            toast.success("Movimiento registrado. Stock: " + Number(data.stock_after));
            router.back();
        } catch (error) {
            if (currentBusiness.current !== targetBusiness) return;
            if (pending.current && !error.definitive) {
                setUncertain(true);
                toast.warning("No se pudo confirmar el movimiento. Reintenta la misma operación sin duplicarla.");
            } else {
                pending.current = null;
                setUncertain(false);
                if (["version_conflict","insufficient_stock","product_unavailable"].includes(error.code)) {
                    setProduct(null);
                }
                toast.warning(error.message);
            }
        } finally { lock.current = false; setBusy(false); }
    };

    const choices = sheet === "supplier" ? suppliers : products;
    const selectItem = ({ item }) => (
        <Pressable
            accessibilityRole="button"
            disabled={sheet === "product" && !item.track_inventory}
            style={[styles.option, sheet === "product" && !item.track_inventory && styles.muted]}
            onPress={() => sheet === "product" ? chooseProduct(item) : (setSupplier(item), setSheet(null))}
        >
            <Text weight="medium">{item.name}</Text>
            {sheet === "product" && <Text size="sm" color="textSecondary">
                {item.sku || "Sin SKU"} · {item.track_inventory ? "Stock: " + Number(item.stock) + " " + item.unit : "Sin control de inventario"}
            </Text>}
        </Pressable>
    );

    return (
        <Screen>
            <View style={styles.header}>
                <Button variant="ghostSecondary" icon={ArrowLeft} iconOnly size="sm" disabled={busy} accessibilityLabel="Regresar" onPress={() => router.back()} />
                <Text size="3xl" weight="bold">Nuevo movimiento</Text>
            </View>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <View style={styles.field}>
                    <Text weight="semibold">Tipo de movimiento</Text>
                    <ChipGroup options={types} value={type} onChange={selectType} />
                </View>
                <View style={styles.field}>
                    <Text weight="semibold">Producto *</Text>
                    <Pressable accessibilityRole="button" disabled={disabled} style={styles.selector} onPress={openProduct}>
                        <View style={styles.flex}><Text>{product?.name || "Seleccionar producto"}</Text>
                            {product?.sku && <Text size="xs" color="textSecondary">{product.sku}</Text>}
                        </View>
                        <ChevronDown size={tokens.iconSize.lg} color={tokens.colors.gray} />
                    </Pressable>
                    {product && <Text size="sm" color="textSecondary">Stock actual: {stock} {product.unit}</Text>}
                </View>
                {type === "correction" && <View style={styles.field}>
                    <Text weight="semibold">Dirección de la corrección</Text>
                    <ChipGroup options={directions} value={direction} onChange={(v) => !disabled && setDirection(v)} />
                </View>}
                <View style={styles.field}>
                    <Text weight="semibold">{labels[type]} *</Text>
                    <Input placeholder="0" value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" editable={!disabled} />
                </View>
                {type === "purchase" && <>
                    <View style={styles.field}>
                        <Text weight="semibold">Proveedor (opcional)</Text>
                        <Pressable accessibilityRole="button" disabled={disabled} style={styles.selector} onPress={() => setSheet("supplier")}>
                            <View style={styles.flex}><Text>{supplier?.name || "Seleccionar proveedor"}</Text></View>
                            <ChevronDown size={tokens.iconSize.lg} color={tokens.colors.gray} />
                        </Pressable>
                        {supplier && <Button variant="link" disabled={disabled} onPress={() => setSupplier(null)}>Quitar proveedor</Button>}
                    </View>
                    <View style={styles.field}>
                        <Text weight="semibold">Costo unitario (S/, opcional)</Text>
                        <Input placeholder="0.00" value={cost} onChangeText={setCost} keyboardType="decimal-pad" editable={!disabled} />
                    </View>
                </>}
                <View style={styles.field}>
                    <Text weight="semibold">Motivo {["adjustment","correction"].includes(type) ? "*" : "(opcional)"}</Text>
                    <Input placeholder="Describe el motivo del movimiento" value={reason} onChangeText={setReason} maxLength={1000} editable={!disabled} />
                </View>
                {preview !== null && <View style={styles.summary}>
                    <Text color="textSecondary" size="sm">Stock resultante estimado</Text>
                    <Text weight="bold" size="2xl">{preview} {product.unit}</Text>
                    {preview < 0 && <Text color="textSecondary">Stock insuficiente.</Text>}
                </View>}
                {uncertain && <Text color="textSecondary">La respuesta no se confirmó. Conserva esta pantalla y reintenta el mismo movimiento antes de crear otro.</Text>}
            </ScrollView>
            <View style={styles.footer}>
                <Button fullWidth disabled={busy || !businessId || (!uncertain && (!product || !quantity.trim()))} onPress={handleSave}>
                    {busy ? "Registrando..." : uncertain ? "Reintentar movimiento" : "Registrar movimiento"}
                </Button>
            </View>
            <BottomSheet visible={Boolean(sheet)} onClose={() => setSheet(null)}
                title={sheet === "supplier" ? "Seleccionar proveedor" : "Seleccionar producto"}>
                <View style={styles.picker}>
                    {sheet === "product" && <Input icon={Search} placeholder="Buscar producto o SKU" value={search} onChangeText={setSearch} maxLength={200} />}
                    <FlatList
                        data={choices.rows}
                        keyExtractor={(item) => item.id}
                        renderItem={selectItem}
                        keyboardShouldPersistTaps="handled"
                        onEndReached={choices.loadMore}
                        onEndReachedThreshold={0.5}
                        ListEmptyComponent={choices.loading ? <ActivityIndicator color={tokens.colors.primary} /> : <Text color="textSecondary">No hay resultados.</Text>}
                        ListFooterComponent={
                            <View style={styles.field}>
                                {choices.error && <Text color="textSecondary">{choices.error}</Text>}
                                {choices.error && <Button variant="link" onPress={() => choices.refresh()}>Reintentar</Button>}
                                {choices.loadingMore && <ActivityIndicator color={tokens.colors.primary} />}
                                {choices.hasMore && !choices.loadingMore && <Button variant="link" onPress={choices.loadMore}>Cargar más</Button>}
                            </View>
                        }
                    />
                </View>
            </BottomSheet>
        </Screen>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", gap: tokens.spacing[3], padding: tokens.spacing[4], backgroundColor: tokens.colors.white },
    content: { gap: tokens.spacing[5], padding: tokens.spacing[4], paddingBottom: tokens.spacing[6] },
    field: { gap: tokens.spacing[2] },
    selector: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.spacing[2], borderWidth: tokens.borderWidth.thin, borderColor: tokens.colors.border, borderRadius: tokens.radius.md, padding: tokens.spacing[3] },
    flex: { flex: 1, gap: tokens.spacing[1] },
    summary: { backgroundColor: tokens.colors.surfaceSecondary, borderRadius: tokens.radius.lg, padding: tokens.spacing[4], gap: tokens.spacing[2] },
    footer: { padding: tokens.spacing[4], borderTopWidth: tokens.borderWidth.hairline, borderTopColor: tokens.colors.border, backgroundColor: tokens.colors.surface },
    picker: { gap: tokens.spacing[3], padding: tokens.spacing[2], flexShrink: 1 },
    option: { paddingVertical: tokens.spacing[3], gap: tokens.spacing[1], borderBottomWidth: tokens.borderWidth.hairline, borderBottomColor: tokens.colors.border },
    muted: { opacity: 0.5 },
});
