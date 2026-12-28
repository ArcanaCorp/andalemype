import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Pencil, Trash2, ChevronDown } from "lucide-react-native";
import * as Crypto from "expo-crypto";

import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Switch from "../../../components/ui/Switch";
import BottomSheetSelect from "../../../components/ui/BottomSheetSelect";
import { useToast } from "../../../components/ui/Toast";
import { tokens } from "../../../theme/tokens";

import { useBusiness } from "../../../features/business/hooks/useBusiness";
import ProductImage from "../../../features/products/components/ProductImage";
import { getProduct, saveProduct, archiveProduct } from "../../../features/products/services/products-detail.service";
import { getProductOptions } from "../../../features/products/services/product-options.service";
import { formatMoney } from "../../../features/products/services/products.service";

const toForm = (p) => ({
    name: p.name ?? "", sku: p.sku ?? "", barcode: p.barcode ?? "",
    description: p.description ?? "", price: (Number(p.price_minor) / 100).toFixed(2),
    cost: (Number(p.cost_minor) / 100).toFixed(2),
    minimum: p.minimum_stock == null ? "" : String(Number(p.minimum_stock)),
    categoryId: p.category_id ?? null, unitId: p.unit_id ?? null,
    active: Boolean(p.is_active),
});

const money = (value, label) => {
    const text = String(value).trim().replace(",", ".");
    if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error(label + " inválido.");
    const cents = Math.round(Number(text) * 100);
    if (!Number.isSafeInteger(cents)) throw new Error(label + " fuera de rango.");
    return cents;
};

const minimum = (value) => {
    if (!String(value).trim()) return null;
    const text = String(value).trim().replace(",", ".");
    if (!/^\d+(\.\d{1,3})?$/.test(text) || !Number.isFinite(Number(text))) {
        throw new Error("Stock mínimo inválido.");
    }
    return Number(text);
};

