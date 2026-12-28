import { Stack } from "expo-router";
import { useAuth } from "../features/auth/hooks/useAuth";
import { useOnboarding } from "../features/onboarding/hooks/useOnboarding";
import { useBilling } from "../features/billing/hooks/useBilling";

export default function RootNavigator() {

    const { user } = useAuth();
    const { isReady, requiresOnboarding, requiresBusinessSelection } = useOnboarding();
    const { requiresPayment, isPaymentPending, hasActiveLicense } = useBilling();

    const isAuthenticated = Boolean(user);

    return (
        <Stack screenOptions={{ headerShown: false }}>

            <Stack.Screen name="index" />

            <Stack.Protected guard={!isAuthenticated}>
                <Stack.Screen name="(auth)" />
            </Stack.Protected>

            <Stack.Protected
                guard={
                    isAuthenticated &&
                    (
                        requiresOnboarding ||
                        requiresBusinessSelection
                    )
                }
            >
                <Stack.Screen name="(onboarding)" />
            </Stack.Protected>

            <Stack.Protected
                guard={
                    isAuthenticated &&
                    isReady &&
                    (
                        requiresPayment ||
                        isPaymentPending
                    )
                }
            >
                <Stack.Screen name="(billing)" />
            </Stack.Protected>

            <Stack.Protected
                guard={
                    isAuthenticated &&
                    isReady &&
                    hasActiveLicense
                }
            >
                <Stack.Screen name="(tabs)" />
            </Stack.Protected>

        </Stack>
    );
}