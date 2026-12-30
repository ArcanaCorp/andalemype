import { StyleSheet, View } from "react-native";

import Text from "../../../components/ui/Text";
import { tokens } from "../../../theme/tokens";

export default function SummaryCard({
    label,
    value,
    icon: Icon,
    tone = "info",
}) {
    return (
        <View style={styles.card}>
            {Icon && (
                <View style={[styles.iconContainer, { backgroundColor: tokens.colors[tone + "Soft"] }]}>
                    <Icon
                        size={tokens.iconSize.lg}
                        color={tokens.colors[tone + "Hover"]}
                    />
                </View>
            )}

            <View style={styles.content}>
                <Text size="sm" style={styles.label}>
                    {label}
                </Text>

                <Text size="2xl" weight="bold" numberOfLines={1} adjustsFontSizeToFit>
                    {value}
                </Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        flex: 1,
        minWidth: 0,
        backgroundColor: tokens.colors.surface,
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
    },

    iconContainer: {
        width: tokens.size.avatarMd,
        height: tokens.size.avatarMd,
        borderRadius: tokens.radius.md,
        alignItems: "center",
        justifyContent: "center",
    },

    content: {
        gap: tokens.spacing[1],
    },

    label: {
        color: tokens.colors.textSecondary,
    },
});