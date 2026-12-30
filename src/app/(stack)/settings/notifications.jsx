import { useState } from "react";
import { supportsPush } from "../../../features/notifications/services/notification-runtime";
import { registerPush, testPush, unregisterPush } from "../../../features/notifications/services/push";
import {
    ActivityIndicator,
    Linking,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Switch,
    View,
} from "react-native";

import {
    BellRing,
    TriangleAlert,
    PackageX,
    ChartNoAxesColumn,
    Smartphone,
    Send,
    CircleCheck,
    Settings,
} from "lucide-react-native";

import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";

import { useToast } from "../../../components/ui/Toast";
import { tokens } from "../../../theme/tokens";

import { useBusiness } from "../../../features/business/hooks/useBusiness";

import { useNotificationSettings } from "../../../features/notifications/hooks/useNotificationSettings";

function SettingItem({
    icon: Icon,
    title,
    description,
    value,
    onChange,
    disabled = false,
    divider = false,
}) {
    return (
        <View
            style={[
                styles.settingItem,
                divider && styles.settingDivider,
            ]}
        >
            <View style={styles.settingIcon}>
                <Icon
                    size={tokens.iconSize.lg}
                    color={tokens.colors.black}
                />
            </View>

            <View style={styles.settingContent}>
                <Text weight="medium">
                    {title}
                </Text>

                <Text size="sm" color="textSecondary">
                    {description}
                </Text>
            </View>

            <Switch
                value={Boolean(value)}
                onValueChange={onChange}
                disabled={disabled}
                accessibilityLabel={title}
                trackColor={{
                    false: tokens.colors.border,
                    true: tokens.colors.primary,
                }}
                thumbColor={tokens.colors.white}
                ios_backgroundColor={tokens.colors.border}
            />
        </View>
    );
}

