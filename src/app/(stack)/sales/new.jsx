import {
    useEffect,
    useState,
    useRef,
} from "react";

import {
    ActivityIndicator,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

import { useRouter } from "expo-router";

import {
    CameraView,
    useCameraPermissions,
} from "expo-camera";

import {
    ArrowLeft,
    Check,
    ChevronRight,
    Package,
    Plus,
    ScanBarcode,
    Search,
    Trash2,
    User,
    X,
} from "lucide-react-native";

import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";

import { useToast } from "../../../components/ui/Toast";
import { tokens } from "../../../theme/tokens";

import { useBusiness } from "../../../features/business/hooks/useBusiness";
import { useAuth } from "../../../features/auth/hooks/useAuth";

import { useNewSale } from "../../../features/sales/hooks/useNewSale";

import {
    getPosProducts,
    findProductByCode,
    calculateLineTotal,
} from "../../../features/sales/services/pos.service";

import {
    formatSaleMoney,
    formatSaleQuantity,
} from "../../../features/sales/services/sales.service";

function TotalRow({
    label,
    value,
    bold = false,
}) {
    return (
        <View style={styles.totalRow}>
            <Text
                color="textSecondary"
                weight={bold ? "semibold" : "regular"}
            >
                {label}
            </Text>

            <Text weight={bold ? "bold" : "medium"}>
                {value}
            </Text>
        </View>
    );
}

function PickerModal({
    visible,
    title,
    children,
    onClose,
}) {
    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text size="xl" weight="bold">
                            {title}
                        </Text>

                        <Button
                            variant="ghostSecondary"
                            icon={X}
                            iconOnly
                            accessibilityLabel="Cerrar"
                            onPress={onClose}
                        />
                    </View>

                    {children}
                </View>
            </View>
        </Modal>
    );
}

function ProductPicker({
    businessId,
    visible,
    onSelect,
    onClose,
}) {
    const [search, setSearch] =
        useState("");

    const [products, setProducts] =
        useState([]);

    const [cursor, setCursor] =
        useState(null);

    const [hasMore, setHasMore] =
        useState(false);

    const [loading, setLoading] =
        useState(false);

    const [error, setError] =
        useState(null);

    const requestRef = useRef(0);

    useEffect(() => {
        if (!visible) return;

        const requestId =
            ++requestRef.current;

        setLoading(true);
        setError(null);
        setProducts([]);
        setHasMore(false);

        const timeout = setTimeout(async () => {
            try {
                const result = await getPosProducts(
                    businessId,
                    { search }
                );

                if (
                    requestId !== requestRef.current
                ) {
                    return;
                }

                setProducts(result.rows);
                setCursor(result.cursor);
                setHasMore(result.hasMore);
            } catch (err) {
                if (
                    requestId === requestRef.current
                ) {
                    setError(err.message);
                }
            } finally {
                if (
                    requestId === requestRef.current
                ) {
                    setLoading(false);
                }
            }
        }, 300);

        return () => {
            clearTimeout(timeout);
            requestRef.current += 1;
        };
    }, [visible, search, businessId]);

    const loadMore = async () => {
        if (loading || !hasMore) return;

        const requestId =
            requestRef.current;

        setLoading(true);
        setError(null);

        try {
            const result = await getPosProducts(
                businessId,
                {
                    search,
                    cursor,
                }
            );

            if (
                requestId !== requestRef.current
            ) {
                return;
            }

            setProducts((current) => {
                const records = new Map(
                    current.map((item) => [
                        item.id,
                        item,
                    ])
                );

                for (const item of result.rows) {
                    records.set(item.id, item);
                }

                return Array.from(records.values());
            });

            setCursor(result.cursor);
            setHasMore(result.hasMore);
        } catch (err) {
            if (
                requestId === requestRef.current
            ) {
                setError(err.message);
            }
        } finally {
            if (
                requestId === requestRef.current
            ) {
                setLoading(false);
            }
        }
    };

    return (
        <PickerModal
            visible={visible}
            title="Seleccionar producto"
            onClose={onClose}
        >
            <Input
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar nombre, SKU o código"
                icon={Search}
                maxLength={200}
                autoCorrect={false}
            />

            <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                {products.map((product) => {
                    const unavailable =
                        product.track_inventory &&
                        Number(product.stock) <= 0;

                    return (
                        <Pressable
                            key={product.id}
                            disabled={unavailable}
                            onPress={() => onSelect(product)}
                            style={[
                                styles.optionRow,
                                unavailable && styles.disabled,
                            ]}
                        >
                            <View style={styles.flex}>
                                <Text weight="medium">
                                    {product.name}
                                </Text>

                                <Text
                                    size="xs"
                                    color="textSecondary"
                                >
                                    {product.sku
                                        ? `SKU: ${product.sku} · `
                                        : ""}
                                    {product.track_inventory
                                        ? `Stock: ${formatSaleQuantity(
                                            product.stock
                                        )}`
                                        : "Sin control de stock"}
                                </Text>
                            </View>

                            <Text weight="semibold">
                                {formatSaleMoney(
                                    product.price_minor
                                )}
                            </Text>

                            <Plus
                                size={tokens.iconSize.md}
                                color={tokens.colors.primary}
                            />
                        </Pressable>
                    );
                })}

                {error && (
                    <Text
                        size="sm"
                        color="textSecondary"
                    >
                        {error}
                    </Text>
                )}

                {!loading &&
                    !error &&
                    products.length === 0 && (
                        <View style={styles.center}>
                            <Text color="textSecondary">
                                No se encontraron productos.
                            </Text>
                        </View>
                    )}

                {loading && (
                    <View style={styles.center}>
                        <ActivityIndicator
                            color={tokens.colors.primary}
                        />
                    </View>
                )}

                {!loading && hasMore && (
                    <Button
                        variant="outline"
                        onPress={loadMore}
                    >
                        Cargar más productos
                    </Button>
                )}
            </ScrollView>
        </PickerModal>
    );
}

