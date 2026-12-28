import {
    ActivityIndicator,
    StyleSheet,
    View,
} from "react-native";

import {
    useCallback,
    useMemo,
    useRef,
    useState,
} from "react";

import {
    useRouter,
    useLocalSearchParams,
} from "expo-router";

import { WebView } from "react-native-webview";

import {
    ArrowLeft,
    Download,
    Printer,
    MessageCircle,
    CircleCheck,
    CircleX,
    RefreshCw,
    ReceiptText,
} from "lucide-react-native";

import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";

import { tokens } from "../../../theme/tokens";
import { useToast } from "../../../components/ui/Toast";

import { useBusiness } from "../../../features/business/hooks/useBusiness";

import { useSaleDetail } from "../../../features/sales/hooks/useSaleDetail";

import {
    buildSaleNoteHtml,
} from "../../../features/sales/templates/sale-note.template";

import {
    downloadSaleNote,
    printSaleNote,
    shareSaleNote,
} from "../../../features/sales/services/sale-note.service";

import {
    getSaleDetail,
} from "../../../features/sales/services/sales.service";

function ActionButton({ icon: Icon, label, loading = false, disabled = false, onPress }) {
    return (
        <View style={styles.action}>
            {loading ? (
                <View style={styles.actionLoading}>
                    <ActivityIndicator color={tokens.colors.primary} />
                </View>
            ) : (
                <Button fullWidth variant="secondary" icon={Icon} disabled={disabled} onPress={onPress}>{label}</Button>
            )}
        </View>
    );
}

function SaleNoteContent({
    businessId,
    saleId,
}) {
    const router = useRouter();
    const toast = useToast();

    const {
        detail,
        sale,
        note,
        loading,
        error,
        refresh,
    } = useSaleDetail(
        businessId,
        saleId
    );

    const [
        activeAction,
        setActiveAction,
    ] = useState(null);

    const actionRef = useRef(false);

    const busy =
        Boolean(activeAction);

    const isVoided =
        sale?.status === "voided";

    // GENERAR VISTA PREVIA

    const preview = useMemo(() => {
        if (!detail?.note) {
            return {
                html: null,
                error: null,
            };
        }

        try {
            return {
                html: buildSaleNoteHtml(
                    detail,
                    { preview: true }
                ),
                error: null,
            };
        } catch (err) {
            return {
                html: null,
                error: err.message,
            };
        }
    }, [detail]);

    const webSource = useMemo(
        () => ({
            html: preview.html || "",
        }),
        [preview.html]
    );

    // PROCESAR ACCIONES

    const executeAction = useCallback(
        async (action, callback) => {
            if (
                actionRef.current ||
                !detail?.note ||
                !preview.html
            ) {
                return;
            }

            actionRef.current = true;

            setActiveAction(action);

            try {
                // Comprobar que la venta no haya
                // sido anulada desde otro dispositivo.

                const latest =
                    await getSaleDetail(
                        businessId,
                        saleId
                    );

                if (
                    latest.sale.status !== detail.sale.status ||
                    latest.sale.voided_at !== detail.sale.voided_at
                ) {
                    refresh();

                    toast.warning(
                        "El estado de la venta cambió. Revisa nuevamente la nota."
                    );

                    return;
                }

                return await callback(latest);
            } catch (err) {
                toast.warning(
                    err.message ||
                    "No se pudo procesar el documento."
                );
            } finally {
                actionRef.current = false;

                setActiveAction(null);
            }
        },
        [
            businessId,
            saleId,
            detail,
            preview.html,
            refresh,
            toast,
        ]
    );

    // DESCARGAR

    const handleDownload = () =>
        executeAction(
            "download",
            async (currentDetail) => {
                const result =
                    await downloadSaleNote(
                        currentDetail
                    );

                if (result.canceled) return;

                if (result.saved) {
                    toast.success(
                        "Nota de venta guardada correctamente."
                    );
                }
            }
        );

    // IMPRIMIR

    const handlePrint = () =>
        executeAction(
            "print",
            (currentDetail) =>
                printSaleNote(currentDetail)
        );

    // COMPARTIR POR WHATSAPP

    const handleShare = () =>
        executeAction(
            "share",
            (currentDetail) =>
                shareSaleNote(currentDetail)
        );

    const disabled =
        busy ||
        loading ||
        Boolean(error) ||
        !preview.html;

    return (
        <Screen>
            {/* ENCABEZADO */}
            <View style={styles.header}>
                <Button
                    variant="ghostSecondary"
                    size="sm"
                    icon={ArrowLeft}
                    iconOnly
                    disabled={busy}
                    accessibilityLabel="Regresar"
                    onPress={() => router.back()}
                />

                <View style={styles.heading}>
                    <Text
                        size="xl"
                        weight="bold"
                    >
                        Nota de venta
                    </Text>

                    <Text
                        size="xs"
                        color="textSecondary"
                    >
                        {note?.note_number ||
                            `Detalle de venta`}
                    </Text>
                </View>

                <Button
                    variant="ghostSecondary"
                    size="sm"
                    icon={RefreshCw}
                    iconOnly
                    disabled={busy || loading}
                    accessibilityLabel="Actualizar nota"
                    onPress={refresh}
                />
            </View>

            {/* ESTADO DE LA VENTA */}
            {!loading && sale && (
                <View style={styles.statusRow}>
                    {isVoided ? (
                        <CircleX
                            size={tokens.iconSize.md}
                            color={tokens.colors.primary}
                        />
                    ) : (
                        <CircleCheck
                            size={tokens.iconSize.md}
                            color={tokens.colors.primary}
                        />
                    )}

                    <Text
                        size="sm"
                        weight="medium"
                    >
                        {isVoided
                            ? "Venta anulada"
                            : "Venta completada"}
                    </Text>
                </View>
            )}

            {/* CARGANDO */}
            {loading && (
                <View style={styles.center}>
                    <ActivityIndicator
                        size="large"
                        color={tokens.colors.primary}
                    />

                    <Text color="textSecondary">
                        Cargando nota de venta...
                    </Text>
                </View>
            )}

            {/* ERROR */}
            {!loading &&
                (error || preview.error) && (
                    <View style={styles.center}>
                        <ReceiptText
                            size={tokens.iconSize.xl}
                            color={tokens.colors.gray}
                        />

                        <Text weight="semibold">
                            No se pudo cargar la nota
                        </Text>

                        <Text
                            size="sm"
                            color="textSecondary"
                            style={styles.centerText}
                        >
                            {error || preview.error}
                        </Text>

                        <Button
                            variant="outline"
                            onPress={refresh}
                        >
                            Reintentar
                        </Button>
                    </View>
                )}

            {/* NOTA NO DISPONIBLE */}
            {!loading &&
                !error &&
                !preview.error &&
                !note && (
                    <View style={styles.center}>
                        <ReceiptText
                            size={tokens.iconSize.xl}
                            color={tokens.colors.gray}
                        />

                        <Text weight="semibold">
                            Nota de venta no disponible
                        </Text>

                        <Text
                            size="sm"
                            color="textSecondary"
                            style={styles.centerText}
                        >
                            No existe un documento asociado
                            a esta venta.
                        </Text>

                        <Button
                            variant="outline"
                            onPress={refresh}
                        >
                            Actualizar
                        </Button>
                    </View>
                )}

            {/* VISTA PREVIA */}
            {!loading &&
                !error &&
                preview.html && (
                    <View style={styles.previewContainer}>
                        <WebView
                            originWhitelist={["*"]}
                            source={webSource}
                            style={styles.webview}
                            javaScriptEnabled={false}
                            domStorageEnabled={false}
                            allowFileAccess={false}
                            mixedContentMode="never"
                            showsVerticalScrollIndicator={false}
                            onShouldStartLoadWithRequest={
                                (request) =>
                                    request.url === "about:blank" ||
                                    request.url.startsWith("data:text/html")
                            }
                        />
                    </View>
                )}

            {/* ACCIONES INFERIORES */}
            <View style={styles.footer}>
                <View style={styles.actionsRow}>
                    <ActionButton
                        icon={Download}
                        label="PDF"
                        disabled={disabled}
                        loading={
                            activeAction === "download"
                        }
                        onPress={handleDownload}
                    />

                    <ActionButton
                        icon={Printer}
                        label="Imprimir"
                        disabled={disabled}
                        loading={
                            activeAction === "print"
                        }
                        onPress={handlePrint}
                    />

                    <ActionButton
                        icon={MessageCircle}
                        label="WhatsApp"
                        disabled={disabled}
                        loading={
                            activeAction === "share"
                        }
                        onPress={handleShare}
                    />
                </View>
            </View>
        </Screen>
    );
}

