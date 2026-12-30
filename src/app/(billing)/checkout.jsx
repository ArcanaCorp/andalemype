import { useRef, useState } from "react";

import {
    View,
    StyleSheet,
    ScrollView,
    KeyboardAvoidingView,
    Keyboard,
    Platform,
    Pressable,
    ActivityIndicator
} from "react-native";

import {
    useRouter,
    useLocalSearchParams
} from "expo-router";

import * as Crypto from "expo-crypto";

import {
    ArrowLeft,
    Smartphone,
    Lock,
    CircleCheck,
    ShieldCheck
} from "lucide-react-native";

import Screen from "../../components/ui/Screen";
import Text from "../../components/ui/Text";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";

import { tokens } from "../../theme/tokens";

import { useBilling } from "../../features/billing/hooks/useBilling";
import { useOnboarding } from "../../features/onboarding/hooks/useOnboarding";

import {
    createCheckout
} from "../../features/billing/services/billing.service";

import {
    createYapeToken,
    isValidYapePhone,
    isYapeConfigured
} from "../../features/billing/services/yape.service";

const TERMINAL_STATUSES = [
    "succeeded",
    "failed",
    "canceled",
    "refunded",
    "partially_refunded"
];

export default function CheckoutScreen() {

    const router = useRouter();
    const toast = useToast();

    const params = useLocalSearchParams();

    const priceId = Array.isArray(params.priceId)
        ? params.priceId[0]
        : params.priceId;

    const { businessId } = useOnboarding();

    const {
        getPlanById,
        confirmPayment,
        refreshBilling,
        isChecking,
        requiresPayment
    } = useBilling();

    const plan = getPlanById(priceId);

    const [phoneNumber, setPhoneNumber] = useState("");
    const [otp, setOtp] = useState("");

    const [isProcessing, setIsProcessing] = useState(false);
    const [retryPending, setRetryPending] = useState(false);

    const processingRef = useRef(false);
    const attemptRef = useRef(null);

    const validPhone = isValidYapePhone(phoneNumber);
    const validOtp = /^\d{6}$/.test(otp);

    const isBusy = isProcessing || isChecking;

    const canPay =
        Boolean(plan?.available) &&
        Boolean(businessId) &&
        requiresPayment &&
        isYapeConfigured &&
        !isBusy &&
        (
            retryPending
                ? Boolean(attemptRef.current)
                : validPhone && validOtp
        );

    const handlePay = async () => {

        if (!canPay || processingRef.current) return;

        processingRef.current = true;
        setIsProcessing(true);

        Keyboard.dismiss();

        try {

            if (!attemptRef.current) {

                const tokenResult = await createYapeToken({
                    phoneNumber,
                    otp
                });

                setOtp("");

                if (!tokenResult.success) {
                    toast.warning(tokenResult.error);
                    return;
                }

                attemptRef.current = {
                    id: Crypto.randomUUID(),
                    token: tokenResult.token
                };
            }

            const attempt = attemptRef.current;

            const result = await createCheckout({
                businessId,
                priceId: plan.priceId,
                attemptId: attempt.id,
                yapeToken: attempt.token
            });

            const paymentStatus = result.data?.status;

            const isTerminal =
                result.success &&
                TERMINAL_STATUSES.includes(paymentStatus);

            if (isTerminal) {
                attemptRef.current = null;
                setRetryPending(false);
            }

            // Siempre consultamos el estado real de billing.
            if (result.success && paymentStatus === "succeeded") {
                await confirmPayment(result.data.payment_id ?? attempt.id);
                return;
            }

            const billingResult = await refreshBilling();

            if (billingResult.cancelled) return;

            if (billingResult.success && billingResult.data.status === "active") {
                // RootNavigator habilitará /(tabs).
                return;
            }

            if (billingResult.success && billingResult.data.status === "payment_pending") {
                // El layout de billing abrirá payment-status.
                return;
            }

            if (!result.success) {

                // Conservamos el mismo intento para no
                // generar otro cobro ante una respuesta incierta.
                setRetryPending(Boolean(attemptRef.current));
                toast.warning(result.error || "No se pudo confirmar el resultado del pago.");

                return;
            }

            if (
                paymentStatus === "failed" ||
                paymentStatus === "canceled"
            ) {
                toast.warning(
                    "El pago no fue aprobado. Genera un nuevo código de Yape."
                );
                return;
            }

            if (
                paymentStatus === "refunded" ||
                paymentStatus === "partially_refunded"
            ) {
                toast.warning(
                    "El pago presenta un reembolso."
                );
                return;
            }

            if (!billingResult.success) {
                toast.warning(
                    billingResult.error ||
                    "No se pudo verificar tu suscripción."
                );
                return;
            }

            setRetryPending(Boolean(attemptRef.current));

        } catch {

            setOtp("");
            setRetryPending(Boolean(attemptRef.current));

            toast.warning(
                "No se pudo confirmar la operación. Verifica el estado de tu pago."
            );

            await refreshBilling();

        } finally {

            processingRef.current = false;
            setIsProcessing(false);
        }
    };

    if (isChecking && !plan) {
        return (
            <Screen>
                <View style={styles.empty}>

                    <ActivityIndicator
                        color={tokens.colors.primary}
                    />

                    <Text color="textSecondary">
                        Verificando el plan...
                    </Text>

                </View>
            </Screen>
        );
    }

    if (!plan || !plan.available) {
        return (
            <Screen>
                <View style={styles.empty}>

                    <Text size="xl" weight="bold">
                        Plan no disponible
                    </Text>

                    <Text color="textSecondary">
                        Selecciona nuevamente un plan.
                    </Text>

                    <Button
                        fullWidth
                        onPress={() =>
                            router.replace("/(billing)/plans")
                        }
                    >
                        Ver planes
                    </Button>

                </View>
            </Screen>
        );
    }

    const price = new Intl.NumberFormat("es-PE", {
        style: "currency",
        currency: plan.currency
    }).format(plan.amountMinor / 100);

    return (
        <Screen>

            <KeyboardAvoidingView
                style={styles.keyboard}
                behavior={
                    Platform.OS === "ios"
                        ? "padding"
                        : undefined
                }
            >

                {/* ENCABEZADO */}

                <View style={styles.header}>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Volver"
                        disabled={isBusy}
                        onPress={() =>
                            router.replace("/(billing)/plans")
                        }
                        style={[
                            styles.backButton,
                            isBusy && styles.disabled
                        ]}
                    >
                        <ArrowLeft
                            size={tokens.iconSize.lg}
                            color={tokens.colors.text}
                        />
                    </Pressable>

                    <Text size="2xl" weight="bold">
                        Finalizar pago
                    </Text>

                </View>

                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.container}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >

                    {/* RESUMEN DEL PLAN */}

                    <View style={styles.summary}>

                        <Text size="sm" color="textSecondary">
                            Plan seleccionado
                        </Text>

                        <View style={styles.row}>

                            <Text size="xl" weight="bold">
                                MYPE {plan.name}
                            </Text>

                            <Text color="textSecondary">
                                {plan.intervalCount === 1
                                    ? `1 ${plan.intervalLabel}`
                                    : plan.intervalLabel}
                            </Text>

                        </View>

                        <View style={styles.divider} />

                        <View style={styles.row}>

                            <Text weight="medium">
                                Total a pagar
                            </Text>

                            <Text size="2xl" weight="bold">
                                {price}
                            </Text>

                        </View>

                    </View>

                    {/* MÉTODO DE PAGO */}

                    <View style={styles.section}>

                        <Text size="lg" weight="semibold">
                            Método de pago
                        </Text>

                        <View style={styles.paymentMethod}>

                            <View style={styles.paymentIcon}>
                                <Text weight="bold" color="primary">
                                    Yape
                                </Text>
                            </View>

                            <View style={styles.paymentContent}>

                                <Text weight="semibold">
                                    Pagar con Yape
                                </Text>

                                <Text
                                    size="sm"
                                    color="textSecondary"
                                >
                                    Procesado por Mercado Pago
                                </Text>

                            </View>

                            <CircleCheck
                                size={tokens.iconSize.xl}
                                color={tokens.colors.primary}
                            />

                        </View>

                    </View>

                    {/* FORMULARIO DE PAGO */}

                    <View style={styles.form}>

                        <View style={styles.field}>

                            <Text size="sm" weight="medium">
                                Número de celular (+51)
                            </Text>

                            <Input
                                value={phoneNumber}
                                onChangeText={value =>
                                    setPhoneNumber(
                                        value.replace(/\D/g, "")
                                            .slice(0, 9)
                                    )
                                }
                                icon={Smartphone}
                                placeholder="999 999 999"
                                keyboardType="number-pad"
                                maxLength={9}
                                disabled={
                                    isBusy ||
                                    retryPending ||
                                    !isYapeConfigured
                                }
                            />

                            <Text
                                size="xs"
                                color="textSecondary"
                            >
                                Ingresa el número asociado a tu Yape.
                            </Text>

                        </View>

                        <View style={styles.field}>

                            <Text size="sm" weight="medium">
                                Código de aprobación
                            </Text>

                            <Input
                                value={otp}
                                onChangeText={value => setOtp(value.replace(/\D/g, "").slice(0, 6))}
                                icon={Lock}
                                placeholder="Código de 6 dígitos"
                                keyboardType="number-pad"
                                maxLength={6}
                                disabled={isBusy || retryPending || !isYapeConfigured}
                            />

                            <Text size="xs" color="textSecondary">Genera el código para esta compra desde tu aplicación Yape.</Text>

                        </View>

                    </View>

                    {/* INFORMACIÓN */}

                    <View style={styles.notice}>

                        <ShieldCheck
                            size={tokens.iconSize.lg}
                            color={tokens.colors.iconSecondary}
                        />

                        <Text
                            size="sm"
                            color="textSecondary"
                            style={styles.noticeText}
                        >
                            Tu licencia se activará después de
                            confirmar el pago. La renovación será manual.
                        </Text>

                    </View>

                    {!isYapeConfigured && (
                        <Text size="sm" color="textSecondary">
                            Yape todavía no está disponible.
                        </Text>
                    )}

                    {retryPending && (
                        <Text size="sm" color="textSecondary">
                            No se confirmó el resultado del intento anterior.
                            Puedes reintentarlo utilizando la misma operación.
                        </Text>
                    )}

                </ScrollView>

                {/* PIE DE PANTALLA */}

                <View style={styles.footer}>

                    <Button
                        fullWidth
                        icon={Lock}
                        iconPosition="left"
                        disabled={!canPay}
                        onPress={handlePay}
                    >
                        {isProcessing
                            ? "Procesando pago..."
                            : retryPending
                                ? "Reintentar operación"
                                : `Pagar ${price}`}
                    </Button>

                    <Text
                        size="xs"
                        color="textSecondary"
                        style={styles.footerText}
                    >
                        Procesamiento mediante Mercado Pago
                    </Text>

                </View>

            </KeyboardAvoidingView>

        </Screen>
    );
}

