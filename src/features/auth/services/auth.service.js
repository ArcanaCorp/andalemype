import { supabase } from "../../../database/supabase/client";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const activeSignUpRequests = new Map();
let activeGoogleRequest = null;

const normalizeEmail = (email) => email?.trim().toLowerCase() ?? "";

const createResult = (success, data = null, error = null, extra = {}) => ({
    success,
    data,
    error,
    ...extra,
});

const getAuthError = (error) => {
    const message = error?.message?.toLowerCase() ?? "";
    const code = error?.code?.toLowerCase() ?? "";

    if (message.includes("invalid login credentials") || code === "invalid_credentials") return "Correo o contraseña incorrectos.";

    if (message.includes("email not confirmed") || code === "email_not_confirmed") return "Debes confirmar tu correo electrónico."

    if (message.includes("user already registered") || code === "user_already_exists") return "Este correo ya tiene una cuenta registrada.";

    if (message.includes("password")) return "La contraseña no cumple los requisitos.";

    if (message.includes("network") || message.includes("fetch") || code === "request_timeout") return "No se pudo conectar. Comprueba tu conexión.";

    if (message.includes("too many requests")) return "Has realizado demasiados intentos. Espera un momento.";

    return error?.message || "Ocurrió un error de autenticación.";
};

const validateEmail = (email) => {
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
        return "Ingresa un correo electrónico válido.";
    }

    return null;
};

const validateSignIn = (email, password) => {
    const emailError = validateEmail(email);

    if (emailError) return emailError;

    if (!password) {
        return "Ingresa tu contraseña.";
    }

    return null;
};

const validateSignUp = (email, password) => {
    const emailError = validateEmail(email);

    if (emailError) return emailError;

    if (!password || password.length < 8) {
        return "La contraseña debe tener al menos 8 caracteres.";
    }

    return null;
};

// INICIAR SESIÓN CON CORREO
export const signInWithEmail = async ({ email, password } = {}) => {
    const validationError = validateSignIn(email, password);

    if (validationError) {
        return createResult(false, null, validationError);
    }

    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: normalizeEmail(email),
            password,
        });

        if (error) {
            return createResult(false, null, getAuthError(error), {
                code: error.code,
            });
        }

        return createResult(true, data, null, {
            nextStep: "authenticated",
        });

    } catch (error) {
        return createResult(false, null, getAuthError(error));
    }
};

// AUTENTICACIÓN UNIFICADA CON CORREO
export const authenticateWithEmail = async ({ email, password } = {}) => {
    const credentials = {
        email: normalizeEmail(email),
        password,
    };

    // Primero intenta iniciar sesión.
    const login = await signInWithEmail(credentials);

    if (login.success) {
        return login;
    }

    // No intenta registrar ante errores de conexión,
    // confirmación pendiente u otros errores.
    if (login.code !== "invalid_credentials") {
        return login;
    }

    // Intenta registrar la cuenta.
    return await signUpWithEmail(credentials);
};

// REGISTRAR USUARIO CON CORREO
export const signUpWithEmail = async ({ email, password } = {}) => {
    const validationError = validateSignUp(email, password);

    if (validationError) {
        return createResult(false, null, validationError);
    }

    const normalizedEmail = normalizeEmail(email);

    // Impide solicitudes simultáneas para el mismo correo.
    if (activeSignUpRequests.has(normalizedEmail)) {
        return createResult(
            false,
            null,
            "Ya hay un registro en curso para este correo. Espera un momento."
        );
    }

    let request;

    request = (async () => {
        try {
            const { data, error } = await supabase.auth.signUp({
                email: normalizedEmail,
                password,
            });

            if (error) {
                return createResult(false, null, getAuthError(error));
            }

            const hasSession = Boolean(data.session);

            return createResult(
                true,
                data,
                null,
                {
                    nextStep: hasSession ? "authenticated" : "check_email",
                    message: hasSession
                        ? "Tu cuenta está lista."
                        : "Si el correo puede registrarse, recibirás un mensaje para continuar.",
                }
            );
        } catch (error) {
            return createResult(false, null, getAuthError(error));
        } finally {
            // Solo elimina la solicitud que pertenece a esta ejecución.
            if (activeSignUpRequests.get(normalizedEmail) === request) {
                activeSignUpRequests.delete(normalizedEmail);
            }
        }
    })();

    activeSignUpRequests.set(normalizedEmail, request);

    return request;
};

