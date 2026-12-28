import {
    useCallback,
    useMemo,
    useRef,
    useState,
} from "react";

import { useFocusEffect } from "expo-router";

import { useBusiness } from "../../business/hooks/useBusiness";

import {
    getCatalogSettings,
    getCatalogProducts,
    updateCatalogSettings,
    setCatalogPublished,
    setCatalogProductPublished,
    getCatalogPublicUrl,
    normalizeCatalogWhatsapp,
} from "../services/catalog.service";

const normalize = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

export function useCatalog({
    search = "",
    filter = "all",
} = {}) {
    const { businessId, business } = useBusiness();

    const id = businessId || business?.id;

    const [state, setState] = useState({
        businessId: null,
        business: null,
        settings: null,
        storefront: null,
        products: [],
        isLoading: true,
        isRefreshing: false,
        error: null,
    });

    const [isSaving, setIsSaving] = useState(false);

    const requestRef = useRef(0);
    const mutationRef = useRef(false);
    const currentBusiness = useRef(id);

    currentBusiness.current = id;

    // CARGAR CATÁLOGO

    const refresh = useCallback(async () => {
        if (!id || mutationRef.current) return;

        const request = ++requestRef.current;

        setState((previous) => ({
            ...previous,
            businessId: id,

            products:
                previous.businessId === id
                    ? previous.products
                    : [],

            storefront:
                previous.businessId === id
                    ? previous.storefront
                    : null,

            isLoading: previous.businessId !== id,
            isRefreshing: previous.businessId === id,
            error: null,
        }));

        try {
            const [configuration, products] =
                await Promise.all([
                    getCatalogSettings(id),
                    getCatalogProducts(id),
                ]);

            if (
                request !== requestRef.current ||
                currentBusiness.current !== id
            ) return;

            setState({
                businessId: id,
                business: configuration.business,
                settings: configuration.settings,
                storefront: configuration.storefront,
                products,
                isLoading: false,
                isRefreshing: false,
                error: null,
            });
        } catch (error) {
            if (
                request !== requestRef.current ||
                currentBusiness.current !== id
            ) return;

            setState((previous) => ({
                ...previous,
                isLoading: false,
                isRefreshing: false,
                error: error.message,
            }));
        }
    }, [id]);

    useFocusEffect(
        useCallback(() => {
            refresh();
        }, [refresh])
    );

    // EJECUTAR OPERACIONES

    const executeMutation = useCallback(
        async (operation, applyResult) => {
            if (!id) {
                throw new Error("No se encontró el negocio.");
            }

            if (mutationRef.current) {
                throw new Error("Hay una operación en proceso.");
            }

            mutationRef.current = true;
            requestRef.current += 1;

            setIsSaving(true);

            setState((previous) => ({
                ...previous,
                isRefreshing: false,
            }));

            try {
                const result = await operation();

                if (currentBusiness.current === id) {
                    setState((previous) =>
                        applyResult(previous, result)
                    );
                }

                return result;
            } finally {
                mutationRef.current = false;
                setIsSaving(false);
            }
        },
        [id]
    );

    // GUARDAR CONFIGURACIÓN

    const updateSettings = useCallback(
        (storefront, changes) => {
            return executeMutation(
                () =>
                    updateCatalogSettings(
                        id,
                        storefront,
                        changes
                    ),

                (previous, result) => ({
                    ...previous,
                    storefront: result,
                })
            );
        },
        [id, executeMutation]
    );

    // PUBLICAR CATÁLOGO

    const toggleCatalog = useCallback(
        (storefront) => {
            return executeMutation(
                () =>
                    setCatalogPublished(
                        id,
                        storefront,
                        !storefront.is_published
                    ),

                (previous, result) => ({
                    ...previous,
                    storefront: result,
                })
            );
        },
        [id, executeMutation]
    );

    // PUBLICAR PRODUCTO

    const toggleProduct = useCallback(
        (product) => {
            return executeMutation(
                () =>
                    setCatalogProductPublished(
                        id,
                        product,
                        !product.is_published
                    ),

                (previous, result) => ({
                    ...previous,

                    products: previous.products.map((item) =>
                        item.id === result.id
                            ? { ...item, ...result }
                            : item
                    ),
                })
            );
        },
        [id, executeMutation]
    );

    const belongsToBusiness = state.businessId === id;

    const products = useMemo(
        () =>
            belongsToBusiness
                ? state.products
                : [],
        [belongsToBusiness, state.products]
    );

    // BUSCAR Y FILTRAR PRODUCTOS

    const filteredProducts = useMemo(() => {
        const query = normalize(search);

        return products.filter((product) => {
            if (
                filter === "published" &&
                !product.is_published
            ) return false;

            if (
                filter === "unpublished" &&
                product.is_published
            ) return false;

            if (!query) return true;

            return [
                product.name,
                product.sku,
                product.category_name,
            ].some((value) =>
                normalize(value).includes(query)
            );
        });
    }, [products, search, filter]);

    const settings = belongsToBusiness
        ? state.settings
        : null;

    const storefront = belongsToBusiness
        ? state.storefront
        : null;

    return {
        businessId: id,

        business: belongsToBusiness
            ? state.business
            : null,

        settings,
        storefront,

        products,
        filteredProducts,

        total: products.length,

        publishedCount: products.filter(
            (product) => product.is_published
        ).length,

        publicUrl: getCatalogPublicUrl(id),

        whatsapp: normalizeCatalogWhatsapp(
            settings?.whatsapp,
            state.business?.country_code
        ),

        isPublished: storefront?.is_published ?? false,

        isLoading:
            !belongsToBusiness || state.isLoading,

        isRefreshing:
            belongsToBusiness && state.isRefreshing,

        isSaving,

        error: belongsToBusiness
            ? state.error
            : null,

        refresh,
        updateSettings,
        toggleCatalog,
        toggleProduct,
    };
}