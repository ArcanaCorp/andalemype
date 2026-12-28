import { cloneElement, isValidElement, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Check, Circle, CircleCheck, Search, Square, SquareCheck } from "lucide-react-native";
import { tokens } from "../../theme/tokens";

import BottomSheet from "./BottomSheet";
import Button from "./Button";
import Input from "./Input";
import Text from "./Text";

const normalize = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

export default function BottomSheetSelect({
    visible = false,
    onClose,
    title = "Seleccionar opción",
    description,
    options = [],
    value,
    onChange,

    multiple = false,
    searchable = false,
    searchPlaceholder = "Buscar...",
    emptyMessage = "No se encontraron opciones.",

    confirm = multiple,
    confirmLabel = "Aplicar",
    allowEmpty = false,
    showClear = multiple,
    clearLabel = "Limpiar",
}) {
    const [search, setSearch] = useState("");
    const [draft, setDraft] = useState(
        multiple ? [] : null
    );

    useEffect(() => {
        if (!visible) return;

        setSearch("");

        setDraft(
            multiple
                ? Array.isArray(value) ? [...value] : []
                : value ?? null
        );

    }, [visible, value, multiple]);

    const selectedValue = confirm ? draft : value;

    const selectedValues = Array.isArray(selectedValue)
        ? selectedValue
        : [];

    const filteredOptions = useMemo(() => {
        const query = normalize(search);

        if (!query) return options;

        return options.filter((option) => {
            const label = normalize(option.label);
            const description = normalize(option.description);
            const keywords = normalize(option.keywords);

            return (
                label.includes(query) ||
                description.includes(query) ||
                keywords.includes(query)
            );
        });
    }, [options, search]);

    const isSelected = (optionValue) => {
        return multiple
            ? selectedValues.includes(optionValue)
            : selectedValue === optionValue;
    };

    const handleSelect = (option) => {
        if (option.disabled) return;

        let nextValue;

        if (multiple) {
            nextValue = isSelected(option.value)
                ? selectedValues.filter(
                    (item) => item !== option.value
                )
                : [...selectedValues, option.value];
        } else {
            nextValue =
                allowEmpty && isSelected(option.value)
                    ? null
                    : option.value;
        }

        if (confirm) {
            setDraft(nextValue);
            return;
        }

        onChange?.(nextValue);

        if (!multiple) {
            onClose?.();
        }
    };

    const handleConfirm = () => {
        onChange?.(draft);
        onClose?.();
    };

    const handleClear = () => {
        const nextValue = multiple ? [] : null;

        if (confirm) {
            setDraft(nextValue);
            return;
        }

        onChange?.(nextValue);
    };

    const renderIcon = (icon, color) => {
        if (!isValidElement(icon)) return null;

        return cloneElement(icon, {
            size: tokens.iconSize.md,
            color,
        });
    };

    const renderItem = ({ item }) => {
        const selected = isSelected(item.value);

        const color = item.disabled
            ? tokens.colors.textDisabled
            : selected
                ? tokens.colors.primary
                : tokens.colors.text;

        const iconColor = item.disabled
            ? tokens.colors.iconDisabled
            : selected
                ? tokens.colors.iconPrimary
                : tokens.colors.icon;

        const SelectionIcon = multiple
            ? selected ? SquareCheck : Square
            : selected ? CircleCheck : Circle;

        return (
            <Pressable
                disabled={item.disabled}
                onPress={() => handleSelect(item)}
                accessibilityRole={
                    multiple ? "checkbox" : "radio"
                }
                accessibilityState={{
                    checked: selected,
                    disabled: !!item.disabled,
                }}
                style={({ pressed }) => [
                    styles.option,
                    selected && styles.optionSelected,
                    pressed && styles.optionPressed,
                    item.disabled && styles.optionDisabled,
                ]}
            >
                {item.icon && (
                    <View style={styles.optionIcon}>
                        {renderIcon(item.icon, iconColor)}
                    </View>
                )}

                <View style={styles.optionContent}>

                    <Text
                        style={[
                            styles.optionLabel,
                            { color },
                            selected && styles.selectedLabel,
                        ]}
                    >
                        {item.label}
                    </Text>

                    {!!item.description && (
                        <Text style={styles.optionDescription}>
                            {item.description}
                        </Text>
                    )}

                </View>

                <SelectionIcon
                    size={tokens.iconSize.lg}
                    color={
                        selected
                            ? tokens.colors.primary
                            : tokens.colors.borderStrong
                    }
                />

            </Pressable>
        );
    };

    const footer = confirm || showClear ? (
        <View style={styles.actions}>

            {showClear && (
                <Button
                    variant="outline"
                    onPress={handleClear}
                >
                    {clearLabel}
                </Button>
            )}

            {confirm && (
                <Button onPress={handleConfirm}>
                    {multiple
                        ? `${confirmLabel} (${selectedValues.length})`
                        : confirmLabel}
                </Button>
            )}

        </View>
    ) : null;

    return (
        <BottomSheet
            visible={visible}
            onClose={onClose}
            title={title}
            description={description}
            footer={footer}
        >
            {searchable && (
                <View style={styles.searchContainer}>
                    <Input
                        value={search}
                        onChangeText={setSearch}
                        placeholder={searchPlaceholder}
                        leftIcon={<Search />}
                    />
                </View>
            )}

            <FlatList
                data={filteredOptions}
                keyExtractor={(item) => String(item.value)}
                renderItem={renderItem}
                style={styles.list}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                    <View style={styles.empty}>
                        <Search
                            size={tokens.iconSize["3xl"]}
                            color={tokens.colors.iconMuted}
                        />

                        <Text style={styles.emptyText}>
                            {emptyMessage}
                        </Text>
                    </View>
                }
            />

        </BottomSheet>
    );
}

const styles = StyleSheet.create({
    searchContainer: {
        paddingHorizontal: tokens.spacing[4],
        paddingBottom: tokens.spacing[3],
    },

    list: {
        flexGrow: 0,
        flexShrink: 1,
    },

    listContent: {
        paddingHorizontal: tokens.spacing[4],
        gap: tokens.spacing[1],
    },

    option: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: tokens.size.bottomSheetOption,
        paddingHorizontal: tokens.spacing[3],
        paddingVertical: tokens.spacing[3],
        gap: tokens.spacing[3],
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.colors.surface,
    },

    optionSelected: {
        backgroundColor: tokens.colors.primarySoft,
    },

    optionPressed: {
        opacity: tokens.opacity.pressed,
    },

    optionDisabled: {
        opacity: tokens.opacity.disabled,
    },

    optionIcon: {
        alignItems: "center",
        justifyContent: "center",
    },

    optionContent: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    optionLabel: {
        fontFamily: tokens.font.regular,
        fontSize: tokens.fontSize.lg,
        color: tokens.colors.text,
    },

    selectedLabel: {
        fontFamily: tokens.font.medium,
    },

    optionDescription: {
        fontFamily: tokens.font.regular,
        fontSize: tokens.fontSize.sm,
        color: tokens.colors.textSecondary,
    },

    actions: {
        gap: tokens.spacing[2],
    },

    empty: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: tokens.spacing[10],
        gap: tokens.spacing[3],
    },

    emptyText: {
        fontFamily: tokens.font.regular,
        fontSize: tokens.fontSize.md,
        color: tokens.colors.textMuted,
        textAlign: "center",
    },
});