import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useBusiness } from "../../business/hooks/useBusiness";

import {
    getPaymentMethods,
    createPaymentMethod,
    updatePaymentMethod,
    deletePaymentMethod,
    setPaymentMethodStatus,
} from "../services/payment-methods.service";

const sortMethods = (methods) =>
    [...methods].sort(
        (a, b) =>
            a.sort_order - b.sort_order ||
            a.name.localeCompare(b.name)
    );

export function usePaymentMethods() {
    const { businessId, business } = useBusiness();

    const id = businessId || business?.id;

    const [state, setState] = useState({
        businessId: null,
        methods: [],
        isLoading: true,
        isRefreshing: false,
        error: null,
    });

    const [isSaving, setIsSaving] = useState(false);

    const requestRef = useRef(0);
    const mutationRef = useRef(false);
    const currentBusiness = useRef(id);

    currentBusiness.current = id;

    // CARGAR MÉTODOS DE PAGO

    const refresh = useCallback(async () => {
        if (!id || mutationRef.current) return;

        const request = ++requestRef.current;

        setState((previous) => ({
            businessId: id,
            methods:
                previous.businessId === id
                    ? previous.methods
                    : [],
            isLoading: previous.businessId !== id,
            isRefreshing: previous.businessId === id,
            error: null,
        }));

        try {
            const methods = await getPaymentMethods(id);

            if (
                request !== requestRef.current ||
                currentBusiness.current !== id
            ) return;

            setState({
                businessId: id,
                methods,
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

    // EJECUTAR MUTACIONES

    const executeMutation = useCallback(
        async (operation, applyResult) => {
            if (!id) {
                throw new Error("No se encontró el negocio.");
            }

            if (mutationRef.current) {
                throw new Error("Hay una operación en proceso.");
            }

            mutationRef.current = true;

            // Invalida cualquier consulta anterior.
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
                        methods: sortMethods(
                            applyResult(
                                previous.businessId === id
                                    ? previous.methods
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
                        ? updatePaymentMethod(
                            id,
                            record,
                            form,
                            mutationId
                        )
                        : createPaymentMethod(
                            id,
                            form,
                            record.id,
                            mutationId
                        ),

                (methods, result) => [
                    ...methods.filter(
                        (method) => method.id !== result.id
                    ),
                    result,
                ]
            );
        },
        [id, executeMutation]
    );

    // ACTIVAR O DESACTIVAR

    const toggle = useCallback(
        (method) => {
            return executeMutation(
                () =>
                    setPaymentMethodStatus(
                        id,
                        method,
                        !method.is_active
                    ),

                (methods, result) =>
                    methods.map((item) =>
                        item.id === result.id
                            ? result
                            : item
                    )
            );
        },
        [id, executeMutation]
    );

    // ELIMINAR

    const remove = useCallback(
        (method) => {
            return executeMutation(
                () => deletePaymentMethod(id, method),

                (methods) =>
                    methods.filter(
                        (item) => item.id !== method.id
                    )
            );
        },
        [id, executeMutation]
    );

    const belongsToBusiness = state.businessId === id;

    const methods = belongsToBusiness
        ? state.methods
        : [];

    return {
        businessId: id,
        methods,

        activeMethods: methods.filter(
            (method) => method.is_active
        ),

        isLoading:
            !belongsToBusiness || state.isLoading,

        isRefreshing: belongsToBusiness && state.isRefreshing,
        isSaving,
        error: belongsToBusiness ? state.error : null,

        refresh,
        save,
        toggle,
        remove,
    };
}