export default function ProductDetail() {
    const params = useLocalSearchParams();
    const id = typeof params.id === "string" ? params.id : null;
    const router = useRouter();
    const toast = useToast();
    const { businessId } = useBusiness();
    const scope = businessId + ":" + id;
    const currentScope = useRef(scope);
    currentScope.current = scope;
    const [state, setState] = useState({ scope: null, product: null, error: null, loading: true });
    const [options, setOptions] = useState(null);
    const [form, setForm] = useState(null);
    const [editing, setEditing] = useState(false);
    const [sheet, setSheet] = useState(null);
    const [busy, setBusy] = useState(false);
    const [revision, setRevision] = useState(0);
    const lock = useRef(false);
    const operation = useRef(null);

    const product = state.scope === scope ? state.product : null;

    useEffect(() => {
        let active = true;
        setState({ scope, product: null, error: null, loading: true });
        setEditing(false);
        setForm(null);
        setOptions(null);
        setSheet(null);
        operation.current = null;
        if (!businessId || !id) {
            setState({ scope, product: null, error: "No se encontró el negocio o producto.", loading: false });
            return;
        }
        getProduct(businessId, id).then((data) => {
            if (active) setState({ scope, product: data, error: null, loading: false });
        }).catch((e) => {
            if (active) setState({ scope, product: null, error: e.message, loading: false });
        });
        return () => { active = false; };
    }, [scope, revision]);

    const update = (field, value) => setForm((previous) => ({ ...previous, [field]: value }));

    const beginEdit = async () => {
        if (!product || lock.current) return;
        lock.current = true;
        setBusy(true);
        try {
            const data = await getProductOptions(businessId);
            if (currentScope.current !== scope) return;
            setOptions(data);
            setForm(toForm(product));
            setEditing(true);
        } catch (e) {
            if (currentScope.current === scope) toast.warning(e.message);
        } finally { lock.current = false; setBusy(false); }
    };

    const run = async (action, data) => {
        if (!product || lock.current) return;
        lock.current = true;
        setBusy(true);
        try {
            const fingerprint = JSON.stringify([scope, product.version, action, data]);
            if (operation.current?.fingerprint !== fingerprint) {
                operation.current = { fingerprint, mutationId: Crypto.randomUUID() };
            }
            const mutationId = operation.current.mutationId;
            if (action === "archive") await archiveProduct(businessId, product, mutationId);
            else await saveProduct(businessId, product, data, mutationId);
            if (currentScope.current !== scope) return;
            operation.current = null;
            toast.success(action === "archive" ? "Producto eliminado." : "Producto actualizado.");
            if (action === "archive") router.back();
            else {
                setEditing(false);
                setRevision((v) => v + 1);
            }
        } catch (e) {
            if (currentScope.current === scope) toast.warning(e.message);
        } finally { lock.current = false; setBusy(false); }
    };

    const handleSave = () => {
        try {
            if (!form.name.trim() || form.name.trim().length > 200) throw new Error("Ingresa un nombre válido.");
            if (form.sku.trim().length > 100 || form.barcode.trim().length > 100) {
                throw new Error("SKU o código de barras demasiado largo.");
            }
            const data = {
                name: form.name.trim(),
                sku: form.sku.trim() || null,
                barcode: form.barcode.trim() || null,
                description: form.description.trim() || null,
                price_minor: money(form.price, "Precio de venta"),
                cost_minor: money(form.cost, "Precio de compra"),
                category_id: form.categoryId,
                is_active: form.active,
            };
            if (product.track_inventory) data.minimum_stock = minimum(form.minimum);
            if (form.unitId !== product.unit_id) {
                const unit = options.units.find((item) => item.id === form.unitId);
                if (!unit) throw new Error("Selecciona una unidad válida.");
                data.unit_id = unit.id;
                data.unit = unit.name;
            }
            run("save", data);
        } catch (e) { toast.warning(e.message); }
    };

    const handleDelete = () => {
        if (Number(product.stock) !== 0) {
            Alert.alert("Producto con existencias",
                "No puedes eliminarlo mientras tenga stock. Puedes desactivarlo o ajustar el inventario mediante un movimiento.",
                [{ text: "Cancelar", style: "cancel" }, { text: "Desactivar", onPress: () => run("save", { is_active: false }) }]);
            return;
        }
        Alert.alert("Eliminar producto", "Se ocultará del catálogo sin borrar el historial de ventas.",
            [{ text: "Cancelar", style: "cancel" }, { text: "Eliminar", style: "destructive", onPress: () => run("archive") }]);
    };

    const field = (label, name, props = {}) => (
        <View style={styles.field}>
            <Text weight="medium">{label}</Text>
            <Input value={form[name]} onChangeText={(value) => update(name, value)} editable={!busy} {...props} />
        </View>
    );

    const info = (label, value) => (
        <View style={styles.info}><Text color="textSecondary" size="sm">{label}</Text><Text weight="medium">{value}</Text></View>
    );

    const categoryName = options?.categories?.find((c) => c.id === form?.categoryId)?.name;
    const unitName = options?.units?.find((u) => u.id === form?.unitId)?.name;

    return (
        <Screen>
            <View style={styles.header}>
                <Button variant="ghostSecondary" size="sm" icon={ArrowLeft} iconOnly disabled={busy}
                    onPress={() => editing ? setEditing(false) : router.back()} accessibilityLabel="Regresar" />
                <Text size="2xl" weight="bold">{editing ? "Editar producto" : "Detalle del producto"}</Text>
            </View>
            {state.loading || state.scope !== scope ? (
                <View style={styles.center}><ActivityIndicator color={tokens.colors.primary} /></View>
            ) : !product ? (
                <View style={styles.center}><Text>{state.error}</Text>
                    <Button onPress={() => setRevision((v) => v + 1)}>Reintentar</Button></View>
            ) : (
                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                    <ProductImage businessId={businessId} image={product.images?.[0]} large />
                    {editing && form && options ? (
                        <>
                            {field("Nombre", "name")}
                            {field("SKU", "sku")}
                            {field("Código de barras", "barcode")}
                            {field("Descripción", "description")}
                            <View style={styles.row}>
                                <View style={styles.flex}><Text weight="medium">Categoría</Text>
                                    <Button variant="outline" icon={ChevronDown} disabled={busy} onPress={() => setSheet("category")}>{categoryName || "Sin categoría"}</Button></View>
                                <View style={styles.flex}><Text weight="medium">Unidad</Text>
                                    <Button variant="outline" icon={ChevronDown} disabled={busy} onPress={() => setSheet("unit")}>{unitName || product.unit}</Button></View>
                            </View>
                            {field("Precio de compra (S/)", "cost", { keyboardType: "decimal-pad" })}
                            {field("Precio de venta (S/)", "price", { keyboardType: "decimal-pad" })}
                            {product.track_inventory && field("Stock mínimo", "minimum", { keyboardType: "decimal-pad" })}
                            <View style={styles.row}><View style={styles.flex}><Text>Producto activo</Text></View>
                                <Switch value={form.active} onValueChange={() => !busy && update("active", !form.active)} disabled={busy} /></View>
                            <Text size="sm" color="textSecondary">Las existencias se modifican mediante movimientos de inventario.</Text>
                            <Button fullWidth disabled={busy} onPress={handleSave}>{busy ? "Guardando..." : "Guardar cambios"}</Button>
                            <Button variant="link" disabled={busy} onPress={() => setEditing(false)}>Cancelar</Button>
                        </>
                    ) : (
                        <>
                            <Text size="3xl" weight="bold">{product.name}</Text>
                            <Text size="2xl" weight="bold">{formatMoney(product.price_minor)}</Text>
                            {info("Estado", product.is_active ? "Activo" : "Inactivo")}
                            {info("SKU", product.sku || "Sin SKU")}
                            {info("Código de barras", product.barcode || "Sin código")}
                            {info("Categoría", product.category?.name || product.category_name || "Sin categoría")}
                            {info("Unidad de medida", product.unit)}
                            {info("Costo", formatMoney(product.cost_minor))}
                            {info("Stock", product.track_inventory ? String(Number(product.stock)) : "Sin control de inventario")}
                            {product.track_inventory && info("Stock mínimo", product.minimum_stock == null ? "No definido" : String(Number(product.minimum_stock)))}
                            {product.description && info("Descripción", product.description)}
                            <Button icon={Pencil} fullWidth disabled={busy} onPress={beginEdit}>Editar producto</Button>
                            <Button variant="outline" icon={Trash2} fullWidth disabled={busy} onPress={handleDelete}>Eliminar producto</Button>
                        </>
                    )}
                </ScrollView>
            )}
            <BottomSheetSelect visible={sheet === "category"} onClose={() => setSheet(null)}
                title="Categoría" searchable value={form?.categoryId ?? "none"}
                options={[{ label: "Sin categoría", value: "none" }, ...(options?.categories ?? []).map((c) => ({ label: c.name, value: c.id }))]}
                onChange={(value) => update("categoryId", value === "none" ? null : value)} />
            <BottomSheetSelect visible={sheet === "unit"} onClose={() => setSheet(null)}
                title="Unidad de medida" searchable value={form?.unitId}
                options={(options?.units ?? []).map((u) => ({ label: u.name, value: u.id }))}
                onChange={(value) => update("unitId", value)} />
        </Screen>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", gap: tokens.spacing[3], padding: tokens.spacing[4] },
    content: { padding: tokens.spacing[4], gap: tokens.spacing[4], paddingBottom: tokens.spacing[8] },
    center: { flex: 1, justifyContent: "center", alignItems: "center", padding: tokens.spacing[4], gap: tokens.spacing[3] },
    field: { gap: tokens.spacing[2] },
    row: { flexDirection: "row", alignItems: "center", gap: tokens.spacing[3] },
    flex: { flex: 1, gap: tokens.spacing[2] },
    info: { gap: tokens.spacing[1], borderBottomWidth: tokens.borderWidth.hairline, borderBottomColor: tokens.colors.border, paddingBottom: tokens.spacing[3] },
});