const styles = StyleSheet.create({
    keyboard: {
        flex: 1
    },

    scroll: {
        flex: 1
    },

    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: tokens.spacing[4],
        minHeight: tokens.size.header,
        gap: tokens.spacing[3]
    },

    backButton: {
        width: tokens.size.touch,
        height: tokens.size.touch,
        alignItems: "center",
        justifyContent: "center"
    },

    container: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[6]
    },

    summary: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.surface
    },

    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing[2]
    },

    divider: {
        height: tokens.borderWidth.hairline,
        backgroundColor: tokens.colors.border
    },

    section: {
        gap: tokens.spacing[3]
    },

    paymentMethod: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.medium,
        borderColor: tokens.colors.primary,
        backgroundColor: tokens.colors.primarySoft,
        padding: tokens.spacing[3],
        gap: tokens.spacing[3]
    },

    paymentIcon: {
        width: tokens.size.avatarLg,
        height: tokens.size.avatarLg,
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.colors.surface,
        alignItems: "center",
        justifyContent: "center"
    },

    paymentContent: {
        flex: 1,
        gap: tokens.spacing[1]
    },

    form: {
        gap: tokens.spacing[5]
    },

    field: {
        gap: tokens.spacing[2]
    },

    notice: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3]
    },

    noticeText: {
        flex: 1
    },

    footer: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[2],
        borderTopWidth: tokens.borderWidth.hairline,
        borderTopColor: tokens.colors.border,
        backgroundColor: tokens.colors.surface
    },

    footerText: {
        textAlign: "center"
    },

    empty: {
        flex: 1,
        justifyContent: "center",
        padding: tokens.spacing[6],
        gap: tokens.spacing[3]
    },

    disabled: {
        opacity: tokens.opacity.disabled
    }
});
