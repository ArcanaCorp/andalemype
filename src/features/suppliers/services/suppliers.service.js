import * as Crypto from "expo-crypto";

import { supabase } from "../../../database/supabase/client";

const ENTITY = "suppliers";

const RUC_API = "https://utilities.arcanacorp.dev/api/ruc";

export const supplierDocumentTypes = [
    { label: "RUC", value: "RUC" },
    { label: "DNI", value: "DNI" }
];

const errorMessages = {
    access_denied: "No tienes permisos para administrar proveedores.",
    license_required: "Necesitas una licencia activa.",
    version_conflict: "El proveedor cambió en otro dispositivo. Actualiza los datos.",
    mutation_id_conflict: "La operación ya fue registrada.",
    record_unavailable: "No encontramos el proveedor.",
    record_archived: "Este proveedor fue eliminado.",
    invalid_input: "Revisa los datos ingresados.",
    authentication_required: "Debes iniciar sesión nuevamente.",
};

// COMUNICACIÓN CON MYPE API

async function invoke(businessId, action, payload = {}) {
    if (!businessId) {
        throw new Error("No se encontró el negocio.");
    }

    const { data, error } = await supabase.functions.invoke(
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

        throw new Error(
            errorMessages[code] ||
            "No se pudo completar la operación. Verifica que el documento no esté registrado."
        );
    }

    return data;
}

// LISTAR PROVEEDORES

export async function getSuppliers(businessId) {
    const suppliers = [];
    let afterId = null;

    do {
        const response = await invoke(
            businessId,
            "entity.list",
            {
                entity: ENTITY,
                limit: 100,
                after_id: afterId,
            }
        );

        if (!Array.isArray(response?.rows)) {
            throw new Error("No se pudo consultar los proveedores.");
        }

        suppliers.push(
            ...response.rows.filter(
                (supplier) => !supplier.deleted_at
            )
        );

        if (!response.has_more) break;

        if (
            !response.next_id ||
            response.next_id === afterId
        ) {
            throw new Error(
                "No se pudo completar la consulta."
            );
        }

        afterId = response.next_id;
    } while (true);

    return suppliers.sort(
        (a, b) => a.name.localeCompare(b.name)
    );
}

// OBTENER PROVEEDOR

export async function getSupplierById(businessId, id) {
    const supplier = await invoke(
        businessId,
        "entity.get",
        {
            entity: ENTITY,
            id,
        }
    );

    if (!supplier || supplier.deleted_at) {
        throw new Error("El proveedor no está disponible.");
    }

    return supplier;
}

// VALIDAR FORMULARIO

export function normalizeSupplier(form) {
    const optional = (value) =>
        String(value ?? "").trim() || null;

    const name = optional(form.name);
    const documentType = form.document_type;
    const documentNumber = optional(form.document_number);

    if (!["RUC", "DNI"].includes(documentType)) {
        throw new Error("Selecciona el tipo de documento.");
    }

    if (!name || name.length > 200) {
        throw new Error("Ingresa un nombre o razón social válida.");
    }

    if (!documentNumber) {
        throw new Error("Ingresa el número de documento.");
    }

    if (
        documentType === "RUC" &&
        !/^(10|20)\d{9}$/.test(documentNumber)
    ) {
        throw new Error(
            "El RUC debe tener 11 dígitos y comenzar con 10 o 20."
        );
    }

    if (
        documentType === "DNI" &&
        !/^\d{8}$/.test(documentNumber)
    ) {
        throw new Error("El DNI debe tener 8 dígitos.");
    }

    const email = optional(form.email);

    if (
        email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        throw new Error("Ingresa un correo electrónico válido.");
    }

    const data = {
        name,
        document_type: documentType,
        document_number: documentNumber,
        email,
        phone: optional(form.phone),
        address: optional(form.address),
        notes: optional(form.notes),
    };

    const limits = {
        email: 254,
        phone: 40,
        address: 500,
        notes: 2000,
    };

    Object.entries(limits).forEach(([field, limit]) => {
        if (data[field]?.length > limit) {
            throw new Error(
                "Uno de los campos supera la longitud permitida."
            );
        }
    });

    return data;
}

// CREAR PROVEEDOR

export function createSupplier(
    businessId,
    form,
    id = Crypto.randomUUID(),
    mutationId = Crypto.randomUUID()
) {
    return invoke(
        businessId,
        "entity.save",
        {
            entity: ENTITY,
            id,
            expected_version: 0,
            mutation_id: mutationId,
            data: normalizeSupplier(form),
        }
    );
}

