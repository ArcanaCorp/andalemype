import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAuth } from "../features/auth/hooks/useAuth";
import { useOnboarding } from "../features/onboarding/hooks/useOnboarding";
import { getBillingAccess } from "../features/billing/services/billing.service";

export const BillingContext = createContext(undefined);

const VALID_STATUSES = [
    "active",
    "payment_required",
    "payment_pending",
    "license_required",
    "access_blocked",
    "onboarding_required",
    "select_business"
];

const createInitialState = (scope = null) => ({
    scope,
    status: scope ? "checking" : "idle",
    plans: [],
    license: null,
    payment: null,
    entitlements: [],
    isChecking: Boolean(scope),
    error: null
});

export function BillingProvider({ children }) {
    const { user } = useAuth();

    const { isReady, businessId } = useOnboarding();

    const scope = user?.id && isReady && businessId ? `${user.id}:${businessId}` : null;

    const [state, setState] = useState(() => createInitialState(scope));

    const requestRef = useRef(0);
    const approvedPayment = useRef(null);

    const refreshBilling = useCallback(async () => {
        if (!scope || !businessId) {
            return {
                success: false,
                error: "No existe un negocio seleccionado."
            };
        }

        const requestId = ++requestRef.current;

        setState(previous => ({
            ...(previous.scope === scope
                ? previous
                : createInitialState(scope)),
            isChecking: true,
            error: null
        }));

        const result = await getBillingAccess(businessId);

        if (requestId !== requestRef.current) {
            return {
                success: false,
                cancelled: true
            };
        }

        // El cobro puede confirmarse antes de que la licencia esté disponible.
        const approved = approvedPayment.current;
        if (approved?.scope === scope && (
            !result.success ||
            ["payment_required", "payment_pending"].includes(result.data?.status) ||
            (result.data?.status === "active" && !result.data.license)
        )) {
            setState({
                ...createInitialState(scope),
                status: "payment_pending",
                payment: approved.payment,
                isChecking: false
            });
            return result;
        }

        if (!result.success || !VALID_STATUSES.includes(result.data?.status)) {
            const error = result.error || "No se pudo verificar tu suscripción.";

            setState({
                ...createInitialState(scope),
                status: "error",
                isChecking: false,
                error
            });

            return {
                success: false,
                error
            };
        }

        const data = result.data;
        approvedPayment.current = null;

        setState({
            scope,
            status: data.status,
            plans: data.plans ?? [],
            license: data.license ?? null,
            payment: data.payment ?? null,
            entitlements: data.entitlements ?? [],
            isChecking: false,
            error: null
        });

        return result;

    }, [scope, businessId]);

    const confirmPayment = useCallback((paymentId) => {
        approvedPayment.current = {
            scope,
            payment: { payment_id: paymentId, status: "succeeded" }
        };
        return refreshBilling();
    }, [scope, refreshBilling]);

    useEffect(() => {
        requestRef.current += 1;
        approvedPayment.current = null;

        setState(createInitialState(scope));

        if (scope) {
            refreshBilling();
        }

        return () => {
            requestRef.current += 1;
        };
    }, [scope, refreshBilling]);

    useEffect(() => {
        if (!scope) return;

        const subscription = AppState.addEventListener(
            "change",
            nextState => {
                if (nextState === "active") {
                    refreshBilling();
                }
            }
        );

        return () => subscription.remove();

    }, [scope, refreshBilling]);

    const currentState = useMemo(() => (
        state.scope === scope
            ? state
            : createInitialState(scope)
    ), [state, scope]);

    const getPlanById = useCallback((priceId) => (
        currentState.plans.find(
            plan => plan.priceId === priceId
        ) ?? null
    ), [currentState.plans]);

    const hasFeature = useCallback((featureCode) => (
        currentState.status === "active" &&
        currentState.entitlements.some(
            item =>
                item.code === featureCode &&
                item.value !== false
        )
    ), [
        currentState.status,
        currentState.entitlements
    ]);

    const value = useMemo(() => ({
        status: currentState.status,

        plans: currentState.plans,
        license: currentState.license,
        payment: currentState.payment,
        entitlements: currentState.entitlements,

        isChecking: currentState.isChecking,
        error: currentState.error,

        hasActiveLicense: currentState.status === "active" && Boolean(currentState.license),

        requiresPayment: currentState.status === "payment_required",

        isPaymentPending: currentState.status === "payment_pending",

        requiresOwner: currentState.status === "license_required",

        confirmPayment,
        refreshBilling,
        getPlanById,
        hasFeature

    }), [
        currentState,
        confirmPayment,
        refreshBilling,
        getPlanById,
        hasFeature
    ]);

    return (
        <BillingContext.Provider value={value}>
            {children}
        </BillingContext.Provider>
    );
}
