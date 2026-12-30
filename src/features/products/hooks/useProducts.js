import { useSyncRefresh } from "../../../sync/useSyncRefresh";
import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useBusiness } from "../../business/hooks/useBusiness";
import { getProducts, getCategories } from "../services/products.service";

export const useProducts = ({ search = "", filter = "all", categoryId = null } = {}) => {
    
    const { businessId } = useBusiness();

    const requestId = useRef(0);
    const moreLock = useRef(null);

    const key = JSON.stringify([
        businessId,
        search,
        filter,
        categoryId,
    ]);

    const [state, setState] = useState({
        key: null,
        rows: [],
        nextCursor: null,
        hasMore: false,
        isLoading: true,
        isRefreshing: false,
        isLoadingMore: false,
        error: null,
    });

    const refresh = useCallback(async () => {
        const currentRequest = ++requestId.current;
        moreLock.current = null;

        setState((previous) => ({
            key,
            rows: previous.key === key ? previous.rows : [],
            nextCursor: null,
            hasMore: false,
            isLoading: previous.key !== key || !previous.rows.length,
            isRefreshing: previous.key === key && Boolean(previous.rows.length),
            isLoadingMore: false,
            error: null,
        }));

        try {
            if (!businessId) {
                throw new Error("No se encontró el negocio.");
            }

            let result;

            if (filter === "categories") {
                const categories = await getCategories(businessId);

                result = {
                    rows: categories.filter((category) =>
                        category.name.toLowerCase().includes(
                            search.trim().toLowerCase()
                        )
                    ),
                    next_cursor: null,
                    has_more: false,
                };
            } else {
                result = await getProducts(businessId, {
                    search,
                    filter,
                    categoryId,
                });
            }

            if (requestId.current !== currentRequest) return;

            setState({
                key,
                rows: result.rows,
                nextCursor: result.next_cursor,
                hasMore: result.has_more,
                isLoading: false,
                isRefreshing: false,
                isLoadingMore: false,
                error: null,
            });

        } catch (error) {
            if (requestId.current !== currentRequest) return;

            setState((previous) => ({
                ...previous,
                isLoading: false,
                isRefreshing: false,
                error: error.message,
            }));
        }
    }, [key, businessId, search, filter, categoryId]);

    useFocusEffect(
        useCallback(() => {
            const timer = setTimeout(refresh, 250);

            return () => {
                clearTimeout(timer);
                requestId.current += 1;
                moreLock.current = null;
            };
        }, [refresh])
    );

    useSyncRefresh(refresh);

    const loadMore = useCallback(async () => {
        if (
            state.key !== key ||
            state.isLoading ||
            state.isRefreshing ||
            !state.hasMore ||
            !state.nextCursor ||
            moreLock.current
        ) return;

        const currentRequest = requestId.current;
        const lock = {};

        moreLock.current = lock;

        setState((previous) => ({
            ...previous,
            isLoadingMore: true,
        }));

        try {
            const result = await getProducts(businessId, {
                search,
                filter,
                categoryId,
                cursor: state.nextCursor,
            });

            if (requestId.current !== currentRequest) return;

            setState((previous) => {
                const rows = new Map(
                    previous.rows.map((item) => [item.id, item])
                );

                result.rows.forEach((item) => {
                    rows.set(item.id, item);
                });

                return {
                    ...previous,
                    rows: [...rows.values()],
                    nextCursor: result.next_cursor,
                    hasMore: result.has_more,
                    isLoadingMore: false,
                    error: null,
                };
            });

        } catch (error) {
            if (requestId.current !== currentRequest) return;

            setState((previous) => ({
                ...previous,
                isLoadingMore: false,
                error: error.message,
            }));
        } finally {
            if (moreLock.current === lock) {
                moreLock.current = null;
            }
        }
    }, [
        state,
        key,
        businessId,
        search,
        filter,
        categoryId,
    ]);

    const isCurrent = state.key === key;

    return {
        products: isCurrent && filter !== "categories"
            ? state.rows
            : [],

        categories: isCurrent && filter === "categories"
            ? state.rows
            : [],

        isLoading: !isCurrent || state.isLoading,
        isRefreshing: isCurrent && state.isRefreshing,
        isLoadingMore: isCurrent && state.isLoadingMore,

        error: isCurrent ? state.error : null,

        refresh,
        loadMore,
    };
};