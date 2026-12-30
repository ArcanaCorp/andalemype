import { Stack } from "expo-router";
import { useLayoutEffect } from "react";
import { startSync } from "../sync/client";

import { useAuth } from "../features/auth/hooks/useAuth";
import { useOnboarding } from "../features/onboarding/hooks/useOnboarding";
import { useBilling } from "../features/billing/hooks/useBilling";

export default function RootNavigator() {

    const { user, isLoading } = useAuth();

    const {
        isReady,
        businessId,
        requiresOnboarding,
        requiresBusinessSelection
    } = useOnboarding();

    const {
        requiresPayment,
        isPaymentPending,
        hasActiveLicense
    } = useBilling();

    const isAuthenticated = !isLoading && Boolean(user);

    const canAccessAuth =
        !isLoading &&
        !isAuthenticated;

    const canAccessOnboarding =
        isAuthenticated &&
        (
            requiresOnboarding ||
            requiresBusinessSelection
        );

    const canAccessBilling =
        isAuthenticated &&
        isReady &&
        (
            requiresPayment ||
            isPaymentPending
        );

    const canAccessApp =
        isAuthenticated &&
        isReady &&
        hasActiveLicense;

    useLayoutEffect(() => {
        if (canAccessApp) return startSync(businessId);
    }, [canAccessApp, businessId, user?.id]);

    return (
        <Stack
            screenOptions={{
                headerShown: false
            }}
        >

            {/* RUTAS DE TRANSICIÓN */}

            <Stack.Screen name="index" />

            <Stack.Screen
                name="auth/callback"
                options={{
                    gestureEnabled: false
                }}
            />

            {/* AUTENTICACIÓN */}

            <Stack.Protected
                guard={canAccessAuth}
                redirectTo="index"
            >
                <Stack.Screen name="(auth)" />
            </Stack.Protected>

            {/* CONFIGURACIÓN DEL NEGOCIO */}

            <Stack.Protected
                guard={canAccessOnboarding}
                redirectTo="index"
            >
                <Stack.Screen name="(onboarding)" />
            </Stack.Protected>

            {/* SUSCRIPCIÓN Y PAGOS */}

            <Stack.Protected
                guard={canAccessBilling}
                redirectTo={canAccessApp ? "(tabs)" : "index"}
            >
                <Stack.Screen name="(billing)" />
            </Stack.Protected>

            {/* APLICACIÓN PRINCIPAL */}

            <Stack.Protected
                guard={canAccessApp}
                redirectTo="index"
            >
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="(stack)" />
            </Stack.Protected>

        </Stack>
    );
}
