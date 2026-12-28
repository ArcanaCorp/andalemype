import { StyleSheet, View } from "react-native";

import {
    ArrowDownLeft,
    ArrowUpRight,
    ArrowLeftRight,
} from "lucide-react-native";

import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";

import { tokens } from "../../../theme/tokens";

import {
    movementTypes,
} from "../../movements/services/movements.service";

const formatDate = (
    value,
    timezone = "America/Lima"
) => {
    if (!value) return "";

    return new Intl.DateTimeFormat("es-PE", {
        timeZone: timezone,
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    }).format(new Date(value));
};

const formatQuantity = (value) => {

    const quantity = Number(value);

    return (
        quantity > 0 ? "+" : ""
    ) + quantity.toLocaleString("es-PE", {
        maximumFractionDigits: 3,
    });
};

export default function RecentMovements({
    movements = [],
    timezone = "America/Lima",
    onViewAll,
}) {

    return (
        <View style={styles.container}>

            {/* ENCABEZADO */}

            <View style={styles.header}>

                <Text size="lg" weight="semibold">
                    Movimientos recientes
                </Text>

                <Button
                    variant="link"
                    onPress={onViewAll}
                >
                    Ver todos
                </Button>

            </View>

            {/* LISTA DE MOVIMIENTOS */}

            <View style={styles.card}>

                {movements.length === 0 ? (

                    <View style={styles.empty}>

                        <ArrowLeftRight
                            size={tokens.iconSize.xl}
                            color={tokens.colors.gray}
                        />

                        <Text weight="medium">
                            Sin movimientos recientes
                        </Text>

                        <Text
                            size="sm"
                            color="textSecondary"
                            style={styles.centerText}
                        >
                            Los movimientos de inventario aparecerán aquí.
                        </Text>

                    </View>

                ) : (

                    movements.slice(0, 5).map((movement, index) => {

                        const incoming =
                            Number(movement.quantity_delta) > 0;

                        const Icon = incoming
                            ? ArrowDownLeft
                            : ArrowUpRight;

                        const type =
                            movementTypes[movement.movement_type] ||
                            movement.movement_type;

                        return (
                            <View
                                key={movement.id}
                                style={[
                                    styles.movement,
                                    index > 0 && styles.separator,
                                ]}
                            >

                                <View style={styles.icon}>

                                    <Icon
                                        size={tokens.iconSize.lg}
                                        color={tokens.colors.primary}
                                    />

                                </View>

                                <View style={styles.info}>

                                    <Text weight="semibold">
                                        {movement.product_name}
                                    </Text>

                                    <Text
                                        size="xs"
                                        color="textSecondary"
                                    >
                                        {type}
                                        {" · "}
                                        {formatDate(
                                            movement.occurred_at,
                                            timezone
                                        )}
                                    </Text>

                                </View>

                                <View style={styles.quantity}>

                                    <Text weight="bold">
                                        {
                                            formatQuantity(
                                                movement.quantity_delta
                                            )
                                        }
                                    </Text>

                                    <Text
                                        size="xs"
                                        color="textSecondary"
                                    >
                                        Stock: {
                                            Number(
                                                movement.stock_after
                                            ).toLocaleString("es-PE", {
                                                maximumFractionDigits: 3,
                                            })
                                        }
                                    </Text>

                                </View>

                            </View>
                        );
                    })

                )}

            </View>

        </View>
    );
}

const styles = StyleSheet.create({

    container: {
        gap: tokens.spacing[3],
    },

    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },

    card: {
        backgroundColor: tokens.colors.surface,
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.hairline,
        borderColor: tokens.colors.border,
        paddingHorizontal: tokens.spacing[4],
    },

    movement: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[3],
        paddingVertical: tokens.spacing[4],
    },

    separator: {
        borderTopWidth: tokens.borderWidth.hairline,
        borderTopColor: tokens.colors.border,
    },

    icon: {
        padding: tokens.spacing[3],
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.colors.surfaceSecondary,
    },

    info: {
        flex: 1,
        gap: tokens.spacing[1],
    },

    quantity: {
        alignItems: "flex-end",
        gap: tokens.spacing[1],
    },

    empty: {
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[6],
        gap: tokens.spacing[2],
    },

    centerText: {
        textAlign: "center",
    },

});