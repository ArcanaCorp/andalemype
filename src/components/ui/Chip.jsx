import { cloneElement, isValidElement } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Check } from "lucide-react-native";

import { tokens } from "../../theme/tokens";
import Text from "./Text";

const SIZES = {
    sm: {
        height: tokens.size.chipSm,
        paddingHorizontal: tokens.spacing[3],
        fontSize: tokens.fontSize.sm,
        iconSize: tokens.iconSize.xs,
        gap: tokens.spacing[1],
    },
    md: {
        height: tokens.size.chipMd,
        paddingHorizontal: tokens.spacing[3],
        fontSize: tokens.fontSize.md,
        iconSize: tokens.iconSize.sm,
        gap: tokens.spacing[2],
    },
    lg: {
        height: tokens.size.chipLg,
        paddingHorizontal: tokens.spacing[4],
        fontSize: tokens.fontSize.lg,
        iconSize: tokens.iconSize.md,
        gap: tokens.spacing[2],
    },
};

const VARIANTS = {
    solid: {
        default: {
            backgroundColor: tokens.colors.surface,
            borderColor: tokens.colors.border,
            color: tokens.colors.textSecondary,
        },
        selected: {
            backgroundColor: tokens.colors.primary,
            borderColor: tokens.colors.primary,
            color: tokens.colors.onPrimary,
        },
    },
    soft: {
        default: {
            backgroundColor: tokens.colors.surface,
            borderColor: tokens.colors.border,
            color: tokens.colors.textSecondary,
        },
        selected: {
            backgroundColor: tokens.colors.primarySoft,
            borderColor: tokens.colors.primary,
            color: tokens.colors.primary,
        },
    },
    outline: {
        default: {
            backgroundColor: "transparent",
            borderColor: tokens.colors.border,
            color: tokens.colors.textSecondary,
        },
        selected: {
            backgroundColor: "transparent",
            borderColor: tokens.colors.primary,
            color: tokens.colors.primary,
        },
    },
};

export default function Chip({
    children,
    variant = "solid",
    size = "md",
    selected = false,
    disabled = false,
    showCheck = false,
    leftIcon,
    rightIcon,
    onPress,
    style,
    textStyle,
    ...props
}) {
    const sizeConfig = SIZES[size] ?? SIZES.md;

    const variantConfig =
        VARIANTS[variant] ?? VARIANTS.solid;

    const appearance = selected
        ? variantConfig.selected
        : variantConfig.default;

    const color = disabled
        ? tokens.colors.textDisabled
        : appearance.color;

    const hitSlop = Math.max(
        0,
        (tokens.size.touch - sizeConfig.height) / 2
    );

    const renderIcon = (icon) => {
        if (!isValidElement(icon)) return null;

        return cloneElement(icon, {
            size: sizeConfig.iconSize,
            color,
        });
    };

    return (
        <Pressable
            {...props}
            onPress={onPress}
            disabled={disabled}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityState={{
                selected,
                disabled,
            }}
            style={({ pressed }) => [
                styles.base,
                {
                    minHeight: sizeConfig.height,
                    paddingHorizontal: sizeConfig.paddingHorizontal,
                    gap: sizeConfig.gap,
                    backgroundColor: appearance.backgroundColor,
                    borderColor: appearance.borderColor,
                },
                style,
                disabled && styles.disabled,
                pressed && !disabled && styles.pressed,
            ]}
        >
            {selected && showCheck ? renderIcon(<Check />) : renderIcon(leftIcon)}

            <Text
                style={[
                    {
                        color,
                        fontSize: sizeConfig.fontSize,
                        fontFamily: selected ? tokens.font.medium : tokens.font.regular,
                    },
                    textStyle,
                ]}
            >
                {children}
            </Text>

            {renderIcon(rightIcon)}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    base: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "flex-start",
        flexShrink: 0,
        borderRadius: tokens.radius.full,
        borderWidth: tokens.borderWidth.thin,
    },

    pressed: {
        opacity: tokens.opacity.pressed,
    },

    disabled: {
        opacity: tokens.opacity.disabled,
        backgroundColor: tokens.colors.surfaceDisabled,
        borderColor: tokens.colors.borderDisabled,
    },
});