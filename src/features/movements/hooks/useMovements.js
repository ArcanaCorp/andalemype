import { useSyncRefresh } from "../../../sync/useSyncRefresh";
import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import { useBusiness } from "../../business/hooks/useBusiness";
import { getMovements } from "../services/movements.service";

// DEBOUNCE

export const useDebouncedValue = (
    value,
    delay = 300
) => {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebounced(value);
        }, delay);

        return () => clearTimeout(timer);
    }, [value, delay]);

    return debounced;
};

// ESTADO INICIAL DE PAGINACIÓN

const initialState = {
    rows: [],
    cursor: null,
    hasMore: false,
    loading: true,
    refreshing: false,
    loadingMore: false,
    error: null,
};

// PAGINACIÓN REUTILIZABLE

export const useMovementPages = ({
    enabled = true,
    scope,
    requestPage,
}) => {

    const [state, setState] = useState(initialState);

    const live = useRef({
        generation: 0,
        scope,
        busy: false,
        cursor: null,
        hasMore: false,
    });

    const currentScope = useRef(scope);

    currentScope.current = scope;

    // CONSULTAR O ACTUALIZAR DATOS

    const refresh = useCallback(
        async (showRefresh = true) => {

            const generation =
                live.current.generation + 1;

            live.current = {
                generation,
                scope,
                busy: true,
                cursor: null,
                hasMore: false,
            };

            if (!enabled) {
                live.current.busy = false;

                setState({
                    ...initialState,
                    loading: false,
                });

                return;
            }

            setState((previous) => ({
                ...initialState,

                rows: showRefresh
                    ? previous.rows
                    : [],

                loading: !showRefresh,
                refreshing: showRefresh,
            }));

            try {
                const page = await requestPage(null);

                // IGNORAR RESPUESTAS OBSOLETAS

                if (
                    live.current.generation !== generation ||
                    currentScope.current !== scope
                ) {
                    return;
                }

                live.current = {
                    generation,
                    scope,
                    busy: false,
                    cursor: page.next_cursor,
                    hasMore: Boolean(page.has_more),
                };

                setState({
                    ...initialState,
                    rows: page.rows ?? [],
                    cursor: page.next_cursor,
                    hasMore: Boolean(page.has_more),
                    loading: false,
                });

            } catch (error) {
                if (
                    live.current.generation !== generation ||
                    currentScope.current !== scope
                ) {
                    return;
                }

                live.current.busy = false;

                setState({
                    ...initialState,
                    loading: false,
                    error: error.message,
                });
            }
        },
        [enabled, scope, requestPage]
    );

    useSyncRefresh(refresh);

    // ESCUCHAR CAMBIOS EN LA CONSULTA

    useEffect(() => {

        refresh(false);

        return () => {
            live.current.generation += 1;
            live.current.busy = false;
        };

    }, [refresh]);

    // CARGAR SIGUIENTE PÁGINA

    const loadMore = useCallback(async () => {

        const current = live.current;

        if (
            !enabled ||
            current.scope !== scope ||
            current.busy ||
            !current.hasMore ||
            !current.cursor
        ) {
            return;
        }

        current.busy = true;

        setState((previous) => ({
            ...previous,
            loadingMore: true,
            error: null,
        }));

        try {
            const page = await requestPage(
                current.cursor
            );

            if (
                live.current !== current ||
                currentScope.current !== scope
            ) {
                return;
            }

            current.cursor = page.next_cursor;
            current.hasMore = Boolean(page.has_more);

            setState((previous) => {

                const existingIds = new Set(
                    previous.rows.map((row) => row.id)
                );

                const newRows = (
                    page.rows ?? []
                ).filter(
                    (row) => !existingIds.has(row.id)
                );

                return {
                    ...previous,
                    rows: [
                        ...previous.rows,
                        ...newRows,
                    ],
                    cursor: page.next_cursor,
                    hasMore: Boolean(page.has_more),
                    loadingMore: false,
                };
            });

        } catch (error) {

            if (
                live.current === current &&
                currentScope.current === scope
            ) {
                setState((previous) => ({
                    ...previous,
                    loadingMore: false,
                    error: error.message,
                }));
            }

        } finally {
            if (live.current === current) {
                current.busy = false;
            }
        }

    }, [enabled, scope, requestPage]);

    const visibleState =
        live.current.scope === scope
            ? state
            : initialState;

    return {
        ...visibleState,
        refresh,
        loadMore,
    };
};

// HOOK PRINCIPAL DE MOVIMIENTOS

export const useMovements = ({
    search = "",
    filter = "all",
} = {}) => {

    const { businessId } = useBusiness();

    const query = useDebouncedValue(search);

    // PREPARAR CONSULTA

    const requestPage = useCallback(
        (cursor) => {
            return getMovements(
                businessId,
                {
                    search: query,
                    filter,
                    cursor,
                }
            );
        },
        [businessId, query, filter]
    );

    // PAGINACIÓN

    const result = useMovementPages({
        enabled: Boolean(businessId),

        scope: JSON.stringify([
            businessId,
            query,
            filter,
        ]),

        requestPage,
    });

    return {
        movements: result.rows,

        // ESTADOS

        isLoading: result.loading,
        isRefreshing: result.refreshing,
        isLoadingMore: result.loadingMore,
        hasMore: result.hasMore,
        error: result.error,

        // ACCIONES

        refresh: result.refresh,
        loadMore: result.loadMore,
    };
};
