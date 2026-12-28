import { Platform } from "react-native";

import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as Crypto from "expo-crypto";

import {
    File,
    Directory,
    Paths,
} from "expo-file-system";

import * as FileSystem from "expo-file-system/legacy";

import {
    buildSaleNoteHtml,
    RECEIPT_FORMAT,
} from "../templates/sale-note.template";

const mmToPoints = (mm) =>
    Math.round(mm * 72 / 25.4);

function getSafeFilename(detail) {
    const number = String(
        detail?.note?.note_number ||
        "nota-venta"
    ).replace(/[^a-zA-Z0-9_-]/g, "_");

    return `${number}.pdf`;
}

// GENERAR PDF

export async function generateSaleNotePdf(detail) {
    if (!detail?.note) {
        throw new Error(
            "No se encontró la nota de venta."
        );
    }

    const html = buildSaleNoteHtml(detail);

    // GENERAMOS EL PDF EN BASE64

    const result = await Print.printToFileAsync({
        html,

        width: mmToPoints(
            RECEIPT_FORMAT.widthMm
        ),

        height: mmToPoints(
            RECEIPT_FORMAT.heightMm
        ),

        margins: {
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
        },

        base64: true,
    });

    if (!result?.base64) {
        throw new Error(
            "No se pudo generar el contenido del PDF."
        );
    }

    const filename =
        getSafeFilename(detail);

    // CREAMOS NUESTRO PROPIO DIRECTORIO

    const directory = new Directory(
        Paths.cache,
        "sale-notes",
        Crypto.randomUUID()
    );

    directory.create({
        intermediates: true,
        idempotent: true,
    });

    // CREAMOS NUESTRO PROPIO ARCHIVO

    const file = new File(
        directory,
        filename
    );

    file.create({
        overwrite: true,
    });

    // ESCRIBIMOS DIRECTAMENTE EL PDF
    // SIN COPIAR EL ARCHIVO TEMPORAL

    await file.write(result.base64, {
        encoding: "base64",
    });

    return {
        uri: file.uri,
        filename,
        base64: result.base64,

        numberOfPages:
            result.numberOfPages,
    };
}

// ABRIR MENÚ DE COMPARTIR

async function openSharing(pdf, dialogTitle) {
    const available =
        await Sharing.isAvailableAsync();

    if (!available) {
        throw new Error(
            "No se pueden compartir archivos en este dispositivo."
        );
    }

    await Sharing.shareAsync(pdf.uri, {
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
        dialogTitle,
    });
}

// DESCARGAR NOTA DE VENTA

export async function downloadSaleNote(detail) {
    const pdf =
        await generateSaleNotePdf(detail);

    if (Platform.OS === "android") {
        const permissions =
            await FileSystem
                .StorageAccessFramework
                .requestDirectoryPermissionsAsync();

        if (!permissions.granted) {
            return {
                success: false,
                canceled: true,
            };
        }

        const filenameWithoutExtension =
            pdf.filename.replace(/\.pdf$/i, "");

        const destination =
            await FileSystem
                .StorageAccessFramework
                .createFileAsync(
                    permissions.directoryUri,
                    filenameWithoutExtension,
                    "application/pdf"
                );

        // UTILIZAMOS EL BASE64 ORIGINAL
        // SIN VOLVER A LEER EL ARCHIVO

        await FileSystem.writeAsStringAsync(
            destination,
            pdf.base64,
            {
                encoding:
                    FileSystem.EncodingType.Base64,
            }
        );

        return {
            success: true,
            saved: true,
            uri: destination,
            filename: pdf.filename,
        };
    }

    // IOS: GUARDAR EN ARCHIVOS

    await openSharing(
        pdf,
        "Guardar nota de venta"
    );

    return {
        success: true,
        saved: false,
        chooserOpened: true,
        uri: pdf.uri,
        filename: pdf.filename,
    };
}

// IMPRIMIR NOTA DE VENTA

export async function printSaleNote(detail) {
    const pdf =
        await generateSaleNotePdf(detail);

    // IMPRIMIMOS DIRECTAMENTE DESDE BASE64

    await Print.printAsync({
        uri: `data:application/pdf;base64,${pdf.base64}`,
    });

    return {
        success: true,
        filename: pdf.filename,
    };
}

// COMPARTIR POR WHATSAPP

export async function shareSaleNote(detail) {
    const pdf =
        await generateSaleNotePdf(detail);

    await openSharing(
        pdf,
        "Compartir nota de venta por WhatsApp"
    );

    return {
        success: true,
        uri: pdf.uri,
        filename: pdf.filename,
    };
}