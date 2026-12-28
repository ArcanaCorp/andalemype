import { useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

import {
    Camera,
    Check,
    ChevronDown,
    CircleAlert,
    Lock,
    Pencil,
    RefreshCw,
    ShieldCheck,
    Store,
    Trash2,
    X,
} from "lucide-react-native";

import BottomSheetSelect from "../../../components/ui/BottomSheetSelect";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import { useToast } from "../../../components/ui/Toast";

import { useBusiness } from "../../../features/business/hooks/useBusiness";
import { businessTypes } from "../../../lib/businessType";
import { tokens } from "../../../theme/tokens";

import {
    isValidRuc,
    pickBusinessLogo,
    removeBusinessLogo,
    updateBusinessInformation,
    updateBusinessLocation,
    updateBusinessLogo,
    updateBusinessRuc,
    updateBusinessSettings,
    validateBusinessRuc,
} from "../../../features/business/services/business-edit.service";

const businessTypeOptions = Object.entries(businessTypes).map(
  ([value, label]) => ({
    value,
    label,
  }),
);

const fields = {
  display_name: {
    label: "Nombre comercial",
    entity: "business",
  },
  tax_id: {
    label: "RUC",
    entity: "tax",
    keyboardType: "number-pad",
    maxLength: 11,
  },
  business_type: {
    label: "Tipo de negocio",
    entity: "business",
    type: "select",
  },
  email: {
    label: "Correo electrónico",
    entity: "settings",
    keyboardType: "email-address",
  },
  phone: {
    label: "Teléfono",
    entity: "settings",
    keyboardType: "phone-pad",
  },
  whatsapp: {
    label: "WhatsApp",
    entity: "settings",
    keyboardType: "phone-pad",
  },
  address: {
    label: "Dirección",
    entity: "settings",
  },
  website: {
    label: "Sitio web",
    entity: "settings",
    keyboardType: "default",
    placeholder: "https://minegocio.com",
    autoCorrect: false,
    autoComplete: "off",
  },
  country_code: {
    label: "País",
    entity: "location",
    maxLength: 2,
    placeholder: "PE",
  },
  timezone: {
    label: "Zona horaria",
    entity: "location",
    placeholder: "America/Lima",
  },
  receipt_footer: {
    label: "Mensaje de agradecimiento",
    entity: "settings",
  },
};

// SECCIÓN

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text size="lg" weight="semibold">
        {title}
      </Text>

      <View style={styles.card}>{children}</View>
    </View>
  );
}

// CAMPO DE SOLO LECTURA

function ReadOnlyDetail({ label, value, description }) {
  return (
    <View style={styles.detail}>
      <View style={styles.detailHeader}>
        <View style={styles.detailContent}>
          <Text size="sm" color="textSecondary">
            {label}
          </Text>

          <Text weight="medium">{value || "Sin registrar"}</Text>
        </View>

        <Lock size={tokens.iconSize.sm} color={tokens.colors.gray} />
      </View>

      {description ? (
        <Text size="xs" color="textSecondary">
          {description}
        </Text>
      ) : null}
    </View>
  );
}

// DIVISOR

function Divider() {
  return <View style={styles.divider} />;
}

