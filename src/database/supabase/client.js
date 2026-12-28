import "react-native-url-polyfill/auto";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_KEY;

const isNative = Platform.OS === "android" || Platform.OS === "ios";

const isServer = Platform.OS === "web" && typeof window === "undefined";

if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error("Faltan las variables de entorno de Supabase.");
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
        ...(isNative ? { storage: AsyncStorage } : {}),
        autoRefreshToken: !isServer,
        persistSession: !isServer,
        detectSessionInUrl: false,
        flowType: "pkce",
    },
});