import { ActivityIndicator, StyleSheet, View } from "react-native";
import Text from "../ui/Text";
import { tokens } from "../../theme/tokens";

export default function Loading({ message }) {
    return (
        <View style={styles.center}>
            <ActivityIndicator color={tokens.colors.primary} />
            <Text>{message}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        backgroundColor: tokens.colors.surface
    }
});