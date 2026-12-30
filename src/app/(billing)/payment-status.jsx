import { useEffect, useState } from "react";

import {
    View,
    StyleSheet,
    ActivityIndicator,
    AppState
} from "react-native";

import {
    Clock,
    RefreshCw,
    ShieldCheck
} from "lucide-react-native";

import Screen from "../../components/ui/Screen";
import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";

import { tokens } from "../../theme/tokens";

import { useBilling } from "../../features/billing/hooks/useBilling";

import {
    getPaymentStatus
} from "../../features/billing/services/billing.service";

const POLLING_INTERVAL = 5000;
const MAX_ATTEMPTS = 12;

const TERMINAL_STATUSES = [
    "failed",
    "canceled",
    "refunded",
    "partially_refunded"
];

export default function PaymentStatus() {

    const toast = useToast();

    const {
        payment,
        confirmPayment,
        refreshBilling
    } = useBilling();

    const paymentId = payment?.payment_id ?? null;
    const approved = payment?.status === "succeeded";

    const [isChecking, setIsChecking] = useState(false);
    const [status, setStatus] = useState(approved ? "succeeded" : "pending");
    const [error, setError] = useState(null);
    const [attempts, setAttempts] = useState(0);
    const [pollingCycle, setPollingCycle] = useState(0);
    const [pollingFinished, setPollingFinished] = useState(false);

    useEffect(() => {

        let cancelled = false;
        let timeout = null;
        let count = 0;

        setAttempts(0);
        setStatus(approved ? "succeeded" : "pending");
        setPollingFinished(false);
        setError(null);

        const checkPayment = async () => {

            if (cancelled) return;

            if (AppState.currentState !== "active") {
                timeout = setTimeout(
                    checkPayment,
                    POLLING_INTERVAL
                );
                return;
            }

            count += 1;

            setAttempts(count);
            setIsChecking(true);

            const checkingAccess = approved || !paymentId;
            const result = checkingAccess
                ? await refreshBilling()
                : await getPaymentStatus(paymentId);

            if (cancelled) return;

            setIsChecking(false);

            if (!result.success) {

                setError(
                    result.error ||
                    "No se pudo verificar el estado del pago."
                );

            } else if (checkingAccess) {
                setError(null);
            } else {

                setError(null);

                const paymentStatus = result.data.status;

                setStatus(paymentStatus);

                if (paymentStatus === "succeeded") {
                    const access = await confirmPayment(paymentId);
                    if (cancelled || !access.cancelled) return;
                }

                if (
                    TERMINAL_STATUSES.includes(paymentStatus)
                ) {

                    setPollingFinished(true);

                    if (
                        paymentStatus === "failed" ||
                        paymentStatus === "canceled"
                    ) {
                        toast.warning(
                            "El pago no fue aprobado."
                        );
                    }

                    if (
                        paymentStatus === "refunded" ||
                        paymentStatus === "partially_refunded"
                    ) {
                        toast.warning(
                            "El pago presenta un reembolso."
                        );
                    }

                    // BillingProvider decide el siguiente destino.
                    await refreshBilling();

                    return;
                }
            }

            if (count >= MAX_ATTEMPTS) {

                setPollingFinished(true);

                return;
            }

            if (!cancelled) {
                timeout = setTimeout(
                    checkPayment,
                    POLLING_INTERVAL
                );
            }
        };

        checkPayment();

        return () => {

            cancelled = true;

            if (timeout) {
                clearTimeout(timeout);
            }
        };

    }, [paymentId, approved, pollingCycle, refreshBilling, confirmPayment]);

    const handleRetry = () => {

        if (isChecking) return;

        setPollingCycle(previous => previous + 1);
    };

    const statusLabel = {
        pending: "Pendiente",
        processing: "En procesamiento",
        succeeded: "Aprobado",
        failed: "Rechazado",
        canceled: "Cancelado",
        refunded: "Reembolsado",
        partially_refunded: "Reembolso parcial"
    }[status] ?? "En verificación";

    return (
        <Screen>

            <View style={styles.container}>

                <View style={styles.content}>

                    <View style={styles.statusIcon}>

                        {isChecking ? (
                            <ActivityIndicator
                                size="large"
                                color={tokens.colors.primary}
                            />
                        ) : (
                            <Clock
                                size={tokens.iconSize["3xl"]}
                                color={tokens.colors.primary}
                            />
                        )}

                    </View>

                    <View style={styles.heading}>

                        <Text
                            size="2xl"
                            weight="bold"
                            style={styles.centeredText}
                        >
                            {status === "succeeded"
                                ? "Pago confirmado"
                                : "Verificando tu pago"}
                        </Text>

                        <Text
                            color="textSecondary"
                            style={styles.centeredText}
                        >
                            {status === "succeeded"
                                ? "Estamos verificando la activación de tu licencia."
                                : "Estamos esperando la confirmación de Mercado Pago. No realices otro pago por el momento."}
                        </Text>

                    </View>

                    <View style={styles.summary}>

                        <View style={styles.row}>

                            <Text color="textSecondary">
                                Método de pago
                            </Text>

                            <Text weight="semibold">
                                Yape
                            </Text>

                        </View>

                        <View style={styles.divider} />

                        <View style={styles.row}>

                            <Text color="textSecondary">
                                Estado
                            </Text>

                            <Text weight="medium">
                                {statusLabel}
                            </Text>

                        </View>

                    </View>

                    {!!error && (
                        <Text
                            size="sm"
                            color="textSecondary"
                            style={styles.centeredText}
                        >
                            {error}
                        </Text>
                    )}

                    {pollingFinished && (
                        <Text
                            size="sm"
                            color="textSecondary"
                            style={styles.centeredText}
                        >
                            La verificación automática ha finalizado.
                            Puedes consultar nuevamente el estado.
                        </Text>
                    )}

                    {!pollingFinished && attempts > 0 && (
                        <Text
                            size="xs"
                            color="textSecondary"
                        >
                            Verificación {attempts} de {MAX_ATTEMPTS}
                        </Text>
                    )}

                </View>

                <View style={styles.footer}>

                    <Button
                        fullWidth
                        icon={RefreshCw}
                        disabled={isChecking}
                        onPress={handleRetry}
                    >
                        {isChecking
                            ? "Verificando..."
                            : "Verificar estado"}
                    </Button>

                    <View style={styles.notice}>

                        <ShieldCheck
                            size={tokens.iconSize.md}
                            color={tokens.colors.iconSecondary}
                        />

                        <Text
                            size="xs"
                            color="textSecondary"
                            style={styles.noticeText}
                        >
                            Puedes volver a abrir la aplicación
                            para consultar nuevamente tu pago.
                        </Text>

                    </View>

                </View>

            </View>

        </Screen>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1
    },

    content: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[6],
        gap: tokens.spacing[5]
    },

    statusIcon: {
        width: tokens.spacing[20],
        height: tokens.spacing[20],
        alignItems: "center",
        justifyContent: "center",
        borderRadius: tokens.radius.full,
        backgroundColor: tokens.colors.primarySoft
    },

    heading: {
        gap: tokens.spacing[2]
    },

    centeredText: {
        textAlign: "center"
    },

    summary: {
        width: "100%",
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.surface
    },

    row: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        gap: tokens.spacing[2]
    },

    divider: {
        height: tokens.borderWidth.hairline,
        backgroundColor: tokens.colors.border
    },

    footer: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        borderTopWidth: tokens.borderWidth.hairline,
        borderTopColor: tokens.colors.border,
        backgroundColor: tokens.colors.surface
    },

    notice: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[2]
    },

    noticeText: {
        flex: 1
    }
});