function NotificationSettings({ businessId }) {
    const toast = useToast();
    const [pushBusy, setPushBusy] = useState(false);

    const {
        preferences,
        permission,

        loading,
        saving,
        testing,
        requestingPermission,

        error,
        refresh,

        updatePreferences,
        togglePreference,
        enablePermissions,
        testNotification,
    } = useNotificationSettings(businessId);

    const disabled =
        loading || saving || pushBusy || !preferences;

    const deviceBusy =
        testing || requestingPermission || pushBusy;

    const handlePush = async (value) => {
        if (deviceBusy || disabled) return;
        setPushBusy(true);
        try {
            if (value && !permission?.granted) {
                const grant = await enablePermissions();
                if (!grant?.success) throw new Error("Activa las notificaciones en los ajustes del dispositivo.");
            }
            if (value) await registerPush(businessId);
            const result = await togglePreference("push_enabled", value);
            if (!result.success) throw new Error(result.error);
            if (!value) await unregisterPush(businessId);
            toast.success(value ? "Avisos push activados." : "Avisos push desactivados.");
        } catch (error) {
            toast.warning(error.message);
        } finally {
            setPushBusy(false);
        }
    };

    const handlePushTest = async () => {
        if (deviceBusy) return;
        setPushBusy(true);
        try {
            await testPush(businessId);
            toast.success("Prueba en cola. Puede tardar hasta un minuto.");
        } catch (error) {
            toast.warning(error.message);
        } finally {
            setPushBusy(false);
        }
    };

    const allStockEnabled =
        preferences?.stock_low &&
        preferences?.stock_out;

    const handleToggle = async (key, value) => {
        const result =
            await togglePreference(key, value);

        if (!result.success) {
            toast.warning(result.error);
            await refresh();
        }
    };

    const handleAllStock = async () => {
        const result = await updatePreferences({
            stock_low: true,
            stock_out: true,
        });

        if (!result.success) {
            toast.warning(result.error);
            await refresh();
            return;
        }

        toast.success(
            "Todas las alertas de inventario están activadas."
        );
    };

    const handleOpenSettings = async () => {
        try {
            await Linking.openSettings();
        } catch {
            toast.warning(
                "No se pudo abrir la configuración del dispositivo."
            );
        }
    };

    const handlePermission = async () => {
        if (
            permission &&
            !permission.granted &&
            !permission.canAskAgain
        ) {
            await handleOpenSettings();
            return;
        }

        const result = await enablePermissions();

        if (!result) return;

        if (!result.success) {
            toast.warning(result.error);
            return;
        }

        toast.success(
            "Permisos de notificaciones activados."
        );
    };

    const handleTestNotification = async () => {
        const result = await testNotification();

        if (!result) return;

        if (!result.success) {
            toast.warning(result.error);
            return;
        }

        toast.success(
            "Notificación de prueba enviada al sistema."
        );
    };

    return (
        <Screen>
            <ScrollView
                style={styles.screen}
                contentContainerStyle={styles.container}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={loading && !!preferences}
                        onRefresh={refresh}
                        tintColor={tokens.colors.primary}
                        colors={[tokens.colors.primary]}
                    />
                }
            >
                {/* ENCABEZADO */}
                <View style={styles.header}>
                    <Text size="3xl" weight="bold">
                        Notificaciones
                    </Text>

                    <Text color="textSecondary">
                        Configura las alertas y avisos de tu negocio.
                    </Text>
                </View>

                {/* PERMISOS DEL DISPOSITIVO */}
                <View style={styles.section}>
                    <View style={styles.card}>
                        <View style={styles.permissionRow}>
                            <View style={styles.featureIcon}>
                                <BellRing
                                    size={tokens.iconSize.xl}
                                    color={tokens.colors.primary}
                                />
                            </View>

                            <View style={styles.settingContent}>
                                <Text weight="semibold">
                                    Permisos del dispositivo
                                </Text>

                                <Text
                                    size="sm"
                                    color="textSecondary"
                                >
                                    {permission?.granted
                                        ? "Notificaciones permitidas"
                                        : permission
                                            ? "Notificaciones no permitidas"
                                            : "Verificando permisos"}
                                </Text>
                            </View>

                            {permission?.granted && (
                                <CircleCheck
                                    size={tokens.iconSize.lg}
                                    color={tokens.colors.primary}
                                />
                            )}
                        </View>

                        {!permission?.granted && (
                            <Button
                                fullWidth
                                variant="outline"
                                icon={Settings}
                                disabled={deviceBusy}
                                onPress={handlePermission}
                            >
                                {requestingPermission
                                    ? "Solicitando permiso..."
                                    : permission &&
                                        !permission.canAskAgain
                                        ? "Abrir configuración"
                                        : "Permitir notificaciones"}
                            </Button>
                        )}
                    </View>
                </View>

                {/* CARGA */}
                {loading && !preferences && (
                    <View style={styles.center}>
                        <ActivityIndicator
                            color={tokens.colors.primary}
                        />

                        <Text
                            size="sm"
                            color="textSecondary"
                        >
                            Cargando preferencias...
                        </Text>
                    </View>
                )}

                {/* ERROR */}
                {error && (
                    <View style={styles.section}>
                        <View style={styles.card}>
                            <Text weight="medium">
                                No se pudieron cargar las preferencias
                            </Text>

                            <Text
                                size="sm"
                                color="textSecondary"
                            >
                                {error}
                            </Text>

                            <Button
                                variant="outline"
                                disabled={loading || saving}
                                onPress={refresh}
                            >
                                Reintentar
                            </Button>
                        </View>
                    </View>
                )}

                {preferences && (
                    <>
                        {/* INVENTARIO */}
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <Text size="lg" weight="semibold">
                                    Inventario
                                </Text>

                                {!allStockEnabled && (
                                    <Button
                                        variant="link"
                                        size="sm"
                                        disabled={disabled}
                                        onPress={handleAllStock}
                                    >
                                        Activar todas
                                    </Button>
                                )}
                            </View>

                            <View style={styles.settingsCard}>
                                <SettingItem
                                    icon={TriangleAlert}
                                    title="Stock bajo"
                                    description="Cuando un producto alcance su stock mínimo."
                                    value={preferences.stock_low}
                                    disabled={disabled}
                                    divider
                                    onChange={(value) =>
                                        handleToggle(
                                            "stock_low",
                                            value
                                        )
                                    }
                                />

                                <SettingItem
                                    icon={PackageX}
                                    title="Productos agotados"
                                    description="Cuando un producto se quede sin existencias."
                                    value={preferences.stock_out}
                                    disabled={disabled}
                                    onChange={(value) =>
                                        handleToggle(
                                            "stock_out",
                                            value
                                        )
                                    }
                                />
                            </View>
                        </View>

                        {/* VENTAS */}
                        <View style={styles.section}>
                            <Text size="lg" weight="semibold">
                                Ventas
                            </Text>

                            <View style={styles.settingsCard}>
                                <SettingItem
                                    icon={ChartNoAxesColumn}
                                    title="Resumen diario de ventas"
                                    description="Preferencia para recibir el resumen de ventas del día."
                                    value={preferences.sales_summary}
                                    disabled={disabled}
                                    onChange={(value) =>
                                        handleToggle(
                                            "sales_summary",
                                            value
                                        )
                                    }
                                />
                            </View>

                            <Text
                                size="xs"
                                color="textSecondary"
                            >
                                Con los avisos push activos, recibirás el resumen del día anterior a las 8 a. m. del negocio.
                            </Text>
                        </View>

                        {/* NOTIFICACIONES PUSH */}
                        <View style={styles.section}>
                            <Text size="lg" weight="semibold">
                                Notificaciones push
                            </Text>

                            <View style={styles.settingsCard}>
                                <SettingItem
                                    icon={Smartphone}
                                    title="Avisos push"
                                    description="Preferencia de recepción de avisos en tus dispositivos."
                                    value={preferences.push_enabled}
                                    disabled={disabled || !supportsPush}
                                    onChange={handlePush}
                                />
                            </View>

                            <Text
                                size="xs"
                                color="textSecondary"
                            >
                                {supportsPush
                                    ? "La preferencia se comparte en el negocio. Cada celular necesita permiso para recibir avisos."
                                    : "Instala la app de Ándale MYPE para recibir avisos push. En Expo Go puedes probar los avisos locales."}
                            </Text>
                        </View>

                        {saving && (
                            <View style={styles.savingRow}>
                                <ActivityIndicator
                                    size="small"
                                    color={tokens.colors.primary}
                                />

                                <Text
                                    size="xs"
                                    color="textSecondary"
                                >
                                    Guardando preferencias...
                                </Text>
                            </View>
                        )}
                    </>
                )}

                {/* PRUEBA DE NOTIFICACIONES */}
                <View style={styles.section}>
                    <Text size="lg" weight="semibold">
                        Diagnóstico
                    </Text>

                    <View style={styles.card}>
                        <View style={styles.permissionRow}>
                            <View style={styles.featureIcon}>
                                <BellRing
                                    size={tokens.iconSize.xl}
                                    color={tokens.colors.primary}
                                />
                            </View>

                            <View style={styles.settingContent}>
                                <Text weight="semibold">
                                    Prueba de notificaciones
                                </Text>

                                <Text
                                    size="sm"
                                    color="textSecondary"
                                >
                                    Comprueba que tu dispositivo
                                    puede mostrar notificaciones.
                                </Text>
                            </View>
                        </View>

                        <Button
                            fullWidth
                            icon={Send}
                            disabled={deviceBusy}
                            onPress={handleTestNotification}
                        >
                            {testing
                                ? "Enviando notificación..."
                                : "Probar notificación local"}
                        </Button>

                        <Text
                            size="xs"
                            color="textSecondary"
                            style={styles.centerText}
                        >
                            Esta prueba no requiere conexión
                            a internet.
                        </Text>
                        <Button fullWidth icon={Send} disabled={!supportsPush || deviceBusy || !preferences?.push_enabled}
                            onPress={handlePushTest}>
                            {pushBusy ? "Conectando..." : "Probar push desde Supabase"}
                        </Button>
                    </View>

                    {permission &&
                        !permission.granted &&
                        !permission.canAskAgain && (
                            <Button
                                variant="link"
                                disabled={deviceBusy}
                                onPress={handleOpenSettings}
                            >
                                Configurar permisos del dispositivo
                            </Button>
                        )}
                </View>

                <View style={styles.footer}>
                    <Text
                        size="xs"
                        color="textSecondary"
                        style={styles.centerText}
                    >
                        Las preferencias se guardan en tu negocio
                        y se comparten entre tus dispositivos.
                        Los permisos se configuran individualmente.
                    </Text>
                </View>
            </ScrollView>
        </Screen>
    );
}

export default function Notifications() {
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
        <NotificationSettings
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
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.white,
    },

    settingsCard: {
        paddingHorizontal: tokens.spacing[4],
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.white,
    },

    settingItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: tokens.spacing[4],
        gap: tokens.spacing[3],
    },

    settingDivider: {
        borderBottomWidth: tokens.borderWidth.hairline,
        borderBottomColor: tokens.colors.border,
    },

    settingIcon: {
        alignItems: "center",
        justifyContent: "center",
    },

    settingContent: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    featureIcon: {
        width: tokens.size.touch,
        height: tokens.size.touch,
        borderRadius: tokens.radius.lg,
        alignItems: "center",
        justifyContent: "center",
    },

    permissionRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
    },

    center: {
        padding: tokens.spacing[6],
        alignItems: "center",
        justifyContent: "center",
        gap: tokens.spacing[3],
    },

    savingRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: tokens.spacing[2],
    },

    centerText: {
        textAlign: "center",
    },

    footer: {
        paddingHorizontal: tokens.spacing[6],
    },
});
