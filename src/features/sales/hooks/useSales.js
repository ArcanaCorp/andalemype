import { useSyncRefresh } from "../../../sync/useSyncRefresh";
import {
    useState,
    useEffect,
    useRef,
    useCallback,
    useMemo,
} from "react";

import { useFocusEffect } from "expo-router";

import {
    getSales,
    getSalesDateRange,
    getSalesPaymentMethods,
} from "../services/sales.service";

export function useSales(
    businessId,
    timezone = "America/Lima"
) {
    const [sales, setSales] = useState([]);

    const [period, setPeriod] =
        useState("today");

    const [status, setStatus] =
        useState("all");

    const [paymentMethodId, setPaymentMethodId] =
        useState("all");

    const [paymentMethods, setPaymentMethods] =
        useState([]);

    const [paymentMethodsError, setPaymentMethodsError] =
        useState(null);

    const [search, setSearch] =
        useState("");

    const [debouncedSearch, setDebouncedSearch] =
        useState("");

    const [summary, setSummary] =
        useState(null);

    const [loading, setLoading] =
        useState(true);

    const [loadingMore, setLoadingMore] =
        useState(false);

    const [hasMore, setHasMore] =
        useState(false);

    const [error, setError] =
        useState(null);

    const [loadMoreError, setLoadMoreError] =
        useState(null);

    const requestRef = useRef(0);
    const busyRef = useRef(false);
    const nextOffsetRef = useRef(0);

    // DEBOUNCE DEL BUSCADOR

    useEffect(() => {
        const timeout = setTimeout(() => {
            setDebouncedSearch(search.trim());
        }, 350);

        return () => clearTimeout(timeout);
    }, [search]);

    // CARGAR MÉTODOS DE PAGO

    useFocusEffect(
        useCallback(() => {
            let active = true;

            if (!businessId) return;

            setPaymentMethodsError(null);

            getSalesPaymentMethods(businessId)
                .then((result) => {
                    if (active) {
                        setPaymentMethods(result);
                    }
                })
                .catch((err) => {
                    if (active) {
                        setPaymentMethodsError(err.message);
                    }
                });

            return () => {
                active = false;
            };
        }, [businessId])
    );

    const paymentOptions = useMemo(
        () => [
            {
                label: "Todos",
                value: "all",
            },
            ...paymentMethods.map((method) => ({
                label: method.deleted_at
                    ? `${method.name} (Archivado)`
                    : method.name,
                value: method.id,
            })),
        ],
        [paymentMethods]
    );

    // CONSTRUIR FILTROS

    const buildQuery = useCallback(
        (offset = 0) => ({
            ...getSalesDateRange(
                period,
                timezone
            ),

            search: debouncedSearch,
            status,

            paymentMethodId:
                paymentMethodId === "all"
                    ? null
                    : paymentMethodId,

            offset,
        }),
        [
            period,
            timezone,
            debouncedSearch,
            status,
            paymentMethodId,
        ]
    );

    // CARGAR VENTAS

    const loadSales = useCallback(async () => {
        if (!businessId) return;

        const requestId =
            ++requestRef.current;

        busyRef.current = true;
        nextOffsetRef.current = 0;

        setLoading(true);
        setLoadingMore(false);
        setError(null);
        setLoadMoreError(null);

        setSales([]);
        setSummary(null);
        setHasMore(false);

        try {
            const result = await getSales(
                businessId,
                buildQuery(0)
            );

            if (
                requestId !== requestRef.current
            ) {
                return;
            }

            setSales(result.rows);

            setSummary({
                count: result.count,
                completedCount: result.completedCount,
                totalMinor: result.totalMinor,
                averageMinor: result.averageMinor,
            });

            nextOffsetRef.current =
                result.nextOffset;

            setHasMore(result.hasMore);
        } catch (err) {
            if (
                requestId === requestRef.current
            ) {
                setError(
                    err.message ||
                    "No se pudieron cargar las ventas."
                );
            }
        } finally {
            if (
                requestId === requestRef.current
            ) {
                busyRef.current = false;
                setLoading(false);
            }
        }
    }, [businessId, buildQuery]);

    useFocusEffect(
        useCallback(() => {
            loadSales();

            return () => {
                requestRef.current += 1;
                busyRef.current = false;
            };
        }, [loadSales])
    );

    useSyncRefresh(loadSales);

    // PAGINACIÓN

    const loadMore = useCallback(async () => {
        if (
            !businessId ||
            !hasMore ||
            busyRef.current
        ) {
            return;
        }

        const requestId =
            requestRef.current;

        busyRef.current = true;

        setLoadingMore(true);
        setLoadMoreError(null);

        try {
            const result = await getSales(
                businessId,
                buildQuery(nextOffsetRef.current)
            );

            if (
                requestId !== requestRef.current
            ) {
                return;
            }

            setSales((current) => {
                const records = new Map(
                    current.map((sale) => [
                        sale.id,
                        sale,
                    ])
                );

                for (const sale of result.rows) {
                    records.set(
                        sale.id,
                        sale
                    );
                }

                return Array.from(
                    records.values()
                );
            });

            setSummary({
                count: result.count,
                completedCount: result.completedCount,
                totalMinor: result.totalMinor,
                averageMinor: result.averageMinor,
            });

            nextOffsetRef.current =
                result.nextOffset;

            setHasMore(result.hasMore);
        } catch (err) {
            if (
                requestId === requestRef.current
            ) {
                setLoadMoreError(err.message);
            }
        } finally {
            if (
                requestId === requestRef.current
            ) {
                busyRef.current = false;

                setLoadingMore(false);
            }
        }
    }, [businessId, hasMore, buildQuery]);

    const resetFilters = useCallback(() => {
        setPeriod("today");
        setStatus("all");
        setPaymentMethodId("all");
        setSearch("");
        setDebouncedSearch("");
    }, []);

    return {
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

        refresh: loadSales,
        loadMore,
        resetFilters,
    };
}