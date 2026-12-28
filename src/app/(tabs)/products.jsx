import { useCallback, useEffect, useRef, useState } from "react";
import { View, StyleSheet, FlatList, ActivityIndicator, Alert, RefreshControl, Pressable } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Search, Plus, PackageOpen } from "lucide-react-native";

import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import ChipGroup from "../../components/ui/ChipGroup";
import BottomSheetSelect from "../../components/ui/BottomSheetSelect";
import ProductImage from "../../features/products/components/ProductImage";
import { useToast } from "../../components/ui/Toast";

import { tokens } from "../../theme/tokens";

import { useBusiness } from "../../features/business/hooks/useBusiness";
import { useProducts } from "../../features/products/hooks/useProducts";

import { createProducts, formatMoney, getCategories } from "../../features/products/services/products.service";
import { exportProducts, downloadProductsTemplate } from "../../features/products/services/products-file.service";
import { readProductsFile } from "../../features/products/services/products-import.service";

const filters = [
    { label: "Todos", value: "all" },
    { label: "Activos", value: "active" },
    { label: "Stock bajo", value: "low_stock" },
    { label: "Agotados", value: "out_of_stock" },
    { label: "Categorías", value: "categories" },
];

export default function Products() {

    const router = useRouter();
    const toast = useToast();

    const { businessId } = useBusiness();

    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("all");
    const [category, setCategory] = useState(null);
    const [categoryOpen, setCategoryOpen] = useState(false);
    const [categoryOptions, setCategoryOptions] = useState([]);
    const [categoryLoading, setCategoryLoading] = useState(false);
    const currentBusiness = useRef(businessId);
    currentBusiness.current = businessId;
    useEffect(() => { setCategory(null); setCategoryOptions([]); setCategoryOpen(false); }, [businessId]);
    const [isBusy, setIsBusy] = useState(false);

    const operationLock = useRef(false);
    const pendingImport = useRef(null);

    const { products, isLoading, isRefreshing, isLoadingMore, error, refresh, loadMore } = useProducts({ search, filter, categoryId: category?.id });

    const refreshRef = useRef(refresh);
    refreshRef.current = refresh;
    const focusedOnce = useRef(false);
    useFocusEffect(useCallback(() => {
        if (focusedOnce.current) refreshRef.current();
        focusedOnce.current = true;
    }, []));

    const selectFilter = async (value) => {
        if (value !== "categories") {
            setFilter(value);
            return;
        }
        if (!businessId || categoryLoading) return;
        setCategoryLoading(true);
        try {
            const rows = await getCategories(businessId);
            if (currentBusiness.current !== businessId) return;
            setCategoryOptions(rows);
            setCategoryOpen(true);
        } catch (e) {
            if (currentBusiness.current === businessId) toast.warning(e.message);
        } finally { setCategoryLoading(false); }
    };

    const handleExport = async (template = false) => {
        if (operationLock.current) return;

        operationLock.current = true;
        setIsBusy(true);

        try {
            if (template) {
                await downloadProductsTemplate();
            } else {
                await exportProducts(businessId);
            }
        } catch (error) {
            toast.warning(error.message);
        } finally {
            operationLock.current = false;
            setIsBusy(false);
        }
    };

    const handleExportMenu = () => {
        Alert.alert("Exportar productos", "Selecciona una opción.", [
            {
                text: "Cancelar",
                style: "cancel",
            },
            {
                text: "Descargar plantilla",
                onPress: () => handleExport(true),
            },
            {
                text: "Exportar catálogo",
                onPress: () => handleExport(false),
            },
        ]);
    };

    const handleImport = async () => {

        if (operationLock.current || !businessId) return;
        const targetBusiness = businessId;

        operationLock.current = true;
        setIsBusy(true);

        try {
            const request = pendingImport.current?.businessId === businessId ? pendingImport.current.request : await readProductsFile();
            
            console.log(request);
            
            if (!request) return;

            const confirmed = await new Promise((resolve) => {
                Alert.alert(
                    "Importar productos",
                    `Se registrarán ${request.rows.length} productos.`,
                    [
                        {
                            text: "Cancelar",
                            style: "cancel",
                            onPress: () => resolve(false),
                        },
                        {
                            text: "Importar",
                            onPress: () => resolve(true),
                        },
                    ],
                    { cancelable: false }
                );
            });

            if (!confirmed || currentBusiness.current !== targetBusiness) return;

            pendingImport.current = { businessId, request };

            const result = await createProducts(businessId, request);

            pendingImport.current = null;

            toast.success(`${result.created} productos registrados.`);

            await refresh();

        } catch (error) {
            console.log(error);
            toast.warning(error.message);
        } finally {
            operationLock.current = false;
            setIsBusy(false);
        }
    };

    const handleImportMenu = () => {

        if (pendingImport.current?.businessId !== businessId) {
            handleImport();
            return;
        }

        Alert.alert(
            "Importación pendiente",
            "Puedes reintentar la misma importación sin duplicar la operación.",
            [
                {
                    text: "Cancelar",
                    style: "cancel",
                },
                {
                    text: "Otro archivo",
                    onPress: () => {
                        pendingImport.current = null;
                        handleImport();
                    },
                },
                {
                    text: "Reintentar",
                    onPress: handleImport,
                },
            ]
        );
    };

    const renderHeader = () => (
        <View style={styles.header}>
            <View style={styles.rowA}>
                <Text size="3xl" weight="bold">
                    Productos
                </Text>

                <View style={styles.optionsHead}>
                    <Button variant="ghostSecondary" size="sm" disabled={isBusy} onPress={handleExportMenu}>Exportar</Button>
                    <Button variant="ghostSecondary" size="sm" disabled={isBusy} onPress={handleImportMenu}>Importar</Button>
                </View>
            </View>

            <View style={styles.rowB}>
                <Input
                    placeholder="Buscar por nombre, SKU o categoría"
                    icon={Search}
                    value={search}
                    onChangeText={setSearch}
                />

                <ChipGroup
                    options={filters}
                    value={filter === "all" && category ? "categories" : filter}
                    onChange={selectFilter}
                />

                {category && (
                    <Button
                        variant="link"
                        onPress={() => setCategory(null)}
                    >
                        {category.name} · Quitar filtro
                    </Button>
                )}
            </View>

            {(isBusy || categoryLoading) && (
                <ActivityIndicator
                    color={tokens.colors.primary}
                />
            )}

            {error && (
                <Text size="sm" color="textSecondary">
                    {error}
                </Text>
            )}
        </View>
    );

    const renderProduct = ({ item }) => {

        const stock = Number(item.stock);


        const stockLabel = !item.track_inventory
            ? "Sin control de stock"
            : stock <= 0
                ? "Agotado"
                : `${stock} ${item.unit}`;

        return (
            <Pressable style={styles.productCard} accessibilityRole="button"
                onPress={() => router.push({ pathname: "/(stack)/product/[id]", params: { id: item.id } })}>
                <ProductImage businessId={businessId} image={item.images?.[0]} />

                <View style={styles.productInfo}>
                    <Text weight="semibold">
                        {item.name}
                    </Text>

                    <Text size="xs" color="textSecondary">
                        {item.sku || "Sin SKU"}
                        {" · "}
                        {item.category_name || "Sin categoría"}
                    </Text>

                    <Text size="sm" color="textSecondary">
                        {stockLabel}
                    </Text>

                    {!item.is_active && (
                        <Text size="xs" color="textSecondary">
                            Inactivo
                        </Text>
                    )}
                </View>

                <Text weight="bold">
                    {formatMoney(item.price_minor)}
                </Text>
            </Pressable>
        );
    };

    const renderEmpty = () => {
        if (isLoading) {
            return (
                <View style={styles.empty}>
                    <ActivityIndicator
                        color={tokens.colors.primary}
                    />
                </View>
            );
        }

        return (
            <View style={styles.empty}>
                <PackageOpen
                    size={tokens.iconSize.xl}
                    color={tokens.colors.gray}
                />

                <Text weight="semibold">
                    {error
                        ? "No se pudieron consultar los productos"
                        : "No hay productos"}
                </Text>

                <Text
                    color="textSecondary"
                    style={styles.centerText}
                >
                    {error
                        ? "Desliza hacia abajo para reintentar."
                        : "Registra productos manualmente o impórtalos desde Excel."}
                </Text>
            </View>
        );
    };

    return (
        <View style={styles.screen}>
            <FlatList
                data={products}
                keyExtractor={(item) => item.id}
                renderItem={renderProduct}
                ListHeaderComponent={renderHeader()}
                ListEmptyComponent={renderEmpty}
                ListFooterComponent={isLoadingMore ? <ActivityIndicator color={tokens.colors.primary}/> : null}
                contentContainerStyle={styles.container}
                showsVerticalScrollIndicator={false}
                onEndReached={loadMore}
                onEndReachedThreshold={0.4}
                keyboardShouldPersistTaps="handled"
                refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} colors={[tokens.colors.primary]} tintColor={tokens.colors.primary} />}
            />

            <BottomSheetSelect
                visible={categoryOpen}
                onClose={() => setCategoryOpen(false)}
                title="Categorías"
                searchable
                searchPlaceholder="Buscar categoría"
                options={[
                    { label: "Todas las categorías", value: "all" },
                    ...categoryOptions.map((item) => ({ label: item.name, value: item.id })),
                ]}
                value={category?.id ?? "all"}
                onChange={(id) => setCategory(categoryOptions.find((item) => item.id === id) ?? null)}
            />
            <Button style={styles.floating} icon={Plus} iconOnly size="lg" disabled={isBusy} onPress={() => router.push("/(stack)/product/new")}/>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
    },

    container: {
        paddingBottom: tokens.spacing[8] + tokens.size.touch,
        gap: tokens.spacing[3],
    },

    header: {
        gap: tokens.spacing[4],
        padding: tokens.spacing[4],
        backgroundColor: tokens.colors.white,
    },

    rowA: {
        alignItems: "center",
        flexDirection: "row",
        justifyContent: "space-between",
    },

    optionsHead: {
        flexDirection: "row",
        gap: tokens.spacing[2],
    },

    rowB: {
        gap: tokens.spacing[3],
    },

    productCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
        padding: tokens.spacing[4],
        marginHorizontal: tokens.spacing[4],
        backgroundColor: tokens.colors.surface,
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.hairline,
        borderColor: tokens.colors.border,
    },

    productIcon: {
        padding: tokens.spacing[3],
        backgroundColor: tokens.colors.surfaceSecondary,
        borderRadius: tokens.radius.md,
    },

    productInfo: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    empty: {
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[6],
        gap: tokens.spacing[3],
    },

    centerText: {
        textAlign: "center",
    },

    floating: {
        position: 'absolute',
        bottom: 20,
        right: 20,
    },
});