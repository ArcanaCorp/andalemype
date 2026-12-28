import {
    useState,
    useCallback,
} from "react";

import { useFocusEffect } from "expo-router";

import { useBusiness } from "../../business/hooks/useBusiness";

import {
    getLegalDocument,
} from "../services/legal.service";

export function useLegalDocument(type) {
    const { businessId } = useBusiness();

    const [document, setDocument] = useState(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [revision, setRevision] = useState(0);

    useFocusEffect(
        useCallback(() => {
            let active = true;

            setLoading(true);
            setError(null);
            setDocument(null);

            if (!businessId) {
                return () => {
                    active = false;
                };
            }

            const loadDocument = async () => {
                try {
                    const result = await getLegalDocument(
                        businessId,
                        type
                    );

                    if (active) {
                        setDocument(result);
                    }
                } catch (err) {
                    if (active) {
                        setError(
                            err.message ||
                                "No se pudo cargar el documento."
                        );
                    }
                } finally {
                    if (active) {
                        setLoading(false);
                    }
                }
            };

            loadDocument();

            return () => {
                active = false;
            };
        }, [businessId, type, revision])
    );

    const refresh = useCallback(() => {
        setRevision((current) => current + 1);
    }, []);

    return {
        document,

        loading,
        error,

        refresh,
    };
}