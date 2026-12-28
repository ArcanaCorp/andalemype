import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Crypto from "expo-crypto";
import * as XLSX from "xlsx";

import {
    getAllProducts,
    normalizeProduct,
} from "./products.service";

const HEADERS = [
    "nombre",
    "sku",
    "codigo_barras",
    "categoria",
    "unidad",
    "precio_venta",
    "costo",
    "stock",
    "stock_minimo",
    "control_stock",
    "activo",
    "descripcion",
];

const MAX_ROWS = 100;
const MAX_FILE_SIZE = 2 * 1024 * 1024;

const parseBoolean = (value, defaultValue = true) => {
    if (value === undefined || value === null || value === "") {
        return defaultValue;
    }

    const text = String(value)
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    if (["si", "true", "1"].includes(text)) return true;
    if (["no", "false", "0"].includes(text)) return false;

    throw new Error("Utiliza Sí o No para los campos booleanos.");
};

export const readProductsFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
    });

    if (result.canceled) return null;

    const file = result.assets[0];

    if (!/\.(xlsx|csv)$/i.test(file.name)) {
        throw new Error("Selecciona un archivo Excel o CSV.");
    }

    const info = await FileSystem.getInfoAsync(file.uri);
    const size = file.size ?? info.size;

    if (!info.exists || !size || size > MAX_FILE_SIZE) {
        throw new Error("El archivo debe pesar como máximo 2 MB.");
    }

    const content = await FileSystem.readAsStringAsync(
        file.uri,
        {
            encoding: FileSystem.EncodingType.Base64,
        }
    );

    const workbook = XLSX.read(content, {
        type: "base64",
        raw: true,
        sheetRows: MAX_ROWS + 2,
    });

    const worksheet = workbook.Sheets[workbook.SheetNames[0]];

    if (!worksheet?.["!ref"]) {
        throw new Error("El archivo está vacío.");
    }

    const range = XLSX.utils.decode_range(
        worksheet["!fullref"] || worksheet["!ref"]
    );

    if (range.e.r > MAX_ROWS) {
        throw new Error("Puedes importar hasta 100 productos por archivo.");
    }

    const entries = XLSX.utils.sheet_to_json(worksheet, {
        raw: true,
        defval: "",
    });

    if (!entries.length) {
        throw new Error("No se encontraron productos.");
    }

    const rows = entries.map((entry, index) => {
        try {
            return normalizeProduct({
                name: entry.nombre,
                sku: entry.sku,
                barcode: entry.codigo_barras,
                category: entry.categoria,
                unit: entry.unidad,
                price: entry.precio_venta,
                cost: entry.costo,
                stock: entry.stock,
                minimumStock: entry.stock_minimo,
                description: entry.descripcion,

                trackInventory: parseBoolean(
                    entry.control_stock
                ),

                active: parseBoolean(entry.activo),
            });
        } catch (error) {
            throw new Error(
                `Producto ${index + 1}: ${error.message}`
            );
        }
    });

    return {
        mutationId: Crypto.randomUUID(),
        fileName: file.name,
        rows,
    };
};

const shareWorkbook = async (rows, filename) => {
    if (!FileSystem.cacheDirectory) {
        throw new Error("Almacenamiento no disponible.");
    }

    if (!(await Sharing.isAvailableAsync())) {
        throw new Error("No se pueden compartir archivos.");
    }

    const worksheet = XLSX.utils.aoa_to_sheet(rows);

    worksheet["!cols"] = HEADERS.map(() => ({
        wch: 18,
    }));

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Productos"
    );

    const content = XLSX.write(workbook, {
        type: "base64",
        bookType: "xlsx",
    });

    const uri = `${FileSystem.cacheDirectory}${filename}`;

    await FileSystem.writeAsStringAsync(uri, content, {
        encoding: FileSystem.EncodingType.Base64,
    });

    await Sharing.shareAsync(uri, {
        mimeType:
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        dialogTitle: "Guardar archivo de productos",
    });
};

export const exportProducts = async (businessId) => {
    const products = await getAllProducts(businessId);

    const rows = products.map((product) => [
        product.name,
        product.sku ?? "",
        product.barcode ?? "",
        product.category_name ?? "",
        product.unit,
        Number(product.price_minor) / 100,
        Number(product.cost_minor) / 100,
        Number(product.stock),
        product.minimum_stock ?? "",
        product.track_inventory ? "Sí" : "No",
        product.is_active ? "Sí" : "No",
        product.description ?? "",
    ]);

    await shareWorkbook(
        [HEADERS, ...rows],
        "productos-andale-mype.xlsx"
    );
};

export const downloadProductsTemplate = async () => {
    await shareWorkbook(
        [HEADERS],
        "plantilla-productos.xlsx"
    );
};