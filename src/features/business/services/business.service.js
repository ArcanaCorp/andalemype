import { supabase } from "../../../database/supabase/client";

const FUNCTION_NAME = "mype-api";

const errorMessages = {
    authentication_required: "Tu sesión ha expirado.",
    access_denied: "No tienes permisos para consultar este negocio.",
    license_required: "Necesitas una licencia activa.",
    record_unavailable: "No se encontró el negocio.",
    temporarily_unavailable: "El servicio no está disponible.",
};

const invoke = async (businessId, action, payload = {}) => {
    if (!businessId) {
        return {
            success: false,
            data: null,
            error: "No se encontró el negocio.",
        };
    }

    try {
        const { data, error } = await supabase.functions.invoke(
            FUNCTION_NAME,
            {
                body: {
                    business_id: businessId,
                    action,
                    payload,
                },
            }
        );

        if (error || data?.error) {
            let code = data?.error || error?.message;

            try {
                const response = await error?.context?.json();
                code = response?.error || code;
            } catch {}

            return {
                success: false,
                data: null,
                error: errorMessages[code] ||
                    "No se pudo consultar el negocio.",
                code,
            };
        }

        return {
            success: true,
            data,
            error: null,
        };

    } catch (error) {
        return {
            success: false,
            data: null,
            error: "No se pudo conectar con Ándale Cloud.",
        };
    }
};

export const getBusiness = async (businessId) => {
    return invoke(businessId, "business.get");
};

export const getBusinessLogo = async (businessId, path) => {
    if (!path) {
        return {
            success: true,
            data: null,
            error: null,
        };
    }

    const match = path.match(
        /^([a-f0-9-]{36})\/logos\/([a-f0-9-]{36})\.(jpg|jpeg|png|webp)$/i
    );

    if (!match || match[1] !== businessId) {
        return {
            success: false,
            data: null,
            error: "Ruta del logo inválida.",
        };
    }

    return invoke(businessId, "asset.download", {
        kind: "logos",
        id: match[2],
        extension: match[3],
    });
};