import { useCallback, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useBusiness } from "../../business/hooks/useBusiness";

import {
    getSuppliers,
    createSupplier,
    updateSupplier,
    deleteSupplier,
} from "../services/suppliers.service";

const sortSuppliers = (suppliers) =>
    [...suppliers].sort(
        (a, b) => a.name.localeCompare(b.name)
    );

const normalize = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

export function useSuppliers({ search = "" } = {}) {
    const { businessId, business } = useBusiness();

    const id = businessId || business?.id;

    const [state, setState] = useState({
        businessId: null,
        suppliers: [],
        isLoading: true,
        isRefreshing: false,
        error: null,
    });

    const [isSaving, setIsSaving] = useState(false);

    const requestRef = useRef(0);
    const mutationRef = useRef(false);
    const currentBusiness = useRef(id);

    currentBusiness.current = id;

    // CARGAR PROVEEDORES

    const refresh = useCallback(async () => {
        if (!id || mutationRef.current) return;

        const request = ++requestRef.current;

        setState((previous) => ({
            businessId: id,
            suppliers:
                previous.businessId === id
                    ? previous.suppliers
                    : [],
            isLoading: previous.businessId !== id,
            isRefreshing: previous.businessId === id,
            error: null,
        }));

        try {
            const suppliers = await getSuppliers(id);

            if (
                request !== requestRef.current ||
                currentBusiness.current !== id
            ) return;

            setState({
                businessId: id,
                suppliers,
                isLoading: false,
                isRefreshing: false,
                error: null,
            });
        } catch (error) {
            if (
                request !== requestRef.current ||
                currentBusiness.current !== id
            ) return;

            setState((previous) => ({
                ...previous,
                isLoading: false,
                isRefreshing: false,
                error: error.message,
            }));
        }
    }, [id]);

    useFocusEffect(
        useCallback(() => {
            refresh();
        }, [refresh])
    );

    // EJECUTAR OPERACIONES

    const executeMutation = useCallback(
        async (operation, applyResult) => {
            if (!id) {
                throw new Error("No se encontró el negocio.");
            }

            if (mutationRef.current) {
                throw new Error("Hay una operación en proceso.");
            }

            mutationRef.current = true;
            requestRef.current += 1;

            setIsSaving(true);

            setState((previous) => ({
                ...previous,
                isRefreshing: false,
            }));

            try {
                const result = await operation();

                if (currentBusiness.current === id) {
                    setState((previous) => ({
                        businessId: id,
                        suppliers: sortSuppliers(
                            applyResult(
                                previous.businessId === id
                                    ? previous.suppliers
                                    : [],
                                result
                            )
                        ),
                        isLoading: false,
                        isRefreshing: false,
                        error: null,
                    }));
                }

                return result;
            } finally {
                mutationRef.current = false;
                setIsSaving(false);
            }
        },
        [id]
    );

    // CREAR O EDITAR

    const save = useCallback(
        (form, record, mutationId) => {
            return executeMutation(
                () =>
                    record.version > 0
                        ? updateSupplier(
                            id,
                            record,
                            form,
                            mutationId
                        )
                        : createSupplier(
                            id,
                            form,
                            record.id,
                            mutationId
                        ),

                (suppliers, result) => [
                    ...suppliers.filter(
                        (supplier) => supplier.id !== result.id
                    ),
                    result,
                ]
            );
        },
        [id, executeMutation]
    );

    // ELIMINAR

    const remove = useCallback(
        (supplier) => {
            return executeMutation(
                () => deleteSupplier(id, supplier),

                (suppliers) =>
                    suppliers.filter(
                        (item) => item.id !== supplier.id
                    )
            );
        },
        [id, executeMutation]
    );

    const belongsToBusiness = state.businessId === id;

    // FILTRAR PROVEEDORES

    const suppliers = useMemo(() => {
        return belongsToBusiness
            ? state.suppliers
            : [];
    }, [belongsToBusiness, state.suppliers]);

    const filteredSuppliers = useMemo(() => {
        const query = normalize(search);

        if (!query) return suppliers;

        return suppliers.filter((supplier) =>
            [
                supplier.name,
                supplier.document_number,
                supplier.document_type,
                supplier.email,
                supplier.phone,
                supplier.address,
            ].some((value) =>
                normalize(value).includes(query)
            )
        );
    }, [suppliers, search]);

    return {
        businessId: id,

        suppliers,
        filteredSuppliers,
        total: suppliers.length,

        isLoading:
            !belongsToBusiness || state.isLoading,

        isRefreshing:
            belongsToBusiness && state.isRefreshing,

        isSaving,

        error: belongsToBusiness
            ? state.error
            : null,

        refresh,
        save,
        remove,
    };
}