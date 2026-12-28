import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Crypto from "expo-crypto";
import * as XLSX from "xlsx";

import { File } from "expo-file-system";
import { Platform } from "react-native";

import { normalizeProduct } from "./products.service";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PRODUCTS = 100;

const MIME_TYPES = [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "text/csv",
    "text/comma-separated-values",
    "application/csv",
];

// NORMALIZAR ENCABEZADOS

const normalizeKey = (value) => {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
};

// NORMALIZAR VALORES BOOLEANOS

const normalizeBoolean = (value, defaultValue) => {
    if (value === "" || value == null) {
        return defaultValue;
    }

    const normalized = normalizeKey(value);

    const trueValues = [
        "si",
        "yes",
        "true",
        "1",
        "activo",
        "active",
    ];

    const falseValues = [
        "no",
        "false",
        "0",
        "inactivo",
        "inactive",
    ];

    if (trueValues.includes(normalized)) {
        return true;
    }

    if (falseValues.includes(normalized)) {
        return false;
    }

    throw new Error(`Valor booleano inválido: ${value}`);
};

// CONVERTIR FILA DE EXCEL A PRODUCTO

const mapRow = (raw) => {
    const row = Object.fromEntries(
        Object.entries(raw).map(([key, value]) => [
            normalizeKey(key),
            value,
        ])
    );

    const read = (...names) => {
        for (const name of names) {
            const key = normalizeKey(name);

            if (Object.prototype.hasOwnProperty.call(row, key)) {
                return row[key];
            }
        }

        return "";
    };

    const trackInventory = normalizeBoolean(
        read(
            "Controlar inventario",
            "Control de inventario",
            "Control stock",
            "track_inventory",
            "trackInventory"
        ),
        true
    );

    return normalizeProduct({
        name: read(
            "Nombre",
            "Nombre del producto",
            "Producto",
            "name"
        ),

        sku: read(
            "SKU",
            "Código interno",
            "Código"
        ),

        barcode: read(
            "Código de barras",
            "barcode",
            "EAN"
        ),

        category: read(
            "Categoría",
            "category",
            "category_name"
        ),

        unit: read(
            "Unidad",
            "Unidad de medida",
            "unit"
        ) || "Unidad",

        description: read(
            "Descripción",
            "description"
        ),

        price: read(
            "Precio de venta",
            "Precio venta",
            "Precio",
            "Precio de venta S/",
            "Precio S/",
            "price"
        ),

        cost: read(
            "Precio de compra",
            "Precio compra",
            "Costo",
            "Costo de compra",
            "Costo S/",
            "cost"
        ),

        stock: trackInventory
            ? read(
                "Stock inicial",
                "Stock",
                "initial_stock",
                "initialStock"
            )
            : "",

        minimumStock: trackInventory
            ? read(
                "Stock mínimo",
                "minimum_stock",
                "minimumStock"
            )
            : "",

        trackInventory,

        active: normalizeBoolean(
            read(
                "Activo",
                "Estado",
                "is_active",
                "active"
            ),
            true
        ),
    });
};

// SELECCIONAR ARCHIVO

const pickProductsFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
        type: MIME_TYPES,
        multiple: false,
        copyToCacheDirectory: Platform.OS !== "android",
    });

    if (result.canceled) {
        return null;
    }

    const asset = result.assets?.[0];

    if (!asset?.uri) {
        throw new Error(
            "No se pudo seleccionar el archivo."
        );
    }

    if (asset.size > MAX_FILE_SIZE) {
        throw new Error(
            "El archivo debe pesar como máximo 10 MB."
        );
    }

    return asset;
};

// LEER ARCHIVO BINARIO

const readFileBytes = async (asset) => {
    let temporaryUri = null;

    try {
        let uri = asset.uri;

        // COPIA MANUAL EN ANDROID

        if (Platform.OS === "android") {
            const cacheDirectory = FileSystem.cacheDirectory;

            if (!cacheDirectory) {
                throw new Error(
                    "No se encontró el directorio temporal."
                );
            }

            const extension =
                asset.name?.match(/\.(xlsx|xls|csv)$/i)?.[1] || "xlsx";

            temporaryUri =
                `${cacheDirectory}${Crypto.randomUUID()}.${extension}`;

            await FileSystem.copyAsync({
                from: asset.uri,
                to: temporaryUri,
            });

            uri = temporaryUri;
        }

        // VALIDAR ARCHIVO

        const info = await FileSystem.getInfoAsync(uri);

        if (!info.exists || info.isDirectory) {
            throw new Error(
                "No se pudo acceder al archivo."
            );
        }

        if (info.size > MAX_FILE_SIZE) {
            throw new Error(
                "El archivo debe pesar como máximo 10 MB."
            );
        }

        // LEER CONTENIDO BINARIO

        const file = new File(uri);
        const bytes = await file.arrayBuffer();

        if (!bytes.byteLength) {
            throw new Error(
                "El archivo está vacío."
            );
        }

        return bytes;

    } catch (error) {
        console.error("[PRODUCTS_IMPORT]", error);

        throw new Error(
            error.message || "No se pudo leer el archivo."
        );

    } finally {
        // ELIMINAR COPIA TEMPORAL

        if (temporaryUri) {
            try {
                await FileSystem.deleteAsync(temporaryUri, {
                    idempotent: true,
                });
            } catch {}
        }
    }
};

// PROCESAR EXCEL O CSV

const parseWorkbook = (bytes) => {
    let workbook;

    try {
        workbook = XLSX.read(bytes, {
            type: "array",
        });
    } catch {
        throw new Error(
            "El archivo no es un Excel o CSV válido."
        );
    }

    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    if (!sheet) {
        throw new Error(
            "El archivo no contiene hojas."
        );
    }

    const rawRows = XLSX.utils.sheet_to_json(sheet, {
        raw: false,
        defval: "",
        blankrows: false,
    });

    if (!rawRows.length) {
        throw new Error(
            "El archivo no contiene productos."
        );
    }

    if (rawRows.length > MAX_PRODUCTS) {
        throw new Error(
            `Puedes importar hasta ${MAX_PRODUCTS} productos por archivo.`
        );
    }

    return rawRows;
};

// PREPARAR PRODUCTOS

const prepareProducts = (rawRows) => {
    return rawRows.map((raw, index) => {
        try {
            return mapRow(raw);
        } catch (error) {
            const rowNumber = raw.__rowNum__ != null
                ? raw.__rowNum__ + 1
                : index + 2;

            throw new Error(
                `Fila ${rowNumber}: ${error.message}`
            );
        }
    });
};

// IMPORTAR PRODUCTOS

export const readProductsFile = async () => {
    const asset = await pickProductsFile();

    if (!asset) {
        return null;
    }

    const bytes = await readFileBytes(asset);

    const rawRows = parseWorkbook(bytes);

    const rows = prepareProducts(rawRows);

    return {
        mutationId: Crypto.randomUUID(),
        rows,
    };
};