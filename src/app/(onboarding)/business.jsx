import { useEffect, useRef, useState } from "react";

import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Keyboard, Platform, Pressable, ActivityIndicator } from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { Store, Utensils, BedDouble, Plane, BriefcaseBusiness, Car, LayoutGrid, ChevronDown, CircleCheck, Building2, FileText } from "lucide-react-native";

import Text from "../../components/ui/Text";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import BottomSheetSelect from "../../components/ui/BottomSheetSelect";

import { useToast } from "../../components/ui/Toast";
import { useOnboarding } from "../../features/onboarding/hooks/useOnboarding";

import { tokens } from "../../theme/tokens";

const RUC_API = "https://utilities.arcanacorp.dev/api/ruc";

const BUSINESS_TYPES = [
    {
        value: "store",
        label: "Comercio o tienda",
        icon: <Store />
    },
    {
        value: "restaurant",
        label: "Restaurante",
        icon: <Utensils />
    },
    {
        value: "service",
        label: "Servicios",
        icon: <BriefcaseBusiness />
    },
    {
        value: "hotel",
        label: "Hotel o alojamiento",
        icon: <BedDouble />
    },
    {
        value: "agency",
        label: "Agencia de viajes",
        icon: <Plane />
    },
    {
        value: "transport",
        label: "Transporte",
        icon: <Car />
    },
    {
        value: "other",
        label: "Otros",
        icon: <LayoutGrid />
    }
];

const INITIAL_FORM = {
    taxId: "",
    legalName: "",
    businessName: "",
    businessType: null
};

const isValidRuc = (ruc) => /^(10|20)\d{9}$/.test(ruc);

const lookupRuc = async (ruc, signal) => {
    const response = await fetch(
        `${RUC_API}/${encodeURIComponent(ruc)}`,
        {
            method: "GET",
            headers: {
                Accept: "application/json"
            },
            signal
        }
    );

    const result = await response.json();

    if (!response.ok || !result?.success || !result?.data) {
        throw new Error(
            "No se encontró información del RUC ingresado."
        );
    }

    if (
        String(result.data.ruc) !== ruc ||
        !result.data.razonSocial?.trim()
    ) {
        throw new Error(
            "La API devolvió información incompleta o incorrecta."
        );
    }

    return result.data;
};

