import { createContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import { getOnboardingStatus, completeOnboarding } from "../features/onboarding/services/onboarding.service";

export const OnboardingContext = createContext(undefined);

const createInitialState = (userId = null) => ({
    userId,
    status: userId ? "checking" : "idle",
    businesses: [],
    organizations: [],
    selectedBusinessId: null,
    isChecking: Boolean(userId),
    isCompleting: false,
    error: null
});

const VALID_STATUSES = [
    "onboarding_required",
    "ready",
    "select_business",
    "access_blocked"
];

const normalizeOnboarding = (data, previousBusinessId) => {
    const businesses = Array.isArray(data.businesses)
        ? data.businesses
        : [];

    const organizations = Array.isArray(data.organizations)
        ? data.organizations
        : [];

    const previousBusiness = businesses.find(
        item => item.business_id === previousBusinessId
    );

    let selectedBusinessId = null;

    if (previousBusiness) {
        selectedBusinessId = previousBusiness.business_id;
    } else if (businesses.length === 1) {
        selectedBusinessId = businesses[0].business_id;
    }

    const status = ["ready", "select_business"].includes(data.status)
        && selectedBusinessId
        ? "ready"
        : data.status;

    return {
        status,
        businesses,
        organizations,
        selectedBusinessId
    };
};

export function OnboardingProvider({ children }) {
    const { user } = useAuth();

    const userId = user?.id ?? null;

    const [state, setState] = useState(
        () => createInitialState(userId)
    );

    const requestRef = useRef(0);
    const completingRef = useRef(null);

    const refreshOnboarding = useCallback(async () => {
        if (!userId) {
            return {
                success: false,
                error: "No existe una sesión activa."
            };
        }

        const requestId = ++requestRef.current;

        setState(previous => ({
            ...(previous.userId === userId
                ? previous
                : createInitialState(userId)),
            status: "checking",
            isChecking: true,
            error: null
        }));

        const result = await getOnboardingStatus();

        if (requestId !== requestRef.current) {
            return {
                success: false,
                cancelled: true
            };
        }

        if (
            !result.success ||
            !VALID_STATUSES.includes(result.data?.status)
        ) {
            const error = result.error
                || "No se pudo verificar tu negocio.";

            setState(previous => ({
                ...previous,
                status: "error",
                isChecking: false,
                error
            }));

            return {
                success: false,
                error
            };
        }

        setState(previous => ({
            ...previous,
            ...normalizeOnboarding(
                result.data,
                previous.selectedBusinessId
            ),
            userId,
            isChecking: false,
            error: null
        }));

        return result;
    }, [userId]);

    const submitOnboarding = useCallback(async (payload) => {
        if (!userId) {
            return {
                success: false,
                error: "No existe una sesión activa."
            };
        }

        if (completingRef.current?.userId === userId) {
            return {
                success: false,
                error: "Ya se está registrando tu negocio."
            };
        }

        const requestId = ++requestRef.current;

        completingRef.current = {
            userId,
            requestId
        };

        setState(previous => ({
            ...(previous.userId === userId
                ? previous
                : createInitialState(userId)),
            isChecking: false,
            isCompleting: true,
            error: null
        }));

        try {
            const result = await completeOnboarding(payload);

            if (requestId !== requestRef.current) {
                return {
                    success: false,
                    cancelled: true
                };
            }

            if (
                !result.success ||
                !VALID_STATUSES.includes(result.data?.status)
            ) {
                const error = result.error
                    || "No se pudo registrar tu negocio.";

                setState(previous => ({
                    ...previous,
                    error
                }));

                return {
                    success: false,
                    error
                };
            }

            setState(previous => ({
                ...previous,
                ...normalizeOnboarding(
                    result.data,
                    previous.selectedBusinessId
                ),
                userId,
                error: null
            }));

            return result;

        } finally {
            if (
                completingRef.current?.requestId === requestId
            ) {
                completingRef.current = null;
            }

            if (requestId === requestRef.current) {
                setState(previous => ({
                    ...previous,
                    isCompleting: false
                }));
            }
        }
    }, [userId]);

    const selectBusiness = useCallback((businessId) => {
        setState(previous => {
            if (previous.userId !== userId) {
                return previous;
            }

            const business = previous.businesses.find(
                item => item.business_id === businessId
            );

            if (!business) {
                return previous;
            }

            if (
                !["ready", "select_business"].includes(previous.status)
            ) {
                return previous;
            }

            return {
                ...previous,
                selectedBusinessId: businessId,
                status: "ready",
                error: null
            };
        });
    }, [userId]);

    useEffect(() => {
        requestRef.current += 1;
        completingRef.current = null;

        setState(createInitialState(userId));

        if (userId) {
            refreshOnboarding();
        }

        return () => {
            requestRef.current += 1;
        };
    }, [userId, refreshOnboarding]);

    // Evita mostrar datos del usuario anterior al cambiar de sesión.
    const currentState = useMemo(() => (
        state.userId === userId
            ? state
            : createInitialState(userId)
    ), [state, userId]);

    const business = useMemo(() => (
        currentState.businesses.find(
            item => item.business_id
                === currentState.selectedBusinessId
        ) ?? null
    ), [
        currentState.businesses,
        currentState.selectedBusinessId
    ]);

    const value = useMemo(() => ({
        status: currentState.status,

        businesses: currentState.businesses,
        organizations: currentState.organizations,

        business,
        businessId: business?.business_id ?? null,
        organizationId: business?.organization_id ?? null,

        canManage: business?.can_manage === true,

        isChecking: currentState.isChecking,
        isCompleting: currentState.isCompleting,

        isReady: currentState.status === "ready" && Boolean(business),
        requiresOnboarding: currentState.status === "onboarding_required",
        requiresBusinessSelection: currentState.status === "select_business",
        isBlocked: currentState.status === "access_blocked",
        error: currentState.error,

        refreshOnboarding,
        submitOnboarding,
        selectBusiness

    }), [
        currentState,
        business,
        refreshOnboarding,
        submitOnboarding,
        selectBusiness
    ]);

    return (
        <OnboardingContext.Provider value={value}>
            {children}
        </OnboardingContext.Provider>
    );
}