import {
    useState,
    useMemo,
    useCallback,
    useRef,
} from "react";

import { useFocusEffect } from "expo-router";
import { useSyncRefresh } from "../../../sync/useSyncRefresh";

import {
    getNotifications,
    markNotificationAsRead,
} from "../services/notification-inbox.service";

export function useNotifications(businessId) {
    const [notifications, setNotifications] =
        useState([]);

    const [filter, setFilter] =
        useState("all");

    const [loading, setLoading] =
        useState(true);

    const [readingId, setReadingId] =
        useState(null);

    const [error, setError] =
        useState(null);

    const loadingRef = useRef(false);
    const readingRef = useRef(false);

    const loadNotifications = useCallback(async () => {
        if (
            !businessId ||
            loadingRef.current ||
            readingRef.current
        ) {
            return;
        }

        loadingRef.current = true;

        setLoading(true);
        setError(null);

        try {
            const result =
                await getNotifications(businessId);

            setNotifications(result);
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

    useSyncRefresh(loadNotifications);
    useFocusEffect(
        useCallback(() => {
            loadNotifications();
        }, [loadNotifications])
    );

    const markAsRead = useCallback(
        async (notification) => {
            if (
                !businessId ||
                !notification?.id
            ) {
                return {
                    success: false,
                    error: "Notificación no disponible.",
                };
            }

            if (notification.read_at) {
                return {
                    success: true,
                };
            }

            if (
                readingRef.current ||
                loadingRef.current
            ) {
                return {
                    success: false,
                    error: "Hay una operación en curso.",
                };
            }

            readingRef.current = true;

            setReadingId(notification.id);

            try {
                const result =
                    await markNotificationAsRead(
                        businessId,
                        notification.id
                    );

                setNotifications((current) =>
                    current.map((item) =>
                        item.id === notification.id
                            ? {
                                ...item,
                                ...result,
                            }
                            : item
                    )
                );

                return {
                    success: true,
                    data: result,
                };
            } catch (err) {
                return {
                    success: false,
                    error:
                        err.message ||
                        "No se pudo marcar como leída.",
                };
            } finally {
                readingRef.current = false;
                setReadingId(null);
            }
        },
        [businessId]
    );

    const filteredNotifications = useMemo(() => {
        switch (filter) {
            case "unread":
                return notifications.filter(
                    (item) => !item.read_at
                );

            case "active":
                return notifications.filter(
                    (item) => !item.resolved_at
                );

            case "resolved":
                return notifications.filter(
                    (item) => Boolean(item.resolved_at)
                );

            case "low_stock":
                return notifications.filter(
                    (item) => item.kind === "low_stock"
                );

            case "out_of_stock":
                return notifications.filter(
                    (item) => item.kind === "out_of_stock"
                );

            default:
                return notifications;
        }
    }, [notifications, filter]);

    const unreadCount = useMemo(
        () =>
            notifications.filter(
                (item) => !item.read_at
            ).length,
        [notifications]
    );

    const activeCount = useMemo(
        () =>
            notifications.filter(
                (item) => !item.resolved_at
            ).length,
        [notifications]
    );

    return {
        notifications,
        filteredNotifications,

        filter,
        setFilter,

        unreadCount,
        activeCount,
        totalCount: notifications.length,

        loading,
        error,
        readingId,

        refresh: loadNotifications,
        markAsRead,
    };
}
