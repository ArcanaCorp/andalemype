import { StyleSheet, View } from "react-native";
import { ChevronRight } from "lucide-react-native";

import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";
import { tokens } from "../../../theme/tokens";

export default function SalesSummary({ total, count, average, onViewAll }) {
    return (
        <View style={styles.card}>
            <View style={styles.header}>
                <Text weight="medium">Ventas de hoy</Text>
                <Button variant="link" icon={ChevronRight} iconPosition="right" onPress={onViewAll}>Ver ventas</Button>
            </View>

            <Text size="5xl" weight="bold" numberOfLines={1} adjustsFontSizeToFit>{total}</Text>

            <View style={styles.details}>
                <View style={styles.item}>
                    <Text size="sm" color="textSecondary">Ventas realizadas</Text>
                    <Text size="lg" weight="semibold">{count}</Text>
                </View>

                <View style={styles.item}>
                    <Text size="sm" color="textSecondary">Promedio por venta</Text>
                    <Text size="lg" weight="semibold">{average}</Text>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: tokens.colors.surfaceSecondary,
        borderRadius: tokens.radius.xl,
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
    },

    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },

    details: {
        borderTopWidth: tokens.borderWidth.hairline,
        borderTopColor: tokens.colors.borderStrong,
        paddingTop: tokens.spacing[3],
        flexDirection: "row",
        gap: tokens.spacing[4],
    },

    item: {
        flex: 1,
        gap: tokens.spacing[1],
    },
});