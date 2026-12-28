import {
    ActivityIndicator,
    Alert,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

import {
    Cloud,
    DatabaseBackup,
    Download,
    Upload,
    FileJson,
    Trash2,
    CircleCheck,
    ShieldCheck,
    Plus,
    Clock,
} from "lucide-react-native";

import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";

import { useToast } from "../../../components/ui/Toast";
import { tokens } from "../../../theme/tokens";

import { useBusiness } from "../../../features/business/hooks/useBusiness";
import { useBackups } from "../../../features/backups/hooks/useBackups";

function formatDate(value) {
    if (!value) return "Fecha no disponible";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Fecha no disponible";
    }

    return new Intl.DateTimeFormat("es-PE", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

function BackupCard({
    backup,
    disabled,
    downloading,
    deleting,
    onDownload,
    onDelete,
}) {
    return (
        <View style={styles.backupCard}>
            <View style={styles.backupIcon}>
                <FileJson
                    size={tokens.iconSize.xl}
                    color={tokens.colors.primary}
                />
            </View>

            <View style={styles.backupContent}>
                <Text weight="semibold">
                    {backup.label || "Copia de seguridad"}
                </Text>

                <Text size="xs" color="textSecondary">
                    {formatDate(backup.created_at)}
                </Text>

                <Text size="xs" color="textSecondary">
                    Archivo JSON
                </Text>
            </View>

            <View style={styles.backupActions}>
                {downloading || deleting ? (
                    <ActivityIndicator
                        size="small"
                        color={tokens.colors.primary}
                    />
                ) : (
                    <>
                        <Button
                            variant="ghostSecondary"
                            size="sm"
                            icon={Download}
                            iconOnly
                            disabled={disabled}
                            accessibilityLabel="Descargar respaldo"
                            onPress={() => onDownload(backup)}
                        />

                        <Button
                            variant="ghostSecondary"
                            size="sm"
                            icon={Trash2}
                            iconOnly
                            disabled={disabled}
                            accessibilityLabel="Eliminar respaldo"
                            onPress={() => onDelete(backup)}
                        />
                    </>
                )}
            </View>
        </View>
    );
}

function SummaryRow({ label, value }) {
    return (
        <View style={styles.summaryRow}>
            <Text color="textSecondary" size="sm">
                {label}
            </Text>

            <Text weight="semibold">
                {value}
            </Text>
        </View>
    );
}

function BackupsContent({ businessId }) {
    const toast = useToast();

    const {
        backups,
        importedBackup,

        loading,
        error,
        activeAction,

        isBusy,
        isCreating,
        isImporting,
        canCreate,
        maxBackups,

        refresh,
        create,
        download,
        remove,
        importFile,
        clearImportedBackup,
    } = useBackups(businessId);

    const disabled = loading || isBusy;

    const latestBackup = backups[0] ?? null;

    const handleCreate = async () => {
        const result = await create();

        if (!result.success) {
            toast.warning(result.error);
            await refresh();
            return;
        }

        toast.success(
            "Copia de seguridad creada correctamente."
        );
    };

    const handleDownload = async (backup) => {
        const result = await download(backup);

        if (!result.success) {
            toast.warning(result.error);
        }
    };

    const handleDelete = (backup) => {
        Alert.alert(
            "Eliminar copia de seguridad",
            "Se eliminará únicamente este respaldo. Tus productos, ventas y demás datos del negocio no se verán afectados.",
            [
                {
                    text: "Cancelar",
                    style: "cancel",
                },
                {
                    text: "Eliminar",
                    style: "destructive",

                    onPress: async () => {
                        const result =
                            await remove(backup.id);

                        if (!result.success) {
                            toast.warning(result.error);
                            return;
                        }

                        toast.success(
                            "Copia de seguridad eliminada."
                        );
                    },
                },
            ]
        );
    };

    const handleImport = async () => {
        const result = await importFile();

        if (!result.success) {
            toast.warning(result.error);
            return;
        }

        if (result.data) {
            toast.success(
                "Archivo de respaldo comprobado."
            );
        }
    };

    return (
        <Screen>
            <ScrollView
                style={styles.screen}
                contentContainerStyle={styles.container}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={loading}
                        onRefresh={refresh}
                        tintColor={tokens.colors.primary}
                        colors={[tokens.colors.primary]}
                    />
                }
            >
                {/* ENCABEZADO */}
                <View style={styles.header}>
                    <Text size="3xl" weight="bold">
                        Copias de seguridad
                    </Text>

                    <Text color="textSecondary">
                        Protege y respalda la información de tu negocio.
                    </Text>
                </View>

                {/* ALMACENAMIENTO EN LA NUBE */}
                <View style={styles.section}>
                    <View style={styles.card}>
                        <View style={styles.featureRow}>
                            <View style={styles.featureIcon}>
                                <Cloud
                                    size={tokens.iconSize.xl}
                                    color={tokens.colors.primary}
                                />
                            </View>

                            <View style={styles.featureContent}>
                                <Text weight="semibold">
                                    Ándale Cloud
                                </Text>

                                <Text
                                    size="sm"
                                    color="textSecondary"
                                >
                                    Los datos sincronizados se
                                    almacenan en la nube.
                                </Text>
                            </View>

                            <ShieldCheck
                                size={tokens.iconSize.lg}
                                color={tokens.colors.primary}
                            />
                        </View>

                        <View style={styles.divider} />

                        <View style={styles.featureRow}>
                            <Clock
                                size={tokens.iconSize.lg}
                                color={tokens.colors.gray}
                            />

                            <View style={styles.featureContent}>
                                <Text size="sm" weight="medium">
                                    Última copia de seguridad
                                </Text>

                                <Text
                                    size="sm"
                                    color="textSecondary"
                                >
                                    {loading && !latestBackup
                                        ? "Consultando..."
                                        : error && !latestBackup
                                            ? "No disponible"
                                            : latestBackup
                                                ? formatDate(
                                                    latestBackup.created_at
                                                )
                                                : "Aún no has creado un respaldo"}
                                </Text>
                            </View>
                        </View>
                    </View>
                </View>

                {/* CREAR E IMPORTAR RESPALDO */}
                <View style={styles.section}>
                    <Text size="lg" weight="semibold">
                        Respaldo manual
                    </Text>

                    <View style={styles.card}>
                        <View style={styles.featureRow}>
                            <View style={styles.featureIcon}>
                                <DatabaseBackup
                                    size={tokens.iconSize.xl}
                                    color={tokens.colors.primary}
                                />
                            </View>

                            <View style={styles.featureContent}>
                                <Text weight="semibold">
                                    Crear copia de seguridad
                                </Text>

                                <Text
                                    size="sm"
                                    color="textSecondary"
                                >
                                    Genera un respaldo de tus
                                    productos, ventas, inventario
                                    y contactos.
                                </Text>
                            </View>
                        </View>

                        <Button
                            fullWidth
                            icon={Plus}
                            disabled={
                                disabled ||
                                !canCreate ||
                                Boolean(error)
                            }
                            onPress={handleCreate}
                        >
                            {isCreating
                                ? "Creando respaldo..."
                                : "Crear respaldo"}
                        </Button>

                        <Button
                            fullWidth
                            variant="outline"
                            icon={Upload}
                            disabled={disabled}
                            onPress={handleImport}
                        >
                            {isImporting
                                ? "Leyendo archivo..."
                                : "Importar copia de seguridad"}
                        </Button>

                        {!canCreate && (
                            <Text
                                size="xs"
                                color="textSecondary"
                            >
                                Al alcanzarse el límite, debes
                                eliminar una copia para crear otra.
                            </Text>
                        )}
                    </View>
                </View>

                {/* INFORMACIÓN DEL ARCHIVO IMPORTADO */}
                {importedBackup && (
                    <View style={styles.section}>
                        <Text size="lg" weight="semibold">
                            Copia importada
                        </Text>

                        <View style={styles.card}>
                            <View style={styles.featureRow}>
                                <CircleCheck
                                    size={tokens.iconSize.xl}
                                    color={tokens.colors.primary}
                                />

                                <View style={styles.featureContent}>
                                    <Text weight="semibold">
                                        Archivo compatible
                                    </Text>

                                    <Text
                                        size="xs"
                                        color="textSecondary"
                                    >
                                        {importedBackup.filename}
                                    </Text>

                                    <Text
                                        size="xs"
                                        color="textSecondary"
                                    >
                                        {formatDate(
                                            importedBackup.createdAt
                                        )}
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.divider} />

                            <View style={styles.summary}>
                                <SummaryRow
                                    label="Productos"
                                    value={
                                        importedBackup.summary.products
                                    }
                                />

                                <SummaryRow
                                    label="Categorías"
                                    value={
                                        importedBackup.summary.categories
                                    }
                                />

                                <SummaryRow
                                    label="Clientes"
                                    value={
                                        importedBackup.summary.customers
                                    }
                                />

                                <SummaryRow
                                    label="Proveedores"
                                    value={
                                        importedBackup.summary.suppliers
                                    }
                                />

                                <SummaryRow
                                    label="Ventas"
                                    value={
                                        importedBackup.summary.sales
                                    }
                                />

                                <SummaryRow
                                    label="Movimientos"
                                    value={
                                        importedBackup.summary.movements
                                    }
                                />

                                <SummaryRow
                                    label="Métodos de pago"
                                    value={
                                        importedBackup.summary.paymentMethods
                                    }
                                />

                                <View style={styles.divider} />

                                <SummaryRow
                                    label="Total de registros"
                                    value={
                                        importedBackup.summary.totalRecords
                                    }
                                />
                            </View>

                            <Text
                                size="sm"
                                color="textSecondary"
                            >
                                La copia fue comprobada. No se
                                han modificado los datos actuales
                                del negocio.
                            </Text>

                            <Button
                                fullWidth
                                variant="outline"
                                onPress={clearImportedBackup}
                            >
                                Cerrar vista previa
                            </Button>
                        </View>
                    </View>
                )}

                {/* HISTORIAL */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text size="lg" weight="semibold">
                            Historial de respaldos
                        </Text>

                        <Text
                            size="sm"
                            color="textSecondary"
                        >
                            {backups.length} de {maxBackups}
                        </Text>
                    </View>

                    {loading && backups.length === 0 ? (
                        <View style={styles.emptyCard}>
                            <ActivityIndicator
                                color={tokens.colors.primary}
                            />

                            <Text color="textSecondary">
                                Cargando respaldos...
                            </Text>
                        </View>
                    ) : error ? (
                        <View style={styles.card}>
                            <Text color="textSecondary">
                                {error}
                            </Text>

                            <Button
                                variant="outline"
                                disabled={disabled}
                                onPress={refresh}
                            >
                                Reintentar
                            </Button>
                        </View>
                    ) : backups.length === 0 ? (
                        <View style={styles.emptyCard}>
                            <DatabaseBackup
                                size={tokens.iconSize.xl}
                                color={tokens.colors.gray}
                            />

                            <Text weight="medium">
                                No tienes respaldos
                            </Text>

                            <Text
                                size="sm"
                                color="textSecondary"
                                style={styles.centerText}
                            >
                                Crea tu primera copia de seguridad
                                para conservar una versión de tus datos.
                            </Text>
                        </View>
                    ) : (
                        backups.map((backup) => (
                            <BackupCard
                                key={backup.id}
                                backup={backup}
                                disabled={disabled}
                                downloading={
                                    activeAction ===
                                    `download:${backup.id}`
                                }
                                deleting={
                                    activeAction ===
                                    `delete:${backup.id}`
                                }
                                onDownload={handleDownload}
                                onDelete={handleDelete}
                            />
                        ))
                    )}
                </View>

                {/* SEGURIDAD */}
                <View style={styles.section}>
                    <View style={styles.infoCard}>
                        <ShieldCheck
                            size={tokens.iconSize.lg}
                            color={tokens.colors.gray}
                        />

                        <View style={styles.featureContent}>
                            <Text
                                size="sm"
                                weight="medium"
                            >
                                Conserva tus respaldos
                                en un lugar seguro
                            </Text>

                            <Text
                                size="xs"
                                color="textSecondary"
                            >
                                Las copias pueden contener información
                                personal y comercial de tu negocio.
                                Evita compartirlas con terceros.
                            </Text>
                        </View>
                    </View>
                </View>
            </ScrollView>
        </Screen>
    );
}

export default function Backups() {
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
        <BackupsContent
            key={businessId}
            businessId={businessId}
        />
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
    },

    container: {
        paddingBottom: tokens.spacing[8],
        gap: tokens.spacing[6],
    },

    header: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[1],
        backgroundColor: tokens.colors.white,
    },

    section: {
        paddingHorizontal: tokens.spacing[4],
        gap: tokens.spacing[3],
    },

    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing[2],
    },

    card: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[4],
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        borderRadius: tokens.radius.lg,
        backgroundColor: tokens.colors.white,
    },

    featureRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
    },

    featureIcon: {
        width: tokens.size.touch,
        height: tokens.size.touch,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: tokens.radius.lg,
    },

    featureContent: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    divider: {
        height: tokens.borderWidth.hairline,
        backgroundColor: tokens.colors.border,
    },

    backupCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
        padding: tokens.spacing[3],
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        borderRadius: tokens.radius.lg,
        backgroundColor: tokens.colors.white,
    },

    backupIcon: {
        width: tokens.size.touch,
        height: tokens.size.touch,
        alignItems: "center",
        justifyContent: "center",
    },

    backupContent: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    backupActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[1],
    },

    summary: {
        gap: tokens.spacing[3],
    },

    summaryRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing[3],
    },

    emptyCard: {
        padding: tokens.spacing[6],
        gap: tokens.spacing[3],
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: tokens.colors.white,
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
    },

    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: tokens.spacing[3],
    },

    centerText: {
        textAlign: "center",
    },

    infoCard: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: tokens.spacing[3],
        padding: tokens.spacing[4],
        borderRadius: tokens.radius.lg,
        backgroundColor: tokens.colors.white,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
    },
});