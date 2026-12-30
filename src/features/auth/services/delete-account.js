import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../../../database/supabase/client";
import { eraseAccount, hasPending } from "../../../sync/client";

export async function deleteAccount(account) {
    if (!account) throw new Error("Inicia sesión de nuevo.");
    const keys = await AsyncStorage.getAllKeys();
    if (keys.some(key => key.startsWith("mype:pending-sale:") && key.endsWith(":" + account)) ||
        await hasPending(account)) {
        throw new Error("Sincroniza las operaciones pendientes antes de eliminar tu cuenta.");
    }
    const { data,error } = await supabase.functions.invoke("mype-delete-account", {
        body: { account, confirmation:"ELIMINAR" }, timeout: 35000
    });
    if (!data?.deleted) {
        const detail = await error?.context?.json?.().catch(() => null);
        if (detail?.error === "transfer_required") throw new Error("Asigna otro administrador al negocio compartido antes de eliminar tu cuenta.");
        throw new Error("No se confirmó la eliminación. Comprueba la conexión y tu sesión.");
    }
    try {
        await eraseAccount(account);
    } finally {
        await supabase.auth.signOut({ scope: "local" });
    }
}
