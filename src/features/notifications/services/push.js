import Constants from "expo-constants";
import { Notifications, supportsPush } from "./notification-runtime";
import { supabase } from "../../../database/supabase/client";
import { configureNotificationChannels, getNotificationPermission,
    requestNotificationPermission } from "./notification-device.service";

let registered;
async function device(biz, operation, expo_token = null) {
    const { data, error } = await supabase.rpc("mype_push_device", { biz, operation, expo_token });
    if (error) throw new Error("No se pudo conectar con el servicio de avisos. Comprueba tu conexión y sesión.");
    return data;
}

export async function registerPush(business, ask = false, token) {
    if (!supportsPush) throw new Error("Usa la app instalada de Ándale MYPE para recibir avisos push.");
    await configureNotificationChannels();
    const permission = await (ask ? requestNotificationPermission() : getNotificationPermission());
    if (!permission.granted) {
        if (registered === business) await unregisterPush(business);
        if (ask) throw new Error("Activa las notificaciones en los ajustes del dispositivo.");
        return;
    }
    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) throw new Error("No se encontró el proyecto de notificaciones.");
    let expoToken;
    try {
        expoToken = (await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken: token })).data;
    } catch {
        throw new Error("No se obtuvo el token push. Comprueba Internet y la configuración de esta versión.");
    }
    await device(business, "register", expoToken);
    registered = business;
}

export async function unregisterPush(business) {
    registered = null;
    if (business && supportsPush) await device(business,"remove");
}

export async function testPush(business) {
    await registerPush(business, true);
    if (!await device(business,"test")) throw new Error("Activa los avisos push y espera un minuto entre pruebas.");
}

export function watchPush(business, enabled) {
    if (!supportsPush) return null;
    let disposed = false;
    let busy = false;
    let last = 0;
    const refresh = async token => {
        if (busy || disposed || (!token && Date.now() - last < 60000)) return;
        busy = true;
        try {
            if (await enabled() && !disposed) {
                await registerPush(business,false,token);
                last = Date.now();
            }
        } catch {
            // Registration is independent from commercial synchronization.
        } finally { busy = false; }
    };
    let listener;
    try {
        listener = Notifications.addPushTokenListener(refresh);
    } catch {
        // Token rotation is optional. Foreground registration still runs on sync.
    }
    return { refresh, remove() { disposed = true; listener?.remove(); } };
}
