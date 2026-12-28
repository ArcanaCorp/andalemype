import { supabase } from "../../../database/supabase/client";
import { formatMoney } from "../../products/services/products.service";

const errorMessages = {
    access_denied: "No tienes acceso a este negocio.",
    license_required: "Necesitas una licencia activa.",
    record_unavailable: "No se encontró información del negocio.",
};

// OBTENER DASHBOARD

export const getDashboard = async (businessId) => {

    if (!businessId) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } = await supabase.functions.invoke(
        "mype-api",
        {
            body: {
                business_id: businessId,
                action: "dashboard",
                payload: {},
            },
        }
    );

    if (error || data?.error) {

        let code = data?.error;

        try {
            const response = await error?.context?.json();
            code = response?.error || code;
        } catch {}

        throw new Error(
            errorMessages[code] ||
            "No se pudo consultar el resumen del negocio."
        );
    }

    if (!data?.sales || !data?.inventory) {
        throw new Error(
            "La información del dashboard no está disponible."
        );
    }

    return {
        date: data.date,
        currency: data.currency,
        business: data.business ?? null,

        sales: {
            total: formatMoney(data.sales.totalMinor),
            totalMinor: Number(data.sales.totalMinor),
            count: Number(data.sales.count),
            average: formatMoney(data.sales.averageMinor),
            averageMinor: Number(data.sales.averageMinor),
        },

        inventory: {
            products: Number(data.inventory.products),
            lowStock: Number(data.inventory.lowStock),
            outOfStock: Number(data.inventory.outOfStock),
            totalValue: formatMoney(
                data.inventory.totalValueMinor
            ),
            totalValueMinor: Number(
                data.inventory.totalValueMinor
            ),
        },

        alerts: data.alerts ?? [],

        recentMovements: data.recentMovements ?? [],
    };
};