import * as Crypto from "expo-crypto";
import * as XLSX from "xlsx";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";

import { supabase } from "../../../database/supabase/client";
import { movementTypes } from "../../movements/services/movements.service";

// SECCIONES DE REPORTES

export const reportSections = [
    "categories",
    "movements",
    "alerts",
    "top_sellers",
];

const errorMessages = {
    access_denied: "No tienes acceso a este negocio.",
    license_required: "Necesitas una licencia activa.",
    invalid_report_period: "El período del reporte no es válido.",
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
            "No se pudo consultar el reporte."
        );
    }

    if (!data) {
        throw new Error("El reporte no está disponible.");
    }

    return data;
};

// OBTENER RESUMEN GENERAL

export const getReportsOverview = async (businessId) => {
    return invoke(
        businessId,
        "reports.overview"
    );
};

// OBTENER REGISTROS DE UNA SECCIÓN

export const getReportRows = async (
    businessId,
    section,
    period,
    offset = 0,
    limit = 20
) => {

    if (!reportSections.includes(section)) {
        throw new Error("Sección inválida.");
    }

    return invoke(
        businessId,
        "reports.rows",
        {
            section,
            from: period.from,
            to: period.to,
            offset,
            limit,
        }
    );
};

// FORMATEAR MONEDA

export const reportMoney = (minor) => {
    if (minor == null) {
        return "Sin costo registrado";
    }

    return "S/ " + (
        Number(minor) / 100
    ).toLocaleString("es-PE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
};

// FORMATEAR FECHA

export const reportDate = (date) => {
    if (!date) return "—";

    const parts = date
        .slice(0, 10)
        .split("-");

    return parts.length === 3
        ? parts.reverse().join("/")
        : date;
};

// FORMATEAR HORA

export const movementTime = (
    date,
    timezone = "America/Lima"
) => {
    return new Intl.DateTimeFormat("es-PE", {
        timeZone: timezone || "America/Lima",
        hour: "2-digit",
        minute: "2-digit",
    }).format(new Date(date));
};

// CONVERTIR CÉNTIMOS A SOLES

const soles = (minor) => {
    return minor == null
        ? null
        : Number(minor) / 100;
};

// OBTENER TODOS LOS REGISTROS PARA EXPORTACIÓN

const getAllRows = async (
    businessId,
    section,
    period
) => {

    const rows = [];

    let offset = 0;

    while (true) {

        const page = await getReportRows(
            businessId,
            section,
            period,
            offset,
            100
        );

        rows.push(...(page.rows ?? []));

        if (!page.has_more) {
            return rows;
        }

        if (
            page.next_offset <= offset ||
            rows.length >= 50000
        ) {
            throw new Error(
                "El reporte es demasiado grande para exportarse en el dispositivo."
            );
        }

        offset = page.next_offset;
    }
};

// CREAR HOJA DE EXCEL

const appendSheet = (
    workbook,
    name,
    headers,
    rows
) => {

    const worksheet = XLSX.utils.aoa_to_sheet([
        headers,
        ...rows,
    ]);

    worksheet["!cols"] = headers.map((header) => ({
        wch: Math.max(16, header.length + 2),
    }));

    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        name
    );
};

// EXPORTAR REPORTES

