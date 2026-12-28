import {
    useState,
    useCallback,
} from "react";

import { useFocusEffect } from "expo-router";

import {
    getSaleDetail,
} from "../services/sales.service";

export function useSaleDetail(
    businessId,
    saleId
) {
    const [detail, setDetail] = useState(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState(null);

    const [revision, setRevision] =
        useState(0);

    useFocusEffect(
        useCallback(() => {
            let active = true;

            setLoading(true);
            setError(null);
            setDetail(null);

            if (!businessId || !saleId) {
                setLoading(false);

                setError(
                    "No se encontró la venta."
                );

                return () => {
                    active = false;
                };
            }

            const loadDetail = async () => {
                try {
                    const result =
                        await getSaleDetail(
                            businessId,
                            saleId
                        );

                    if (active) {
                        setDetail(result);
                    }
                } catch (err) {
                    if (active) {
                        setError(
                            err.message ||
                            "No se pudo cargar la venta."
                        );
                    }
                } finally {
                    if (active) {
                        setLoading(false);
                    }
                }
            };

            loadDetail();

            return () => {
                active = false;
            };
        }, [businessId, saleId, revision])
    );

    const refresh = useCallback(() => {
        setRevision(
            (current) => current + 1
        );
    }, []);

    return {
        detail,

        sale: detail?.sale ?? null,
        items: detail?.items ?? [],
        payments: detail?.payments ?? [],
        note: detail?.note ?? null,

        loading,
        error,
        refresh,
    };
}