function NewSaleContent({
    businessId,
    userId,
}) {
    const router = useRouter();
    const toast = useToast();

    const [
        permission,
        requestPermission,
    ] = useCameraPermissions();

    const [picker, setPicker] =
        useState(null);

    const [customerSearch, setCustomerSearch] =
        useState("");

    const [cameraVisible, setCameraVisible] =
        useState(false);

    const [scanning, setScanning] =
        useState(false);

    const scanLock = useRef(false);

    const {
        cart,

        customer,
        setCustomer,

        customers,
        customersError,

        paymentMethods,
        payments,

        discount,
        setDiscount,

        notes,
        setNotes,

        totals,

        loading,
        saving,
        error,
        storageError,
        pending,

        canSubmit,

        addProduct,
        updateItem,
        removeItem,

        addPayment,
        updatePayment,
        removePayment,

        refresh,
        submit,
    } = useNewSale(
        businessId,
        userId
    );

    const disabled =
        loading ||
        saving ||
        scanning ||
        Boolean(pending) ||
        Boolean(storageError);

    const filteredCustomers = customers.filter(
        (item) => {
            const query =
                customerSearch.trim().toLowerCase();

            return (
                item.name.toLowerCase().includes(query) ||
                String(
                    item.document_number || ""
                ).includes(query)
            );
        }
    );

    const handleAddProduct = (product) => {
        const result = addProduct(product);

        if (!result.success) {
            toast.warning(result.error);
            return;
        }

        setPicker(null);
    };

    const handleAddPayment = (method) => {
        const result = addPayment(method);

        if (!result.success) {
            toast.warning(result.error);
            return;
        }

        setPicker(null);
    };

    const handleOpenCamera = async () => {
        try {
            const result = permission?.granted
                ? permission
                : await requestPermission();

            if (!result.granted) {
                toast.warning(
                    "Debes permitir el acceso a la cámara."
                );

                return;
            }

            scanLock.current = false;
            setCameraVisible(true);
        } catch {
            toast.warning(
                "No se pudo abrir la cámara."
            );
        }
    };

    const handleScan = async ({ data }) => {
        if (scanLock.current) return;

        scanLock.current = true;

        setCameraVisible(false);
        setScanning(true);

        try {
            const product =
                await findProductByCode(
                    businessId,
                    data
                );

            handleAddProduct(product);
        } catch (err) {
            toast.warning(err.message);
        } finally {
            setScanning(false);
        }
    };

    const handleSubmit = async () => {
        const result = await submit();

        if (!result.success) {
            toast.warning(result.error);
            return;
        }

        toast.success(
            "Venta registrada correctamente."
        );

        router.replace({
            pathname: "/(stack)/sales/[id]",
            params: {
                id: result.data.sale.id,
            },
        });
    };

    return (
        <Screen>
            <ScrollView
                style={styles.screen}
                contentContainerStyle={styles.container}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* ENCABEZADO */}
                <View style={styles.header}>
                    <Button
                        variant="ghostSecondary"
                        size="sm"
                        icon={ArrowLeft}
                        iconOnly
                        disabled={saving}
                        onPress={() => router.back()}
                    />

                    <Text size="3xl" weight="bold">
                        Nueva venta
                    </Text>
                </View>

                {loading && (
                    <View style={styles.center}>
                        <ActivityIndicator
                            color={tokens.colors.primary}
                        />

                        <Text color="textSecondary">
                            Preparando punto de venta...
                        </Text>
                    </View>
                )}

                {/* ERROR DE CARGA */}
                {(error || storageError) && (
                    <View style={styles.section}>
                        <View style={styles.card}>
                            <Text weight="semibold">
                                No se pudo cargar toda la información
                            </Text>

                            <Text
                                size="sm"
                                color="textSecondary"
                            >
                                {storageError || error}
                            </Text>

                            <Button
                                variant="outline"
                                disabled={loading || saving}
                                onPress={refresh}
                            >
                                Reintentar
                            </Button>
                        </View>
                    </View>
                )}

                {/* VENTA PENDIENTE */}
                {pending && (
                    <View style={styles.section}>
                        <View style={styles.card}>
                            <Text weight="semibold">
                                Venta pendiente de confirmar
                            </Text>

                            <Text
                                size="sm"
                                color="textSecondary"
                            >
                                No crees otra venta. Reintenta
                                la operación anterior para comprobar
                                si se registró correctamente.
                            </Text>

                            <Button
                                fullWidth
                                disabled={saving || Boolean(storageError)}
                                onPress={handleSubmit}
                            >
                                {saving
                                    ? "Confirmando..."
                                    : "Reintentar confirmación"}
                            </Button>
                        </View>
                    </View>
                )}

                {!pending && (
                    <>
                        {/* CLIENTE */}
                        <View style={styles.section}>
                            <Text
                                size="lg"
                                weight="semibold"
                            >
                                Cliente
                            </Text>

                            <Pressable
                                disabled={disabled}
                                style={styles.selectionCard}
                                onPress={() => setPicker("customer")}
                            >
                                <User
                                    size={tokens.iconSize.xl}
                                    color={tokens.colors.gray}
                                />

                                <View style={styles.flex}>
                                    <Text weight="medium">
                                        {customer?.name ||
                                            "Consumidor final"}
                                    </Text>

                                    <Text
                                        size="sm"
                                        color="textSecondary"
                                    >
                                        {customer
                                            ? customer.document_number ||
                                                "Cliente registrado"
                                            : "Seleccionar cliente (opcional)"}
                                    </Text>
                                </View>

                                <ChevronRight
                                    size={tokens.iconSize.md}
                                    color={tokens.colors.gray}
                                />
                            </Pressable>
                        </View>

                        {/* PRODUCTOS */}
                        <View style={styles.section}>
                            <View style={styles.rowBetween}>
                                <Text
                                    size="lg"
                                    weight="semibold"
                                >
                                    Productos
                                </Text>

                                <Text
                                    size="sm"
                                    color="textSecondary"
                                >
                                    {cart.length} registros
                                </Text>
                            </View>

                            <View style={styles.row}>
                                <View style={styles.flex}>
                                    <Button
                                        fullWidth
                                        variant="outline"
                                        icon={Search}
                                        disabled={disabled}
                                        onPress={() =>
                                            setPicker("product")
                                        }
                                    >
                                        Buscar producto
                                    </Button>
                                </View>

                                <Button
                                    icon={ScanBarcode}
                                    iconOnly
                                    disabled={disabled}
                                    accessibilityLabel="Escanear producto"
                                    onPress={handleOpenCamera}
                                />
                            </View>

                            {scanning && (
                                <ActivityIndicator
                                    color={tokens.colors.primary}
                                />
                            )}

                            {cart.length === 0 && (
                                <View style={styles.emptyCard}>
                                    <Package
                                        size={tokens.iconSize.xl}
                                        color={tokens.colors.gray}
                                    />

                                    <Text weight="medium">
                                        Carrito vacío
                                    </Text>

                                    <Text
                                        size="sm"
                                        color="textSecondary"
                                    >
                                        Agrega productos para iniciar la venta.
                                    </Text>
                                </View>
                            )}

                            {cart.map((item) => {
                                let lineTotal = null;

                                try {
                                    lineTotal = calculateLineTotal(
                                        item.quantity,
                                        item.price
                                    );
                                } catch {}

                                const exceedsStock =
                                    item.track_inventory &&
                                    Number(
                                        item.quantity.replace(",", ".")
                                    ) > Number(item.stock);

                                return (
                                    <View
                                        key={item.id}
                                        style={styles.card}
                                    >
                                        <View style={styles.row}>
                                            <Package
                                                size={tokens.iconSize.lg}
                                                color={tokens.colors.gray}
                                            />

                                            <View style={styles.flex}>
                                                <Text weight="semibold">
                                                    {item.name}
                                                </Text>

                                                <Text
                                                    size="xs"
                                                    color="textSecondary"
                                                >
                                                    {item.track_inventory
                                                        ? `Stock: ${formatSaleQuantity(
                                                            item.stock
                                                        )} ${item.unit}`
                                                        : "Sin control de stock"}
                                                </Text>
                                            </View>

                                            <Button
                                                variant="ghostSecondary"
                                                size="sm"
                                                icon={Trash2}
                                                iconOnly
                                                disabled={disabled}
                                                onPress={() =>
                                                    removeItem(item.id)
                                                }
                                            />
                                        </View>

                                        <View style={styles.row}>
                                            <View style={styles.flex}>
                                                <Text size="xs">
                                                    Cantidad
                                                </Text>

                                                <Input
                                                    value={item.quantity}
                                                    keyboardType="decimal-pad"
                                                    editable={!disabled}
                                                    onChangeText={(value) =>
                                                        updateItem(
                                                            item.id,
                                                            "quantity",
                                                            value
                                                        )
                                                    }
                                                />
                                            </View>

                                            <View style={styles.flex}>
                                                <Text size="xs">
                                                    Precio unitario (S/)
                                                </Text>

                                                <Input
                                                    value={item.price}
                                                    keyboardType="decimal-pad"
                                                    editable={!disabled}
                                                    onChangeText={(value) =>
                                                        updateItem(
                                                            item.id,
                                                            "price",
                                                            value
                                                        )
                                                    }
                                                />
                                            </View>
                                        </View>

                                        {exceedsStock && (
                                            <Text
                                                size="xs"
                                                style={styles.warning}
                                            >
                                                La cantidad supera el stock disponible.
                                            </Text>
                                        )}

                                        <TotalRow
                                            label="Importe"
                                            value={formatSaleMoney(lineTotal)}
                                            bold
                                        />
                                    </View>
                                );
                            })}
                        </View>

                        {/* DESCUENTO */}
                        <View style={styles.section}>
                            <Text
                                size="lg"
                                weight="semibold"
                            >
                                Descuento
                            </Text>

                            <View style={styles.card}>
                                <TotalRow
                                    label="Subtotal"
                                    value={formatSaleMoney(
                                        totals.subtotalMinor
                                    )}
                                />

                                <Input
                                    value={discount}
                                    onChangeText={setDiscount}
                                    placeholder="0.00"
                                    keyboardType="decimal-pad"
                                    editable={!disabled}
                                />

                                <TotalRow
                                    label="Total de venta"
                                    value={formatSaleMoney(
                                        totals.totalMinor
                                    )}
                                    bold
                                />
                            </View>
                        </View>

                        {/* PAGOS */}
                        <View style={styles.section}>
                            <View style={styles.rowBetween}>
                                <Text
                                    size="lg"
                                    weight="semibold"
                                >
                                    Métodos de pago
                                </Text>

                                <Button
                                    variant="link"
                                    size="sm"
                                    icon={Plus}
                                    disabled={
                                        disabled ||
                                        !totals.valid ||
                                        totals.remainingMinor <= 0
                                    }
                                    onPress={() =>
                                        setPicker("payment")
                                    }
                                >
                                    Añadir pago
                                </Button>
                            </View>

                            {payments.length === 0 && (
                                <View style={styles.card}>
                                    <Text
                                        size="sm"
                                        color="textSecondary"
                                    >
                                        {totals.valid &&
                                        totals.totalMinor === 0 &&
                                        cart.length > 0
                                            ? "Esta venta no requiere pagos."
                                            : "Selecciona cómo pagará el cliente."}
                                    </Text>
                                </View>
                            )}

                            {payments.map((payment) => (
                                <View
                                    key={payment.id}
                                    style={styles.card}
                                >
                                    <View style={styles.rowBetween}>
                                        <Text weight="semibold">
                                            {payment.method.name}
                                        </Text>

                                        <Button
                                            variant="ghostSecondary"
                                            size="sm"
                                            icon={Trash2}
                                            iconOnly
                                            disabled={disabled}
                                            onPress={() =>
                                                removePayment(payment.id)
                                            }
                                        />
                                    </View>

                                    <Input
                                        value={payment.amount}
                                        placeholder="Importe (S/)"
                                        keyboardType="decimal-pad"
                                        editable={!disabled}
                                        onChangeText={(value) =>
                                            updatePayment(
                                                payment.id,
                                                "amount",
                                                value
                                            )
                                        }
                                    />

                                    <Input
                                        value={payment.reference}
                                        placeholder="Referencia (opcional)"
                                        editable={!disabled}
                                        onChangeText={(value) =>
                                            updatePayment(
                                                payment.id,
                                                "reference",
                                                value
                                            )
                                        }
                                    />
                                </View>
                            ))}
                        </View>

                        {/* OBSERVACIONES */}
                        <View style={styles.section}>
                            <Text
                                size="lg"
                                weight="semibold"
                            >
                                Observaciones
                            </Text>

                            <Input
                                value={notes}
                                onChangeText={setNotes}
                                placeholder="Agregar observación (opcional)"
                                maxLength={1000}
                                editable={!disabled}
                            />
                        </View>

                        {/* RESUMEN FINAL */}
                        <View style={styles.section}>
                            <View style={styles.card}>
                                <TotalRow
                                    label="Subtotal"
                                    value={formatSaleMoney(
                                        totals.subtotalMinor
                                    )}
                                />

                                <TotalRow
                                    label="Descuento"
                                    value={formatSaleMoney(
                                        totals.discountMinor
                                    )}
                                />

                                <TotalRow
                                    label="Total pagado"
                                    value={formatSaleMoney(
                                        totals.paidMinor
                                    )}
                                />

                                <View style={styles.divider} />

                                <TotalRow
                                    label={
                                        totals.remainingMinor < 0
                                            ? "Exceso de pago"
                                            : "Saldo pendiente"
                                    }
                                    value={formatSaleMoney(
                                        totals.remainingMinor == null
                                            ? null
                                            : Math.abs(
                                                totals.remainingMinor
                                            )
                                    )}
                                    bold
                                />

                                {!totals.valid && (
                                    <Text
                                        size="sm"
                                        style={styles.warning}
                                    >
                                        {totals.error}
                                    </Text>
                                )}
                            </View>
                        </View>
                    </>
                )}
            </ScrollView>

            {/* FOOTER */}
            {!pending && (
                <View style={styles.footer}>
                    <View style={styles.rowBetween}>
                        <Text weight="medium">
                            Total a pagar
                        </Text>

                        <Text
                            size="3xl"
                            weight="bold"
                            style={styles.total}
                        >
                            {formatSaleMoney(
                                totals.totalMinor
                            )}
                        </Text>
                    </View>

                    <Button
                        fullWidth
                        icon={Check}
                        disabled={!canSubmit || scanning}
                        onPress={handleSubmit}
                    >
                        {saving
                            ? "Registrando venta..."
                            : "Registrar venta"}
                    </Button>
                </View>
            )}

            {/* SELECTOR DE PRODUCTOS */}
            <ProductPicker
                businessId={businessId}
                visible={picker === "product"}
                onSelect={handleAddProduct}
                onClose={() => setPicker(null)}
            />

            {/* SELECTOR DE CLIENTES */}
            <PickerModal
                visible={picker === "customer"}
                title="Seleccionar cliente"
                onClose={() => setPicker(null)}
            >
                <Input
                    value={customerSearch}
                    onChangeText={setCustomerSearch}
                    icon={Search}
                    placeholder="Buscar cliente o documento"
                    autoCorrect={false}
                />

                <ScrollView
                    keyboardShouldPersistTaps="handled"
                >
                    <Pressable
                        style={styles.optionRow}
                        onPress={() => {
                            setCustomer(null);
                            setPicker(null);
                        }}
                    >
                        <Text weight="medium">
                            Consumidor final
                        </Text>
                    </Pressable>

                    {customersError && (
                        <Text
                            size="sm"
                            color="textSecondary"
                        >
                            {customersError}
                        </Text>
                    )}

                    {filteredCustomers.map((item) => (
                        <Pressable
                            key={item.id}
                            style={styles.optionRow}
                            onPress={() => {
                                setCustomer(item);
                                setPicker(null);
                            }}
                        >
                            <View style={styles.flex}>
                                <Text weight="medium">
                                    {item.name}
                                </Text>

                                <Text
                                    size="xs"
                                    color="textSecondary"
                                >
                                    {item.document_type}{" "}
                                    {item.document_number}
                                </Text>
                            </View>

                            {customer?.id === item.id && (
                                <Check
                                    size={tokens.iconSize.md}
                                    color={tokens.colors.primary}
                                />
                            )}
                        </Pressable>
                    ))}
                </ScrollView>
            </PickerModal>

            {/* SELECTOR DE PAGOS */}
            <PickerModal
                visible={picker === "payment"}
                title="Método de pago"
                onClose={() => setPicker(null)}
            >
                <ScrollView>
                    {paymentMethods.length === 0 && (
                        <View style={styles.card}>
                            <Text color="textSecondary">
                                No tienes métodos de pago activos.
                            </Text>

                            <Button
                                variant="outline"
                                onPress={() => {
                                    setPicker(null);

                                    router.push(
                                        "/(stack)/payments"
                                    );
                                }}
                            >
                                Administrar métodos
                            </Button>

                            <Button
                                variant="link"
                                onPress={refresh}
                            >
                                Actualizar métodos
                            </Button>
                        </View>
                    )}

                    {paymentMethods.map((method) => (
                        <Pressable
                            key={method.id}
                            style={styles.optionRow}
                            onPress={() =>
                                handleAddPayment(method)
                            }
                        >
                            <Text weight="medium">
                                {method.name}
                            </Text>

                            <ChevronRight
                                size={tokens.iconSize.md}
                                color={tokens.colors.gray}
                            />
                        </Pressable>
                    ))}
                </ScrollView>
            </PickerModal>

            {/* ESCÁNER */}
            <Modal
                visible={cameraVisible}
                animationType="slide"
                onRequestClose={() =>
                    setCameraVisible(false)
                }
            >
                <Screen>
                    <View style={styles.header}>
                        <Button
                            variant="ghostSecondary"
                            icon={X}
                            iconOnly
                            onPress={() =>
                                setCameraVisible(false)
                            }
                        />

                        <Text
                            size="xl"
                            weight="bold"
                        >
                            Escanear producto
                        </Text>
                    </View>

                    {cameraVisible && (
                        <CameraView
                            style={styles.camera}
                            facing="back"
                            barcodeScannerSettings={{
                                barcodeTypes: [
                                    "ean13",
                                    "ean8",
                                    "upc_a",
                                    "upc_e",
                                    "code128",
                                    "code39",
                                    "itf14",
                                    "qr",
                                ],
                            }}
                            onBarcodeScanned={handleScan}
                        />
                    )}

                    <View style={styles.scannerFooter}>
                        <Text
                            color="textSecondary"
                            style={styles.centerText}
                        >
                            Coloca el código del producto frente a la cámara.
                        </Text>
                    </View>
                </Screen>
            </Modal>
        </Screen>
    );
}

