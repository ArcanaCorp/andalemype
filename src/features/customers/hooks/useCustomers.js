import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import { useFocusEffect } from "expo-router";

import { useBusiness } from "../../business/hooks/useBusiness";

import {
    getCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    getCustomerSummary,
} from "../services/customers.service";

const sortCustomers = (customers) =>
    [...customers].sort(
        (a, b) => a.name.localeCompare(b.name)
    );

const normalize = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

// ADMINISTRACIÓN DE CLIENTES

export function useCustomers({ search = "" } = {}) {
    const { businessId, business } = useBusiness();

    const id = businessId || business?.id;

    const [state, setState] = useState({
        businessId: null,
        customers: [],
        isLoading: true,
        isRefreshing: false,
        error: null,
    });

    const [isSaving, setIsSaving] = useState(false);

    const requestRef = useRef(0);
    const mutationRef = useRef(false);
    const currentBusiness = useRef(id);

    currentBusiness.current = id;

    // CARGAR CLIENTES

    const refresh = useCallback(async () => {
        if (!id || mutationRef.current) return;

        const request = ++requestRef.current;

        setState((previous) => ({
            businessId: id,

            customers:
                previous.businessId === id
                    ? previous.customers
                    : [],

            isLoading: previous.businessId !== id,
            isRefreshing: previous.businessId === id,
            error: null,
        }));

        try {
            const customers = await getCustomers(id);

            if (
                request !== requestRef.current ||
                currentBusiness.current !== id
            ) return;

            setState({
                businessId: id,
                customers,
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

                        customers: sortCustomers(
                            applyResult(
                                previous.businessId === id
                                    ? previous.customers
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
                        ? updateCustomer(
                            id,
                            record,
                            form,
                            mutationId
                        )
                        : createCustomer(
                            id,
                            form,
                            record.id,
                            mutationId
                        ),

                (customers, result) => [
                    ...customers.filter(
                        (customer) => customer.id !== result.id
                    ),
                    result,
                ]
            );
        },
        [id, executeMutation]
    );

    // ELIMINAR

    const remove = useCallback(
        (customer) => {
            return executeMutation(
                () => deleteCustomer(id, customer),

                (customers) =>
                    customers.filter(
                        (item) => item.id !== customer.id
                    )
            );
        },
        [id, executeMutation]
    );

    const belongsToBusiness = state.businessId === id;

    const customers = useMemo(
        () =>
            belongsToBusiness
                ? state.customers
                : [],
        [belongsToBusiness, state.customers]
    );

    // BUSCADOR

    const filteredCustomers = useMemo(() => {
        const query = normalize(search);

        if (!query) return customers;

        return customers.filter((customer) =>
            [
                customer.name,
                customer.document_type,
                customer.document_number,
                customer.email,
                customer.phone,
                customer.address,
            ].some((value) =>
                normalize(value).includes(query)
            )
        );
    }, [customers, search]);

    return {
        businessId: id,

        customers,
        filteredCustomers,
        total: customers.length,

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

// INDICADORES DE UN CLIENTE

export function useCustomerSummary(
    businessId,
    customerId,
    enabled = true
) {
    const [state, setState] = useState({
        key: null,
        summary: null,
        isLoading: false,
        error: null,
    });

    const [reload, setReload] = useState(0);

    const key =
        enabled && businessId && customerId
            ? `${businessId}:${customerId}`
            : null;

    useEffect(() => {
        if (!key) return;

        let cancelled = false;

        setState({
            key,
            summary: null,
            isLoading: true,
            error: null,
        });

        getCustomerSummary(businessId, customerId)
            .then((summary) => {
                if (!cancelled) {
                    setState({
                        key,
                        summary,
                        isLoading: false,
                        error: null,
                    });
                }
            })
            .catch((error) => {
                if (!cancelled) {
                    setState({
                        key,
                        summary: null,
                        isLoading: false,
                        error: error.message,
                    });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [key, businessId, customerId, reload]);

    const refresh = useCallback(() => {
        setReload((previous) => previous + 1);
    }, []);

    const current = Boolean(key && state.key === key);

    return {
        summary: current ? state.summary : null,

        isLoading: Boolean(
            key && (!current || state.isLoading)
        ),

        error: current ? state.error : null,

        refresh,
    };
}