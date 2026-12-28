import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Keyboard,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Switch,
    View,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
    ArrowLeft,
    Banknote,
    Building2,
    Check,
    ChevronDown,
    CircleAlert,
    CreditCard,
    ImagePlus,
    Pencil,
    Plus,
    QrCode,
    RefreshCw,
    Smartphone,
    Trash2,
    WalletCards,
} from "lucide-react-native";

import * as Crypto from "expo-crypto";

import BottomSheet from "../../../components/ui/BottomSheet";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import { useToast } from "../../../components/ui/Toast";

import { tokens } from "../../../theme/tokens";

import { usePaymentMethods } from "../../../features/payments/hooks/usePaymentMethods";

import {
    getPaymentQrUrl,
    getPaymentTypeLabel,
    normalizePaymentMethod,
    paymentTypes,
    pickPaymentQr,
    uploadPaymentQr,
} from "../../../features/payments/services/payment-methods.service";

const paymentIcons = {
  cash: Banknote,
  yape: Smartphone,
  plin: Smartphone,
  card: CreditCard,
  bank_transfer: Building2,
  other: WalletCards,
};

const createEmptyForm = () => ({
  kind: "cash",
  name: "Efectivo",
  holder_name: "",
  account_number: "",
  phone: "",
  bank_name: "",
  instructions: "",
  qr_path: null,
  is_active: true,
  sort_order: 0,
});

// CAMPO DE FORMULARIO

function Field({ label, children }) {
  return (
    <View style={styles.field}>
      <Text size="sm" weight="medium">
        {label}
      </Text>

      {children}
    </View>
  );
}

// TARJETA DE MÉTODO DE PAGO

