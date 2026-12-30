import { useState } from "react";
import { Alert, View, StyleSheet, ScrollView, Pressable, Linking, TextInput } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight, LogOut, Trash2 } from "lucide-react-native";
import { deleteAccount } from "../../features/auth/services/delete-account";

import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";
import BottomSheet from "../../components/ui/BottomSheet";
import { useToast } from "../../components/ui/Toast";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { tokens } from "../../theme/tokens";
import { menu } from "../../features/settings/helpers/setting.helper";
import SyncStatus from "../../components/shared/SyncStatus";

export default function Settings() {
    const router = useRouter();
    const toast = useToast();

    const { user, signOut, isAuthenticating } = useAuth();
    const [confirmation, setConfirmation] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [deletionError, setDeletionError] = useState("");
    const closeDeletion = () => {
        if (deleting) return;
        setConfirmation(null);
        setDeletionError("");
    };

    const confirmDeletion = () => {
        if (confirmation !== "ELIMINAR" || deleting) return;
        Alert.alert("¿Eliminar tu cuenta definitivamente?", "Perderás el acceso a tus negocios. Esta acción es irreversible.", [
            { text: "Cancelar", style: "cancel" },
            { text: "Eliminar cuenta", style: "destructive", onPress: async () => {
                setDeleting(true);
                setDeletionError("");
                try {
                    await deleteAccount(user?.id);
                    setConfirmation(null);
                } catch (error) {
                    setDeletionError(error.message);
                } finally {
                    setDeleting(false);
                }
            }}
        ]);
    };

    const handleSignOut = async () => {
        if (isAuthenticating) return;

        const result = await signOut();

        if (!result.success) {
            toast.warning(
                result.error || "No se pudo cerrar sesión."
            );
            return;
        }

        router.replace("/(auth)/login");
    };

    const handleNavigation = async (item) => {
        if (!item.url) {
            toast.info("Esta opción todavía no está disponible.");
            return;
        }

        if (item.external) {
            try {
                await Linking.openURL(item.url);
            } catch {
                toast.warning("No se pudo abrir el enlace.");
            }

            return;
        }

        router.push(item.url);
    };

    return (
        <ScrollView style={styles.screen} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
            {/* ENCABEZADO */}
            <View style={styles.header}>
                <Text size="3xl" weight="bold">Configuración</Text>
            </View>

            <SyncStatus />
            {/* SECCIONES DEL MENÚ */}
            {menu.map((section) => (
                <View key={section.title} style={styles.section}>
                    <Text size="md" weight="semibold" color="textSecondary">{section.title}</Text>
                    <View style={styles.menuCard}>
                        {section.items.map((item, index) => {
                            const Icon = item.icon;
                            const isLast = index === section.items.length - 1;

                            return (
                                <Pressable
                                    key={item.title}
                                    accessibilityRole="button"
                                    accessibilityLabel={item.title}
                                    accessibilityHint={item.subtext}
                                    onPress={() => handleNavigation(item)}
                                    style={({ pressed }) => [
                                        styles.menuItem,
                                        !isLast && styles.menuDivider,
                                        pressed && styles.menuPressed,
                                    ]}
                                >
                                    <View style={styles.iconContainer}>
                                        <Icon size={tokens.iconSize.md} color={tokens.colors.iconSecondary}/>
                                    </View>
                                    <View style={styles.menuContent}>
                                        <Text size="lg" weight="medium">{item.title}</Text>
                                        <Text size="sm" color="textSecondary">{item.subtext}</Text>
                                    </View>
                                    <ChevronRight size={tokens.iconSize.md} color={tokens.colors.iconSecondary}/>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            ))}

            {/* CUENTA */}
            <View style={styles.section}>
                <Text size="md" weight="semibold" color="textSecondary">Cuenta e Inicio de sesión</Text>
                <View style={[styles.menuCard, { padding: 10, flexDirection: 'column', gap: 10 }]}>
                    <Button variant="ghost" fullWidth icon={Trash2} onPress={() => setConfirmation("")} disabled={isAuthenticating || deleting} style={styles.menuDivider}>Eliminar cuenta</Button>
                    <Button variant="secondary" fullWidth icon={LogOut} iconPosition="left" onPress={handleSignOut} disabled={isAuthenticating || deleting}>
                        {isAuthenticating ? "Cerrando sesión..." : "Cerrar sesión"}
                    </Button>
                </View>
            </View>

            <BottomSheet visible={confirmation !== null} onClose={closeDeletion}
                title="Eliminar cuenta" description={user?.email}
                dismissible={!deleting} showClose={!deleting}>
                <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={styles.deletionForm}>
                    <Text weight="semibold">Esta acción es irreversible.</Text>
                    <Text>Perderás el acceso a tus negocios. Los registros comerciales se conservarán.</Text>
                    <Text>Sincroniza todos tus dispositivos antes de continuar.</Text>
                    <Text weight="semibold">Escribe ELIMINAR para confirmar.</Text>
                    <TextInput accessibilityLabel="Confirmación de eliminación" value={confirmation ?? ""}
                        onChangeText={setConfirmation} autoCapitalize="characters" autoCorrect={false}
                        editable={!deleting} style={styles.confirmation} />
                    {deletionError ? <Text accessibilityRole="alert">{deletionError}</Text> : null}
                    <Button variant="dangerSoft" fullWidth disabled={deleting || confirmation !== "ELIMINAR"} onPress={confirmDeletion}>
                        {deleting ? "Eliminando..." : "Confirmar eliminación"}
                    </Button>
                    <Button variant="link" fullWidth disabled={deleting} onPress={closeDeletion}>Cancelar</Button>
                </ScrollView>
            </BottomSheet>
        </ScrollView>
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
        flexDirection: "row",
        alignItems: "center",
        padding: tokens.spacing[4],
        justifyContent: "space-between",
        backgroundColor: tokens.colors.white,
    },

    section: {
        gap: tokens.spacing[3],
        paddingHorizontal: tokens.spacing[4]
    },

    menuCard: {
        backgroundColor: tokens.colors.surface,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        borderRadius: tokens.radius.lg,
        overflow: "hidden",
    },

    menuItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: tokens.spacing[4],
        paddingHorizontal: tokens.spacing[4],
        gap: tokens.spacing[3],
    },

    menuDivider: {
        borderBottomWidth: tokens.borderWidth.hairline,
        borderBottomColor: tokens.colors.border,
    },

    menuPressed: {
        backgroundColor: tokens.colors.surfaceHover,
    },

    iconContainer: {
        width: tokens.size.avatarMd,
        height: tokens.size.avatarMd,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: tokens.colors.backgroundSecondary,
        borderRadius: tokens.radius.md,
    },

    menuContent: {
        flex: 1,
        gap: tokens.spacing[1],
    },
    deletionForm: {
        gap: tokens.spacing[3],
        padding: tokens.spacing[4],
    },
    confirmation: {
        borderColor: tokens.colors.border,
        borderWidth: 1,
        borderRadius: tokens.radius.lg,
        padding: tokens.spacing[4],
        color: tokens.colors.text,
        backgroundColor: tokens.colors.white
    },
});
