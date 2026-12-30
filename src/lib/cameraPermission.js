import { Camera } from "expo-camera";
import { Alert, Linking, Platform } from "react-native";

export async function allowCamera() {
    let access = await Camera.getCameraPermissionsAsync();
    if (!access.granted && access.canAskAgain !== false) {
        access = await Camera.requestCameraPermissionsAsync();
    }
    if (access.granted) return true;
    Alert.alert("Permiso de cámara", "Permite el acceso a la cámara para escanear códigos o tomar fotos.",
        access.canAskAgain === false && Platform.OS !== "web" ? [
            { text: "Cancelar", style: "cancel" },
            { text: "Abrir ajustes", onPress: () => Linking.openSettings().catch(() =>
                Alert.alert("Abre los ajustes del dispositivo y permite el uso de la cámara.")) }
        ] : [{ text: "Entendido" }]);
    return false;
}
