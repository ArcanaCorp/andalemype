import {
    useState,
    useCallback,
    useEffect,
    useRef,
} from "react";

import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

import {
    getNotificationPreferences,
    updateNotificationPreferences,
} from "../services/notifications.service";

import {
    getNotificationPermission,
    requestNotificationPermission,
    sendTestNotification,
} from "../services/notification-device.service";

export function useNotificationSettings(businessId) {
    const [preferences, setPreferences] = useState(null);
    const [permission, setPermission] = useState(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [requestingPermission, setRequestingPermission] =
        useState(false);

    const [error, setError] = useState(null);

    const savingRef = useRef(false);
    const loadingRef = useRef(false);
    const deviceBusyRef = useRef(false);

    const loadPreferences = useCallback(async () => {
        if (
            !businessId ||
            savingRef.current ||
            loadingRef.current
        ) {
            return;
        }

        loadingRef.current = true;

        setLoading(true);
        setError(null);

        try {
            const result =
                await getNotificationPreferences(businessId);

            setPreferences(result);
        } catch (err) {
            setError(
                err.message ||
                    "No se pudieron cargar las notificaciones."
            );
        } finally {
            loadingRef.current = false;
            setLoading(false);
        }
    }, [businessId]);

    const loadPermission = useCallback(async () => {
        try {
            const result = await getNotificationPermission();

            setPermission(result);

            return result;
        } catch {
            setPermission(null);

            return null;
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            loadPreferences();
            loadPermission();
        }, [loadPreferences, loadPermission])
    );

    useEffect(() => {
        const subscription = AppState.addEventListener(
            "change",
            (state) => {
                if (state === "active") {
                    loadPermission();
                }
            }
        );

        return () => subscription.remove();
    }, [loadPermission]);

    const updatePreferences = useCallback(
        async (values) => {
            if (
                !businessId ||
                !preferences ||
                savingRef.current ||
                loadingRef.current
            ) {
                return {
                    success: false,
                    error: "Las preferencias no están disponibles.",
                };
            }

            savingRef.current = true;
            setSaving(true);

            try {
                const result =
                    await updateNotificationPreferences(
                        businessId,
                        values,
                        preferences.version
                    );

                setPreferences(result);

                return {
                    success: true,
                    data: result,
                };
            } catch (err) {
                return {
                    success: false,
                    error:
                        err.message ||
                        "No se pudieron guardar los cambios.",
                };
            } finally {
                savingRef.current = false;
                setSaving(false);
            }
        },
        [businessId, preferences]
    );

    const togglePreference = useCallback(
        (key, value) => {
            return updatePreferences({
                [key]: value,
            });
        },
        [updatePreferences]
    );

    const enablePermissions = useCallback(async () => {
        if (deviceBusyRef.current) return;

        deviceBusyRef.current = true;
        setRequestingPermission(true);

        try {
            const result =
                await requestNotificationPermission();

            setPermission(result);

            return {
                success: result.granted,
                permission: result,
                error: result.granted
                    ? null
                    : "Los permisos de notificaciones están desactivados.",
            };
        } catch (err) {
            return {
                success: false,
                error: err.message,
            };
        } finally {
            deviceBusyRef.current = false;
            setRequestingPermission(false);
        }
    }, []);

    const testNotification = useCallback(async () => {
        if (deviceBusyRef.current) return;

        deviceBusyRef.current = true;
        setTesting(true);

        try {
            const notificationId =
                await sendTestNotification();

            return {
                success: true,
                notificationId,
            };
        } catch (err) {
            return {
                success: false,
                error: err.message,
            };
        } finally {
            await loadPermission();

            deviceBusyRef.current = false;
            setTesting(false);
        }
    }, [loadPermission]);

    return {
        preferences,
        permission,

        loading,
        saving,
        testing,
        requestingPermission,
        error,

        refresh: loadPreferences,
        updatePreferences,
        togglePreference,
        enablePermissions,
        testNotification,
    };
}