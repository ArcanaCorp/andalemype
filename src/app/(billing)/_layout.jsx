import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { useBilling } from "../../features/billing/hooks/useBilling";

export default function BillingLayout() {

    const router = useRouter();
    const segments = useSegments();
    const { requiresPayment, isPaymentPending } = useBilling();

    const currentScreen = segments[segments.length - 1];

    useEffect(() => {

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
        isPaymentPending,
        requiresPayment,
        currentScreen,
        router
    ]);

    return (
        <Stack
            screenOptions={{
                headerShown: false,
                gestureEnabled: !isPaymentPending
            }}
        >
            <Stack.Screen name="plans" />
            <Stack.Screen name="checkout" />
            <Stack.Screen name="payment-status" />
        </Stack>
    );
}