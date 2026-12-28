import {
    formatSaleMoney,
    formatSaleDate,
    formatSaleQuantity,
} from "../services/sales.service";

export const RECEIPT_FORMAT = {
    widthMm: 80,
    heightMm: 250,
};

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function buildSaleNoteHtml(
    detail,
    { preview = false } = {}
) {
    const sale = detail?.sale;
    const note = detail?.note;

    const document = note?.document_data;

    if (!sale || !document) {
        throw new Error(
            "La nota de venta no está disponible."
        );
    }

    if (
        !Array.isArray(document.items) ||
        !Array.isArray(document.payments)
    ) {
        throw new Error(
            "El contenido de la nota está incompleto."
        );
    }

    const business = document.business || {};
    const customer = document.customer || null;
    const settings = business.settings || {};

    const currency = document.currency || "PEN";

    const timezone =
        business.timezone || "America/Lima";

    const isVoided =
        sale.status === "voided";

    const money = (value) =>
        escapeHtml(
            formatSaleMoney(value, currency)
        );

    const businessName =
        business.display_name ||
        business.legal_name ||
        "Negocio";

    const itemsHtml = document.items.map(
        (item) => `
            <div class="item">
                <div class="product-name">
                    ${escapeHtml(item.product_name)}
                </div>

                <table>
                    <tr>
                        <td class="quantity">
                            ${escapeHtml(
                                formatSaleQuantity(item.quantity)
                            )}
                            ${escapeHtml(item.unit || "UND")}
                            x ${money(item.unit_price_minor)}
                        </td>

                        <td class="right nowrap">
                            ${money(item.line_total_minor)}
                        </td>
                    </tr>
                </table>
            </div>
        `
    ).join("");

    const paymentsHtml = document.payments.map(
        (payment) => `
            <div class="payment">
                <table>
                    <tr>
                        <td>
                            ${escapeHtml(payment.method_name)}
                        </td>

                        <td class="right nowrap">
                            ${money(payment.amount_minor)}
                        </td>
                    </tr>
                </table>

                ${payment.reference ? `
                    <div class="small">
                        Ref: ${escapeHtml(payment.reference)}
                    </div>
                ` : ""}
            </div>
        `
    ).join("");

    return `
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8" />

            <meta
                name="viewport"
                content="width=device-width, initial-scale=1"
            />

            <meta
                http-equiv="Content-Security-Policy"
                content="default-src 'none'; style-src 'unsafe-inline';"
            />

            <title>
                ${escapeHtml(note.note_number)}
            </title>

            <style>
                @page {
                    size: ${RECEIPT_FORMAT.widthMm}mm
                          ${RECEIPT_FORMAT.heightMm}mm;

                    margin: 0;
                }

                * {
                    box-sizing: border-box;
                }

                html,
                body {
                    margin: 0;
                    padding: 0;
                }

                body {
                    background: #FFFFFF;
                    color: #000000;

                    font-family:
                        "Courier New",
                        monospace;

                    font-size: 11px;
                    line-height: 1.5;

                    -webkit-text-size-adjust: 100%;
                    overflow-wrap: anywhere;
                }

                body.preview {
                    background: #F1F1F1;
                    padding: 16px 8px 24px;
                }

                .receipt {
                    width: 100%;
                    max-width: ${RECEIPT_FORMAT.widthMm}mm;

                    margin: 0 auto;
                    padding: 4mm;

                    background: #FFFFFF;
                }

                .center {
                    text-align: center;
                }

                .right {
                    text-align: right;
                }

                .nowrap {
                    white-space: nowrap;
                }

                .small {
                    font-size: 10px;
                }

                .business-name {
                    font-size: 17px;
                    line-height: 1.3;
                    font-weight: bold;

                    margin-bottom: 6px;
                    text-transform: uppercase;
                }

                .document-title {
                    font-size: 14px;
                    font-weight: bold;
                }

                .document-number {
                    font-size: 14px;
                    font-weight: bold;
                    margin-top: 3px;
                }

                .divider {
                    border-top: 1px dashed #000000;
                    margin: 10px 0;
                }

                .solid-divider {
                    border-top: 1px solid #000000;
                    margin: 10px 0;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    table-layout: fixed;
                }

                td {
                    vertical-align: top;
                    padding: 2px 0;
                }

                td:last-child {
                    width: 36%;
                }

                .table-header {
                    font-weight: bold;
                    font-size: 10px;
                }

                .item {
                    margin: 7px 0;
                    break-inside: avoid;
                    page-break-inside: avoid;
                }

                .payment {
                    break-inside: avoid;
                    page-break-inside: avoid;
                }

                .product-name {
                    font-weight: bold;
                    margin-bottom: 1px;
                }

                .quantity {
                    font-size: 10px;
                }

                .section-title {
                    font-weight: bold;
                    margin-bottom: 4px;
                }

                .total {
                    font-size: 15px;
                    font-weight: bold;
                }

                .total td:last-child {
                    width: 65%;
                }

                .totals-block {
                    break-inside: avoid;
                    page-break-inside: avoid;
                }

                .footer {
                    text-align: center;
                    margin-top: 12px;

                    break-inside: avoid;
                    page-break-inside: avoid;
                }

                .voided {
                    font-size: 14px;
                    font-weight: bold;
                    text-align: center;

                    border: 2px solid #000000;

                    padding: 6px;
                    margin: 10px 0;
                }

                @media print {
                    body,
                    body.preview {
                        background: #FFFFFF;
                        padding: 0;
                    }

                    .receipt {
                        width: 100%;
                        max-width: none;
                        margin: 0;
                    }
                }
            </style>
        </head>

        <body class="${preview ? "preview" : ""}">
            <div class="receipt">

                <!-- DATOS DEL NEGOCIO -->

                <div class="center">
                    <div class="business-name">
                        ${escapeHtml(businessName)}
                    </div>

                    ${business.legal_name &&
                    business.legal_name !== businessName ? `
                        <div>
                            ${escapeHtml(business.legal_name)}
                        </div>
                    ` : ""}

                    ${business.tax_id ? `
                        <div>
                            RUC: ${escapeHtml(business.tax_id)}
                        </div>
                    ` : ""}

                    ${settings.address ? `
                        <div class="small">
                            ${escapeHtml(settings.address)}
                        </div>
                    ` : ""}

                    ${settings.phone ? `
                        <div class="small">
                            Tel: ${escapeHtml(settings.phone)}
                        </div>
                    ` : ""}
                </div>

                <div class="divider"></div>

                <!-- DOCUMENTO -->

                <div class="center">
                    <div class="document-title">
                        NOTA DE VENTA
                    </div>

                    <div class="document-number">
                        ${escapeHtml(note.note_number)}
                    </div>
                </div>

                ${isVoided ? `
                    <div class="voided">
                        VENTA ANULADA
                    </div>
                ` : ""}

                <div class="divider"></div>

                <!-- DATOS DE LA VENTA -->

                <div>
                    Fecha:
                    ${escapeHtml(
                        formatSaleDate(
                            document.occurred_at,
                            timezone
                        )
                    )}
                </div>

                <div>
                    Cliente:
                    ${escapeHtml(
                        customer?.name ||
                        "Consumidor final"
                    )}
                </div>

                ${customer?.document_number ? `
                    <div>
                        ${escapeHtml(
                            customer.document_type ||
                            "Documento"
                        )}:

                        ${escapeHtml(
                            customer.document_number
                        )}
                    </div>
                ` : ""}

                <div>
                    Moneda: ${escapeHtml(currency)}
                </div>

                <div class="divider"></div>

                <!-- PRODUCTOS -->

                <table class="table-header">
                    <tr>
                        <td>PRODUCTO</td>

                        <td class="right">
                            IMPORTE
                        </td>
                    </tr>
                </table>

                ${itemsHtml}

                <!-- TOTALES -->

                <div class="totals-block">
                    <div class="divider"></div>

                    <table>
                        <tr>
                            <td>Subtotal:</td>

                            <td class="right nowrap">
                                ${money(document.subtotal_minor)}
                            </td>
                        </tr>

                        <tr>
                            <td>Descuento:</td>

                            <td class="right nowrap">
                                ${money(document.discount_minor)}
                            </td>
                        </tr>
                    </table>

                    <div class="solid-divider"></div>

                    <table class="total">
                        <tr>
                            <td>TOTAL:</td>

                            <td class="right nowrap">
                                ${money(document.total_minor)}
                            </td>
                        </tr>
                    </table>

                    <div class="solid-divider"></div>
                </div>

                <!-- MÉTODOS DE PAGO -->

                <div class="section-title">
                    MÉTODOS DE PAGO
                </div>

                ${paymentsHtml || `
                    <div class="small">
                        Sin importe por cobrar
                    </div>
                `}

                ${isVoided ? `
                    <div class="divider"></div>

                    <div class="small">
                        Anulada:
                        ${escapeHtml(
                            formatSaleDate(
                                sale.voided_at,
                                timezone
                            )
                        )}
                    </div>

                    <div class="small">
                        Motivo:
                        ${escapeHtml(
                            sale.void_reason ||
                            "No especificado"
                        )}
                    </div>
                ` : ""}

                <!-- PIE DE PÁGINA -->

                <div class="footer">
                    <div class="divider"></div>

                    <strong>
                        ${escapeHtml(
                            document.footer ||
                            "¡Gracias por su compra!"
                        )}
                    </strong>

                    <div class="small">
                        Documento interno no tributario
                    </div>

                    <div class="small">
                        Generado por Ándale MYPE!
                    </div>
                </div>

            </div>
        </body>
        </html>
    `;
}