export default function NewSale() {
    const { businessId } = useBusiness();

    const { user } = useAuth();

    if (!businessId || !user?.id) {
        return (
            <Screen>
                <View style={styles.center}>
                    <ActivityIndicator
                        color={tokens.colors.primary}
                    />

                    <Text color="textSecondary">
                        Preparando punto de venta...
                    </Text>
                </View>
            </Screen>
        );
    }

    return (
        <NewSaleContent
            key={`${businessId}:${user.id}`}
            businessId={businessId}
            userId={user.id}
        />
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
    },

    container: {
        paddingBottom: tokens.spacing[6],
        gap: tokens.spacing[6],
    },

    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
        padding: tokens.spacing[4],
        backgroundColor: tokens.colors.white,
    },

    section: {
        paddingHorizontal: tokens.spacing[4],
        gap: tokens.spacing[3],
    },

    card: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.white,
    },

    selectionCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.white,
    },

    emptyCard: {
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[6],
        gap: tokens.spacing[2],
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.white,
    },

    row: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
    },

    rowBetween: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing[3],
    },

    flex: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    totalRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing[2],
    },

    divider: {
        height: tokens.borderWidth.hairline,
        backgroundColor: tokens.colors.border,
    },

    total: {
        color: tokens.colors.primary,
    },

    warning: {
        color: tokens.colors.primary,
    },

    footer: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        borderTopWidth: tokens.borderWidth.thin,
        borderTopColor: tokens.colors.border,
        backgroundColor: tokens.colors.white,
    },

    modalOverlay: {
        flex: 1,
        justifyContent: "flex-end",
        backgroundColor: "rgba(0,0,0,0.35)",
    },

    modalContent: {
        height: "80%",
        backgroundColor: tokens.colors.white,
        borderTopLeftRadius: tokens.radius.lg,
        borderTopRightRadius: tokens.radius.lg,
        padding: tokens.spacing[4],
        gap: tokens.spacing[4],
    },

    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },

    optionRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: tokens.spacing[4],
        gap: tokens.spacing[3],
        borderBottomWidth: tokens.borderWidth.hairline,
        borderBottomColor: tokens.colors.border,
    },

    disabled: {
        opacity: 0.5,
    },

    center: {
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[6],
        gap: tokens.spacing[3],
    },

    centerText: {
        textAlign: "center",
    },

    camera: {
        flex: 1,
    },

    scannerFooter: {
        padding: tokens.spacing[4],
        backgroundColor: tokens.colors.white,
    },
});