// EDITAR PROVEEDOR

export function updateSupplier(
    businessId,
    supplier,
    form,
    mutationId = Crypto.randomUUID()
) {
    return invoke(
        businessId,
        "entity.save",
        {
            entity: ENTITY,
            id: supplier.id,
            expected_version: supplier.version,
            mutation_id: mutationId,
            data: normalizeSupplier(form),
        }
    );
}

// ELIMINAR PROVEEDOR

export function deleteSupplier(businessId, supplier) {
    return invoke(
        businessId,
        "entity.archive",
        {
            entity: ENTITY,
            id: supplier.id,
            expected_version: supplier.version,
            mutation_id: Crypto.randomUUID(),
        }
    );
}

// CONSULTAR RUC

export async function lookupSupplierRuc(value) {
    const ruc = String(value ?? "").trim();

    if (!/^(10|20)\d{9}$/.test(ruc)) {
        throw new Error(
            "Ingresa un RUC de 11 dígitos que comience con 10 o 20."
        );
    }

    const controller = new AbortController();

    const timeout = setTimeout(() => {
        controller.abort();
    }, 12000);

    try {
        const response = await fetch(
            `${RUC_API}/${encodeURIComponent(ruc)}`,
            {
                method: "GET",
                headers: {
                    Accept: "application/json",
                },
                signal: controller.signal,
            }
        );

        if (response.status === 404) {
            throw new Error("No encontramos el RUC ingresado.");
        }

        if (!response.ok) {
            throw new Error(
                "El servicio de consulta no está disponible."
            );
        }

        const result = await response.json();

        if (
            !result.success ||
            String(result.data?.ruc ?? "") !== ruc ||
            !result.data?.razonSocial
        ) {
            throw new Error("No se pudo verificar el RUC.");
        }

        const data = result.data;

        const phone = Array.isArray(data.telefonos)
            ? data.telefonos.find(
                (item) =>
                    typeof item === "string" && item.trim()
            )
            : null;

        return {
            document_type: "RUC",
            document_number: ruc,
            name: String(data.razonSocial).trim(),
            commercialName: data.nombreComercial || null,
            address: data.direccion || "",
            phone: phone || "",
            status: data.estado || null,
            condition: data.condicion || null,
        };
    } catch (error) {
        if (error.name === "AbortError") {
            throw new Error(
                "La consulta tardó demasiado. Intenta nuevamente."
            );
        }

        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

// CONSULTAR DNI

export async function lookupSupplierDni(value) {
    const dni = String(value ?? "").trim();

    if (!/^\d{8}$/.test(dni)) {
        throw new Error("El DNI debe tener 8 dígitos.");
    }

    const controller = new AbortController();

    const timeout = setTimeout(() => {
        controller.abort();
    }, 12000);

    try {
        const response = await fetch(
            `https://utilities.arcanacorp.dev/api/dni/${encodeURIComponent(dni)}`,
            {
                method: "GET",
                headers: {
                    Accept: "application/json",
                },
                signal: controller.signal,
            }
        );

        if (response.status === 404) {
            throw new Error("No encontramos el DNI ingresado.");
        }

        if (!response.ok) {
            throw new Error(
                "El servicio de consulta no está disponible."
            );
        }

        const result = await response.json();
        const data = result?.data;

        if (
            result?.success !== true ||
            data?.success !== true ||
            String(data?.dni ?? "") !== dni
        ) {
            throw new Error("No se pudo verificar el DNI.");
        }

        const fullName = [
            data.nombres,
            data.apellidoPaterno,
            data.apellidoMaterno,
        ]
            .filter(Boolean)
            .join(" ")
            .trim();

        if (!fullName) {
            throw new Error(
                "La consulta no devolvió el nombre del proveedor."
            );
        }

        return {
            document_type: "DNI",
            document_number: dni,
            name: fullName,
            firstName: data.nombres || "",
            lastName: data.apellidoPaterno || "",
            secondLastName: data.apellidoMaterno || "",
            verificationCode: data.codVerifica ?? null,
            verificationLetter: data.codVerificaLetra ?? null,
        };
    } catch (error) {
        if (error.name === "AbortError") {
            throw new Error(
                "La consulta tardó demasiado. Intenta nuevamente."
            );
        }

        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

// CONSULTAR DOCUMENTO

export function lookupSupplierDocument(type, document) {
    switch (type) {
        case "RUC":
            return lookupSupplierRuc(document);

        case "DNI":
            return lookupSupplierDni(document);

        default:
            throw new Error("Tipo de documento no permitido.");
    }
}