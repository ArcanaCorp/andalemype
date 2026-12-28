import { Redirect } from "expo-router";

import { useAuth } from "../features/auth/hooks/useAuth";
import { useOnboarding } from "../features/onboarding/hooks/useOnboarding";
import { useBilling } from "../features/billing/hooks/useBilling";

import Loading from "../components/shared/LoadingState";
import RetryView from "../components/shared/RetryView";

export default function Index() {

    const auth = useAuth();
    const onboarding = useOnboarding();
    const billing = useBilling();

    if (auth.isAuthenticating) return <Loading message="Verificando sesión..." />;

    if (!auth.user) return <Redirect href="/(auth)/login" />;

    if (onboarding.isChecking) return <Loading message="Verificando tu negocio..." />;

    if (onboarding.requiresOnboarding || onboarding.requiresBusinessSelection) return <Redirect href="/(onboarding)/business" />;

    if (!onboarding.isReady) return <RetryView message={onboarding.error || "No se pudo autorizar tu negocio."} onRetry={onboarding.refreshOnboarding} onSignOut={auth.signOut} />

    if (billing.status === "idle" || billing.status === "checking") return <Loading message="Verificando suscripción..." />;

    if (billing.hasActiveLicense) return <Redirect href="/(tabs)" />;

    if (billing.isPaymentPending) return <Redirect href={{pathname: "/(billing)/payment-status", params: { paymentId: billing.payment?.payment_id } }}/>

    if (billing.requiresPayment) return <Redirect href="/(billing)/plans" />;

    return (
        <RetryView
            message={billing.error || (billing.requiresOwner ? "Contacta con el propietario para activar la licencia." : "No se pudo verificar la licencia.")}
            onRetry={billing.refreshBilling}
            onSignOut={auth.signOut}
        />
    );
}