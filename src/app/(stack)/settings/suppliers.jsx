import { useRef, useState } from "react";

import {
    ActivityIndicator,
    Alert,
    Keyboard,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
    ArrowLeft,
    Check,
    ChevronDown,
    CircleAlert,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Plus,
    RefreshCw,
    Search,
    ShieldCheck,
    Trash2,
    Truck,
} from "lucide-react-native";

import * as Crypto from "expo-crypto";

import BottomSheet from "../../../components/ui/BottomSheet";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import { useToast } from "../../../components/ui/Toast";

import { tokens } from "../../../theme/tokens";

import { useSuppliers } from "../../../features/suppliers/hooks/useSuppliers";

import {
    lookupSupplierDocument,
    normalizeSupplier,
    supplierDocumentTypes,
} from "../../../features/suppliers/services/suppliers.service";

const createEmptyForm = () => ({
  document_type: "RUC",
  document_number: "",
  name: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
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

// INFORMACIÓN DE CONTACTO

function ContactDetail({ icon: Icon, value }) {
  if (!value) return null;

  return (
    <View style={styles.contactDetail}>
      <Icon size={tokens.iconSize.sm} color={tokens.colors.gray} />

      <View style={styles.flex}>
        <Text size="sm" color="textSecondary">
          {value}
        </Text>
      </View>
    </View>
  );
}

// TARJETA DEL PROVEEDOR

function SupplierCard({ supplier, disabled, onEdit, onDelete }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.avatar}>
          <Truck size={tokens.iconSize.lg} color={tokens.colors.primary} />
        </View>

        <View style={styles.cardContent}>
          <Text size="lg" weight="semibold">
            {supplier.name}
          </Text>

          <Text size="xs" color="textSecondary">
            {supplier.document_number
              ? `${supplier.document_type}: ${supplier.document_number}`
              : "Sin documento registrado"}
          </Text>
        </View>
      </View>

      {(supplier.phone || supplier.email || supplier.address) && (
        <View style={styles.contactList}>
          <ContactDetail icon={Phone} value={supplier.phone} />

          <ContactDetail icon={Mail} value={supplier.email} />

          <ContactDetail icon={MapPin} value={supplier.address} />
        </View>
      )}

      <View style={styles.divider} />

      <View style={styles.cardFooter}>
        <Button variant="link" size="sm" disabled={disabled} onPress={onEdit}>
          Ver datos
        </Button>

        <View style={styles.cardActions}>
          <Button
            variant="ghostSecondary"
            size="sm"
            icon={Pencil}
            iconOnly
            disabled={disabled}
            accessibilityLabel={`Editar ${supplier.name}`}
            onPress={onEdit}
          />

          <Button
            variant="ghostSecondary"
            size="sm"
            icon={Trash2}
            iconOnly
            disabled={disabled}
            accessibilityLabel={`Eliminar ${supplier.name}`}
            onPress={onDelete}
          />
        </View>
      </View>
    </View>
  );
}

