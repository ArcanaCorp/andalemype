import { Pressable, ActivityIndicator, StyleSheet } from "react-native";
import Text from "./Text";
import { tokens } from "../../theme/tokens";

export default function Button({
    children,
    onPress,

    // Appearance
    variant = "primary",
    size = "md",

    // Icons
    icon: Icon,
    rightIcon: RightIcon,
    iconPosition = "left",
    iconOnly = false,

    // States
    disabled = false,
    loading = false,

    // Layout
    fullWidth = false,

    // Text
    textSize,
    textWeight = "semibold",
    textColor,

    // Customization
    iconColor,
    style,
    textStyle,

    // Accessibility
    accessibilityLabel,
    accessibilityHint,

    ...props
}) {
    const variants = {
        primary: {
            background: tokens.colors.primary,
            pressed: tokens.colors.primaryActive,
            border: tokens.colors.primary,
            text: tokens.colors.onPrimary,
            icon: tokens.colors.onPrimary,
        },

        secondary: {
            background: tokens.colors.surface,
            pressed: tokens.colors.surfaceActive,
            border: tokens.colors.border,
            text: tokens.colors.text,
            icon: tokens.colors.icon,
        },

        outline: {
            background: "transparent",
            pressed: tokens.colors.primarySoft,
            border: tokens.colors.primary,
            text: tokens.colors.primary,
            icon: tokens.colors.primary,
        },

        soft: {
            background: tokens.colors.primarySoft,
            pressed: tokens.colors.primarySoftActive,
            border: "transparent",
            text: tokens.colors.primary,
            icon: tokens.colors.primary,
        },

        ghost: {
            background: "transparent",
            pressed: tokens.colors.primarySoft,
            border: "transparent",
            text: tokens.colors.primary,
            icon: tokens.colors.primary,
        },

        ghostSecondary: {
            background: "transparent",
            pressed: tokens.colors.surfaceHover,
            border: "transparent",
            text: tokens.colors.textSecondary,
            icon: tokens.colors.iconSecondary,
        },

        danger: {
            background: tokens.colors.danger,
            pressed: tokens.colors.dangerHover,
            border: tokens.colors.danger,
            text: tokens.colors.onDanger,
            icon: tokens.colors.onDanger,
        },

        dangerSoft: {
            background: tokens.colors.dangerSoft,
            pressed: tokens.colors.dangerBorder,
            border: "transparent",
            text: tokens.colors.danger,
            icon: tokens.colors.danger,
        },

        success: {
            background: tokens.colors.success,
            pressed: tokens.colors.successHover,
            border: tokens.colors.success,
            text: tokens.colors.onSuccess,
            icon: tokens.colors.onSuccess,
        },

        successSoft: {
            background: tokens.colors.successSoft,
            pressed: tokens.colors.successBorder,
            border: "transparent",
            text: tokens.colors.success,
            icon: tokens.colors.success,
        },

        warning: {
            background: tokens.colors.warning,
            pressed: tokens.colors.warningHover,
            border: tokens.colors.warning,
            text: tokens.colors.onWarning,
            icon: tokens.colors.onWarning,
        },

        warningSoft: {
            background: tokens.colors.warningSoft,
            pressed: tokens.colors.warningBorder,
            border: "transparent",
            text: tokens.colors.warning,
            icon: tokens.colors.warning,
        },

        info: {
            background: tokens.colors.info,
            pressed: tokens.colors.infoHover,
            border: tokens.colors.info,
            text: tokens.colors.onInfo,
            icon: tokens.colors.onInfo,
        },
        link: {
            background: "transparent",
            pressed: tokens.colors.surfaceHover,
            border: "transparent",
            text: tokens.colors.primary,
            icon: tokens.colors.primary,
        },

        shortcut: {
            background: tokens.colors.surface,
            pressed: tokens.colors.primarySoft,
            border: tokens.colors.border,
            text: tokens.colors.text,
            icon: tokens.colors.primary,
        },
    };

    const sizes = {
        xs: {
            height: tokens.spacing[8],
            padding: tokens.spacing[2],
            icon: tokens.iconSize.xs,
            font: "xs",
            radius: tokens.radius.sm,
            gap: tokens.spacing[1],
        },

        sm: {
            height: tokens.size.buttonSm,
            padding: tokens.spacing[3],
            icon: tokens.iconSize.sm,
            font: "sm",
            radius: tokens.radius.sm,
            gap: tokens.spacing[1],
        },

        md: {
            height: tokens.size.buttonMd,
            padding: tokens.spacing[4],
            icon: tokens.iconSize.md,
            font: "md",
            radius: tokens.radius.md,
            gap: tokens.spacing[2],
        },

        lg: {
            height: tokens.size.buttonLg,
            padding: tokens.spacing[5],
            icon: tokens.iconSize.lg,
            font: "lg",
            radius: tokens.radius.md,
            gap: tokens.spacing[2],
        },

        xl: {
            height: tokens.spacing[16],
            padding: tokens.spacing[6],
            icon: tokens.iconSize.xl,
            font: "xl",
            radius: tokens.radius.lg,
            gap: tokens.spacing[2],
        },
    };

    const currentVariant = variants[variant] ?? variants.primary;
    const currentSize = sizes[size] ?? sizes.md;

    const isDisabled = disabled || loading;

    const hasText = !iconOnly && children != null;

    const resolvedIconColor = iconColor ?? currentVariant.icon;
    const resolvedTextColor = textColor ?? currentVariant.text;

    
    const renderIcon = (IconComponent) => {
        if (!IconComponent) return null;

        return (
            <IconComponent size={currentSize.icon} color={resolvedIconColor} strokeWidth={1.5}/>
        );
    };

    return (
        <Pressable
            {...props}
            onPress={onPress}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityLabel={
                accessibilityLabel ??
                (typeof children === "string" ? children : undefined)
            }
            accessibilityHint={accessibilityHint}
            accessibilityState={{
                disabled: isDisabled,
                busy: loading,
            }}
            style={({ pressed }) => [
                styles.button,
                {
                    height: currentSize.height,
                    width: fullWidth ? "100%" : iconOnly ? currentSize.height : undefined,
                    minWidth: iconOnly ? currentSize.height : undefined,
                    paddingHorizontal: iconOnly ? 0 : currentSize.padding,
                    borderRadius: currentSize.radius,
                    borderWidth: tokens.borderWidth.thin,
                    borderColor: currentVariant.border,
                    backgroundColor: pressed && !isDisabled ? currentVariant.pressed : currentVariant.background,
                    gap: currentSize.gap,
                    alignSelf: fullWidth ? "stretch" : "flex-start",
                },

                isDisabled && styles.disabled,

                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator
                    size="small"
                    color={resolvedTextColor}
                />
            ) : (
                <>
                    {!iconOnly && iconPosition === "left" && (
                        renderIcon(Icon)
                    )}

                    {iconOnly ? (
                        renderIcon(Icon || RightIcon)
                    ) : (
                        hasText && (
                            <Text
                                size={textSize ?? currentSize.font}
                                weight={textWeight}
                                color={resolvedTextColor}
                                style={[
                                    styles.text,
                                    textStyle,
                                ]}
                                numberOfLines={1}
                            >
                                {children}
                            </Text>
                        )
                    )}

                    {!iconOnly && ( iconPosition === "left" ? renderIcon(RightIcon) : renderIcon(Icon || RightIcon) )}
                </>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },

    text: {
        textAlign: "center",
    },

    disabled: {
        opacity: tokens.opacity.disabled,
    },
});