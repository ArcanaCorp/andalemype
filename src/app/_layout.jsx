import { useEffect } from "react";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { ToastProvider } from "../components/ui/Toast";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AppProviders from "../providers/AppProviders";
import { StatusBar } from "react-native";
import RootNavigator from "../navigation/RootNavigator";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {

    const [fontsLoaded, fontError] = useFonts({
        "Outfit-Light": require("../../assets/fonts/Outfit-Light.ttf"),
        "Outfit-Regular": require("../../assets/fonts/Outfit-Regular.ttf"),
        "Outfit-Medium": require("../../assets/fonts/Outfit-Medium.ttf"),
        "Outfit-SemiBold": require("../../assets/fonts/Outfit-SemiBold.ttf"),
        "Outfit-Bold": require("../../assets/fonts/Outfit-Bold.ttf"),
    });

    useEffect(() => {
        if (fontsLoaded || fontError) {
            SplashScreen.hideAsync();
        }
    }, [fontsLoaded, fontError]);

    if (!fontsLoaded && !fontError) {
        return null;
    }

    return (
        <>
            <AppProviders>
                <StatusBar barStyle="dark-content" animated />
                <SafeAreaProvider>
                    <ToastProvider position="top">
                        <RootNavigator/>
                    </ToastProvider>
                </SafeAreaProvider>
            </AppProviders>
        </>
    );
}