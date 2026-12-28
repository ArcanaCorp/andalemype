import { StyleSheet, View } from "react-native";
import Text from "../ui/Text";
import Button from "../ui/Button";
import { tokens } from "../../theme/tokens";

export default function RetryView({ message, onRetry, onSignOut }) {
    return (
        <View style={styles.center}>
            <Text>{message}</Text>
            <Button onPress={onRetry}>Reintentar</Button>
            <Button variant="outline" onPress={onSignOut}>Cerrar sesión</Button>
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