function PaymentMethodCard({ method, disabled, onEdit, onDelete, onToggle }) {
  const Icon = paymentIcons[method.kind] || WalletCards;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.iconContainer}>
          <Icon size={tokens.iconSize.lg} color={tokens.colors.primary} />
        </View>

        <View style={styles.cardContent}>
          <Text weight="semibold" size="lg">
            {method.name}
          </Text>

          <Text size="xs" color="textSecondary">
            {getPaymentTypeLabel(method.kind)}
          </Text>
        </View>

        <Switch
          value={method.is_active}
          onValueChange={onToggle}
          disabled={disabled}
          trackColor={{
            false: tokens.colors.border,
            true: tokens.colors.primary,
          }}
          thumbColor={tokens.colors.white}
          accessibilityLabel={`Activar ${method.name}`}
        />
      </View>

      {(method.holder_name ||
        method.phone ||
        method.bank_name ||
        method.account_number ||
        method.qr_path) && (
        <View style={styles.methodDetails}>
          {method.holder_name ? (
            <Text size="sm" color="textSecondary">
              Titular: {method.holder_name}
            </Text>
          ) : null}

          {method.phone ? (
            <Text size="sm" color="textSecondary">
              Teléfono: {method.phone}
            </Text>
          ) : null}

          {method.bank_name ? (
            <Text size="sm" color="textSecondary">
              Banco: {method.bank_name}
            </Text>
          ) : null}

          {method.account_number ? (
            <Text size="sm" color="textSecondary">
              Cuenta: •••• {method.account_number.slice(-4)}
            </Text>
          ) : null}

          {method.qr_path && (
            <View style={styles.qrIndicator}>
              <QrCode size={tokens.iconSize.sm} color={tokens.colors.gray} />

              <Text size="xs" color="textSecondary">
                Código QR configurado
              </Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.divider} />

      <View style={styles.cardFooter}>
        <Text size="xs" color={method.is_active ? "text" : "textSecondary"}>
          {method.is_active ? "Activo" : "Inactivo"}
        </Text>

        <View style={styles.cardActions}>
          <Button
            variant="ghostSecondary"
            size="sm"
            icon={Pencil}
            iconOnly
            disabled={disabled}
            accessibilityLabel={`Editar ${method.name}`}
            onPress={onEdit}
          />

          <Button
            variant="ghostSecondary"
            size="sm"
            icon={Trash2}
            iconOnly
            disabled={disabled}
            accessibilityLabel={`Eliminar ${method.name}`}
            onPress={onDelete}
          />
        </View>
      </View>
    </View>
  );
}

export default function Payments() {
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const {
    businessId,
    methods,
    activeMethods,
    isLoading,
    isRefreshing,
    isSaving,
    error,
    refresh,
    save,
    toggle,
    remove,
  } = usePaymentMethods();

  const operationRef = useRef(false);
  const mutationAttemptRef = useRef(null);

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(createEmptyForm);

  const [editorVisible, setEditorVisible] = useState(false);
  const [typeVisible, setTypeVisible] = useState(false);

  const [selectedQr, setSelectedQr] = useState(null);
  const [qrUrl, setQrUrl] = useState(null);
  const [qrError, setQrError] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrReload, setQrReload] = useState(0);

  const [isPicking, setIsPicking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const busy = isSaving || isPicking || isSubmitting;

  const isWallet = ["yape", "plin"].includes(form.kind);
  const isTransfer = form.kind === "bank_transfer";
  const isOther = form.kind === "other";

  const acceptsQr = isWallet || isTransfer || isOther;

  const currentQr = selectedQr?.uri || qrUrl;

  // OBTENER QR REGISTRADO

  useEffect(() => {
    let cancelled = false;

    setQrUrl(null);
    setQrError(false);

    if (
      !editorVisible ||
      !businessId ||
      !form.qr_path ||
      selectedQr ||
      !acceptsQr
    ) {
      setQrLoading(false);
      return;
    }

    setQrLoading(true);

    getPaymentQrUrl(businessId, form.qr_path)
      .then((url) => {
        if (!cancelled) {
          setQrUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setQrLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    businessId,
    editorVisible,
    form.qr_path,
    selectedQr,
    acceptsQr,
    qrReload,
  ]);

  // MODIFICAR CAMPO

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // NUEVO MÉTODO

  const handleNew = () => {
    if (busy || operationRef.current || !businessId) return;

    mutationAttemptRef.current = null;

    setEditing({
      id: Crypto.randomUUID(),
      version: 0,
      businessId,
    });

    setForm(createEmptyForm());
    setSelectedQr(null);
    setQrUrl(null);
    setQrError(false);
    setTypeVisible(false);
    setEditorVisible(true);
  };

  // EDITAR MÉTODO

  const handleEdit = (method) => {
    if (busy || operationRef.current) return;

    mutationAttemptRef.current = null;

    setEditing({
      id: method.id,
      version: method.version,
      businessId,
    });

    setForm({
      kind: method.kind,
      name: method.name,
      holder_name: method.holder_name || "",
      account_number: method.account_number || "",
      phone: method.phone || "",
      bank_name: method.bank_name || "",
      instructions: method.instructions || "",
      qr_path: method.qr_path || null,
      is_active: method.is_active,
      sort_order: method.sort_order ?? 0,
    });

    setSelectedQr(null);
    setQrUrl(null);
    setQrError(false);
    setTypeVisible(false);
    setEditorVisible(true);
  };

  // CERRAR FORMULARIO

  const resetEditor = () => {
    Keyboard.dismiss();

    setEditorVisible(false);
    setTypeVisible(false);

    mutationAttemptRef.current = null;
  };

  const handleCancel = () => {
    if (busy || operationRef.current) return;

    if (typeVisible) {
      setTypeVisible(false);
      return;
    }

    resetEditor();
  };

  // SELECCIONAR TIPO DE PAGO

  const handleChangeType = (kind) => {
    setForm((previous) => ({
      ...previous,
      kind,
      name:
        editing?.version === 0 &&
        (!previous.name || previous.name === getPaymentTypeLabel(previous.kind))
          ? getPaymentTypeLabel(kind)
          : previous.name,
    }));

    setTypeVisible(false);
  };

  // SELECCIONAR IMAGEN

  const handlePickQr = async () => {
    if (operationRef.current || busy) return;

    Keyboard.dismiss();

    operationRef.current = true;
    setIsPicking(true);

    try {
      const image = await pickPaymentQr();

      if (image) {
        setSelectedQr(image);
        setQrError(false);
      }
    } catch (error) {
      toast.warning(error.message);
    } finally {
      operationRef.current = false;
      setIsPicking(false);
    }
  };

  // QUITAR QR

  const handleRemoveQr = () => {
    if (busy) return;

    setSelectedQr(null);
    setQrUrl(null);
    setQrError(false);

    updateField("qr_path", null);
  };

  // GUARDAR

  const handleSave = async () => {
    if (!editing || operationRef.current || busy) return;

    if (editing.businessId !== businessId) {
      toast.warning("El negocio seleccionado cambió.");
      resetEditor();
      return;
    }

    Keyboard.dismiss();

    operationRef.current = true;
    setIsSubmitting(true);

    try {
      let data = normalizePaymentMethod(form);

      const duplicated = methods.some(
        (method) =>
          method.id !== editing.id &&
          method.name.trim().toLowerCase() === data.name.toLowerCase(),
      );

      if (duplicated) {
        throw new Error("Ya existe un método de pago con ese nombre.");
      }

      if (selectedQr && acceptsQr) {
        const path = await uploadPaymentQr(businessId, selectedQr);

        data = {
          ...data,
          qr_path: path,
        };
      }

      const signature = JSON.stringify({
        id: editing.id,
        version: editing.version,
        data,
      });

      if (mutationAttemptRef.current?.signature !== signature) {
        mutationAttemptRef.current = {
          signature,
          id: Crypto.randomUUID(),
        };
      }

      await save(data, editing, mutationAttemptRef.current.id);

      toast.success(
        editing.version > 0
          ? "Método de pago actualizado."
          : "Método de pago registrado.",
      );

      resetEditor();
    } catch (error) {
      toast.warning(error.message);
    } finally {
      operationRef.current = false;
      setIsSubmitting(false);
    }
  };

  // ACTIVAR O DESACTIVAR

  const handleToggle = async (method) => {
    if (operationRef.current || busy) return;

    operationRef.current = true;

    try {
      await toggle(method);

      toast.success(
        method.is_active
          ? "Método de pago desactivado."
          : "Método de pago activado.",
      );
    } catch (error) {
      toast.warning(error.message);
    } finally {
      operationRef.current = false;
    }
  };

  // ELIMINAR

  const handleDelete = (method) => {
    if (operationRef.current || busy) return;

    Alert.alert(
      "Eliminar método de pago",
      `¿Deseas eliminar "${method.name}"?`,
      [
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

            try {
              await remove(method);

              toast.success("Método de pago eliminado.");
            } catch (error) {
              toast.warning(error.message);
            } finally {
              operationRef.current = false;
            }
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <View style={styles.screen}>
        <ScrollView
          style={styles.screen}
          contentContainerStyle={[
            styles.container,
            {
              paddingBottom:
                tokens.spacing[8] + tokens.size.touch + insets.bottom,
            },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={refresh}
              enabled={!busy && !editorVisible}
              colors={[tokens.colors.primary]}
              tintColor={tokens.colors.primary}
            />
          }
        >
          {/* ENCABEZADO */}

          <View style={styles.header}>
            <Text size="3xl" weight="bold">
              Métodos de pago
            </Text>

            <Text size="sm" color="textSecondary">
              Administra los medios de pago que aceptas en tu negocio.
            </Text>
          </View>

          {/* CARGANDO */}

          {isLoading && (
            <View style={styles.empty}>
              <ActivityIndicator color={tokens.colors.primary} />

              <Text color="textSecondary">Cargando métodos de pago...</Text>
            </View>
          )}

          {/* ERROR */}

          {!isLoading && error && (
            <View style={styles.empty}>
              <CircleAlert
                size={tokens.iconSize.xl}
                color={tokens.colors.gray}
              />

              <Text weight="semibold">No pudimos cargar los datos</Text>

              <Text color="textSecondary" style={styles.centerText}>
                {error}
              </Text>

              <Button variant="outline" icon={RefreshCw} onPress={refresh}>
                Reintentar
              </Button>
            </View>
          )}

          {/* LISTADO */}

          {!isLoading && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text size="lg" weight="semibold">
                  Tus métodos de pago
                </Text>

                <Text size="sm" color="textSecondary">
                  {activeMethods.length} activos
                </Text>
              </View>

              {!methods.length && !error ? (
                <View style={styles.empty}>
                  <View style={styles.emptyIcon}>
                    <WalletCards
                      size={tokens.iconSize.xl}
                      color={tokens.colors.gray}
                    />
                  </View>

                  <Text weight="semibold">No tienes métodos de pago</Text>

                  <Text
                    size="sm"
                    color="textSecondary"
                    style={styles.centerText}
                  >
                    Agrega los medios que aceptas para registrar tus ventas.
                  </Text>
                </View>
              ) : (
                methods.map((method) => (
                  <PaymentMethodCard
                    key={method.id}
                    method={method}
                    disabled={busy || editorVisible || isRefreshing}
                    onEdit={() => handleEdit(method)}
                    onToggle={() => handleToggle(method)}
                    onDelete={() => handleDelete(method)}
                  />
                ))
              )}
            </View>
          )}
        </ScrollView>

        {/* BOTÓN FLOTANTE */}

        <Button
          style={[
            styles.floating,
            {
              bottom: Math.max(insets.bottom, tokens.spacing[5]),
            },
          ]}
          size="lg"
          icon={Plus}
          iconOnly
          accessibilityLabel="Nuevo método de pago"
          disabled={
            busy || isLoading || isRefreshing || Boolean(error) || editorVisible
          }
          onPress={handleNew}
        />

        {/* BOTTOMSHEET */}

        <BottomSheet
          visible={editorVisible}
          onClose={handleCancel}
          dismissible={!busy}
          showClose={!busy}
          title={
            typeVisible
              ? "Tipo de método de pago"
              : editing?.version > 0
                ? "Editar método de pago"
                : "Nuevo método de pago"
          }
          description={
            typeVisible
              ? "Selecciona el medio que acepta tu negocio."
              : undefined
          }
          footer={
            typeVisible ? (
              <Button
                variant="outline"
                icon={ArrowLeft}
                fullWidth
                onPress={() => setTypeVisible(false)}
              >
                Volver
              </Button>
            ) : (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Button
                    variant="outline"
                    fullWidth
                    disabled={busy}
                    onPress={handleCancel}
                  >
                    Cancelar
                  </Button>
                </View>

                <View style={styles.flex}>
                  <Button
                    fullWidth
                    icon={Check}
                    loading={isSubmitting || isSaving}
                    disabled={busy || !form.name.trim()}
                    onPress={handleSave}
                  >
                    Guardar
                  </Button>
                </View>
              </View>
            )
          }
        >
          {typeVisible ? (
            /* SELECTOR DE TIPO DE PAGO */

            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.formContent}
              showsVerticalScrollIndicator={false}
            >
              {paymentTypes.map((type) => {
                const Icon = paymentIcons[type.value] || WalletCards;

                const selected = form.kind === type.value;

                return (
                  <Pressable
                    key={type.value}
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: selected,
                    }}
                    style={[
                      styles.typeOption,
                      selected && styles.typeOptionSelected,
                    ]}
                    onPress={() => handleChangeType(type.value)}
                  >
                    <View style={styles.iconContainer}>
                      <Icon
                        size={tokens.iconSize.md}
                        color={
                          selected ? tokens.colors.primary : tokens.colors.gray
                        }
                      />
                    </View>

                    <View style={styles.flex}>
                      <Text weight="medium">{type.label}</Text>
                    </View>

                    {selected && (
                      <Check
                        size={tokens.iconSize.md}
                        color={tokens.colors.primary}
                      />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            /* FORMULARIO */

            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.formContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* TIPO */}

              <Field label="Tipo de pago">
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  style={styles.select}
                  onPress={() => {
                    Keyboard.dismiss();
                    setTypeVisible(true);
                  }}
                >
                  <Text>{getPaymentTypeLabel(form.kind)}</Text>

                  <ChevronDown
                    size={tokens.iconSize.md}
                    color={tokens.colors.gray}
                  />
                </Pressable>
              </Field>

              {/* NOMBRE */}

              <Field label="Nombre">
                <Input
                  placeholder="Nombre del método de pago"
                  value={form.name}
                  maxLength={100}
                  disabled={busy}
                  editable={!busy}
                  onChangeText={(value) => updateField("name", value)}
                />
              </Field>

              {/* TITULAR */}

              {(isWallet || isTransfer || isOther) && (
                <Field label="Titular">
                  <Input
                    placeholder="Nombre del titular"
                    value={form.holder_name}
                    maxLength={200}
                    disabled={busy}
                    editable={!busy}
                    onChangeText={(value) => updateField("holder_name", value)}
                  />
                </Field>
              )}

              {/* TELÉFONO */}

              {(isWallet || isOther) && (
                <Field label="Número de celular">
                  <Input
                    placeholder="Número de celular"
                    keyboardType="phone-pad"
                    value={form.phone}
                    maxLength={40}
                    disabled={busy}
                    editable={!busy}
                    onChangeText={(value) => updateField("phone", value)}
                  />
                </Field>
              )}

              {/* DATOS BANCARIOS */}

              {(isTransfer || isOther) && (
                <>
                  <Field label="Banco">
                    <Input
                      placeholder="Nombre del banco"
                      value={form.bank_name}
                      maxLength={100}
                      disabled={busy}
                      editable={!busy}
                      onChangeText={(value) => updateField("bank_name", value)}
                    />
                  </Field>

                  <Field label="Número de cuenta o CCI">
                    <Input
                      placeholder="Número de cuenta"
                      keyboardType="numeric"
                      value={form.account_number}
                      maxLength={100}
                      disabled={busy}
                      editable={!busy}
                      onChangeText={(value) =>
                        updateField("account_number", value)
                      }
                    />
                  </Field>
                </>
              )}

              {/* CÓDIGO QR */}

              {acceptsQr && (
                <Field label="Código QR">
                  <Pressable
                    accessibilityRole="button"
                    style={styles.qrPicker}
                    disabled={busy}
                    onPress={handlePickQr}
                  >
                    {qrLoading ? (
                      <ActivityIndicator color={tokens.colors.primary} />
                    ) : currentQr && !qrError ? (
                      <Image
                        source={{
                          uri: currentQr,
                        }}
                        style={styles.qrImage}
                        resizeMode="contain"
                        onError={() => setQrError(true)}
                      />
                    ) : (
                      <>
                        <QrCode
                          size={tokens.iconSize.xl}
                          color={tokens.colors.gray}
                        />

                        <Text size="sm" weight="medium">
                          {qrError
                            ? "Imagen no disponible"
                            : "Cargar código QR"}
                        </Text>

                        <Text size="xs" color="textSecondary">
                          Selecciona una imagen de tu galería.
                        </Text>
                      </>
                    )}
                  </Pressable>

                  {qrError && form.qr_path && !selectedQr && (
                    <Button
                      variant="link"
                      size="sm"
                      icon={RefreshCw}
                      disabled={busy}
                      onPress={() => setQrReload((value) => value + 1)}
                    >
                      Recargar imagen
                    </Button>
                  )}

                  <View style={styles.row}>
                    <View style={styles.flex}>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={ImagePlus}
                        fullWidth
                        disabled={busy}
                        onPress={handlePickQr}
                      >
                        Seleccionar imagen
                      </Button>
                    </View>

                    {(selectedQr || form.qr_path) && (
                      <Button
                        variant="ghostSecondary"
                        size="sm"
                        icon={Trash2}
                        iconOnly
                        disabled={busy}
                        accessibilityLabel="Quitar código QR"
                        onPress={handleRemoveQr}
                      />
                    )}
                  </View>
                </Field>
              )}

              {/* INSTRUCCIONES */}

              <Field label="Instrucciones adicionales">
                <Input
                  placeholder="Información opcional para realizar el pago"
                  value={form.instructions}
                  maxLength={1000}
                  disabled={busy}
                  editable={!busy}
                  onChangeText={(value) => updateField("instructions", value)}
                />
              </Field>

              <View style={styles.divider} />

              {/* ESTADO */}

              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text weight="medium">Método activo</Text>

                  <Text size="xs" color="textSecondary">
                    Disponible al registrar ventas.
                  </Text>
                </View>

                <Switch
                  value={form.is_active}
                  disabled={busy}
                  onValueChange={(value) => updateField("is_active", value)}
                  trackColor={{
                    false: tokens.colors.border,
                    true: tokens.colors.primary,
                  }}
                  thumbColor={tokens.colors.white}
                />
              </View>
            </ScrollView>
          )}
        </BottomSheet>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },

  container: {
    gap: tokens.spacing[6],
  },

  header: {
    padding: tokens.spacing[4],
    gap: tokens.spacing[2],
    backgroundColor: tokens.colors.white,
  },

  section: {
    paddingHorizontal: tokens.spacing[4],
    gap: tokens.spacing[3],
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: tokens.spacing[3],
  },

  card: {
    padding: tokens.spacing[4],
    gap: tokens.spacing[3],
    borderRadius: tokens.radius.lg,
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
    backgroundColor: tokens.colors.white,
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[3],
  },

  cardContent: {
    flex: 1,
    gap: tokens.spacing[1],
  },

  iconContainer: {
    width: tokens.spacing[12],
    height: tokens.spacing[12],
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },

  methodDetails: {
    gap: tokens.spacing[2],
  },

  qrIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[2],
  },

  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[2],
  },

  divider: {
    height: tokens.borderWidth.hairline,
    backgroundColor: tokens.colors.border,
  },

  floating: {
    position: "absolute",
    right: tokens.spacing[5],
  },

  sheetScroll: {
    flexShrink: 1,
  },

  formContent: {
    paddingHorizontal: tokens.spacing[4],
    paddingBottom: tokens.spacing[4],
    gap: tokens.spacing[4],
  },

  field: {
    gap: tokens.spacing[2],
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[3],
  },

  flex: {
    flex: 1,
  },

  select: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: tokens.spacing[3],
    padding: tokens.spacing[3],
    borderRadius: tokens.radius.md,
    borderWidth: tokens.borderWidth.thin,
    borderColor: tokens.colors.border,
  },

  typeOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[3],
    padding: tokens.spacing[3],
    borderRadius: tokens.radius.lg,
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
  },

  typeOptionSelected: {
    borderColor: tokens.colors.primary,
  },

  qrPicker: {
    minHeight: tokens.spacing[20],
    padding: tokens.spacing[4],
    gap: tokens.spacing[2],
    alignItems: "center",
    justifyContent: "center",
    borderRadius: tokens.radius.lg,
    borderWidth: tokens.borderWidth.thin,
    borderColor: tokens.colors.border,
    borderStyle: "dashed",
  },

  qrImage: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: tokens.colors.white,
  },

  empty: {
    padding: tokens.spacing[8],
    gap: tokens.spacing[3],
    alignItems: "center",
    justifyContent: "center",
  },

  emptyIcon: {
    padding: tokens.spacing[4],
    borderRadius: tokens.radius.full,
    backgroundColor: tokens.colors.surfaceSecondary,
  },

  centerText: {
    textAlign: "center",
  },
});
