import * as Crypto from "expo-crypto";

const PUBLIC_KEY = process.env.EXPO_PUBLIC_MP_PUBLIC_KEY;

const YAPE_TOKEN_URL = "https://api.mercadopago.com/platforms/pci/yape/v1/payment";

export const IS_YAPE_TEST_MODE = process.env.EXPO_PUBLIC_MP_TEST_MODE === "true";

export const isValidYapePhone = (phoneNumber) => {
    if (IS_YAPE_TEST_MODE) {
        return /^11111111[1-7]$/.test(phoneNumber);
    }

    return /^9\d{8}$/.test(phoneNumber);
};

export const isYapeConfigured = Boolean(PUBLIC_KEY?.trim());

export const createYapeToken = async ({ phoneNumber, otp }) => {

    if (!isYapeConfigured) {
        return {
            success: false,
            error: "Yape todavía no está configurado."
        };
    }

    if (!isValidYapePhone(phoneNumber)) {
        return {
            success: false,
            error: "Ingresa un número de celular válido."
        };
    }

    if (!/^\d{6}$/.test(otp)) {
        return {
            success: false,
            error: "Ingresa un código de aprobación válido."
        };
    }

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        15000
    );

    try {
        const response = await fetch(
            `${YAPE_TOKEN_URL}?public_key=${encodeURIComponent(PUBLIC_KEY)}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    phoneNumber,
                    otp,
                    requestId: Crypto.randomUUID()
                }),
                signal: controller.signal
            }
        );

        const data = await response.json();

        if (!response.ok || !data?.id) {
            return {
                success: false,
                error: "No se pudo validar el código de Yape."
            };
        }

        return {
            success: true,
            token: data.id
        };

    } catch {
        return {
            success: false,
            error: "No se pudo conectar con Yape."
        };

    } finally {
        clearTimeout(timeout);
    }
};