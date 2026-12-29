import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";

import { useBilling } from "../../features/billing/hooks/useBilling";

export default function BillingLayout() {

    const router = useRouter();
    const segments = useSegments();

    const {
        requiresPayment,
        isPaymentPending,
        hasActiveLicense,
        isChecking
    } = useBilling();

    const currentScreen = segments[segments.length - 1];

    useEffect(() => {

        // No navegar mientras se verifica la licencia.
        if (isChecking) return;

        // RootNavigator se encargará de habilitar el home.
        if (hasActiveLicense) return;

        if (
            isPaymentPending &&
            currentScreen !== "payment-status"
        ) {
            router.replace("/(billing)/payment-status");
            return;
        }

        if (
            requiresPayment &&
            currentScreen === "payment-status"
        ) {
            router.replace("/(billing)/plans");
        }

    }, [
        isChecking,
        hasActiveLicense,
        isPaymentPending,
        requiresPayment,
        currentScreen,
        router
    ]);

    return (
        <Stack
            screenOptions={{
                headerShown: false,
                gestureEnabled: !isPaymentPending && !isChecking,
            }}
        >
            <Stack.Screen name="plans" />
            <Stack.Screen name="checkout" />
            <Stack.Screen name="payment-status" />
        </Stack>
    );
}