import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { tokens } from "../../theme/tokens";

export default function Screen({ children, style, edges = ["top", "bottom", "left", "right"], ...props}) {
    
    return (
        <SafeAreaView {...props} edges={edges} style={[styles.container, style]}>
            {children}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: tokens.colors.white,
    },
});