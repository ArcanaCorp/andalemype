import { invokeCloud } from "../../../sync/client";
import * as Crypto from "expo-crypto";

const errorMessages = {
    insufficient_stock: "Stock insuficiente. Consulta nuevamente las existencias.",
    invalid_movement: "La cantidad debe ser distinta de cero y admitir hasta tres decimales.",
    invalid_movement_type: "Tipo de movimiento no permitido.",
    invalid_movement_direction: "La dirección del movimiento no es válida.",
    invalid_adjustment: "El ajuste no es válido.",
    version_conflict: "El stock cambió en otro dispositivo. Selecciona nuevamente el producto.",
    reason_required: "Ingresa el motivo del ajuste o corrección.",
    product_unavailable: "El producto está inactivo o no controla inventario.",
    supplier_unavailable: "El proveedor ya no está disponible.",
    opening_already_registered: "El stock inicial ya fue registrado.",
    access_denied: "No tienes acceso a este negocio.",
    license_required: "Necesitas una licencia activa.",
    mutation_id_conflict: "La solicitud ya fue utilizada con otros datos.",
    invalid_filter: "El filtro no es válido.",
};

// TIPOS DE MOVIMIENTOS

export const movementTypes = {
    opening: "Stock inicial",
    entry: "Entrada",
    exit: "Salida",
    purchase: "Compra",
    restock: "Reposición",
    sale: "Venta",
    sale_void: "Anulación de venta",
    adjustment: "Ajuste",
    correction: "Corrección",
};

// API

const invoke = async (
    businessId,
    action,
    payload = {}
) => {
    if (!businessId) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } = await invokeCloud(
        "mype-api",
        {
            body: {
                business_id: businessId,
                action,
                payload,
            },
        }
    );

    if (error || data?.error) {
        let code = data?.error;

        try {
            const response = await error?.context?.json();
            code = response?.error || code;
        } catch {}

        const exception = new Error(
            errorMessages[code] ||
            "No se pudo confirmar la operación. Intenta nuevamente."
        );

        exception.code = code;

        exception.definitive = Boolean(
            errorMessages[code] &&
            code !== "mutation_id_conflict"
        );

        throw exception;
    }

    return data;
};

// OBTENER MOVIMIENTOS

export const getMovements = async (
    businessId,
    {
        search = "",
        filter = "all",
        cursor = null,
    } = {}
) => {
    return invoke(
        businessId,
        "inventory.movements",
        {
            search: search.trim(),
            filter,
            cursor,
            limit: 40,
        }
    );
};

// OBTENER PRODUCTOS

export const getMovementProducts = async (
    businessId,
    {
        search = "",
        cursor = null,
    } = {}
) => {
    return invoke(
        businessId,
        "products.list",
        {
            search: search.trim(),
            filter: "active",
            cursor,
            limit: 40,
        }
    );
};

// OBTENER PROVEEDORES

export const getMovementSuppliers = async (
    businessId,
    {
        cursor = null,
    } = {}
) => {
    const result = await invoke(
        businessId,
        "entity.list",
        {
            entity: "suppliers",
            after_id: cursor,
            limit: 50,
        }
    );

    return {
        rows: result.rows ?? [],
        has_more: result.has_more,
        next_cursor: result.next_id,
    };
};

// VALIDAR NÚMEROS DECIMALES

const decimal = (value, label, places) => {
    const input = String(value ?? "")
        .trim()
        .replace(",", ".");

    const pattern = new RegExp(
        "^\\d+(\\.\\d{1," + places + "})?$"
    );

    if (!pattern.test(input)) {
        throw new Error(`${label} no válido.`);
    }

    const number = Number(input);

    if (
        !Number.isFinite(number) ||
        !Number.isSafeInteger(
            Math.round(number * 10 ** places)
        )
    ) {
        throw new Error(`${label} fuera de rango.`);
    }

    return number;
};

// PREPARAR MOVIMIENTO

export const prepareMovement = ({
    product,
    type,
    quantity,
    direction,
    reason,
    supplier,
    cost,
}) => {

    // VALIDAR PRODUCTO

    if (
        !product?.id ||
        !product.is_active ||
        !product.track_inventory
    ) {
        throw new Error(
            "Selecciona un producto activo con control de inventario."
        );
    }

    // VALIDAR TIPO DE MOVIMIENTO

    const allowedTypes = [
        "entry",
        "exit",
        "purchase",
        "restock",
        "adjustment",
        "correction",
    ];

    if (!allowedTypes.includes(type)) {
        throw new Error(
            "Selecciona un tipo de movimiento válido."
        );
    }

    // VALIDAR CANTIDAD

    const amount = decimal(
        quantity,
        "Cantidad",
        3
    );

    const note = String(reason ?? "").trim();

    if (note.length > 1000) {
        throw new Error(
            "El motivo admite hasta 1000 caracteres."
        );
    }

    if (
        ["adjustment", "correction"].includes(type) &&
        !note
    ) {
        throw new Error(
            "Ingresa el motivo del movimiento."
        );
    }

    // PREPARAR OPERACIÓN

    const payload = {
        id: Crypto.randomUUID(),
        mutation_id: Crypto.randomUUID(),
        occurred_at: new Date().toISOString(),
        product_id: product.id,
        type,
        reason: note || null,
    };

    // AJUSTE DE INVENTARIO

    if (type === "adjustment") {
        if (amount === Number(product.stock)) {
            throw new Error(
                "El stock real no ha cambiado."
            );
        }

        payload.target_quantity = amount;
        payload.expected_version = product.stock_version;

    } else {

        // ENTRADAS, SALIDAS, COMPRAS Y CORRECCIONES

        if (amount <= 0) {
            throw new Error(
                "Ingresa una cantidad mayor que cero."
            );
        }

        if (
            type === "correction" &&
            !["in", "out"].includes(direction)
        ) {
            throw new Error(
                "Selecciona una dirección."
            );
        }

        const isOut =
            type === "exit" ||
            (
                type === "correction" &&
                direction === "out"
            );

        if (
            isOut &&
            amount > Number(product.stock)
        ) {
            throw new Error("Stock insuficiente.");
        }

        payload.quantity_delta = isOut
            ? -amount
            : amount;
    }

    // INFORMACIÓN DE COMPRA

    if (type === "purchase") {
        if (supplier?.id) {
            payload.supplier_id = supplier.id;
        }

        if (String(cost ?? "").trim()) {
            payload.unit_cost_minor = Math.round(
                decimal(cost, "Costo unitario", 2) * 100
            );
        }
    }

    return payload;
};

// REGISTRAR MOVIMIENTO

export const createMovement = async (
    businessId,
    payload
) => {
    return invoke(
        businessId,
        "inventory.move",
        payload
    );
};
