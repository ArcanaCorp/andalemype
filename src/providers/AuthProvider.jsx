import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../database/supabase/client";
import { setSyncUser } from "../sync/client";
import { authenticateWithEmail as authenticateWithEmailService, signInWithGoogle as signInWithGoogleService, signOut as signOutService } from "../features/auth/services/auth.service";

export const AuthContext = createContext(null);

export default function AuthProvider({ children }) {
    
    const [session, setSession] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isAuthenticating, setIsAuthenticating] = useState(false);
    const [error, setError] = useState(null);

    const authActionRef = useRef(false);

    // RESTAURAR Y ESCUCHAR LA SESIÓN
    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
            setSyncUser(nextSession?.user?.id ?? null);
            setSession(nextSession ?? null);
            setIsLoading(false);

            if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
                setError(null);
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    // EJECUTAR OPERACIONES DE AUTENTICACIÓN
    const executeAuthAction = useCallback(async (service, ...args) => {
        if (authActionRef.current) {
            return {
                success: false,
                data: null,
                error: "Ya hay una operación de autenticación en curso.",
            };
        }

        authActionRef.current = true;
        setIsAuthenticating(true);
        setError(null);

        try {
            const result = await service(...args);

            if (result?.cancelled) {
                return result;
            }

            if (!result?.success) {
                const message =
                    result?.error || "No se pudo completar la operación.";

                setError(message);

                return {
                    ...result,
                    success: false,
                    data: result?.data ?? null,
                    error: message,
                };
            }

            return result;
        } catch (err) {
            const message =
                err?.message || "Ocurrió un error de autenticación.";

            setError(message);

            return {
                success: false,
                data: null,
                error: message,
            };
        } finally {
            authActionRef.current = false;
            setIsAuthenticating(false);
        }
    }, []);

    // AUTENTICAR O REGISTRAR CON CORREO
    const authenticateWithEmail = useCallback(
        (credentials) =>
            executeAuthAction(authenticateWithEmailService, credentials),
        [executeAuthAction]
    );

    // AUTENTICAR O REGISTRAR CON GOOGLE
    const signInWithGoogle = useCallback(
        () => executeAuthAction(signInWithGoogleService),
        [executeAuthAction]
    );

    // CERRAR SESIÓN
    const signOut = useCallback(
        () => executeAuthAction(signOutService),
        [executeAuthAction]
    );

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    const value = useMemo(
        () => ({
            session,
            user: session?.user ?? null,

            isLoading,
            isAuthenticating,
            isAuthenticated: Boolean(session?.user),

            error,

            authenticateWithEmail,
            signInWithGoogle,
            signOut,
            clearError,
        }),
        [
            session,
            isLoading,
            isAuthenticating,
            error,
            authenticateWithEmail,
            signInWithGoogle,
            signOut,
            clearError,
        ]
    );

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}
