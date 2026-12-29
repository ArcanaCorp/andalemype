import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Redirect } from "expo-router";
import { ShieldAlert, RefreshCw } from "lucide-react-native";

import Screen from "../components/ui/Screen";
import Text from "../components/ui/Text";
import Button from "../components/ui/Button";

import { tokens } from "../theme/tokens";

import { useAuth } from "../features/auth/hooks/useAuth";
import { useOnboarding } from "../features/onboarding/hooks/useOnboarding";
import { useBilling } from "../features/billing/hooks/useBilling";

export default function AccessGate() {

    const auth = useAuth();
    const onboarding = useOnboarding();
    const billing = useBilling();

    // AUTENTICACIÓN

    if (auth.isLoading || auth.isAuthenticating) {
        return (
            <LoadingAccess
                message="Verificando tu sesión..."
            />
        );
    }

    if (!auth.isAuthenticated) {
        return <Redirect href="/(auth)/login" />;
    }

    // ONBOARDING

    if (
        onboarding.isChecking ||
        onboarding.isCompleting ||
        onboarding.status === "idle"
    ) {
        return (
            <LoadingAccess
                message="Preparando tu negocio..."
            />
        );
    }

    if (onboarding.error) {
        return (
            <AccessError
                message={onboarding.error}
                onRetry={onboarding.refreshOnboarding}
                onSignOut={auth.signOut}
            />
        );
    }

    if (onboarding.requiresOnboarding  || onboarding.requiresBusinessSelection) {
        return (
            <Redirect href="/(onboarding)/business" />
        );
    }

    if (!onboarding.isReady) {
        return (
            <AccessError
                message="No tienes acceso a un negocio habilitado."
                onRetry={onboarding.refreshOnboarding}
                onSignOut={auth.signOut}
            />
        );
    }

    // BILLING

    if (
        billing.isChecking ||
        billing.status === "idle" ||
        billing.status === "checking"
    ) {
        return (
            <LoadingAccess
                message="Verificando tu suscripción..."
            />
        );
    }

    if (billing.error) {
        return (
            <AccessError
                message={billing.error}
                onRetry={billing.refreshBilling}
                onSignOut={auth.signOut}
            />
        );
    }

    // LICENCIA ACTIVA

    if (billing.hasActiveLicense) {
        return <Redirect href="/(tabs)" />;
    }

    // PAGO PENDIENTE

    if (billing.isPaymentPending) {
        return (
            <Redirect href="/(billing)/payment-status" />
        );
    }

    // REQUIERE SUSCRIPCIÓN

    if (billing.requiresPayment) {
        return (
            <Redirect href="/(billing)/plans" />
        );
    }

    // ACCESO RESTRINGIDO

    return (
        <AccessError
            message={billing.requiresOwner ? "El propietario debe activar la licencia del negocio." : "No fue posible habilitar el acceso a tu cuenta."}
            onRetry={billing.refreshBilling}
            onSignOut={auth.signOut}
        />
    );
}

function LoadingAccess({ message }) {
    return (
        <Screen>
            <View style={styles.container}>

                <ActivityIndicator
                    size="large"
                    color={tokens.colors.primary}
                />

                <Text
                    weight="medium"
                    style={styles.centered}
                >
                    {message}
                </Text>

            </View>
        </Screen>
    );
}

function AccessError({
    message,
    onRetry,
    onSignOut
}) {
    return (
        <Screen>
            <View style={styles.container}>

                <View style={styles.iconContainer}>
                    <ShieldAlert
                        size={tokens.iconSize["3xl"]}
                        color={tokens.colors.primary}
                    />
                </View>

                <Text
                    size="2xl"
                    weight="bold"
                    style={styles.centered}
                >
                    No pudimos continuar
                </Text>

                <Text
                    color="textSecondary"
                    style={styles.centered}
                >
                    {message}
                </Text>

                <View style={styles.actions}>

                    <Button
                        fullWidth
                        icon={RefreshCw}
                        onPress={onRetry}
                    >
                        Volver a intentar
                    </Button>

                    <Button
                        variant="link"
                        fullWidth
                        onPress={onSignOut}
                    >
                        Cerrar sesión
                    </Button>

                </View>

            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[6],
        gap: tokens.spacing[4],
    },

    centered: {
        textAlign: "center",
    },

    iconContainer: {
        width: tokens.spacing[20],
        height: tokens.spacing[20],
        alignItems: "center",
        justifyContent: "center",
        borderRadius: tokens.radius.full,
        backgroundColor: tokens.colors.primarySoft,
    },

    actions: {
        width: "100%",
        gap: tokens.spacing[3],
        marginTop: tokens.spacing[4],
    },
});