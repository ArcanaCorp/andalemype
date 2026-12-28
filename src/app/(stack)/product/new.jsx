import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

import * as Crypto from "expo-crypto";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Camera,
    Check,
    ChevronDown,
    ImagePlus,
    Plus,
    Save,
    ScanBarcode,
    Search,
    X,
} from "lucide-react-native";

import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Screen from "../../../components/ui/Screen";
import Switch from "../../../components/ui/Switch";
import { useToast } from "../../../components/ui/Toast";
import { tokens } from "../../../theme/tokens";

import { useBusiness } from "../../../features/business/hooks/useBusiness";
import {
    createProducts,
    normalizeProduct,
} from "../../../features/products/services/products.service";
import {
    getProductOptions,
    pickProductImage,
    uploadProductImage,
} from "../../../features/products/services/product-options.service";

const initialForm = {
    name: "",
    sku: "",
    barcode: "",
    description: "",
    price: "",
    cost: "",
    stock: "",
    minimumStock: "",
    trackInventory: true,
    active: true,
};

const normalize = (text) => String(text ?? "").trim().toLowerCase();

function Field({ label, ...props }) {
    return (
        <View style={styles.field}>
            <Text size="sm" weight="medium">{label}</Text>
            <Input {...props} />
        </View>
    );
}

function SelectField({ label, value, placeholder, onPress, disabled }) {
    return (
        <View style={styles.field}>
            <Text size="sm" weight="medium">{label}</Text>
            <Pressable
                style={styles.select}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ disabled: Boolean(disabled) }}
                disabled={disabled}
                onPress={onPress}
            >
                <View style={styles.column}>
                    <Text size="sm" color={value ? "text" : "textSecondary"} numberOfLines={1}>
                        {value || placeholder}
                    </Text>
                </View>
                <ChevronDown size={tokens.iconSize.sm} color={tokens.colors.gray} />
            </Pressable>
        </View>
    );
}

