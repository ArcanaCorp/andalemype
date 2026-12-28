import { supabase } from "../../../database/supabase/client";

const APPLICATION_CODE = "andale_mype";

const invoke = async (body) => {
    try {
        const { data, error } = await supabase.functions.invoke(
            "billing-account",
            { body }
        );

        if (error || data?.error) {
            let message = data?.error ?? error?.message;

            try {
                const response = await error?.context?.json();
                message = response?.error ?? message;
            } catch {}

            return {
                success: false,
                data: null,
                error: message || "No se pudo consultar la suscripción.",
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
            error: error.message || "Error de conexión.",
        };
    }
};

export const getBillingAccount = (businessId) => {
    return invoke({
        action: "account",
        business_id: businessId,
        application_code: APPLICATION_CODE,
    });
};

export const getInvoiceDownload = (businessId, invoiceId) => {
    return invoke({
        action: "invoice_download",
        business_id: businessId,
        invoice_id: invoiceId,
    });
};