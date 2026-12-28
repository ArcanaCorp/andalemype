import { useState } from "react";
import { View, TextInput, Pressable, StyleSheet } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { tokens } from "../../theme/tokens";

export default function Input({
    value,
    onChangeText,
    placeholder = "Escribe aquí...",
    icon: Icon,
    iconPosition = "left",
    size = "md",
    disabled = false,
    error = false,
    secureTextEntry = false,
    style,
    inputStyle,
    ...props
}) {
    
    const [focused, setFocused] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const isPassword = secureTextEntry;
    const isSecure = isPassword && !showPassword;

    const sizes = {
        sm: tokens.size.inputSm,
        md: tokens.size.inputMd,
        lg: tokens.size.inputLg,
    };

    const containerHeight = sizes[size] ?? sizes.md;

    const borderColor = error
        ? tokens.colors.danger
        : focused
            ? tokens.colors.borderFocus
            : tokens.colors.border;

    const iconColor = disabled
        ? tokens.colors.iconDisabled
        : focused
            ? tokens.colors.iconPrimary
            : tokens.colors.iconSecondary;

    return (
        <View
            style={[
                styles.container,
                {
                    height: containerHeight,
                    borderColor,
                    backgroundColor: disabled
                        ? tokens.colors.surfaceDisabled
                        : tokens.colors.surface,
                },
                disabled && styles.disabled,
                style,
            ]}
        >
            {Icon && iconPosition === "left" && (
                <View style={styles.icon}>
                    <Icon
                        size={tokens.iconSize.md}
                        color={iconColor}
                    />
                </View>
            )}

            <TextInput
                {...props}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor={tokens.colors.textPlaceholder}
                secureTextEntry={isSecure}
                editable={!disabled}
                selectionColor={tokens.colors.primary}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                style={[
                    styles.input,
                    inputStyle,
                ]}
            />

            {Icon && iconPosition === "right" && !isPassword && (
                <View style={styles.icon}>
                    <Icon
                        size={tokens.iconSize.md}
                        color={iconColor}
                    />
                </View>
            )}

            {isPassword && (
                <Pressable
                    style={styles.passwordToggle}
                    onPress={() => setShowPassword((prev) => !prev)}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityLabel={
                        showPassword
                            ? "Ocultar contraseña"
                            : "Mostrar contraseña"
                    }
                    hitSlop={tokens.spacing[1]}
                >
                    {showPassword ? (
                        <EyeOff
                            size={tokens.iconSize.md}
                            color={iconColor}
                        />
                    ) : (
                        <Eye
                            size={tokens.iconSize.md}
                            color={iconColor}
                        />
                    )}
                </Pressable>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: "row",
        alignItems: "center",
        borderWidth: tokens.borderWidth.thin,
        borderRadius: tokens.radius.md,
        paddingHorizontal: tokens.spacing[3],
    },

    input: {
        flex: 1,
        height: "100%",
        paddingVertical: 0,
        paddingHorizontal: tokens.spacing[1],
        fontFamily: tokens.font.regular,
        fontSize: tokens.fontSize.md,
        color: tokens.colors.text,
    },

    icon: {
        alignItems: "center",
        justifyContent: "center",
        marginHorizontal: tokens.spacing[1],
    },

    passwordToggle: {
        width: tokens.size.touch,
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
    },

    disabled: {
        opacity: tokens.opacity.disabled,
    },
});