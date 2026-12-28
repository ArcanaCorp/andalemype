import * as Crypto from "expo-crypto";
import { supabase } from "../../../database/supabase/client";

export const LEGAL_DOCUMENT_TYPES = {
    PRIVACY: "privacy",
    TERMS: "terms",
};

async function request(
    businessId,
    action,
    payload = {}
) {
    if (!businessId) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } =
        await supabase.functions.invoke("mype-api", {
            body: {
                business_id: businessId,
                action,
                payload,
            },
        });

    if (error) {
        let response = null;

        try {
            response = await error.context?.json?.();
        } catch {}

        throw new Error(
            response?.error ||
                error.message ||
                "No se pudo consultar la información."
        );
    }

    if (data?.error) {
        throw new Error(data.error);
    }

    return data;
}

// OBTENER INFORMACIÓN DE LA APLICACIÓN

export async function getAppInfo(businessId) {
    return request(
        businessId,
        "app.info"
    );
}

// OBTENER DOCUMENTOS LEGALES

export async function getLegalDocuments(businessId) {
    const data = await getAppInfo(businessId);

    return Array.isArray(data?.documents)
        ? data.documents
        : [];
}

// OBTENER DOCUMENTO POR TIPO

export async function getLegalDocument(
    businessId,
    type
) {
    if (
        !Object.values(LEGAL_DOCUMENT_TYPES)
            .includes(type)
    ) {
        throw new Error(
            "El tipo de documento no es válido."
        );
    }

    const documents =
        await getLegalDocuments(businessId);

    return documents.find(
        (document) => document.kind === type
    ) ?? null;
}

// REGISTRAR ACEPTACIÓN

export async function acceptLegalDocument(
    businessId,
    documentId
) {
    if (!documentId) {
        throw new Error(
            "No se encontró el documento."
        );
    }

    return request(
        businessId,
        "legal.accept",
        {
            document_id: documentId,
            mutation_id: Crypto.randomUUID(),
        }
    );
}