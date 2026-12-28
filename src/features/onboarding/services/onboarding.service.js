import { supabase } from "../../../database/supabase/client";

const BUSINESS_TYPES = [
    "restaurant",
    "hotel",
    "agency",
    "store",
    "service",
    "transport",
    "other"
];

const ONBOARDING_ERRORS = {
    authentication_required: "Tu sesión ha expirado.",
    invalid_onboarding: "Revisa los datos de tu negocio.",
    invalid_input: "Los datos ingresados no son válidos.",
    invalid_uuid: "El identificador no es válido.",
    access_blocked: "No tienes acceso a esta organización.",
    organization_unavailable: "La organización no está disponible.",
    configuration_required: "El servicio no está configurado.",
    temporarily_unavailable: "El servicio no está disponible temporalmente.",
    backend_error: "No se pudo completar la operación."
};

const success = (data) => ({
    success: true,
    data,
    error: null
});

const failure = (error) => ({
    success: false,
    data: null,
    error
});

const resolveError = async (error) => {
    try {
        if (typeof error?.context?.json === "function") {
            const response = await error.context.json();

            if (response?.error) {
                return ONBOARDING_ERRORS[response.error]
                    || "No se pudo completar la operación.";
            }
        }
    } catch {
        // La respuesta podría no contener JSON.
    }

    return "No se pudo conectar con el servicio. Inténtalo nuevamente.";
};

export const getOnboardingStatus = async () => {
    try {
        const { data, error } = await supabase.functions.invoke(
            "onboarding-status",
            {
                body: {}
            }
        );

        if (error) {
            return failure(await resolveError(error));
        }

        if (!data?.status) {
            return failure(
                "No se pudo verificar el estado de tu negocio."
            );
        }

        return success(data);
    } catch (error) {
        return failure(await resolveError(error));
    }
};

export const completeOnboarding = async ({
    businessName = "",
    businessType = "other",
    legalName = "",
    taxId = "",
    organizationId = null
} = {}) => {
    try {
        const name = businessName.trim();
        const type = businessType.trim();
        const legal = legalName.trim();
        const ruc = taxId.trim();

        if (name.length < 2 || name.length > 120) {
            return failure(
                "El nombre comercial debe tener entre 2 y 120 caracteres."
            );
        }

        if (!BUSINESS_TYPES.includes(type)) {
            return failure(
                "Selecciona un tipo de negocio válido."
            );
        }

        if (legal.length > 180) {
            return failure(
                "La razón social no puede superar los 180 caracteres."
            );
        }

        if (ruc && !/^\d{11}$/.test(ruc)) {
            return failure(
                "El RUC debe contener 11 dígitos."
            );
        }

        const { data, error } = await supabase.functions.invoke(
            "onboarding-complete",
            {
                body: {
                    business_name: name,
                    business_type: type,
                    legal_name: legal || null,
                    tax_id: ruc || null,
                    organization_id: organizationId
                }
            }
        );

        if (error) {
            return failure(await resolveError(error));
        }

        if (!data?.status) {
            return failure(
                "No se pudo confirmar el registro de tu negocio."
            );
        }

        return success(data);
    } catch (error) {
        return failure(await resolveError(error));
    }
};