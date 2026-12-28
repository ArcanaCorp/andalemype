import { View, StyleSheet, ScrollView, Pressable, Linking } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight, LogOut } from "lucide-react-native";

import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { tokens } from "../../theme/tokens";
import { menu } from "../../features/settings/helpers/setting.helper";

export default function Settings() {
    const router = useRouter();
    const toast = useToast();

    const { signOut, isAuthenticating } = useAuth();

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
                <Text size="md" weight="semibold" color="textSecondary">Inicio de sesión</Text>
                <Button variant="dangerSoft" fullWidth icon={LogOut} iconPosition="left" onPress={handleSignOut} disabled={isAuthenticating}>
                    {isAuthenticating ? "Cerrando sesión..." : "Cerrar sesión"}
                </Button>
            </View>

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
});