export const exportReports = async (businessId) => {

    const available = await Sharing.isAvailableAsync();

    if (!available) {
        throw new Error(
            "Compartir archivos no está disponible en este dispositivo."
        );
    }

    // CONSULTAR INFORMACIÓN ACTUALIZADA

    const overview = await getReportsOverview(
        businessId
    );

    const data = {};

    for (const section of reportSections) {
        data[section] = await getAllRows(
            businessId,
            section,
            overview
        );
    }

    // CREAR LIBRO EXCEL

    const workbook = XLSX.utils.book_new();

    const valuation = overview.valuation;

    // HOJA: VALORIZACIÓN

    appendSheet(
        workbook,
        "Valorización",
        [
            "Concepto",
            "Valor",
        ],
        [
            ["Desde", overview.from],
            ["Hasta", overview.to],
            ["Fecha de consulta", overview.generated_at],
            ["Moneda", overview.currency],
            ["Valor de venta", soles(valuation.sale_minor)],
            ["Costo registrado actual", soles(valuation.cost_minor)],
            ["Margen bruto potencial", soles(valuation.potential_margin_minor)],
            [
                "Margen bruto potencial (%)",
                valuation.margin_percent == null
                    ? null
                    : Number(valuation.margin_percent)
            ],
            [
                "Productos con inventario",
                Number(valuation.tracked_products)
            ],
            [
                "Stock bajo",
                Number(overview.alerts.low_stock)
            ],
            [
                "Agotados",
                Number(overview.alerts.out_of_stock)
            ],
        ]
    );

    // HOJA: MOVIMIENTOS

    appendSheet(
        workbook,
        "Movimientos",
        [
            "Fecha",
            "Hora",
            "Producto",
            "SKU",
            "Tipo",
            "Cantidad",
            "Unidad",
            "Stock después",
            "Costo unitario PEN",
            "Valor al costo PEN",
            "Venta bruta de línea PEN",
            "Proveedor",
            "Motivo",
        ],
        data.movements.map((item) => [
            item.movement_date,

            movementTime(
                item.occurred_at,
                overview.timezone
            ),

            item.product_name,
            item.product_sku,

            movementTypes[item.movement_type] ||
                item.movement_type,

            Number(item.quantity_delta),
            item.product_unit,
            Number(item.stock_after),
            soles(item.unit_cost_minor),
            soles(item.movement_cost_minor),
            soles(item.sale_line_minor),
            item.supplier_name,
            item.reason,
        ])
    );

    // HOJA: CATEGORÍAS

    appendSheet(
        workbook,
        "Categorías",
        [
            "Categoría",
            "Productos",
            "Valor venta PEN",
            "Costo PEN",
            "Margen potencial PEN",
        ],
        data.categories.map((item) => [
            item.category_name,
            Number(item.product_count),
            soles(item.sale_value_minor),
            soles(item.cost_value_minor),
            soles(item.potential_margin_minor),
        ])
    );

    // HOJA: ALERTAS

    appendSheet(
        workbook,
        "Alertas",
        [
            "Producto",
            "SKU",
            "Categoría",
            "Stock",
            "Unidad",
            "Mínimo",
            "Estado",
        ],
        data.alerts.map((item) => [
            item.name,
            item.sku,
            item.category_name,
            Number(item.stock),
            item.unit,

            item.minimum_stock == null
                ? null
                : Number(item.minimum_stock),

            item.status === "out_of_stock"
                ? "Agotado"
                : "Stock bajo",
        ])
    );

    // HOJA: PRODUCTOS MÁS VENDIDOS

    appendSheet(
        workbook,
        "Más vendidos",
        [
            "Producto",
            "SKU",
            "Cantidad",
            "Unidad",
            "Ventas",
            "Importe bruto PEN",
        ],
        data.top_sellers.map((item) => [
            item.product_name,
            item.sku,
            Number(item.quantity),
            item.unit,
            Number(item.sale_count),
            soles(item.gross_sales_minor),
        ])
    );

    // GENERAR ARCHIVO BINARIO

    const bytes = XLSX.write(
        workbook,
        {
            bookType: "xlsx",
            type: "array",
        }
    );

    // CREAR ARCHIVO TEMPORAL

    const filename =
        `Andale-Reportes-${overview.to}-${Crypto.randomUUID().slice(0, 8)}.xlsx`;

    const file = new File(
        Paths.cache,
        filename
    );

    await file.create();

    await file.write(
        new Uint8Array(bytes)
    );

    // COMPARTIR ARCHIVO

    await Sharing.shareAsync(
        file.uri,
        {
            mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            UTI: "org.openxmlformats.spreadsheetml.sheet",
            dialogTitle: "Exportar reportes",
        }
    );

    return file.uri;
};