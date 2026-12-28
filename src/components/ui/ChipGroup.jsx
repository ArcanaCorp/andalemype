import { ScrollView, StyleSheet, View } from "react-native";

import { tokens } from "../../theme/tokens";
import Chip from "./Chip";

export default function ChipGroup({
    options = [],
    value,
    onChange,
    multiple = false,
    scrollable = true,
    allowEmpty = false,
    variant = "solid",
    size = "md",
    showCheck = multiple,
    style,
    contentContainerStyle,
}) {
    
    const selectedValues = Array.isArray(value) ? value : [];

    const isSelected = (optionValue) => {
        return multiple ? selectedValues.includes(optionValue) : value === optionValue;
    };

    const handleSelect = (optionValue) => {
        if (multiple) {
            const nextValue = isSelected(optionValue) ? selectedValues.filter((item) => item !== optionValue) : [...selectedValues, optionValue];
            onChange?.(nextValue);
            return;
        }

        if (value === optionValue) {
            if (allowEmpty) {
                onChange?.(null);
            }

            return;
        }

        onChange?.(optionValue);
    };

    const renderOptions = () => {
        return options.map((option) => (
            <Chip
                key={option.value}
                variant={variant}
                size={size}
                selected={isSelected(option.value)}
                disabled={option.disabled}
                leftIcon={option.icon}
                rightIcon={option.rightIcon}
                showCheck={showCheck}
                onPress={() => handleSelect(option.value)}
            >
                {option.label}
            </Chip>
        ));
    };

    if (scrollable) {
        return (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.scroll, style]} contentContainerStyle={[styles.container, contentContainerStyle]}>
                {renderOptions()}
            </ScrollView>
        );
    }

    return (
        <View style={[styles.container, styles.wrap, style, contentContainerStyle]}>
            {renderOptions()}
        </View>
    );
}

const styles = StyleSheet.create({
    scroll: {
        flexGrow: 0,
    },

    container: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[2],
    },

    wrap: {
        flexWrap: "wrap",
    },
});