import { useEffect, useRef, useState } from "react";
import { Animated, Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";

import { tokens } from "../../theme/tokens";
import Text from "./Text";

export default function BottomSheet({ visible = false, onClose, title, description, children, footer, showHandle = true, showClose = true, dismissible = true, maxHeight = tokens.layout.bottomSheetMaxHeight, style, contentStyle }) {

    const { height } = useWindowDimensions();
    const insets = useSafeAreaInsets();

    const [mounted, setMounted] = useState(visible);

    const translateY = useRef(
        new Animated.Value(height)
    ).current;

    const backdropOpacity = useRef(
        new Animated.Value(0)
    ).current;

    const handleShow = () => {
        Animated.parallel([
            Animated.timing(translateY, {
                toValue: 0,
                duration: tokens.animation.normal,
                useNativeDriver: true,
            }),

            Animated.timing(backdropOpacity, {
                toValue: 1,
                duration: tokens.animation.normal,
                useNativeDriver: true,
            }),
        ]).start();
    };

    useEffect(() => {
        if (visible) {
            setMounted(true);
            return;
        }

        const animation = Animated.parallel([
            Animated.timing(translateY, {
                toValue: height,
                duration: tokens.animation.normal,
                useNativeDriver: true,
            }),

            Animated.timing(backdropOpacity, {
                toValue: 0,
                duration: tokens.animation.normal,
                useNativeDriver: true,
            }),
        ]);

        animation.start(({ finished }) => {
            if (finished) {
                setMounted(false);
            }
        });

        return () => animation.stop();

    }, [visible, height, translateY, backdropOpacity]);

    const handleDismiss = () => {
        if (dismissible) {
            onClose?.();
        }
    };

    const panResponder = PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => {
            return (
                dismissible &&
                gesture.dy > tokens.spacing[2] &&
                Math.abs(gesture.dy) > Math.abs(gesture.dx)
            );
        },

        onPanResponderMove: (_, gesture) => {
            translateY.setValue(
                Math.max(0, gesture.dy)
            );
        },

        onPanResponderRelease: (_, gesture) => {
            if (gesture.dy > tokens.spacing[20]) {
                handleDismiss();
                return;
            }

            Animated.timing(translateY, {
                toValue: 0,
                duration: tokens.animation.fast,
                useNativeDriver: true,
            }).start();
        },

        onPanResponderTerminate: () => {
            Animated.timing(translateY, {
                toValue: 0,
                duration: tokens.animation.fast,
                useNativeDriver: true,
            }).start();
        },
    });

    if (!mounted) return null;

    return (
        <Modal visible={mounted} transparent animationType="none" presentationStyle="overFullScreen" statusBarTranslucent navigationBarTranslucent onShow={handleShow} onRequestClose={handleDismiss} >
            <View style={styles.container}>

                <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
                    <Pressable style={styles.backdropPressable} onPress={handleDismiss} disabled={!dismissible} accessible={false} />
                </Animated.View>

                <Animated.View accessibilityViewIsModal style={[styles.sheet, {maxHeight: height * maxHeight, paddingBottom: Math.max(insets.bottom, tokens.spacing[4]), transform: [{ translateY }]}, style]}>
                    <View {...panResponder.panHandlers}>

                        {showHandle && (
                            <View style={styles.handleContainer}>
                                <View style={styles.handle} />
                            </View>
                        )}

                        {(title || description || showClose) && (
                            <View style={styles.header}>

                                <View style={styles.headerContent}>
                                    {title && (
                                        <Text style={styles.title}>
                                            {title}
                                        </Text>
                                    )}

                                    {description && (
                                        <Text style={styles.description}>
                                            {description}
                                        </Text>
                                    )}
                                </View>

                                {showClose && (
                                    <Pressable
                                        onPress={onClose}
                                        accessibilityRole="button"
                                        accessibilityLabel="Cerrar"
                                        style={({ pressed }) => [
                                            styles.closeButton,
                                            pressed && styles.pressed,
                                        ]}
                                    >
                                        <X
                                            size={tokens.iconSize.lg}
                                            color={tokens.colors.icon}
                                        />
                                    </Pressable>
                                )}

                            </View>
                        )}

                    </View>

                    <View style={[styles.content, contentStyle]}>
                        {children}
                    </View>

                    {footer != null && (
                        <View style={styles.footer}>
                            {footer}
                        </View>
                    )}

                </Animated.View>

            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "flex-end",
    },

    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: tokens.colors.overlay,
    },

    backdropPressable: {
        flex: 1,
    },

    sheet: {
        backgroundColor: tokens.colors.surface,
        borderTopLeftRadius: tokens.radius["2xl"],
        borderTopRightRadius: tokens.radius["2xl"],
        overflow: "hidden",
    },

    handleContainer: {
        alignItems: "center",
        paddingVertical: tokens.spacing[3],
    },

    handle: {
        width: tokens.size.bottomSheetHandleWidth,
        height: tokens.size.bottomSheetHandleHeight,
        borderRadius: tokens.radius.full,
        backgroundColor: tokens.colors.borderStrong,
    },

    header: {
        flexDirection: "row",
        alignItems: "flex-start",
        paddingHorizontal: tokens.spacing[4],
        paddingBottom: tokens.spacing[4],
        gap: tokens.spacing[3],
    },

    headerContent: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    title: {
        fontFamily: tokens.font.semibold,
        fontSize: tokens.fontSize["2xl"],
        color: tokens.colors.text,
    },

    description: {
        fontFamily: tokens.font.regular,
        fontSize: tokens.fontSize.md,
        color: tokens.colors.textSecondary,
    },

    closeButton: {
        width: tokens.size.touch,
        height: tokens.size.touch,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: tokens.radius.full,
        backgroundColor: tokens.colors.surfaceSecondary,
    },

    content: {
        flexShrink: 1,
        minHeight: 0,
    },

    footer: {
        paddingHorizontal: tokens.spacing[4],
        paddingTop: tokens.spacing[4],
        borderTopWidth: tokens.borderWidth.thin,
        borderTopColor: tokens.colors.border,
        gap: tokens.spacing[2],
    },

    pressed: {
        opacity: tokens.opacity.pressed,
    },
});