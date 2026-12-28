import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Lock, Mail } from "lucide-react-native";

import { tokens } from "../../theme/tokens";
import Input from "../../components/ui/Input";
import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";
import Divider from "../../components/ui/Divider";
import { useToast } from "../../components/ui/Toast";

import { useRouter } from "expo-router";
import { useAuth } from "../../features/auth/hooks/useAuth";

export default function LoginScreen() {

    const toast = useToast();
    const router = useRouter();

    const { authenticateWithEmail, signInWithGoogle, isLoading, isAuthenticating } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const handleLogin = async () => {
        if (isLoading || isAuthenticating) return;

        if (!email.trim() || !password) {
            toast.warning("Revisa los campos.");
            return;
        }

        const result = await authenticateWithEmail({
            email,
            password,
        });

        if (__DEV__) {
            console.log("[AUTH]", {
                success: result.success,
                nextStep: result.nextStep,
                hasUser: Boolean(result.data?.user),
                hasSession: Boolean(result.data?.session),
                error: result.error,
            });
        }

        if (!result.success) {
            toast.warning(result.error);
            return;
        }

        if (result.nextStep === "check_email") {
            toast.info(result.message);
            return;
        }

        if (!result.data?.session?.user) {
            toast.warning("No se pudo establecer la sesión.");
            return;
        }

        router.replace("/(tabs)");
    };

    const handleWithGoogle = async () => {
        if (isLoading || isAuthenticating) return;

        const result = await signInWithGoogle();

        if (result.cancelled) return;

        if (!result.success) {
            toast.warning(result.error);
            return;
        }

        if (!result.data?.session?.user) {
            toast.warning("No se pudo establecer la sesión.");
            return;
        }

        router.replace("/(tabs)");
    };

    return (
        <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
            <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                    <View style={styles.content}>
                        <View style={styles.brand}>
                            <Image source={require("../../../assets/images/logo-base.png")} style={styles.logo} alt="Logo de Ándale MYPE!"/>
                            <Text size="md"> Administra tu negocio de forma fácil y organizada.</Text>
                        </View>

                        <View style={styles.form}>
                            <View style={styles.heading}>
                                <Text size="3xl" weight="bold">Bienvenido</Text>
                                <Text size="sm" color="textSecondary">Ingresa a tu cuenta para continuar.</Text>
                            </View>

                            <View style={styles.field}>
                                <Text size="sm" weight="medium">Correo electrónico</Text>
                                <Input
                                    value={email}
                                    onChangeText={setEmail}
                                    placeholder="ejemplo@correo.com"
                                    icon={Mail}
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    textContentType="emailAddress"
                                    returnKeyType="next"
                                />
                            </View>

                            <View style={styles.field}>
                                <Text size="sm" weight="medium">Contraseña</Text>
                                <Input
                                    value={password}
                                    onChangeText={setPassword}
                                    placeholder="Ingresa tu contraseña"
                                    icon={Lock}
                                    secureTextEntry
                                    textContentType="password"
                                    returnKeyType="done"
                                    onSubmitEditing={handleLogin}
                                />
                            </View>

                            <Button fullWidth onPress={handleLogin} disabled={isLoading || isAuthenticating}>Iniciar sesión</Button>

                            <Divider label="Continuar con" />

                            <Button variant="ghostSecondary" fullWidth onPress={handleWithGoogle} disabled={isLoading || isAuthenticating}>Continuar con Google</Button>
                        </View>
                    </View>

                    <View style={styles.footer}>
                        <Text size="sm">Tu negocio, bajo control.</Text>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: tokens.colors.white,
    },

    keyboard: {
        flex: 1,
    },

    container: {
        flexGrow: 1,
        paddingHorizontal: tokens.spacing[6],
        paddingVertical: tokens.spacing[8],
        justifyContent: "space-between",
    },

    content: {
        flex: 1,
        justifyContent: "center",
        gap: tokens.spacing[12],
    },

    brand: {
        alignItems: "center",
        gap: tokens.spacing[2],
    },

    logo: {
        width: 300,
        height: 100,
        objectFit: "contain",
    },

    form: {
        gap: tokens.spacing[6],
    },

    heading: {
        gap: tokens.spacing[1],
    },

    field: {
        gap: tokens.spacing[2],
    },

    footer: {
        alignItems: "center",
        paddingTop: tokens.spacing[8],
    },
});