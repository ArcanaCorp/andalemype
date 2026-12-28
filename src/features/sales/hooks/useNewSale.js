import {
    useState,
    useEffect,
    useMemo,
    useRef,
    useCallback,
} from "react";

import * as Crypto from "expo-crypto";

import {
    getPosCustomers,
    getPosPaymentMethods,
    calculatePosTotals,
    parseQuantity,
    buildSalePayload,
    getPendingSale,
    savePendingSale,
    clearPendingSale,
    registerPosSale,
} from "../services/pos.service";

export function useNewSale(
    businessId,
    userId
) {
    const [cart, setCart] = useState([]);

    const [customer, setCustomer] =
        useState(null);

    const [customers, setCustomers] =
        useState([]);

    const [paymentMethods, setPaymentMethods] =
        useState([]);

    const [payments, setPayments] =
        useState([]);

    const [discount, setDiscount] =
        useState("0");

    const [notes, setNotes] =
        useState("");

    const [loading, setLoading] =
        useState(true);

    const [saving, setSaving] =
        useState(false);

    const [error, setError] =
        useState(null);

    const [customersError, setCustomersError] =
        useState(null);

    const [pending, setPending] =
        useState(null);

    const [storageError, setStorageError] =
        useState(null);

    const [revision, setRevision] =
        useState(0);

    const submittingRef = useRef(false);

    // CARGAR INFORMACIÓN

    useEffect(() => {
        let active = true;

        if (!businessId || !userId) return;

        setLoading(true);
        setError(null);
        setCustomersError(null);
        setStorageError(null);

        const loadData = async () => {
            const results =
                await Promise.allSettled([
                    getPosCustomers(businessId),
                    getPosPaymentMethods(businessId),
                    getPendingSale(businessId, userId),
                ]);

            if (!active) return;

            const [
                customerResult,
                paymentResult,
                pendingResult,
            ] = results;

            if (customerResult.status === "fulfilled") {
                setCustomers(customerResult.value);
            } else {
                setCustomersError(
                    customerResult.reason.message
                );
            }

            if (paymentResult.status === "fulfilled") {
                setPaymentMethods(paymentResult.value);
            } else {
                setError(
                    paymentResult.reason.message
                );
            }

            if (pendingResult.status === "fulfilled") {
                setPending(pendingResult.value);
            } else {
                setStorageError(
                    "No se pudo comprobar si hay una venta pendiente."
                );
            }

            setLoading(false);
        };

        loadData();

        return () => {
            active = false;
        };
    }, [businessId, userId, revision]);

    const refresh = useCallback(() => {
        setRevision((current) => current + 1);
    }, []);

    // TOTALES

    const totals = useMemo(() => {
        try {
            return {
                ...calculatePosTotals(
                    cart,
                    discount,
                    payments
                ),
                valid: true,
                error: null,
            };
        } catch (err) {
            return {
                subtotalMinor: null,
                discountMinor: null,
                totalMinor: null,
                paidMinor: null,
                remainingMinor: null,
                valid: false,
                error: err.message,
            };
        }
    }, [cart, discount, payments]);

    // AGREGAR PRODUCTO

    const addProduct = (product) => {
        if (pending || saving) {
            return {
                success: false,
                error: "Tienes una venta pendiente.",
            };
        }

        const stock = Number(product.stock ?? 0);

        if (
            product.track_inventory &&
            stock <= 0
        ) {
            return {
                success: false,
                error: "El producto está agotado.",
            };
        }

        const existing = cart.find(
            (item) => item.id === product.id
        );

        if (existing) {
            let quantityMilli;

            try {
                quantityMilli =
                    parseQuantity(existing.quantity);
            } catch {
                return {
                    success: false,
                    error: "Corrige la cantidad del producto.",
                };
            }

            const availableMilli =
                Math.round(stock * 1000);

            const nextMilli =
                product.track_inventory
                    ? Math.min(
                        quantityMilli + 1000,
                        availableMilli
                    )
                    : quantityMilli + 1000;

            if (nextMilli <= quantityMilli) {
                return {
                    success: false,
                    error: "No hay suficiente stock.",
                };
            }

            setCart((current) =>
                current.map((item) =>
                    item.id === product.id
                        ? {
                            ...item,
                            stock,
                            quantity: String(nextMilli / 1000),
                        }
                        : item
                )
            );

            return { success: true };
        }

        if (cart.length >= 100) {
            return {
                success: false,
                error: "Puedes agregar hasta 100 productos.",
            };
        }

        const initialQuantity =
            product.track_inventory
                ? Math.min(1, stock)
                : 1;

        setCart((current) => [
            ...current,
            {
                ...product,

                quantity: String(initialQuantity),

                price: (
                    Number(product.price_minor) / 100
                ).toFixed(2),
            },
        ]);

        return { success: true };
    };

    // EDITAR PRODUCTO

    const updateItem = (id, field, value) => {
        setCart((current) =>
            current.map((item) =>
                item.id === id
                    ? {
                        ...item,
                        [field]: value,
                    }
                    : item
            )
        );
    };

    const removeItem = (id) => {
        setCart((current) =>
            current.filter(
                (item) => item.id !== id
            )
        );
    };

    // AGREGAR PAGO

    const addPayment = (method) => {
        if (!totals.valid) {
            return {
                success: false,
                error: totals.error,
            };
        }

        if (totals.remainingMinor <= 0) {
            return {
                success: false,
                error: "No tienes saldo pendiente.",
            };
        }

        if (payments.length >= 20) {
            return {
                success: false,
                error: "Has alcanzado el límite de pagos.",
            };
        }

        setPayments((current) => [
            ...current,
            {
                id: Crypto.randomUUID(),
                method,

                amount: (
                    totals.remainingMinor / 100
                ).toFixed(2),

                reference: "",
            },
        ]);

        return { success: true };
    };

    const updatePayment = (
        id,
        field,
        value
    ) => {
        setPayments((current) =>
            current.map((payment) =>
                payment.id === id
                    ? {
                        ...payment,
                        [field]: value,
                    }
                    : payment
            )
        );
    };

    const removePayment = (id) => {
        setPayments((current) =>
            current.filter(
                (payment) => payment.id !== id
            )
        );
    };

    // REGISTRAR O REINTENTAR VENTA

    const submit = async () => {
        if (
            submittingRef.current ||
            loading ||
            storageError
        ) {
            return {
                success: false,
                error:
                    storageError ||
                    "Hay una operación en curso.",
            };
        }

        submittingRef.current = true;
        setSaving(true);

        let payload = null;

        try {
            payload = await getPendingSale(
                businessId,
                userId
            );

            if (!payload) {
                payload = buildSalePayload({
                    cart,
                    customer,
                    discount,
                    payments,
                    notes,
                });

                await savePendingSale(
                    businessId,
                    userId,
                    payload
                );
            }

            setPending(payload);

            const result =
                await registerPosSale(
                    businessId,
                    userId,
                    payload
                );

            await clearPendingSale(
                businessId,
                userId
            );

            setPending(null);

            return {
                success: true,
                data: result,
            };
        } catch (err) {
            try {
                if (err.rejected) {
                    await clearPendingSale(
                        businessId,
                        userId
                    );
                }

                const stored = await getPendingSale(
                    businessId,
                    userId
                );

                setPending(stored);
            } catch {
                setStorageError(
                    "No se pudo comprobar el estado de la venta. Reintenta la lectura antes de continuar."
                );
            }

            return {
                success: false,
                error:
                    err.message ||
                    "No se pudo registrar la venta.",
            };
        } finally {
            submittingRef.current = false;
            setSaving(false);
        }
    };

    const canSubmit =
        !loading &&
        !saving &&
        !storageError &&
        (
            Boolean(pending) ||
            (
                cart.length > 0 &&
                totals.valid &&
                totals.remainingMinor === 0
            )
        );

    return {
        cart,

        customer,
        setCustomer,
        customers,

        paymentMethods,
        payments,

        discount,
        setDiscount,

        notes,
        setNotes,

        totals,

        loading,
        saving,
        error,
        customersError,
        storageError,
        pending,

        canSubmit,

        addProduct,
        updateItem,
        removeItem,

        addPayment,
        updatePayment,
        removePayment,

        refresh,
        submit,
    };
}