function OptionsSheet({
    visible,
    mode,
    options,
    category,
    unit,
    onSelectCategory,
    onSelectUnit,
    onClose,
}) {
    const insets = useSafeAreaInsets();
    const [search, setSearch] = useState("");

    useEffect(() => {
        if (!visible) setSearch("");
    }, [visible, mode]);

    const query = normalize(search);
    const isCategory = mode === "category";
    const categories = options?.categories || [];
    const suggestions = options?.suggestions || [];
    const units = options?.units || [];

    const existing = categories
        .filter((item) => normalize(item.name).includes(query))
        .map((item) => ({
            key: item.id,
            id: item.id,
            name: item.name,
            kind: "existing",
        }));

    const recommended = suggestions
        .filter((name) =>
            normalize(name).includes(query) &&
            !categories.some((item) => normalize(item.name) === normalize(name))
        )
        .map((name) => ({
            key: "suggestion:" + name,
            id: null,
            name,
            kind: "suggestion",
        }));

    const matchingUnits = units.filter((item) =>
        [item.name, item.symbol, item.code].some((value) =>
            normalize(value).includes(query)
        )
    );

    const canCreate = isCategory &&
        search.trim().length > 0 &&
        search.trim().length <= 160 &&
        !categories.some((item) => normalize(item.name) === query) &&
        !suggestions.some((name) => normalize(name) === query);

    const renderCategory = (item) => {
        const selected = category &&
            (item.id
                ? category.id === item.id
                : !category.id && normalize(category.name) === normalize(item.name));

        return (
            <Pressable
                key={item.key}
                style={styles.option}
                accessibilityRole="button"
                accessibilityState={{ selected: Boolean(selected) }}
                onPress={() => onSelectCategory({ id: item.id, name: item.name })}
            >
                <View style={styles.column}>
                    <Text weight="medium">{item.name}</Text>
                </View>
                {selected && <Check size={tokens.iconSize.lg} color={tokens.colors.primary} />}
            </Pressable>
        );
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                style={styles.modalRoot}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <Pressable
                    style={styles.backdrop}
                    accessibilityLabel="Cerrar selector"
                    onPress={onClose}
                />
                <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, tokens.spacing[4]) }]}>
                    <View style={styles.sheetHeader}>
                        <Text size="xl" weight="bold">
                            {isCategory ? "Categoría" : "Unidad de medida"}
                        </Text>
                        <Button variant="secondary" size="sm" icon={X} iconOnly
                            onPress={onClose} accessibilityLabel="Cerrar" />
                    </View>
                    <Input
                        placeholder={isCategory ? "Buscar o crear categoría" : "Buscar unidad"}
                        icon={Search}
                        value={search}
                        onChangeText={setSearch}
                    />
                    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                        {isCategory ? (
                            <>
                                {!query && (
                                    <Pressable style={styles.option} accessibilityRole="button"
                                        onPress={() => onSelectCategory(null)}>
                                        <Text color="textSecondary">Sin categoría</Text>
                                        {!category && <Check size={tokens.iconSize.lg} color={tokens.colors.primary} />}
                                    </Pressable>
                                )}
                                {existing.length > 0 && (
                                    <>
                                        <Text size="sm" color="textSecondary" style={styles.optionHeading}>Mis categorías</Text>
                                        {existing.map(renderCategory)}
                                    </>
                                )}
                                {recommended.length > 0 && (
                                    <>
                                        <Text size="sm" color="textSecondary" style={styles.optionHeading}>Sugeridas para tu negocio</Text>
                                        {recommended.map(renderCategory)}
                                    </>
                                )}
                                {category && !category.id &&
                                    !existing.some((item) => normalize(item.name) === normalize(category.name)) &&
                                    !recommended.some((item) => normalize(item.name) === normalize(category.name)) &&
                                    normalize(category.name).includes(query) && (
                                        renderCategory({ key: "pending:" + category.name, id: null, name: category.name })
                                    )}
                                {canCreate && (
                                    <Button variant="outline" icon={Plus} fullWidth
                                        onPress={() => onSelectCategory({ id: null, name: search.trim() })}>
                                        Crear categoría
                                    </Button>
                                )}
                                {search.trim().length > 160 && (
                                    <Text color="textSecondary">La categoría admite hasta 160 caracteres.</Text>
                                )}
                            </>
                        ) : (
                            <>
                                {matchingUnits.map((item) => (
                                    <Pressable key={item.id} style={styles.option}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: unit?.id === item.id }}
                                        onPress={() => onSelectUnit(item)}>
                                        <View style={styles.column}>
                                            <Text weight="medium">{item.name}</Text>
                                            <Text size="xs" color="textSecondary">{item.symbol}</Text>
                                        </View>
                                        {unit?.id === item.id && <Check size={tokens.iconSize.lg} color={tokens.colors.primary} />}
                                    </Pressable>
                                ))}
                                {!matchingUnits.length && <Text color="textSecondary">No hay unidades que coincidan.</Text>}
                            </>
                        )}
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

function BarcodeScanner({ target, onClose, onScan }) {
    const insets = useSafeAreaInsets();
    const locked = useRef(false);

    useEffect(() => { locked.current = false; }, [target]);

    const handleScan = ({ data }) => {
        if (!target || locked.current) return;
        const value = String(data ?? "").trim();
        if (!value) return;
        locked.current = true;
        onScan(value, target);
    };

    return (
        <Modal visible={Boolean(target)} animationType="slide" onRequestClose={onClose}>
            {target && (
                <View style={styles.scanner}>
                    <CameraView
                        style={StyleSheet.absoluteFill}
                        facing="back"
                        barcodeScannerSettings={{
                            barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39", "itf14", "qr", "datamatrix"],
                        }}
                        onBarcodeScanned={handleScan}
                    />
                    <View style={[styles.scannerHeader, { paddingTop: insets.top + tokens.spacing[3] }]}>
                        <Text size="lg" weight="bold">
                            Escanear {target === "sku" ? "SKU" : "código de barras"}
                        </Text>
                        <Button variant="secondary" icon={X} iconOnly onPress={onClose}
                            accessibilityLabel="Cerrar escáner" />
                    </View>
                    <View style={styles.scannerMiddle} pointerEvents="none">
                        <View style={styles.scanFrame} />
                    </View>
                    <View style={[styles.scannerFooter, { paddingBottom: insets.bottom + tokens.spacing[4] }]}>
                        <Text style={styles.scanText}>Coloca el código dentro del recuadro.</Text>
                    </View>
                </View>
            )}
        </Modal>
    );
}