// INICIAR SESIÓN CON GOOGLE
export const signInWithGoogle = async () => {
    if (activeGoogleRequest) {
        return createResult(
            false,
            null,
            "Ya hay un inicio de sesión con Google en curso."
        );
    }

    let request;

    request = (async () => {
        try {
            const redirectTo = Linking.createURL("auth/callback");

            const { data, error } = await supabase.auth.signInWithOAuth({
                provider: "google",
                options: {
                    redirectTo,
                    skipBrowserRedirect: true,
                },
            });

            if (error) {
                return createResult(false, null, getAuthError(error));
            }

            if (!data?.url) {
                return createResult(false, null, "No se pudo iniciar el proceso de Google.");
            }

            const browserResult = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

            if (browserResult.type !== "success" || !browserResult.url) {
                return createResult(false, null, "Inicio de sesión cancelado.", {cancelled: true,});
            }

            const callbackUrl = new URL(browserResult.url);

            const callbackError =
                callbackUrl.searchParams.get("error_description") ||
                callbackUrl.searchParams.get("error");

            if (callbackError) {
                return createResult(false, null, callbackError);
            }

            const code = callbackUrl.searchParams.get("code");

            if (!code) {
                return createResult(
                    false,
                    null,
                    "No se recibió el código de autenticación."
                );
            }

            const { data: sessionData, error: sessionError } =
                await supabase.auth.exchangeCodeForSession(code);

            if (sessionError) {
                return createResult(false, null, getAuthError(sessionError));
            }

            return createResult(true, sessionData, null, { nextStep: 'authenticated' });
        } catch (error) {
            return createResult(false, null, getAuthError(error));
        } finally {
            if (activeGoogleRequest === request) {
                activeGoogleRequest = null;
            }
        }
    })();

    activeGoogleRequest = request;

    return request;
};

// CERRAR SESIÓN
export const signOut = async () => {
    try {
        const { error } = await supabase.auth.signOut({
            scope: 'local'
        });

        if (error) {
            return createResult(false, null, getAuthError(error));
        }

        return createResult(true);
    } catch (error) {
        return createResult(false, null, getAuthError(error));
    }
};

// OBTENER SESIÓN
export const getSession = async () => {
    try {
        const { data, error } = await supabase.auth.getSession();

        if (error) {
            return createResult(false, null, getAuthError(error));
        }

        return createResult(true, data.session);
    } catch (error) {
        return createResult(false, null, getAuthError(error));
    }
};

// OBTENER USUARIO ACTUAL
export const getCurrentUser = async () => {
    try {
        const { data, error } = await supabase.auth.getUser();

        if (error) {
            return createResult(false, null, getAuthError(error));
        }

        return createResult(true, data.user);
    } catch (error) {
        return createResult(false, null, getAuthError(error));
    }
};

// RECUPERAR CONTRASEÑA
export const resetPassword = async (email) => {
    const normalizedEmail = normalizeEmail(email);
    const validationError = validateEmail(normalizedEmail);

    if (validationError) {
        return createResult(false, null, validationError);
    }

    try {
        const { data, error } =
            await supabase.auth.resetPasswordForEmail(normalizedEmail, {
                redirectTo: Linking.createURL("auth/reset-password"),
            });

        if (error) {
            return createResult(false, null, getAuthError(error));
        }

        return createResult(true, data);
    } catch (error) {
        return createResult(false, null, getAuthError(error));
    }
};