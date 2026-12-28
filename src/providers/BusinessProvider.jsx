import { createContext, useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import { useOnboarding } from "../features/onboarding/hooks/useOnboarding";
import { getBusiness, getBusinessLogo } from "../features/business/services/business.service";

export const BusinessContext = createContext(null);

export function BusinessProvider({ children }) {
    
    const { user, session } = useAuth();
    const { businessId } = useOnboarding();

    const userId = session?.user?.id ?? user?.id ?? null;

    const scope = userId && businessId ? `${userId}:${businessId}` : null;

    const requestId = useRef(0);

    const [state, setState] = useState({
        scope: null,
        business: null,
        isLoading: false,
        isRefreshing: false,
        error: null,
    });

    const refreshBusiness = useCallback(async () => {
        const currentRequest = ++requestId.current;

        if (!scope) {
            setState({
                scope: null,
                business: null,
                isLoading: false,
                isRefreshing: false,
                error: null,
            });

            return;
        }

        setState((previous) => {
            const business = previous.scope === scope ? previous.business : null;

            return {
                scope,
                business,
                isLoading: !business,
                isRefreshing: Boolean(business),
                error: null,
            };
        });

        const result = await getBusiness(businessId);

        if (requestId.current !== currentRequest) return;

        if (!result.success || !result.data) {
            setState({
                scope,
                business: null,
                isLoading: false,
                isRefreshing: false,
                error: result.error || "No se encontró el negocio.",
            });

            return;
        }

        const business = {
            ...result.data,
            settings: result.data.settings ?? {},
            logoUrl: null,
        };

        if (business.settings.logo_path) {
            const logo = await getBusinessLogo(
                businessId,
                business.settings.logo_path
            );

            if (logo.success) {
                business.logoUrl = logo.data?.url ?? null;
            }
        }

        if (requestId.current !== currentRequest) return;

        setState({
            scope,
            business,
            isLoading: false,
            isRefreshing: false,
            error: null,
        });

        return business;

    }, [scope, businessId]);

    useEffect(() => {
        refreshBusiness();

        return () => {
            requestId.current += 1;
        };
    }, [refreshBusiness]);

    const isCurrent = state.scope === scope;

    const business = isCurrent ? state.business : null;

    const value = {
        business,
        businessId: business?.id ?? businessId ?? null,
        organizationId: business?.organization_id ?? null,

        businessName: business?.display_name ?? null,
        settings: business?.settings ?? null,

        isLoading: Boolean(scope) && (!isCurrent || state.isLoading),

        isRefreshing: isCurrent && state.isRefreshing,
        error: isCurrent ? state.error : null,

        refreshBusiness,
    };

    return (
        <BusinessContext.Provider value={value}>
            {children}
        </BusinessContext.Provider>
    );
}