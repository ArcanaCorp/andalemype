import { useSyncExternalStore } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { retrySync, snapshot, subscribe } from "../../sync/client";
import Text from "../ui/Text";
import { tokens } from "../../theme/tokens";
import { CloudSync } from "lucide-react-native";

export default function SyncStatus() {

    const state = useSyncExternalStore(subscribe, snapshot, snapshot);
    if (!state || (state.ready && !state.offline && !state.delayed && !state.pending)) return null;
    const title = state?.conflicts ? "Operaciones por revisar: " + state?.conflicts + " · " + state?.error : !state?.ready ? "Falta completar la descarga inicial" : state?.offline ? "Sin conexión · Datos locales" : "Sincronización pendiente";

    return (
        <View style={styles.banner}>
            <Pressable accessibilityRole="button" onPress={retrySync} style={styles.button}>
                <View>
                    <Text size="lg" weight="medium">{title}</Text>
                    <Text size="sm" color="textSecondary">{state?.pending || 0} por enviar · Toca para reintentar</Text>
                </View>
                <CloudSync size={24} color={'#888888'} strokeWidth={1.5} />
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    banner: {
        width: '100%',
        paddingHorizontal: 20,
    },
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: tokens.colors.white,
        borderRadius: tokens.radius.xl,
        padding: tokens.spacing[4],
        gap: tokens.spacing[3],
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
    }
})