import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

import { useRouter } from "expo-router";
import { ArrowRight } from "lucide-react-native";

import Screen from "../../components/ui/Screen";
import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";

import { tokens } from "../../theme/tokens";

import { useAuth } from "../../features/auth/hooks/useAuth";
import { useBilling } from "../../features/billing/hooks/useBilling";

import PlanCard from "../../features/billing/components/PlanCard";

export default function PlansScreen() {

    const router = useRouter();
    const toast = useToast();

    const { signOut, isAuthenticating } = useAuth();

    const { plans, isChecking, error, refreshBilling } = useBilling();

    const [selectedPlanId, setSelectedPlanId] = useState(null);

    const selectedPlan =
        plans.find(
            plan =>
                plan.id === selectedPlanId &&
                plan.available
        ) ??
        plans.find(plan => plan.available) ??
        null;

    const isBusy = isChecking || isAuthenticating;

    const canContinue =
        Boolean(selectedPlan?.priceId) &&
        selectedPlan?.available &&
        !isBusy &&
        !error;

    const handleSelectPlan = (plan) => {
        if (!plan.available || isBusy) return;

        setSelectedPlanId(plan.id);
    };

    const handleContinue = () => {
        if (isBusy) return;

        if (!canContinue) {
            toast.warning("Selecciona un plan para continuar.");
            return;
        }

        router.push({
            pathname: "/(billing)/checkout",
            params: {
                priceId: selectedPlan.priceId
            }
        });
    };

    const handleSignOut = async () => {
        if (isAuthenticating) return;

        const result = await signOut();

        if (!result.success) {
            toast.warning(
                result.error || "No se pudo cerrar sesión."
            );
        }

        // RootNavigator se encarga de redirigir al login.
    };

    const renderPlans = () => {

        if (isChecking && plans.length === 0) {
            return (
                <View style={styles.statusContainer}>

                    <ActivityIndicator
                        color={tokens.colors.primary}
                    />

                    <Text color="textSecondary">
                        Cargando planes...
                    </Text>

                </View>
            );
        }

        if (error) {
            return (
                <View style={styles.statusContainer}>

                    <Text weight="semibold">
                        No pudimos cargar los planes
                    </Text>

                    <Text
                        color="textSecondary"
                        style={styles.statusDescription}
                    >
                        {error}
                    </Text>

                    <Button
                        variant="outline"
                        disabled={isBusy}
                        onPress={refreshBilling}
                    >
                        Reintentar
                    </Button>

                </View>
            );
        }

        if (plans.length === 0) {
            return (
                <View style={styles.statusContainer}>

                    <Text weight="semibold">
                        No hay planes disponibles
                    </Text>

                    <Text
                        color="textSecondary"
                        style={styles.statusDescription}
                    >
                        Vuelve a intentarlo más tarde.
                    </Text>

                    <Button
                        variant="outline"
                        disabled={isBusy}
                        onPress={refreshBilling}
                    >
                        Actualizar
                    </Button>

                </View>
            );
        }

        return (
            <View style={styles.plans}>

                {plans.map(plan => (
                    <PlanCard
                        key={plan.id}
                        plan={plan}
                        selected={plan.id === selectedPlan?.id}
                        onSelect={handleSelectPlan}
                    />
                ))}

            </View>
        );
    };

    return (
        <Screen>

            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.container}
                showsVerticalScrollIndicator={false}
            >

                <View style={styles.heading}>

                    <Text size="4xl" weight="bold">
                        Elige tu plan
                    </Text>

                    <Text color="textSecondary">
                        Activa tu cuenta para empezar a gestionar
                        tu negocio.
                    </Text>

                </View>

                {renderPlans()}

            </ScrollView>

            <View style={styles.footer}>

                <Button
                    fullWidth
                    icon={ArrowRight}
                    iconPosition="right"
                    disabled={!canContinue}
                    onPress={handleContinue}
                >
                    Continuar al pago
                </Button>

                {!!selectedPlan && !error && (
                    <Text
                        size="xs"
                        color="textSecondary"
                        style={styles.footerDescription}
                    >
                        Tu licencia se activará cuando se confirme
                        el pago.
                    </Text>
                )}

                <Button
                    variant="link"
                    fullWidth
                    disabled={isAuthenticating}
                    onPress={handleSignOut}
                >
                    {isAuthenticating
                        ? "Cerrando sesión..."
                        : "Cerrar sesión"}
                </Button>

            </View>

        </Screen>
    );
}

const styles = StyleSheet.create({
    scroll: {
        flex: 1
    },

    container: {
        padding: tokens.spacing[6],
        gap: tokens.spacing[6]
    },

    heading: {
        gap: tokens.spacing[2]
    },

    plans: {
        gap: tokens.spacing[3]
    },

    statusContainer: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: tokens.spacing[10],
        gap: tokens.spacing[3]
    },

    statusDescription: {
        textAlign: "center"
    },

    footer: {
        padding: tokens.spacing[6],
        gap: tokens.spacing[3],
        borderTopWidth: tokens.borderWidth.hairline,
        borderTopColor: tokens.colors.border,
        backgroundColor: tokens.colors.surface
    },

    footerDescription: {
        textAlign: "center"
    }
});