import { Text as TextApp, StyleSheet } from "react-native";
import { tokens } from "../../theme/tokens";

export default function Text({
    children,

    // Typography
    size = "md",
    weight = "regular",
    color = "text",
    align = "left",

    // Text behavior
    numberOfLines,
    ellipsizeMode,
    selectable = false,
    adjustsFontSizeToFit = false,

    // Decoration
    italic = false,
    underline = false,
    strikeThrough = false,

    // Layout
    style,

    ...props
}) {
    
    const fontSizes = tokens.fontSize;

    const fontWeights = {
        light: tokens.font.light,
        regular: tokens.font.regular,
        medium: tokens.font.medium,
        semibold: tokens.font.semibold,
        bold: tokens.font.bold,
    };

    const colors = tokens.colors;

    const textColor = colors[color] ?? color;

    return (
        <TextApp
            {...props}
            selectable={selectable}
            numberOfLines={numberOfLines}
            ellipsizeMode={ellipsizeMode}
            adjustsFontSizeToFit={adjustsFontSizeToFit}
            style={[
                styles.text,
                {
                    fontFamily: fontWeights[weight] ?? fontWeights.regular,
                    fontSize: fontSizes[size] ?? size,
                    color: textColor,
                    textAlign: align,
                    fontStyle: italic ? "italic" : "normal",
                    textDecorationLine: [
                        underline && "underline",
                        strikeThrough && "line-through",
                    ].filter(Boolean).join(" ") || "none",
                },
                style,
            ]}
        >
            {children}
        </TextApp>
    );
}

const styles = StyleSheet.create({
    text: {
        includeFontPadding: false,
    },
});