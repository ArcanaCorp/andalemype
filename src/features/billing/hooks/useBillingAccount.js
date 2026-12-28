import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useOnboarding } from "../../onboarding/hooks/useOnboarding";
import { getBillingAccount } from "../services/billing-account.service";

export const useBillingAccount = () => {

    const { businessId } = useOnboarding();

    const requestId = useRef(0);

    const [state, setState] = useState({
        businessId: null,
        data: null,
        isLoading: true,
        error: null,
    });

    const refresh = useCallback(async () => {
        const currentRequest = ++requestId.current;

        if (!businessId) {
            setState({
                businessId: null,
                data: null,
                isLoading: false,
                error: "No se encontró el negocio.",
            });

            return;
        }

        setState((previous) => ({
            businessId,
            data: previous.businessId === businessId
                ? previous.data
                : null,
            isLoading: true,
            error: null,
        }));

        const result = await getBillingAccount(businessId);

        if (requestId.current !== currentRequest) return;

        setState((previous) => ({
            businessId,
            data: result.success ? result.data : previous.data,
            isLoading: false,
            error: result.success ? null : result.error,
        }));
    }, [businessId]);

    useFocusEffect(
        useCallback(() => {
            refresh();

            return () => {
                requestId.current += 1;
            };
        }, [refresh])
    );

    const isCurrent = state.businessId === businessId;
    const data = isCurrent ? state.data : null;

    return {
        business: data?.business ?? null,
        subscription: data?.subscription ?? null,
        payments: data?.payments ?? [],
        invoices: data?.invoices ?? [],
        changeOptions: data?.changeOptions ?? [],
        canUpgrade: data?.canUpgrade ?? false,
        isLoading: !isCurrent || state.isLoading,
        error: isCurrent ? state.error : null,
        refresh,
    };
};