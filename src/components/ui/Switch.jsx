import { cloneElement, isValidElement, useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { Check, X } from "lucide-react-native";
import { tokens } from "../../theme/tokens";
import Text from "./Text";

const SIZES = {
    sm: {
        ...tokens.size.switchSm,
        iconSize: tokens.iconSize.xs,
        fontSize: tokens.fontSize.sm,
    },

    md: {
        ...tokens.size.switchMd,
        iconSize: tokens.iconSize.xs,
        fontSize: tokens.fontSize.md,
    },

    lg: {
        ...tokens.size.switchLg,
        iconSize: tokens.iconSize.sm,
        fontSize: tokens.fontSize.lg,
    },
};

export default function Switch({
    value = false,
    onValueChange,
    size = "md",
    disabled = false,

    label,
    description,
    leftIcon,
    showIcons = false,

    style,
    labelStyle,
    descriptionStyle,
    accessibilityLabel,
    ...props
}) {

    const config = SIZES[size] ?? SIZES.md;

    const progress = useRef(new Animated.Value(value ? 1 : 0)).current;

    const padding = (config.height - config.thumb) / 2;

    const distance = config.width - config.thumb - padding * 2;

    const hasContent = !!(label || description || leftIcon);

    useEffect(() => {
        const animation = Animated.timing(progress, {
            toValue: value ? 1 : 0,
            duration: tokens.animation.fast,
            useNativeDriver: false,
        });

        animation.start();

        return () => animation.stop();

    }, [value, progress]);

    const translateX = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [0, distance],
    });

    const backgroundColor = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [
            tokens.colors.borderStrong,
            tokens.colors.primary,
        ],
    });

    const handlePress = () => {
        if (disabled) return;

        onValueChange?.(!value);
    };

    const renderLeftIcon = () => {
        if (!isValidElement(leftIcon)) return null;

        return cloneElement(leftIcon, {
            size: tokens.iconSize.lg,
            color: disabled ? tokens.colors.iconDisabled : tokens.colors.icon,
        });
    };

    const ThumbIcon = value ? Check : X;

    return (
        <Pressable
            {...props}
            onPress={handlePress}
            disabled={disabled}
            accessibilityRole="switch"
            accessibilityLabel={accessibilityLabel ?? label}
            accessibilityHint={description}
            accessibilityState={{
                checked: value,
                disabled,
            }}
            style={({ pressed }) => [
                styles.container,
                hasContent ? styles.fullWidth : styles.standalone,
                style,
                disabled && styles.disabled,
                pressed && !disabled && styles.pressed,
            ]}
        >
            {hasContent && (
                <View style={styles.content}>

                    {renderLeftIcon()}

                    {(label || description) && (
                        <View style={styles.textContainer}>

                            {!!label && (
                                <Text
                                    style={[
                                        styles.label,
                                        {
                                            fontSize: config.fontSize,
                                        },
                                        labelStyle,
                                    ]}
                                >
                                    {label}
                                </Text>
                            )}

                            {!!description && (
                                <Text
                                    style={[
                                        styles.description,
                                        descriptionStyle,
                                    ]}
                                >
                                    {description}
                                </Text>
                            )}

                        </View>
                    )}

                </View>
            )}

            <Animated.View
                style={[
                    styles.track,
                    {
                        width: config.width,
                        height: config.height,
                        padding,
                        backgroundColor,
                    },
                ]}
            >
                <Animated.View
                    style={[
                        styles.thumb,
                        {
                            width: config.thumb,
                            height: config.thumb,
                            transform: [{ translateX }],
                        },
                    ]}
                >
                    {showIcons && (
                        <ThumbIcon
                            size={Math.min(
                                config.iconSize,
                                config.thumb - tokens.spacing[1]
                            )}
                            color={
                                value
                                    ? tokens.colors.primary
                                    : tokens.colors.iconMuted
                            }
                        />
                    )}
                </Animated.View>
            </Animated.View>

        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: tokens.size.touch,
        gap: tokens.spacing[3],
    },

    fullWidth: {
        alignSelf: "stretch",
    },

    standalone: {
        alignSelf: "flex-start",
        justifyContent: "center",
        minWidth: tokens.size.touch,
    },

    content: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
    },

    textContainer: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    label: {
        fontFamily: tokens.font.medium,
        color: tokens.colors.text,
    },

    description: {
        fontFamily: tokens.font.regular,
        fontSize: tokens.fontSize.sm,
        color: tokens.colors.textSecondary,
    },

    track: {
        flexShrink: 0,
        justifyContent: "center",
        borderRadius: tokens.radius.full,
    },

    thumb: {
        alignItems: "center",
        justifyContent: "center",
        borderRadius: tokens.radius.full,
        backgroundColor: tokens.colors.white,
    },

    disabled: {
        opacity: tokens.opacity.disabled,
    },

    pressed: {
        opacity: tokens.opacity.pressed,
    },
});