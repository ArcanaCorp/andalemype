import { supabase } from "../../../database/supabase/client";

const APPLICATION_CODE = "andale_mype";

const BILLING_ERRORS = {
    authentication_required: "Tu sesión ha expirado.",
    business_unavailable: "No tienes acceso a este negocio.",
    billing_manager_required: "No tienes permisos para contratar.",
    payments_not_enabled: "Los pagos todavía no están habilitados.",
    price_unavailable: "Este plan ya no está disponible.",
    license_already_active: "Ya tienes una licencia activa.",
    payment_unavailable: "No se encontró el pago.",
    configuration_required: "El servicio no está configurado.",
    provider_unconfirmed: "El pago todavía no ha sido confirmado.",
    existing_subscription_requires_review: "Existe una suscripción que requiere revisión."
};

const resolveError = async (error) => {
    try {
        if (typeof error?.context?.json === "function") {
            const response = await error.context.json();
            return BILLING_ERRORS[response?.error] || "No se pudo completar la operación.";
        }
    } catch {
        // La respuesta podría no contener JSON.
    }

    return "No se pudo conectar con el servicio de billing.";
};

const invoke = async (functionName, body = {}) => {
    try {
        const { data, error } = await supabase.functions.invoke(
            functionName,
            { body }
        );

        if (error) {
            return {
                success: false,
                data: null,
                error: await resolveError(error)
            };
        }

        if (!data?.status) {
            return {
                success: false,
                data: null,
                error: "El servidor devolvió una respuesta inválida."
            };
        }

        return {
            success: true,
            data,
            error: null
        };

    } catch (error) {
        return {
            success: false,
            data: null,
            error: await resolveError(error)
        };
    }
};

const INTERVALS = {
    day: {
        label: "día",
        plural: "días",
        billing: "Facturación diaria"
    },
    week: {
        label: "semana",
        plural: "semanas",
        billing: "Facturación semanal"
    },
    month: {
        label: "mes",
        plural: "meses",
        billing: "Facturación mensual"
    },
    year: {
        label: "año",
        plural: "años",
        billing: "Facturación anual"
    }
};

const normalizePlan = (plan) => {
    const interval = INTERVALS[plan.interval];
    const count = Number(plan.interval_count || 1);

    const features = Array.isArray(plan.features) ? plan.features : [];

    return {
        id: plan.price_id,
        planId: plan.plan_id,
        priceId: plan.price_id,

        code: plan.code,
        name: plan.name,

        amountMinor: Math.round(Number(plan.amount) * 100),
        currency: plan.currency,

        interval: plan.interval,
        intervalCount: count,

        intervalLabel: count === 1 ? interval.label : `${count} ${interval.plural}`,

        billingLabel: count === 1 ? interval.billing : `Facturación cada ${count} ${interval.plural}`,

        description: plan.description ?? null,

        features: features.map(item => item.name),
        featureDetails: features,

        available: true
    };
};

export const getBillingAccess = async (businessId) => {
    const result = await invoke("billing-check-access", {
        business_id: businessId,
        application_code: APPLICATION_CODE
    });

    if (!result.success) return result;

    const plans = Array.isArray(result.data.plans) ? result.data.plans : [];

    return {
        ...result,
        data: {
            ...result.data,
            plans: plans
                .filter(plan =>
                    plan.price_id &&
                    INTERVALS[plan.interval] &&
                    Number.isFinite(Number(plan.amount)) &&
                    plan.amount !== null
                )
                .map(normalizePlan)
        }
    };
};

export const createCheckout = async ({ businessId, priceId, attemptId, yapeToken }) => {
    return invoke("billing-create-checkout", {
        business_id: businessId,
        price_id: priceId,
        attempt_id: attemptId,
        yape_token: yapeToken
    });
};

export const getPaymentStatus = async (paymentId) => {
    return invoke("billing-payment-status", {
        payment_id: paymentId
    });
};

export const validateLicense = async (businessId) => {
    return invoke("billing-validate-license", {
        business_id: businessId,
        application_code: APPLICATION_CODE
    });
};