import { View, StyleSheet } from "react-native";
import Text from "./Text";
import { tokens } from "../../theme/tokens";

export default function Divider({
    orientation = "horizontal",
    variant = "solid",
    color = "border",
    thickness = tokens.borderWidth.hairline,
    spacing = tokens.spacing[4],
    label,
    labelPosition = "center",
    labelColor = "textMuted",
    labelSize = "sm",
    style,
}) {
    const isHorizontal = orientation === "horizontal";

    const colors = tokens.colors;
    const lineColor = colors[color] ?? color;
    const textColor = colors[labelColor] ?? labelColor;

    const lineStyle = {
        backgroundColor: variant === "solid" ? lineColor : "transparent",
        borderColor: lineColor,
        borderTopWidth: isHorizontal ? thickness : 0,
        borderLeftWidth: isHorizontal ? 0 : thickness,
        borderStyle: variant === "solid" ? "solid" : variant,
    };

    if (!label) {
        return (
            <View
                style={[
                    styles.container,
                    isHorizontal
                        ? { height: thickness, marginVertical: spacing }
                        : { width: thickness, marginHorizontal: spacing },
                    { backgroundColor: lineColor },
                    style,
                ]}
            />
        );
    }

    if (!isHorizontal) {
        return null;
    }

    return (
        <View
            style={[
                styles.labelContainer,
                { marginVertical: spacing },
                style,
            ]}
        >
            {labelPosition !== "right" && (
                <View style={[styles.line, lineStyle]} />
            )}

            <Text
                size={labelSize}
                color={textColor}
                weight="medium"
                style={styles.label}
            >
                {label}
            </Text>

            {labelPosition !== "left" && (
                <View style={[styles.line, lineStyle]} />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignSelf: "stretch",
    },
    labelContainer: {
        flexDirection: "row",
        alignItems: "center",
        width: "100%",
        gap: tokens.spacing[3],
    },
    line: {
        flex: 1,
    },
    label: {
        flexShrink: 0,
    },
});