export default function BusinessScreen() {
    const toast = useToast();

    const {
        status,
        organizations,
        businesses,
        isChecking,
        isCompleting,
        isReady,
        requiresBusinessSelection,
        error,
        refreshOnboarding,
        submitOnboarding,
        selectBusiness,
    } = useOnboarding();

    const [form, setForm] = useState(INITIAL_FORM);

    const [rucData, setRucData] = useState(null);
    const [isValidating, setIsValidating] = useState(false);
    const [activeSheet, setActiveSheet] = useState(null);

    const [organizationId, setOrganizationId] = useState(null);

    const validationRef = useRef(null);

    const isRucVerified =
        rucData !== null &&
        String(rucData.ruc) === form.taxId;

    const isBusy = isValidating || isCompleting || isChecking;

    const selectedBusinessType = BUSINESS_TYPES.find(
        item => item.value === form.businessType
    );

    const organizationOptions = organizations.map(item => ({
        value: item.id,
        label: item.name,
        icon: <Building2 />
    }));

    const selectedOrganization = organizationOptions.find(
        item => item.value === organizationId
    );

    const canSubmit =
        isRucVerified &&
        form.businessName.trim().length >= 2 &&
        form.businessType !== null &&
        (
            organizations.length <= 1 ||
            organizationId !== null
        ) &&
        !isBusy;

    useEffect(() => {
        return () => {
            const request = validationRef.current;

            validationRef.current = null;
            request?.abort();
        };
    }, []);

    const updateField = (field, value) => {
        setForm(previous => ({
            ...previous,
            [field]: value
        }));
    };

    const handleRucChange = (value) => {
        const nextValue = value
            .replace(/\D/g, "")
            .slice(0, 11);

        if (nextValue === form.taxId) return;

        const request = validationRef.current;

        validationRef.current = null;
        request?.abort();

        setIsValidating(false);
        setRucData(null);

        setForm(previous => ({
            ...previous,
            taxId: nextValue,
            legalName: "",
            businessName: ""
        }));
    };

    const handleValidateRuc = async () => {
        if (isBusy || validationRef.current) return;

        const ruc = form.taxId.trim();

        if (!isValidRuc(ruc)) {
            toast.warning(
                "Ingresa un RUC de 11 dígitos iniciado en 10 o 20."
            );
            return;
        }

        Keyboard.dismiss();

        const controller = new AbortController();

        validationRef.current = controller;
        setIsValidating(true);
        setRucData(null);

        const timeout = setTimeout(
            () => controller.abort(),
            15000
        );

        try {
            const data = await lookupRuc(
                ruc,
                controller.signal
            );

            if (validationRef.current !== controller) {
                return;
            }

            setRucData(data);

            setForm(previous => ({
                ...previous,
                taxId: String(data.ruc),
                legalName: data.razonSocial.trim(),
                businessName:
                    data.nombreComercial?.trim() ||
                    data.razonSocial.trim()
            }));

        } catch (error) {
            if (validationRef.current !== controller) {
                return;
            }

            toast.warning(
                error.name === "AbortError"
                    ? "La consulta tardó demasiado. Inténtalo nuevamente."
                    : error.message || "No se pudo consultar el RUC."
            );

        } finally {
            clearTimeout(timeout);

            if (validationRef.current === controller) {
                validationRef.current = null;
                setIsValidating(false);
            }
        }
    };

    const openSheet = (name) => {
        if (isBusy) return;

        Keyboard.dismiss();
        setActiveSheet(name);
    };

    const handleSubmit = async () => {
        if (!canSubmit) return;

        try {

            const result = await submitOnboarding({
                taxId: form.taxId,
                legalName: form.legalName,
                businessName: form.businessName,
                businessType: form.businessType,
                organizationId: organizations.length === 1 ? organizations[0].id : organizationId
            });

            if (result.cancelled) return;

            if (!result.success) {
                toast.warning(result.error || "No se pudo registrar tu negocio.");
            }

        } catch (error) {
            toast.warning(error.message || "Ocurrió un error al registrar tu negocio.");
        }
        
    };

    if (isChecking || isReady) {
        return (
            <SafeAreaView style={styles.screen}>
                <View style={styles.center}>
                    <ActivityIndicator color={tokens.colors.primary}/>
                    <Text style={styles.description}>{isReady ? "Preparando tu negocio..." : "Verificando tu negocio..."}</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (requiresBusinessSelection) {
        return (
            <SafeAreaView style={styles.screen}>

                <ScrollView
                    contentContainerStyle={styles.content}
                    showsVerticalScrollIndicator={false}
                >

                    <View style={styles.header}>

                        <Text style={styles.title}>
                            Selecciona tu negocio
                        </Text>

                        <Text style={styles.description}>
                            Elige el negocio que deseas administrar.
                        </Text>

                    </View>

                    {businesses.map((business) => (
                        <Button
                            key={business.business_id}
                            variant="outline"
                            fullWidth
                            icon={Store}
                            onPress={() =>
                                selectBusiness(business.business_id)
                            }
                        >
                            {
                                business.business_name ||
                                business.name ||
                                business.legal_name ||
                                business.business_id
                            }
                        </Button>
                    ))}

                </ScrollView>

            </SafeAreaView>
        );
    }

    if (status !== "onboarding_required") {
        return (
            <SafeAreaView style={styles.screen}>
                <View style={styles.center}>
                    <Text style={styles.label}>No podemos continuar</Text>
                    <Text style={styles.description}>{error || "No se pudo verificar tu negocio."}</Text>
                    <Button onPress={refreshOnboarding}>Reintentar</Button>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.screen}>

            <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>

                <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

                    <View style={styles.header}>

                        <Text style={styles.title}>
                            Configura tu negocio
                        </Text>

                        <Text style={styles.description}>
                            Ingresa tu RUC para comenzar
                            a registrar tu negocio.
                        </Text>

                    </View>

                    {organizations.length > 1 && (
                        <View style={styles.field}>

                            <Text style={styles.label}>
                                Organización
                            </Text>

                            <Pressable
                                disabled={isBusy}
                                onPress={() =>
                                    openSheet("organization")
                                }
                                style={styles.select}
                                accessibilityRole="button"
                            >

                                <Building2
                                    size={tokens.iconSize.lg}
                                    color={tokens.colors.icon}
                                />

                                <Text style={styles.selectText}>
                                    {selectedOrganization?.label ||
                                        "Seleccionar organización"}
                                </Text>

                                <ChevronDown
                                    size={tokens.iconSize.lg}
                                    color={tokens.colors.icon}
                                />

                            </Pressable>

                        </View>
                    )}

                    {/* RUC */}

                    <View style={styles.field}>

                        <Text style={styles.label}>
                            RUC
                        </Text>

                        <View style={styles.rucRow}>

                            <View style={styles.rucInput}>

                                <Input
                                    placeholder="Número de RUC"
                                    keyboardType="number-pad"
                                    maxLength={11}
                                    value={form.taxId}
                                    onChangeText={handleRucChange}
                                    editable={!isBusy}
                                    disabled={isBusy}
                                    leftIcon={<FileText />}
                                />

                            </View>

                            <Button
                                variant="primary"
                                disabled={
                                    !isValidRuc(form.taxId) ||
                                    isBusy ||
                                    isRucVerified
                                }
                                onPress={handleValidateRuc}
                            >
                                {isValidating
                                    ? "Validando..."
                                    : isRucVerified
                                        ? "Validado"
                                        : "Validar"}
                            </Button>

                        </View>

                        {!isRucVerified && (
                            <Text style={styles.helper}>
                                Ingresa 11 dígitos. Debe comenzar
                                con 10 o 20.
                            </Text>
                        )}

                    </View>

                    {/* Información obtenida */}

                    {isRucVerified && (
                        <View style={styles.verifiedCard}>

                            <View style={styles.verifiedHeader}>

                                <CircleCheck
                                    size={tokens.iconSize.lg}
                                    color={tokens.colors.primary}
                                />

                                <Text style={styles.verifiedTitle}>
                                    RUC encontrado
                                </Text>

                            </View>

                            <Text style={styles.description}>
                                {form.taxId.startsWith("10")
                                    ? "Persona natural"
                                    : "Persona jurídica"}
                            </Text>

                            <View style={styles.taxStatusRow}>

                                {!!rucData.estado && (
                                    <View style={styles.taxStatus}>
                                        <Text style={styles.helper}>
                                            Estado
                                        </Text>

                                        <Text style={styles.label}>
                                            {rucData.estado}
                                        </Text>
                                    </View>
                                )}

                                {!!rucData.condicion && (
                                    <View style={styles.taxStatus}>
                                        <Text style={styles.helper}>
                                            Condición
                                        </Text>

                                        <Text style={styles.label}>
                                            {rucData.condicion}
                                        </Text>
                                    </View>
                                )}

                            </View>

                            {!!rucData.direccion && (
                                <Text style={styles.description}>
                                    {rucData.direccion}
                                </Text>
                            )}

                        </View>
                    )}

                    {/* Razón social */}

                    <View style={styles.field}>

                        <Text style={styles.label}>
                            Razón social
                        </Text>

                        <Input
                            placeholder="Se completará automáticamente"
                            value={form.legalName}
                            editable={false}
                            disabled
                            leftIcon={<Building2 />}
                        />

                    </View>

                    {/* Nombre comercial */}

                    <View style={styles.field}>

                        <Text style={styles.label}>
                            Nombre comercial
                        </Text>

                        <Input
                            placeholder="Nombre de tu negocio"
                            value={form.businessName}
                            onChangeText={value =>
                                updateField("businessName", value)
                            }
                            maxLength={120}
                            editable={isRucVerified && !isBusy}
                            disabled={!isRucVerified || isBusy}
                            leftIcon={<Store />}
                        />

                    </View>

                    {/* Tipo de negocio */}

                    <View style={styles.field}>

                        <Text style={styles.label}>
                            Tipo de negocio
                        </Text>

                        <Pressable
                            disabled={!isRucVerified || isBusy}
                            onPress={() => openSheet("businessType")}
                            accessibilityRole="button"
                            accessibilityLabel="Seleccionar tipo de negocio"
                            accessibilityState={{
                                disabled: !isRucVerified || isBusy
                            }}
                            style={({ pressed }) => [
                                styles.select,
                                (!isRucVerified || isBusy) &&
                                    styles.disabled,
                                pressed && styles.pressed
                            ]}
                        >

                            <LayoutGrid
                                size={tokens.iconSize.lg}
                                color={tokens.colors.icon}
                            />

                            <Text
                                style={[
                                    styles.selectText,
                                    !selectedBusinessType &&
                                        styles.placeholder
                                ]}
                            >
                                {selectedBusinessType?.label ||
                                    "Seleccionar tipo de negocio"}
                            </Text>

                            <ChevronDown
                                size={tokens.iconSize.lg}
                                color={tokens.colors.icon}
                            />

                        </Pressable>

                    </View>

                </ScrollView>

                <View style={styles.footer}>

                    <Button
                        variant="primary"
                        size="lg"
                        disabled={!canSubmit}
                        onPress={handleSubmit}
                    >
                        {isCompleting
                            ? "Registrando negocio..."
                            : "Continuar"}
                    </Button>

                </View>

            </KeyboardAvoidingView>

            {/* Selector de tipo de negocio */}

            <BottomSheetSelect
                visible={activeSheet === "businessType"}
                onClose={() => setActiveSheet(null)}
                title="Tipo de negocio"
                description="Selecciona la actividad principal de tu negocio."
                options={BUSINESS_TYPES}
                value={form.businessType}
                onChange={value => {
                    updateField("businessType", value);
                }}
                searchable={true}
                searchPlaceholder="Buscar tipo de negocio..."
                multiple={false}
                confirm={false}
            />

            {/* Selector de organización */}

            <BottomSheetSelect
                visible={activeSheet === "organization"}
                onClose={() => setActiveSheet(null)}
                title="Organizaciones"
                description="Selecciona la organización de tu negocio."
                options={organizationOptions}
                value={organizationId}
                onChange={setOrganizationId}
                multiple={false}
                confirm={false}
            />

        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: tokens.colors.surface
    },

    container: {
        flex: 1
    },

    content: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[5]
    },

    header: {
        gap: tokens.spacing[2],
        paddingBottom: tokens.spacing[3]
    },

    title: {
        fontFamily: tokens.font.semibold,
        fontSize: tokens.fontSize["2xl"],
        color: tokens.colors.text
    },

    description: {
        fontFamily: tokens.font.regular,
        fontSize: tokens.fontSize.md,
        color: tokens.colors.textSecondary
    },

    field: {
        gap: tokens.spacing[2]
    },

    label: {
        fontFamily: tokens.font.medium,
        fontSize: tokens.fontSize.md,
        color: tokens.colors.text
    },

    helper: {
        fontFamily: tokens.font.regular,
        fontSize: tokens.fontSize.sm,
        color: tokens.colors.textMuted
    },

    rucRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[2]
    },

    rucInput: {
        flex: 1
    },

    verifiedCard: {
        padding: tokens.spacing[3],
        gap: tokens.spacing[2],
        borderRadius: tokens.radius.lg,
        backgroundColor: tokens.colors.surfaceSecondary
    },

    verifiedHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[2]
    },

    verifiedTitle: {
        fontFamily: tokens.font.semibold,
        fontSize: tokens.fontSize.md,
        color: tokens.colors.primary
    },

    taxStatusRow: {
        flexDirection: "row",
        gap: tokens.spacing[3]
    },

    taxStatus: {
        flex: 1,
        gap: tokens.spacing[1]
    },

    select: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: tokens.size.touch,
        paddingHorizontal: tokens.spacing[3],
        paddingVertical: tokens.spacing[3],
        gap: tokens.spacing[2],
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.colors.surface
    },

    selectText: {
        flex: 1,
        fontFamily: tokens.font.regular,
        fontSize: tokens.fontSize.md,
        color: tokens.colors.text
    },

    placeholder: {
        color: tokens.colors.textMuted
    },

    disabled: {
        opacity: tokens.opacity.disabled
    },

    pressed: {
        opacity: tokens.opacity.pressed
    },

    footer: {
        padding: tokens.spacing[4],
        borderTopWidth: tokens.borderWidth.thin,
        borderTopColor: tokens.colors.border,
        backgroundColor: tokens.colors.surface
    },

    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: tokens.spacing[4],
        gap: tokens.spacing[3]
    }
});