export default function SaleDetail() {
    const params = useLocalSearchParams();

    const saleId = Array.isArray(params.id)
        ? params.id[0]
        : params.id;

    const { businessId } = useBusiness();

    if (!businessId) {
        return (
            <Screen>
                <View style={styles.center}>
                    <ActivityIndicator
                        color={tokens.colors.primary}
                    />

                    <Text color="textSecondary">
                        Cargando negocio...
                    </Text>
                </View>
            </Screen>
        );
    }

    return (
        <SaleNoteContent
            key={`${businessId}:${saleId}`}
            businessId={businessId}
            saleId={saleId}
        />
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
        padding: tokens.spacing[4],
        backgroundColor: tokens.colors.white,
    },

    heading: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    statusRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[3],
        gap: tokens.spacing[2],
        backgroundColor: tokens.colors.white,
        borderBottomWidth: tokens.borderWidth.hairline,
        borderBottomColor: tokens.colors.border,
    },

    previewContainer: {
        flex: 1,
    },

    webview: {
        flex: 1,
        backgroundColor: tokens.colors.white,
    },

    center: {
        flex: 1,
        padding: tokens.spacing[6],
        alignItems: "center",
        justifyContent: "center",
        gap: tokens.spacing[3],
    },

    centerText: {
        textAlign: "center",
    },

    footer: {
        padding: tokens.spacing[4],
        backgroundColor: tokens.colors.white,
        borderTopWidth: tokens.borderWidth.thin,
        borderTopColor: tokens.colors.border,
    },

    actionsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[2],
    },

    action: {
        flex: 1,
        minWidth: 0,
    },

    actionLoading: {
        minHeight: tokens.size.touch,
        alignItems: "center",
        justifyContent: "center",
    },
});