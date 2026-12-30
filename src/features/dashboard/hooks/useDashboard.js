import { useSyncRefresh } from "../../../sync/useSyncRefresh";
import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useBusiness } from "../../business/hooks/useBusiness";
import { getDashboard } from "../services/dashboard.service";

const initialState = {
    businessId: null,
    dashboard: null,
    isLoading: true,
    isRefreshing: false,
    error: null,
};

export const useDashboard = () => {

    const { businessId } = useBusiness();

    const [state, setState] = useState(initialState);

    const requestRef = useRef(0);

    const activeRequest = useRef(null);

    const currentBusiness = useRef(businessId);

    currentBusiness.current = businessId;

    // CONSULTAR DASHBOARD

    const refresh = useCallback(async () => {

        if (
            activeRequest.current?.businessId === businessId
        ) {
            return;
        }

        const request = {
            id: ++requestRef.current,
            businessId,
        };

        activeRequest.current = request;

        if (!businessId) {

            setState({
                ...initialState,
                businessId,
                isLoading: false,
                error: "No se encontró el negocio.",
            });

            activeRequest.current = null;

            return;
        }

        // PREPARAR ESTADOS

        setState((previous) => {

            const hasData =
                previous.businessId === businessId &&
                Boolean(previous.dashboard);

            return {
                businessId,

                dashboard: hasData
                    ? previous.dashboard
                    : null,

                isLoading: !hasData,
                isRefreshing: hasData,
                error: null,
            };
        });

        try {

            const dashboard = await getDashboard(
                businessId
            );

            // EVITAR RESPUESTAS OBSOLETAS

            if (
                requestRef.current !== request.id ||
                currentBusiness.current !== businessId
            ) {
                return;
            }

            setState({
                businessId,
                dashboard,
                isLoading: false,
                isRefreshing: false,
                error: null,
            });

        } catch (error) {

            if (
                requestRef.current !== request.id ||
                currentBusiness.current !== businessId
            ) {
                return;
            }

            setState((previous) => ({
                ...previous,
                businessId,
                isLoading: false,
                isRefreshing: false,
                error: error.message,
            }));

        } finally {

            if (activeRequest.current === request) {
                activeRequest.current = null;
            }
        }

    }, [businessId]);

    useSyncRefresh(refresh);

    // ACTUALIZAR AL ENTRAR A LA PANTALLA

    useFocusEffect(
        useCallback(() => {

            refresh();

            return () => {
                requestRef.current += 1;
                activeRequest.current = null;
            };

        }, [refresh])
    );

    const currentState =
        state.businessId === businessId
            ? state
            : initialState;

    return {
        dashboard: currentState.dashboard,

        sales: currentState.dashboard?.sales ?? null,

        inventory: currentState.dashboard?.inventory ?? null,

        alerts: currentState.dashboard?.alerts ?? [],

        recentMovements: currentState.dashboard?.recentMovements ?? [],

        isLoading: currentState.isLoading,

        isRefreshing: currentState.isRefreshing,

        error: currentState.error,

        refresh,
    };
};