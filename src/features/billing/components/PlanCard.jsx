import { Pressable, StyleSheet, View } from "react-native";
import { Check, Circle, CircleCheck } from "lucide-react-native";

import Text from "../../../components/ui/Text";
import { tokens } from "../../../theme/tokens";

export default function PlanCard({ plan, selected = false, onSelect }) {
    
    const disabled = !plan.available;

    const price = new Intl.NumberFormat("es-PE", {
        style: "currency",
        currency: plan.currency,
    }).format(plan.amountMinor / 100);

    const SelectionIcon = selected ? CircleCheck : Circle;

    return (
        <Pressable
            accessibilityRole="radio"
            accessibilityLabel={plan.name}
            accessibilityState={{
                checked: selected,
                disabled,
            }}
            disabled={disabled}
            onPress={() => onSelect?.(plan)}
            style={({ pressed }) => [
                styles.card,
                selected && styles.selected,
                pressed && styles.pressed,
                disabled && styles.disabled,
            ]}
        >
            {/* NOMBRE DEL PLAN */}
            <View style={styles.header}>
                <Text size="xl" weight="bold">
                    {plan.name}
                </Text>

                <SelectionIcon
                    size={tokens.iconSize.xl}
                    color={
                        selected
                            ? tokens.colors.primary
                            : tokens.colors.iconSecondary
                    }
                />
            </View>

            {/* PRECIO */}
            <View style={styles.priceContainer}>
                <Text size="5xl" weight="bold">
                    {price}
                </Text>

                <Text size="md" color="textSecondary">
                    / {plan.intervalLabel}
                </Text>
            </View>

            <Text size="sm" color="textSecondary">
                {plan.billingLabel}
            </Text>

            {/* DESCRIPCIÓN */}
            {Boolean(plan.description) && (
                <Text size="md" color="textSecondary">
                    {plan.description}
                </Text>
            )}

            {/* CARACTERÍSTICAS */}
            {Boolean(plan.features?.length) && (
                <View style={styles.features}>
                    {plan.features.map((feature) => (
                        <View
                            key={feature}
                            style={styles.feature}
                        >
                            <Check
                                size={tokens.iconSize.md}
                                color={tokens.colors.primary}
                            />

                            <Text size="sm" style={styles.featureText}>
                                {feature}
                            </Text>
                        </View>
                    ))}
                </View>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        padding: tokens.spacing[5],
        gap: tokens.spacing[3],
        borderRadius: tokens.radius.xl,
        borderWidth: tokens.borderWidth.medium,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.surface,
    },

    selected: {
        borderColor: tokens.colors.primary,
        backgroundColor: tokens.colors.primarySoft,
    },

    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },

    priceContainer: {
        flexDirection: "row",
        alignItems: "baseline",
        gap: tokens.spacing[1],
    },

    features: {
        paddingTop: tokens.spacing[3],
        borderTopWidth: tokens.borderWidth.hairline,
        borderTopColor: tokens.colors.border,
        gap: tokens.spacing[3],
    },

    feature: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[2],
    },

    featureText: {
        flex: 1,
    },

    pressed: {
        opacity: tokens.opacity.pressed,
    },

    disabled: {
        opacity: tokens.opacity.disabled,
    },
});