export default function Suppliers() {
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const operationRef = useRef(false);
  const mutationAttemptRef = useRef(null);

  const [search, setSearch] = useState("");

  const {
    businessId,
    suppliers,
    filteredSuppliers,
    total,
    isLoading,
    isRefreshing,
    isSaving,
    error,
    refresh,
    save,
    remove,
  } = useSuppliers({ search });

  const [form, setForm] = useState(createEmptyForm);
  const [editing, setEditing] = useState(null);

  const [editorVisible, setEditorVisible] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(false);

  const [verifiedDocument, setVerifiedDocument] = useState(null);

  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const busy = isSaving || isValidating || isSubmitting;

  const isRuc = form.document_type === "RUC";
  const isDni = form.document_type === "DNI";

  const isDocumentValid = isRuc
    ? /^(10|20)\d{9}$/.test(form.document_number)
    : isDni && /^\d{8}$/.test(form.document_number);

  // MODIFICAR CAMPO

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // NUEVO PROVEEDOR

  const handleNew = () => {
    if (busy || operationRef.current || !businessId) return;

    mutationAttemptRef.current = null;

    setEditing({
      id: Crypto.randomUUID(),
      version: 0,
      businessId,
    });

    setForm(createEmptyForm());
    setVerifiedDocument(null);
    setDocumentVisible(false);
    setEditorVisible(true);
  };

  // EDITAR PROVEEDOR

  const handleEdit = (supplier) => {
    if (busy || operationRef.current) return;

    mutationAttemptRef.current = null;

    const validDocumentType = ["RUC", "DNI"].includes(supplier.document_type);

    setEditing({
      id: supplier.id,
      version: supplier.version,
      businessId,
    });

    setForm({
      document_type: validDocumentType ? supplier.document_type : "RUC",

      document_number: validDocumentType ? supplier.document_number || "" : "",

      name: supplier.name || "",
      email: supplier.email || "",
      phone: supplier.phone || "",
      address: supplier.address || "",
      notes: supplier.notes || "",
    });

    setVerifiedDocument(null);
    setDocumentVisible(false);
    setEditorVisible(true);
  };

  // CERRAR FORMULARIO

  const resetEditor = () => {
    Keyboard.dismiss();

    setEditorVisible(false);
    setDocumentVisible(false);
    setVerifiedDocument(null);

    mutationAttemptRef.current = null;
  };

  const handleCancel = () => {
    if (busy || operationRef.current) return;

    if (documentVisible) {
      setDocumentVisible(false);
      return;
    }

    resetEditor();
  };

  // CAMBIAR TIPO DE DOCUMENTO

  const handleChangeDocumentType = (type) => {
    if (!["RUC", "DNI"].includes(type)) return;

    setForm((previous) => ({
      ...previous,

      document_type: type,

      document_number:
        previous.document_type === type ? previous.document_number : "",
    }));

    setVerifiedDocument(null);
    setDocumentVisible(false);
  };

  // CAMBIAR NÚMERO DE DOCUMENTO

  const handleChangeDocument = (value) => {
    const document = value.replace(/\D/g, "").slice(0, isRuc ? 11 : 8);

    updateField("document_number", document);

    setVerifiedDocument(null);
  };

  // VALIDAR RUC O DNI

  const handleValidateDocument = async () => {
    if (busy || operationRef.current || !editing) return;

    if (!isDocumentValid) {
      toast.warning(
        isRuc
          ? "Ingresa un RUC válido de 11 dígitos."
          : "Ingresa un DNI válido de 8 dígitos.",
      );

      return;
    }

    const documentType = form.document_type;
    const documentNumber = form.document_number.trim();

    const duplicated = suppliers.some(
      (supplier) =>
        supplier.id !== editing.id &&
        supplier.document_type === documentType &&
        supplier.document_number === documentNumber,
    );

    if (duplicated) {
      toast.warning("Ya existe un proveedor con este documento.");

      return;
    }

    Keyboard.dismiss();

    operationRef.current = true;
    setIsValidating(true);
    setVerifiedDocument(null);

    try {
      const result = await lookupSupplierDocument(documentType, documentNumber);

      setForm((previous) => ({
        ...previous,

        name: result.name,

        address: result.address || previous.address,

        phone: previous.phone || result.phone || "",
      }));

      setVerifiedDocument(result);

      toast.success(`${documentType} consultado correctamente.`);
    } catch (error) {
      toast.warning(error.message);
    } finally {
      operationRef.current = false;
      setIsValidating(false);
    }
  };

  // GUARDAR PROVEEDOR

  const handleSave = async () => {
    if (busy || operationRef.current || !editing) return;

    if (editing.businessId !== businessId) {
      toast.warning("El negocio seleccionado cambió.");
      resetEditor();
      return;
    }

    Keyboard.dismiss();

    operationRef.current = true;
    setIsSubmitting(true);

    try {
      const data = normalizeSupplier(form);

      const duplicated = suppliers.some(
        (supplier) =>
          supplier.id !== editing.id &&
          supplier.document_type === data.document_type &&
          supplier.document_number === data.document_number,
      );

      if (duplicated) {
        throw new Error("Ya existe un proveedor con este documento.");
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
          ? "Proveedor actualizado correctamente."
          : "Proveedor registrado correctamente.",
      );

      resetEditor();
    } catch (error) {
      toast.warning(error.message);
    } finally {
      operationRef.current = false;
      setIsSubmitting(false);
    }
  };

  // ELIMINAR PROVEEDOR

  const handleDelete = (supplier) => {
    if (busy || operationRef.current) return;

    Alert.alert(
      "Eliminar proveedor",
      `¿Deseas eliminar "${supplier.name}"? Sus movimientos anteriores se conservarán.`,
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
              await remove(supplier);

              toast.success("Proveedor eliminado correctamente.");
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
          keyboardShouldPersistTaps="handled"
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
              Proveedores
            </Text>

            <Text size="sm" color="textSecondary">
              Organiza los contactos de compra de tu negocio.
            </Text>

            <Input
              placeholder="Buscar por nombre, RUC o DNI"
              icon={Search}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {/* CARGANDO */}

          {isLoading && (
            <View style={styles.empty}>
              <ActivityIndicator color={tokens.colors.primary} />

              <Text color="textSecondary">Cargando proveedores...</Text>
            </View>
          )}

          {/* ERROR */}

          {!isLoading && error && (
            <View style={styles.empty}>
              <CircleAlert
                size={tokens.iconSize.xl}
                color={tokens.colors.gray}
              />

              <Text weight="semibold">No pudimos cargar los proveedores</Text>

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
                  Tus proveedores
                </Text>

                <Text size="sm" color="textSecondary">
                  {search.trim()
                    ? `${filteredSuppliers.length} de ${total}`
                    : `${total} registrados`}
                </Text>
              </View>

              {!filteredSuppliers.length && !error ? (
                <View style={styles.empty}>
                  <View style={styles.emptyIcon}>
                    {search.trim() ? (
                      <Search
                        size={tokens.iconSize.xl}
                        color={tokens.colors.gray}
                      />
                    ) : (
                      <Truck
                        size={tokens.iconSize.xl}
                        color={tokens.colors.gray}
                      />
                    )}
                  </View>

                  <Text weight="semibold">
                    {search.trim()
                      ? "No encontramos proveedores"
                      : "No tienes proveedores registrados"}
                  </Text>

                  <Text
                    size="sm"
                    color="textSecondary"
                    style={styles.centerText}
                  >
                    {search.trim()
                      ? "Intenta buscar con otro nombre o documento."
                      : "Agrega tu primer proveedor para organizar las compras de tu negocio."}
                  </Text>
                </View>
              ) : (
                filteredSuppliers.map((supplier) => (
                  <SupplierCard
                    key={supplier.id}
                    supplier={supplier}
                    disabled={busy || editorVisible || isRefreshing}
                    onEdit={() => handleEdit(supplier)}
                    onDelete={() => handleDelete(supplier)}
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
          accessibilityLabel="Nuevo proveedor"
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
            documentVisible
              ? "Tipo de documento"
              : editing?.version > 0
                ? "Editar proveedor"
                : "Nuevo proveedor"
          }
          footer={
            documentVisible ? (
              <Button
                variant="outline"
                fullWidth
                icon={ArrowLeft}
                onPress={() => setDocumentVisible(false)}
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
                    loading={isSaving || isSubmitting}
                    disabled={busy || !form.name.trim() || !isDocumentValid}
                    onPress={handleSave}
                  >
                    Guardar
                  </Button>
                </View>
              </View>
            )
          }
        >
          {documentVisible ? (
            /* SELECTOR DE DOCUMENTO */

            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.formContent}
              showsVerticalScrollIndicator={false}
            >
              {supplierDocumentTypes
                .filter((option) => ["RUC", "DNI"].includes(option.value))
                .map((option) => {
                  const selected = form.document_type === option.value;

                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="radio"
                      accessibilityState={{
                        checked: selected,
                      }}
                      style={[
                        styles.documentOption,
                        selected && styles.optionSelected,
                      ]}
                      onPress={() => handleChangeDocumentType(option.value)}
                    >
                      <View style={styles.flex}>
                        <Text weight="medium">{option.label}</Text>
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
              {/* TIPO Y NÚMERO DE DOCUMENTO */}

              <View style={styles.row}>
                <View style={styles.documentType}>
                  <Field label="Documento">
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      style={styles.select}
                      onPress={() => {
                        Keyboard.dismiss();
                        setDocumentVisible(true);
                      }}
                    >
                      <Text weight="medium">{form.document_type}</Text>

                      <ChevronDown
                        size={tokens.iconSize.md}
                        color={tokens.colors.gray}
                      />
                    </Pressable>
                  </Field>
                </View>

                <View style={styles.flex}>
                  <Field label={`Número de ${form.document_type}`}>
                    <Input
                      placeholder={isRuc ? "11 dígitos" : "8 dígitos"}
                      keyboardType="number-pad"
                      value={form.document_number}
                      maxLength={isRuc ? 11 : 8}
                      disabled={busy}
                      editable={!busy}
                      onChangeText={handleChangeDocument}
                    />
                  </Field>
                </View>
              </View>

              {/* VALIDAR DOCUMENTO */}

              <Button
                variant="outline"
                fullWidth
                icon={Search}
                loading={isValidating}
                disabled={busy || !isDocumentValid}
                onPress={handleValidateDocument}
              >
                Validar {form.document_type}
              </Button>

              {/* DOCUMENTO CONSULTADO */}

              {verifiedDocument && (
                <View style={styles.verification}>
                  <ShieldCheck
                    size={tokens.iconSize.lg}
                    color={tokens.colors.primary}
                  />

                  <View style={styles.verificationContent}>
                    <Text weight="semibold">
                      {verifiedDocument.document_type} consultado
                    </Text>

                    <Text size="sm">{verifiedDocument.name}</Text>

                    {verifiedDocument.status && (
                      <Text size="xs" color="textSecondary">
                        Estado: {verifiedDocument.status}
                      </Text>
                    )}

                    {verifiedDocument.condition && (
                      <Text size="xs" color="textSecondary">
                        Condición: {verifiedDocument.condition}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              {/* NOMBRE O RAZÓN SOCIAL */}

              <Field label={isRuc ? "Razón social" : "Nombres y apellidos"}>
                <Input
                  placeholder={
                    isRuc
                      ? "Razón social del proveedor"
                      : "Nombre completo del proveedor"
                  }
                  value={form.name}
                  maxLength={200}
                  disabled={busy}
                  editable={!busy}
                  onChangeText={(value) => updateField("name", value)}
                />
              </Field>

              {/* TELÉFONO */}

              <Field label="Teléfono o WhatsApp">
                <Input
                  placeholder="Número de contacto"
                  icon={Phone}
                  keyboardType="phone-pad"
                  value={form.phone}
                  maxLength={40}
                  disabled={busy}
                  editable={!busy}
                  onChangeText={(value) => updateField("phone", value)}
                />
              </Field>

              {/* CORREO ELECTRÓNICO */}

              <Field label="Correo electrónico">
                <Input
                  placeholder="Correo del proveedor"
                  icon={Mail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  value={form.email}
                  maxLength={254}
                  disabled={busy}
                  editable={!busy}
                  onChangeText={(value) => updateField("email", value)}
                />
              </Field>

              {/* DIRECCIÓN */}

              <Field label="Dirección">
                <Input
                  placeholder="Dirección del proveedor"
                  icon={MapPin}
                  value={form.address}
                  maxLength={500}
                  disabled={busy}
                  editable={!busy}
                  onChangeText={(value) => updateField("address", value)}
                />
              </Field>

              {/* NOTAS */}

              <Field label="Notas adicionales">
                <Input
                  placeholder="Información adicional del proveedor"
                  value={form.notes}
                  maxLength={2000}
                  disabled={busy}
                  editable={!busy}
                  onChangeText={(value) => updateField("notes", value)}
                />
              </Field>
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
    gap: tokens.spacing[3],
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

  avatar: {
    width: tokens.spacing[12],
    height: tokens.spacing[12],
    alignItems: "center",
    justifyContent: "center",
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.colors.surfaceSecondary,
  },

  contactList: {
    gap: tokens.spacing[2],
  },

  contactDetail: {
    flexDirection: "row",
    alignItems: "flex-start",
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

  documentType: {
    flex: 0.55,
  },

  select: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: tokens.spacing[2],
    padding: tokens.spacing[3],
    borderRadius: tokens.radius.md,
    borderWidth: tokens.borderWidth.thin,
    borderColor: tokens.colors.border,
  },

  documentOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[3],
    padding: tokens.spacing[4],
    borderRadius: tokens.radius.md,
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
  },

  optionSelected: {
    borderColor: tokens.colors.primary,
  },

  verification: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: tokens.spacing[3],
    padding: tokens.spacing[3],
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.colors.surfaceSecondary,
  },

  verificationContent: {
    flex: 1,
    gap: tokens.spacing[1],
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
