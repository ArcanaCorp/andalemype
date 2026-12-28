import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from "lucide-react-native";
import Text from "./Text";
import { tokens } from "../../theme/tokens";

const ToastContext = createContext(null);

const toastTypes = {
    success: {
        icon: CheckCircle2,
        color: tokens.colors.success,
        title: "¡Listo!",
    },
    error: {
        icon: AlertCircle,
        color: tokens.colors.danger,
        title: "Ocurrió un error",
    },
    warning: {
        icon: AlertTriangle,
        color: tokens.colors.warning,
        title: "Atención",
    },
    info: {
        icon: Info,
        color: tokens.colors.info,
        title: "Información",
    },
};

function ToastItem({ toast, position, onDismiss }) {
    const animation = useRef(new Animated.Value(0)).current;
    const timer = useRef(null);
    const closing = useRef(false);

    const duration = toast.duration ?? 3500;
    const config = toastTypes[toast.type] ?? toastTypes.info;
    const Icon = config.icon;

    const clearTimer = () => {
        if (timer.current) {
            clearTimeout(timer.current);
            timer.current = null;
        }
    };

    const startTimer = () => {
        clearTimer();

        if (duration <= 0 || closing.current) return;

        timer.current = setTimeout(() => {
            dismiss();
        }, duration);
    };

    const dismiss = () => {
        if (closing.current) return;

        closing.current = true;
        clearTimer();

        Animated.timing(animation, {
            toValue: 0,
            duration: 180,
            easing: Easing.in(Easing.ease),
            useNativeDriver: true,
        }).start(({ finished }) => {
            if (finished) onDismiss(toast.id);
        });
    };

    useEffect(() => {
        Animated.spring(animation, {
            toValue: 1,
            stiffness: 220,
            damping: 22,
            mass: 0.8,
            useNativeDriver: true,
        }).start(({ finished }) => {
            if (finished) startTimer();
        });

        return () => {
            clearTimer();
            animation.stopAnimation();
        };
    }, []);

    const translateY = animation.interpolate({
        inputRange: [0, 1],
        outputRange: [position === "top" ? -35 : 35, 0],
    });

    const handleAction = () => {
        toast.action?.onPress?.();
        dismiss();
    };

    return (
        <Animated.View
            onTouchStart={clearTimer}
            onTouchEnd={startTimer}
            style={[
                styles.toast,
                {
                    borderLeftColor: config.color,
                    opacity: animation,
                    transform: [{ translateY }],
                },
            ]}
        >
            <View style={styles.iconContainer}>
                <Icon
                    size={tokens.iconSize.xl}
                    color={config.color}
                    strokeWidth={2.2}
                />
            </View>

            <View style={styles.content}>
                <Text weight="semibold" size="sm" color="text">
                    {toast.title ?? config.title}
                </Text>

                {toast.message && (
                    <Text
                        size="sm"
                        color="textSecondary"
                        style={styles.message}
                    >
                        {toast.message}
                    </Text>
                )}

                {toast.action && (
                    <Pressable
                        onPress={handleAction}
                        style={styles.action}
                    >
                        <Text
                            size="sm"
                            weight="semibold"
                            color="primary"
                        >
                            {toast.action.label}
                        </Text>
                    </Pressable>
                )}
            </View>

            <Pressable
                onPress={dismiss}
                hitSlop={tokens.spacing[2]}
                style={styles.closeButton}
            >
                <X
                    size={tokens.iconSize.md}
                    color={tokens.colors.textMuted}
                />
            </Pressable>
        </Animated.View>
    );
}

export function ToastProvider({ children, position = "top", duration = 3500, maxVisible = 3 }) {
    
    const [toasts, setToasts] = useState([]);
    const nextId = useRef(0);
    const insets = useSafeAreaInsets();

    const show = useCallback((options) => {
        const config = typeof options === "string"
            ? { message: options }
            : options;

        const id = `toast-${++nextId.current}`;

        setToasts((current) => [
            ...current,
            {
                id,
                type: "info",
                duration,
                ...config,
            },
        ].slice(-maxVisible));

        return id;
    }, [duration, maxVisible]);

    const dismiss = useCallback((id) => {
        setToasts((current) =>
            current.filter((toast) => toast.id !== id)
        );
    }, []);

    const dismissAll = useCallback(() => {
        setToasts([]);
    }, []);

    const success = useCallback((message, options = {}) => {
        return show({ ...options, type: "success", message });
    }, [show]);

    const error = useCallback((message, options = {}) => {
        return show({ ...options, type: "error", message });
    }, [show]);

    const warning = useCallback((message, options = {}) => {
        return show({ ...options, type: "warning", message });
    }, [show]);

    const info = useCallback((message, options = {}) => {
        return show({ ...options, type: "info", message });
    }, [show]);

    const value = {
        show,
        success,
        error,
        warning,
        info,
        dismiss,
        dismissAll,
    };

    const visibleToasts = position === "top" ? [...toasts].reverse() : toasts;

    return (
        <ToastContext.Provider value={value}>
            <View style={styles.root}>
                {children}

                <View
                    pointerEvents="box-none"
                    style={[
                        styles.overlay,
                        {
                            justifyContent: position === "top" ? "flex-start" : "flex-end",
                            paddingTop: position === "top" ? insets.top + tokens.spacing[3] : 0,
                            paddingBottom: position === "bottom" ? insets.bottom + tokens.spacing[3] : 0,
                        },
                    ]}
                >
                    {visibleToasts.map((toast) => (
                        <ToastItem key={toast.id} toast={toast} position={position} onDismiss={dismiss}/>
                    ))}
                </View>
            </View>
        </ToastContext.Provider>
    );

}

export function useToast() {
    const context = useContext(ToastContext);

    if (!context) {
        throw new Error(
            "useToast debe utilizarse dentro de ToastProvider"
        );
    }

    return context;
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
    },
    overlay: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
        elevation: 9999,
        paddingHorizontal: tokens.spacing[4],
        gap: tokens.spacing[2],
    },
    toast: {
        width: "100%",
        maxWidth: 480,
        alignSelf: "center",
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: tokens.colors.surface,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        borderLeftWidth: tokens.borderWidth.thick,
        borderRadius: tokens.radius.lg,
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        elevation: 5,
        shadowColor: tokens.colors.black,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 8,
    },
    iconContainer: {
        alignItems: "center",
        justifyContent: "center",
    },
    content: {
        flex: 1,
        gap: tokens.spacing[1],
    },
    message: {
        lineHeight: tokens.fontSize.md * 1.4,
    },
    closeButton: {
        alignSelf: "flex-start",
        padding: tokens.spacing[1],
    },
    action: {
        alignSelf: "flex-start",
        marginTop: tokens.spacing[1],
    },
});