export default function Business() {
  const toast = useToast();

  const {
    business,
    settings,
    businessId,
    isLoading,
    isRefreshing,
    error,
    refreshBusiness,
  } = useBusiness();

  const id = businessId || business?.id;

  const [failedLogo, setFailedLogo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [value, setValue] = useState("");
  const [verifiedRuc, setVerifiedRuc] = useState(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isUpdatingLogo, setIsUpdatingLogo] = useState(false);
  const [businessTypeVisible, setBusinessTypeVisible] = useState(false);

  const operationRef = useRef(false);

  const busy = isSaving || isValidating || isUpdatingLogo;

  const showLogo = Boolean(
    business?.logoUrl && failedLogo !== business.logoUrl,
  );

  // OBTENER VALOR DEL CAMPO

  const getFieldValue = (field) => {
    const configuration = fields[field];

    if (configuration.entity === "settings") {
      return settings?.[field] ?? "";
    }

    return business?.[field] ?? "";
  };

  const getDisplayValue = (field) => {
    const currentValue = getFieldValue(field);

    if (field === "business_type") {
      return businessTypes[currentValue] || currentValue;
    }

    if (field === "country_code") {
      return currentValue === "PE" ? "Perú" : currentValue;
    }

    if (field === "receipt_footer") {
      return currentValue || "Gracias por su compra";
    }

    return currentValue;
  };

  // INICIAR EDICIÓN

  const handleEdit = (field) => {
    if (busy || operationRef.current || editing) return;

    setEditing({
      field,
      businessId: id,
      expectedUpdatedAt: business.updated_at,
      expectedVersion: settings?.version ?? 1,
    });

    setValue(String(getFieldValue(field)));
    setVerifiedRuc(null);

    if (field === "business_type") {
      setBusinessTypeVisible(true);
    }
  };

  // CANCELAR EDICIÓN

  const handleCancel = () => {
    if (busy || operationRef.current) return;

    setEditing(null);
    setValue("");
    setVerifiedRuc(null);
    setBusinessTypeVisible(false);
  };

  // CAMBIO DE VALOR

  const handleChange = (text) => {
    if (editing?.field === "tax_id") {
      setValue(text.replace(/\D/g, "").slice(0, 11));

      // Si cambia el número, debe validarse nuevamente.
      setVerifiedRuc(null);

      return;
    }

    if (editing?.field === "country_code") {
      setValue(
        text
          .toUpperCase()
          .replace(/[^A-Z]/g, "")
          .slice(0, 2),
      );

      return;
    }

    setValue(text);
  };

  // VALIDAR RUC

  const handleValidateRuc = async () => {
    if (operationRef.current || !editing) return;

    if (!isValidRuc(value)) {
      toast.warning("Ingresa un RUC de 11 dígitos que comience con 10 o 20.");
      return;
    }

    operationRef.current = true;
    setIsValidating(true);
    setVerifiedRuc(null);

    try {
      const result = await validateBusinessRuc(editing.businessId, value);

      if (!result?.legal_name || result.tax_id !== value) {
        throw new Error("No se pudo validar el RUC.");
      }

      setVerifiedRuc(result);

      toast.success("RUC validado correctamente.");
    } catch (error) {
      toast.warning(error.message);
    } finally {
      setIsValidating(false);
      operationRef.current = false;
    }
  };

  // VALIDAR CAMPOS GENERALES

  const validateField = (field, text) => {
    if (field === "display_name") {
      if (!text || text.length > 200) {
        throw new Error("Ingresa un nombre comercial válido.");
      }
    }

    if (field === "email" && text) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
        throw new Error("Ingresa un correo electrónico válido.");
      }
    }

    if (field === "website" && text) {
      if (!/^https?:\/\/[^\s]+\.[^\s]+$/i.test(text)) {
        throw new Error(
          "Ingresa una dirección web válida, incluyendo https://.",
        );
      }
    }

    if (
      field === "business_type" &&
      !businessTypeOptions.some((option) => option.value === text)
    ) {
      throw new Error("Selecciona un tipo de negocio.");
    }

    if (field === "country_code" && !/^[A-Z]{2}$/.test(text)) {
      throw new Error("Ingresa un código de país válido.");
    }

    if (field === "timezone" && !text) {
      throw new Error("Ingresa una zona horaria válida.");
    }
  };

  // GUARDAR CAMPO

  const handleSave = async () => {
    if (!editing || operationRef.current) return;

    const field = editing.field;
    const configuration = fields[field];
    const normalizedValue = value.trim();

    operationRef.current = true;
    setIsSaving(true);

    try {
      validateField(field, normalizedValue);

      switch (configuration.entity) {
        case "business":
          await updateBusinessInformation(
            editing.businessId,
            editing.expectedUpdatedAt,
            {
              [field]: normalizedValue,
            },
          );
          break;

        case "settings":
          await updateBusinessSettings(
            editing.businessId,
            editing.expectedVersion,
            {
              [field]: normalizedValue || null,
            },
          );
          break;

        case "location":
          await updateBusinessLocation(
            editing.businessId,
            editing.expectedUpdatedAt,
            {
              [field]: normalizedValue,
            },
          );
          break;

        case "tax":
          if (!verifiedRuc || verifiedRuc.tax_id !== normalizedValue) {
            throw new Error("Debes validar el RUC antes de guardar.");
          }

          await updateBusinessRuc(
            editing.businessId,
            editing.expectedUpdatedAt,
            normalizedValue,
          );
          break;

        default:
          throw new Error("Campo no disponible.");
      }

      setEditing(null);
      setValue("");
      setVerifiedRuc(null);
      setBusinessTypeVisible(false);

      toast.success("Información actualizada correctamente.");

      try {
        await refreshBusiness();
      } catch {
        toast.warning(
          "Los cambios se guardaron. Actualiza la pantalla para verlos.",
        );
      }
    } catch (error) {
      toast.warning(error.message);
    } finally {
      setIsSaving(false);
      operationRef.current = false;
    }
  };

  // CAMBIAR LOGO

  const handleChangeLogo = async () => {
    if (operationRef.current || editing || !id) return;

    operationRef.current = true;
    setIsUpdatingLogo(true);

    const expectedVersion = settings?.version ?? 1;

    try {
      const image = await pickBusinessLogo();

      if (!image) return;

      await updateBusinessLogo(id, expectedVersion, image);

      setFailedLogo(null);

      toast.success("Logo actualizado correctamente.");

      await refreshBusiness();
    } catch (error) {
      toast.warning(error.message);
    } finally {
      setIsUpdatingLogo(false);
      operationRef.current = false;
    }
  };

  // ELIMINAR LOGO

  const handleRemoveLogo = () => {
    if (operationRef.current || editing || !id) return;

    Alert.alert("Eliminar logo", "¿Deseas quitar el logo de tu negocio?", [
      {
        text: "Cancelar",
        style: "cancel",
      },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          if (operationRef.current) return;

          operationRef.current = true;
          setIsUpdatingLogo(true);

          try {
            await removeBusinessLogo(id, settings?.version ?? 1);

            setFailedLogo(null);

            toast.success("Logo eliminado.");

            await refreshBusiness();
          } catch (error) {
            toast.warning(error.message);
          } finally {
            setIsUpdatingLogo(false);
            operationRef.current = false;
          }
        },
      },
    ]);
  };

  // RENDERIZAR CAMPO EDITABLE

  const renderField = (field) => {
    const configuration = fields[field];
    const isEditing = editing?.field === field;

    const isRuc = field === "tax_id";
    const isSelect = configuration.type === "select";

    return (
      <View style={styles.detail}>
        <View style={styles.detailHeader}>
          <View style={styles.detailContent}>
            <Text size="sm" color="textSecondary">
              {configuration.label}
            </Text>

            {!isEditing && (
              <Text weight="medium">
                {getDisplayValue(field) || "Sin registrar"}
              </Text>
            )}
          </View>

          {!isEditing && (
            <Button
              variant="ghostSecondary"
              size="sm"
              icon={Pencil}
              iconOnly
              disabled={busy || Boolean(editing)}
              accessibilityLabel={`Editar ${configuration.label}`}
              onPress={() => handleEdit(field)}
            />
          )}
        </View>

        {isEditing && (
          <View style={styles.editor}>
            {isSelect ? (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                style={styles.select}
                onPress={() => setBusinessTypeVisible(true)}
              >
                <Text style={styles.selectText}>
                  {businessTypes[value] || "Seleccionar tipo de negocio"}
                </Text>

                <ChevronDown
                  size={tokens.iconSize.md}
                  color={tokens.colors.gray}
                />
              </Pressable>
            ) : (
              <Input
                value={value}
                onChangeText={handleChange}
                placeholder={configuration.placeholder || configuration.label}
                keyboardType={configuration.keyboardType || "default"}
                maxLength={configuration.maxLength || 500}
                autoCapitalize="none"
                autoCorrect={configuration.autoCorrect ?? false}
                autoComplete={configuration.autoComplete ?? "off"}
                importantForAutofill={field === "website" ? "no" : "auto"}
                editable={!busy}
                disabled={busy}
              />
            )}

            {/* VALIDACIÓN ESPECIAL PARA RUC */}

            {isRuc && (
              <>
                <Button
                  variant="outline"
                  fullWidth
                  icon={ShieldCheck}
                  loading={isValidating}
                  disabled={busy || !isValidRuc(value)}
                  onPress={handleValidateRuc}
                >
                  Validar RUC
                </Button>

                {verifiedRuc && (
                  <View style={styles.verification}>
                    <ShieldCheck
                      size={tokens.iconSize.lg}
                      color={tokens.colors.primary}
                    />

                    <View style={styles.verificationContent}>
                      <Text size="sm" weight="semibold">
                        RUC verificado
                      </Text>

                      <Text weight="medium">{verifiedRuc.legal_name}</Text>

                      {verifiedRuc.status ? (
                        <Text size="xs" color="textSecondary">
                          Estado: {verifiedRuc.status}
                        </Text>
                      ) : null}

                      {verifiedRuc.condition ? (
                        <Text size="xs" color="textSecondary">
                          Condición: {verifiedRuc.condition}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                )}

                <Text size="xs" color="textSecondary">
                  Al guardar el RUC se actualizará automáticamente la razón
                  social.
                </Text>
              </>
            )}

            {/* ACCIONES */}

            <View style={styles.editActions}>
              <View style={styles.action}>
                <Button
                  variant="outline"
                  size="sm"
                  icon={X}
                  fullWidth
                  disabled={busy}
                  onPress={handleCancel}
                >
                  Cancelar
                </Button>
              </View>

              <View style={styles.action}>
                <Button
                  size="sm"
                  icon={Check}
                  fullWidth
                  loading={isSaving}
                  disabled={busy || (isRuc && verifiedRuc?.tax_id !== value)}
                  onPress={handleSave}
                >
                  Guardar
                </Button>
              </View>
            </View>
          </View>
        )}
      </View>
    );
  };

  // PANTALLA DE CARGA

  if (isLoading && !business) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={tokens.colors.primary} />

          <Text color="textSecondary">Cargando datos del negocio...</Text>
        </View>
      </Screen>
    );
  }

  // PANTALLA DE ERROR

  if (!business) {
    return (
      <Screen>
        <View style={styles.center}>
          <CircleAlert size={tokens.iconSize.xl} color={tokens.colors.gray} />

          <Text weight="semibold">No pudimos cargar el negocio</Text>

          <Text color="textSecondary" style={styles.centerText}>
            {error || "No encontramos un negocio asociado a tu cuenta."}
          </Text>

          <Button variant="outline" icon={RefreshCw} onPress={refreshBusiness}>
            Reintentar
          </Button>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              if (!busy && !editing) {
                refreshBusiness();
              }
            }}
            colors={[tokens.colors.primary]}
            tintColor={tokens.colors.primary}
            enabled={!busy && !editing}
          />
        }
      >
        {/* ENCABEZADO */}

        <View style={styles.heading}>
          <Text size="3xl" weight="bold">
            Datos del negocio
          </Text>

          <Text color="textSecondary">
            Administra la información comercial de tu negocio.
          </Text>
        </View>

        {/* PERFIL DEL NEGOCIO */}

        <View style={styles.profile}>
          <View style={styles.avatarContainer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cambiar logo del negocio"
              disabled={busy || Boolean(editing)}
              style={styles.avatar}
              onPress={handleChangeLogo}
            >
              {isUpdatingLogo ? (
                <ActivityIndicator color={tokens.colors.primary} />
              ) : showLogo ? (
                <Image
                  source={{
                    uri: business.logoUrl,
                  }}
                  style={styles.logo}
                  resizeMode="cover"
                  onError={() => setFailedLogo(business.logoUrl)}
                />
              ) : (
                <Store size={tokens.iconSize.xl} color={tokens.colors.gray} />
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Seleccionar imagen"
              disabled={busy || Boolean(editing)}
              style={styles.cameraButton}
              onPress={handleChangeLogo}
            >
              <Camera size={tokens.iconSize.sm} color={tokens.colors.white} />
            </Pressable>
          </View>

          <View style={styles.profileContent}>
            <Text size="xl" weight="bold">
              {business.display_name}
            </Text>

            <Text color="textSecondary">
              {businessTypes[business.business_type] || business.business_type}
            </Text>
          </View>

          {settings?.logo_path && (
            <Button
              variant="link"
              size="sm"
              icon={Trash2}
              disabled={busy || Boolean(editing)}
              onPress={handleRemoveLogo}
            >
              Eliminar logo
            </Button>
          )}
        </View>

        {/* INFORMACIÓN COMERCIAL */}

        <Section title="Información comercial">
          {renderField("display_name")}

          <Divider />

          {renderField("tax_id")}

          <Divider />

          <ReadOnlyDetail
            label="Razón social"
            value={business.legal_name}
            description="Este dato solo se actualiza mediante la validación del RUC."
          />

          <Divider />

          {renderField("business_type")}
        </Section>

        {/* DATOS DE CONTACTO */}

        <Section title="Datos de contacto">
          {renderField("email")}

          <Divider />

          {renderField("phone")}

          <Divider />

          {renderField("whatsapp")}

          <Divider />

          {renderField("address")}

          <Divider />

          {renderField("website")}
        </Section>

        {/* UBICACIÓN */}

        <Section title="Ubicación">
          {business.tax_id ? (
            <ReadOnlyDetail
              label="País"
              value={
                business.country_code === "PE" ? "Perú" : business.country_code
              }
              description="País asociado a tu identificación fiscal."
            />
          ) : (
            renderField("country_code")
          )}

          <Divider />

          {renderField("timezone")}
        </Section>

        {/* NOTAS DE VENTA */}

        <Section title="Notas de venta">
          {renderField("receipt_footer")}

          <Divider />

          <Text size="sm" color="textSecondary">
            La información comercial de tu negocio se incluirá en las notas de
            venta que emitas.
          </Text>
        </Section>
      </ScrollView>

      {/* SELECTOR DE TIPO DE NEGOCIO */}

      <BottomSheetSelect
        visible={businessTypeVisible}
        onClose={() => setBusinessTypeVisible(false)}
        title="Tipo de negocio"
        description="Selecciona la actividad principal de tu negocio."
        options={businessTypeOptions}
        value={
          editing?.field === "business_type" ? value : business.business_type
        }
        searchable
        onChange={(selected) => {
          setValue(selected);
          setBusinessTypeVisible(false);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: tokens.spacing[4],
    paddingBottom: tokens.spacing[8],
    gap: tokens.spacing[6],
  },

  heading: {
    gap: tokens.spacing[2],
  },

  profile: {
    alignItems: "center",
    gap: tokens.spacing[3],
    paddingVertical: tokens.spacing[4],
  },

  avatarContainer: {
    position: "relative",
  },

  avatar: {
    width: tokens.spacing[20],
    height: tokens.spacing[20],
    borderRadius: tokens.radius.full,
    backgroundColor: tokens.colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  logo: {
    width: "100%",
    height: "100%",
  },

  cameraButton: {
    position: "absolute",
    right: 0,
    bottom: 0,
    padding: tokens.spacing[2],
    borderRadius: tokens.radius.full,
    backgroundColor: tokens.colors.primary,
    borderWidth: tokens.borderWidth.thin,
    borderColor: tokens.colors.white,
  },

  profileContent: {
    alignItems: "center",
    gap: tokens.spacing[1],
  },

  section: {
    gap: tokens.spacing[3],
  },

  card: {
    padding: tokens.spacing[4],
    gap: tokens.spacing[3],
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.colors.surface,
  },

  detail: {
    gap: tokens.spacing[2],
  },

  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: tokens.spacing[3],
  },

  detailContent: {
    flex: 1,
    gap: tokens.spacing[1],
  },

  divider: {
    height: tokens.borderWidth.hairline,
    backgroundColor: tokens.colors.border,
  },

  editor: {
    gap: tokens.spacing[3],
  },

  editActions: {
    flexDirection: "row",
    gap: tokens.spacing[2],
    alignItems: "center",
  },

  action: {
    flex: 1,
  },

  select: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: tokens.spacing[3],
    padding: tokens.spacing[3],
    borderWidth: tokens.borderWidth.thin,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.colors.surface,
  },

  selectText: {
    flex: 1,
  },

  verification: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: tokens.spacing[3],
    padding: tokens.spacing[3],
    backgroundColor: tokens.colors.surfaceSecondary,
    borderRadius: tokens.radius.md,
  },

  verificationContent: {
    flex: 1,
    gap: tokens.spacing[1],
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: tokens.spacing[6],
    gap: tokens.spacing[3],
  },

  centerText: {
    textAlign: "center",
  },
});