export default function ProductNew() {
    const router = useRouter();
    const toast = useToast();
    const { businessId, business } = useBusiness();
    const [, requestCameraPermission] = useCameraPermissions();

    const [form, setForm] = useState(initialForm);
    const [image, setImage] = useState(null);
    const [category, setCategory] = useState(null);
    const [unit, setUnit] = useState(null);
    const [sheet, setSheet] = useState(null);
    const [scanTarget, setScanTarget] = useState(null);
    const [optionsState, setOptionsState] = useState({
        businessId: null,
        data: null,
        loading: true,
        error: null,
    });
    const [optionsRefresh, setOptionsRefresh] = useState(0);
    const [isSaving, setIsSaving] = useState(false);
    const [isPicking, setIsPicking] = useState(false);

    const saveLock = useRef(false);
    const pickLock = useRef(false);
    const pendingRequest = useRef(null);
    const previousBusiness = useRef(null);
    const currentBusiness = useRef(businessId);
    currentBusiness.current = businessId;

    const currentOptions = optionsState.businessId === businessId
        ? optionsState.data : null;
    const currentType = business?.business_type;
    const readyOptions = Boolean(
        currentOptions && (!currentType || currentOptions.businessType === currentType)
    );

    useEffect(() => {
        let active = true;
        if (previousBusiness.current !== businessId) {
            previousBusiness.current = businessId;
            // Nunca reutilizar imágenes o borradores entre negocios.
            setForm(initialForm);
            setImage(null);
            setCategory(null);
            setUnit(null);
            setSheet(null);
            setScanTarget(null);
            pendingRequest.current = null;
        }
        if (!businessId) {
            setOptionsState({ businessId, data: null, loading: false, error: "No se encontró el negocio." });
            return;
        }

        setOptionsState((previous) => ({
            businessId,
            data: previous.businessId === businessId ? previous.data : null,
            loading: true,
            error: null,
        }));

        getProductOptions(businessId)
            .then((data) => {
                if (!active) return;
                setOptionsState({ businessId, data, loading: false, error: null });
                setUnit((previous) =>
                    data.units.find((item) => item.id === previous?.id) ||
                    data.units.find((item) => item.code === "unit") ||
                    data.units[0] || null
                );
            })
            .catch((error) => {
                if (!active) return;
                setOptionsState({ businessId, data: null, loading: false, error: error.message });
            });
        return () => { active = false; };
    }, [businessId, currentType, optionsRefresh]);

    const updateField = (field, value) => {
        setForm((previous) => ({ ...previous, [field]: value }));
    };

    const handlePickImage = async (source) => {
        if (pickLock.current || saveLock.current) return;
        const targetBusiness = businessId;
        pickLock.current = true;
        setIsPicking(true);
        try {
            const selected = await pickProductImage(source);
            if (selected && currentBusiness.current === targetBusiness) setImage(selected);
        } catch (error) {
            toast.warning(error.message);
        } finally {
            pickLock.current = false;
            setIsPicking(false);
        }
    };

    const imageMenu = () => {
        Alert.alert("Imagen del producto", "Selecciona una opción.", [
            { text: "Cancelar", style: "cancel" },
            { text: "Galería", onPress: () => handlePickImage("gallery") },
            { text: "Tomar foto", onPress: () => handlePickImage("camera") },
        ]);
    };

    const openScanner = async (field) => {
        if (saveLock.current || pickLock.current) return;
        try {
            const permission = await requestCameraPermission();
            if (!permission.granted) {
                toast.warning("Activa el permiso de cámara para escanear.");
                return;
            }
            setScanTarget(field);
        } catch {
            toast.warning("No se pudo abrir la cámara.");
        }
    };

    const onScan = (value, target) => {
        setScanTarget(null);
        if (value.length > 100) {
            toast.warning("El código admite hasta 100 caracteres.");
            return;
        }
        updateField(target, value);
    };

    const handleSave = async () => {
        if (saveLock.current || pickLock.current) return;
        if (!businessId || !readyOptions || !unit?.id || optionsState.loading) {
            toast.warning("Selecciona una unidad de medida válida.");
            return;
        }

        const targetBusiness = businessId;
        saveLock.current = true;
        setIsSaving(true);
        try {
            const fingerprint = JSON.stringify({
                businessId,
                form,
                category,
                unitId: unit.id,
                imageId: image?.id ?? null,
            });

            if (!pendingRequest.current || pendingRequest.current.fingerprint !== fingerprint) {
                const row = normalizeProduct({
                    ...form,
                    category: category?.name || "",
                    unit: unit.name,
                    stock: form.trackInventory ? form.stock : "",
                    minimumStock: form.trackInventory ? form.minimumStock : "",
                });
                if (category?.id) {
                    row.category_id = category.id;
                    row.category_name = null;
                }
                row.unit_id = unit.id;

                pendingRequest.current = {
                    fingerprint,
                    mutationId: Crypto.randomUUID(),
                    rows: [row],
                };
            }

            const request = pendingRequest.current;
            const row = request.rows[0];

            if (image && !row.image_path) {
                const path = await uploadProductImage(targetBusiness, image);
                row.image_id = image.id;
                row.image_path = path;
            }

            if (currentBusiness.current !== targetBusiness) return;

            await createProducts(targetBusiness, request);

            if (currentBusiness.current !== targetBusiness) return;
            pendingRequest.current = null;
            toast.success("Producto registrado correctamente.");
            router.back();
        } catch (error) {
            if (currentBusiness.current === targetBusiness) toast.warning(error.message);
        } finally {
            saveLock.current = false;
            setIsSaving(false);
        }
    };

    const busy = isSaving || isPicking;
    const selectorDisabled = busy || optionsState.loading || !readyOptions;

    return (
        <Screen>
            <ScrollView style={styles.screen} contentContainerStyle={styles.container}
                showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.header}>
                    <Button variant="secondary" size="sm" icon={ArrowLeft} iconOnly
                        disabled={busy} onPress={() => router.back()} accessibilityLabel="Regresar" />
                    <Text size="3xl" weight="bold">Nuevo producto</Text>
                </View>

                <View style={styles.section}>
                    <Pressable style={styles.imageBox} accessibilityRole="button"
                        accessibilityLabel={image ? "Cambiar imagen" : "Agregar imagen"}
                        disabled={busy} onPress={imageMenu}>
                        {image ? (
                            <Image source={{ uri: image.uri }} style={styles.image} resizeMode="cover" />
                        ) : isPicking ? (
                            <ActivityIndicator color={tokens.colors.primary} />
                        ) : (
                            <>
                                <ImagePlus size={tokens.iconSize.xl} color={tokens.colors.gray} />
                                <Text weight="medium">Agregar imagen</Text>
                                <Text size="xs" color="textSecondary">Galería o cámara</Text>
                            </>
                        )}
                    </Pressable>
                    {image && (
                        <View style={styles.row}>
                            <View style={styles.column}>
                                <Button variant="outline" fullWidth icon={Camera} disabled={busy} onPress={imageMenu}>
                                    Cambiar imagen
                                </Button>
                            </View>
                            <Button variant="secondary" icon={X} iconOnly disabled={busy} onPress={() => setImage(null)}
                                accessibilityLabel="Quitar imagen" />
                        </View>
                    )}
                </View>

                <View style={styles.section}>
                    <Text size="lg" weight="semibold">Información general</Text>
                    <Field label="Nombre del producto *" placeholder="Ej. Mantenimiento preventivo"
                        value={form.name} editable={!busy} onChangeText={(value) => updateField("name", value)} />

                    {[
                        { field: "sku", label: "SKU", placeholder: "Código interno" },
                        { field: "barcode", label: "Código de barras", placeholder: "Ingresa o escanea el código" },
                    ].map(({ field, label, placeholder }) => (
                        <View key={field} style={styles.field}>
                            <Text size="sm" weight="medium">{label}</Text>
                            <View style={styles.codeRow}>
                                <View style={styles.column}>
                                    <Input placeholder={placeholder} value={form[field]}
                                        autoCapitalize="none" autoCorrect={false} maxLength={100}
                                        editable={!busy} onChangeText={(value) => updateField(field, value)} />
                                </View>
                                <Button variant="secondary" icon={ScanBarcode} iconOnly disabled={busy}
                                    accessibilityLabel={"Escanear " + label} onPress={() => openScanner(field)} />
                            </View>
                        </View>
                    ))}

                    <View style={styles.row}>
                        <View style={styles.column}>
                            <SelectField label="Categoría" value={category?.name} placeholder="Seleccionar"
                                disabled={selectorDisabled} onPress={() => setSheet("category")} />
                        </View>
                        <View style={styles.column}>
                            <SelectField label="Unidad de medida *" value={unit?.name} placeholder="Seleccionar"
                                disabled={selectorDisabled} onPress={() => setSheet("unit")} />
                        </View>
                    </View>

                    {optionsState.loading && (
                        <View style={styles.codeRow}>
                            <ActivityIndicator color={tokens.colors.primary} />
                            <Text size="sm" color="textSecondary">Cargando opciones del negocio...</Text>
                        </View>
                    )}
                    {optionsState.error && (
                        <View style={styles.field}>
                            <Text size="sm" color="textSecondary">{optionsState.error}</Text>
                            <Button variant="link" disabled={busy} onPress={() => setOptionsRefresh((value) => value + 1)}>
                                Reintentar
                            </Button>
                        </View>
                    )}
                    {category && !category.id && (
                        <Text size="xs" color="textSecondary">La categoría se creará al guardar el producto.</Text>
                    )}

                    <Field label="Descripción" placeholder="Describe tu producto" value={form.description}
                        editable={!busy} onChangeText={(value) => updateField("description", value)} />
                </View>

                <View style={styles.section}>
                    <Text size="lg" weight="semibold">Precios</Text>
                    <View style={styles.row}>
                        <View style={styles.column}>
                            <Field label="Costo de compra" placeholder="0.00" keyboardType="decimal-pad"
                                value={form.cost} editable={!busy} onChangeText={(value) => updateField("cost", value)} />
                        </View>
                        <View style={styles.column}>
                            <Field label="Precio de venta *" placeholder="0.00" keyboardType="decimal-pad"
                                value={form.price} editable={!busy} onChangeText={(value) => updateField("price", value)} />
                        </View>
                    </View>
                </View>

                <View style={styles.section}>
                    <Text size="lg" weight="semibold">Inventario</Text>
                    <View style={styles.toggle}>
                        <View style={styles.toggleContent}>
                            <Text weight="medium">Controlar existencias</Text>
                            <Text size="sm" color="textSecondary">Descuenta el stock al registrar ventas.</Text>
                        </View>
                        <Switch value={form.trackInventory} disabled={busy} accessibilityLabel="Controlar existencias"
                            onValueChange={() => {
                                if (busy) return;
                                setForm((previous) => ({
                                    ...previous,
                                    trackInventory: !previous.trackInventory,
                                    stock: previous.trackInventory ? "" : previous.stock,
                                    minimumStock: previous.trackInventory ? "" : previous.minimumStock,
                                }));
                            }} />
                    </View>
                    {form.trackInventory && (
                        <View style={styles.row}>
                            <View style={styles.column}>
                                <Field label="Stock inicial" placeholder="0" keyboardType="decimal-pad"
                                    value={form.stock} editable={!busy} onChangeText={(value) => updateField("stock", value)} />
                            </View>
                            <View style={styles.column}>
                                <Field label="Stock mínimo" placeholder="Opcional" keyboardType="decimal-pad"
                                    value={form.minimumStock} editable={!busy} onChangeText={(value) => updateField("minimumStock", value)} />
                            </View>
                        </View>
                    )}
                </View>

                <View style={styles.section}>
                    <View style={styles.toggle}>
                        <View style={styles.toggleContent}>
                            <Text weight="medium">Producto activo</Text>
                            <Text size="sm" color="textSecondary">Disponible para registrar ventas.</Text>
                        </View>
                        <Switch value={form.active} disabled={busy} accessibilityLabel="Producto activo"
                            onValueChange={() => { if (!busy) updateField("active", !form.active); }} />
                    </View>
                </View>
            </ScrollView>

            <View style={styles.footer}>
                <Button fullWidth icon={Save} disabled={busy || selectorDisabled || !unit?.id} onPress={handleSave}>
                    {isSaving ? "Guardando producto..." : "Guardar producto"}
                </Button>
            </View>

            <OptionsSheet visible={Boolean(sheet)} mode={sheet} options={currentOptions}
                category={category} unit={unit}
                onClose={() => setSheet(null)}
                onSelectCategory={(value) => { setCategory(value); setSheet(null); }}
                onSelectUnit={(value) => { setUnit(value); setSheet(null); }} />

            <BarcodeScanner target={scanTarget} onClose={() => setScanTarget(null)} onScan={onScan} />
        </Screen>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    container: { paddingBottom: tokens.spacing[8], gap: tokens.spacing[6] },
    header: {
        flexDirection: "row", alignItems: "center", gap: tokens.spacing[4],
        padding: tokens.spacing[4], backgroundColor: tokens.colors.white,
    },
    section: { gap: tokens.spacing[4], paddingHorizontal: tokens.spacing[4] },
    field: { gap: tokens.spacing[2] },
    row: { flexDirection: "row", gap: tokens.spacing[3], alignItems: "center" },
    codeRow: { flexDirection: "row", alignItems: "center", gap: tokens.spacing[2] },
    column: { flex: 1, minWidth: 0 },
    imageBox: {
        aspectRatio: 2, borderRadius: tokens.radius.lg, overflow: "hidden",
        alignItems: "center", justifyContent: "center", gap: tokens.spacing[2],
        borderWidth: tokens.borderWidth.hairline, borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.surfaceSecondary,
    },
    image: { width: "100%", height: "100%" },
    select: {
        flexDirection: "row", alignItems: "center", justifyContent: "space-between",
        padding: tokens.spacing[3], gap: tokens.spacing[2],
        minHeight: tokens.size.touch, borderWidth: tokens.borderWidth.hairline,
        borderRadius: tokens.radius.md, borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.surface,
    },
    toggle: { flexDirection: "row", alignItems: "center", gap: tokens.spacing[3] },
    toggleContent: { flex: 1, gap: tokens.spacing[1] },
    footer: {
        padding: tokens.spacing[4], borderTopWidth: tokens.borderWidth.hairline,
        borderTopColor: tokens.colors.border, backgroundColor: tokens.colors.surface,
    },
    modalRoot: { flex: 1, justifyContent: "flex-end" },
    backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.38)" },
    sheet: {
        maxHeight: "82%", minHeight: "40%", padding: tokens.spacing[4], gap: tokens.spacing[3],
        backgroundColor: tokens.colors.surface, borderTopLeftRadius: tokens.radius.lg,
        borderTopRightRadius: tokens.radius.lg,
    },
    sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    option: {
        flexDirection: "row", alignItems: "center", justifyContent: "space-between",
        minHeight: tokens.size.touch, paddingVertical: tokens.spacing[3], gap: tokens.spacing[2],
        borderBottomWidth: tokens.borderWidth.hairline, borderBottomColor: tokens.colors.border,
    },
    optionHeading: { marginTop: tokens.spacing[3], marginBottom: tokens.spacing[1] },
    scanner: { flex: 1, backgroundColor: tokens.colors.black },
    scannerHeader: {
        flexDirection: "row", alignItems: "center", justifyContent: "space-between",
        gap: tokens.spacing[2], backgroundColor: tokens.colors.surface, padding: tokens.spacing[4],
    },
    scannerMiddle: { flex: 1, justifyContent: "center", alignItems: "center" },
    scanFrame: { width: "80%", aspectRatio: 2, borderColor: tokens.colors.white,
        borderWidth: tokens.borderWidth.thin, borderRadius: tokens.radius.md },
    scannerFooter: { backgroundColor: tokens.colors.black, padding: tokens.spacing[4] },
    scanText: { color: tokens.colors.white, textAlign: "center" },
});
