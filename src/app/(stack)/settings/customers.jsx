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
    CalendarDays,
    Check,
    ChevronDown,
    CircleAlert,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Plus,
    RefreshCw,
    Repeat2,
    Search,
    ShieldCheck,
    ShoppingBag,
    Trash2,
    UserRound,
    Users,
    Wallet,
} from "lucide-react-native";

import * as Crypto from "expo-crypto";

import BottomSheet from "../../../components/ui/BottomSheet";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import { useToast } from "../../../components/ui/Toast";

import { tokens } from "../../../theme/tokens";

import {
    useCustomers,
    useCustomerSummary,
} from "../../../features/customers/hooks/useCustomers";

import {
    customerDocumentTypes,
    formatCustomerDate,
    formatCustomerMoney,
    lookupCustomerDocument,
    normalizeCustomer,
} from "../../../features/customers/services/customers.service";

const createEmptyForm = () => ({
  document_type: "DNI",
  document_number: "",
  name: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
});

// OBTENER INICIALES DEL CLIENTE

function getInitials(name) {
  return String(name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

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

// DATOS DE CONTACTO

function ContactDetail({ icon: Icon, label, value }) {
  if (!value) return null;

  return (
    <View style={styles.contactDetail}>
      <Icon size={tokens.iconSize.md} color={tokens.colors.gray} />

      <View style={styles.cardContent}>
        {label && (
          <Text size="xs" color="textSecondary">
            {label}
          </Text>
        )}

        <Text size="sm">{value}</Text>
      </View>
    </View>
  );
}

// TARJETA DEL CLIENTE

function CustomerCard({ customer, disabled, onView, onEdit, onDelete }) {
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        style={styles.cardHeader}
        onPress={onView}
      >
        <View style={styles.avatar}>
          <Text size="lg" weight="semibold" color="primary">
            {getInitials(customer.name)}
          </Text>
        </View>

        <View style={styles.cardContent}>
          <Text size="lg" weight="semibold">
            {customer.name}
          </Text>

          <Text size="xs" color="textSecondary">
            {customer.document_number
              ? `${customer.document_type}: ${customer.document_number}`
              : "Sin documento registrado"}
          </Text>
        </View>
      </Pressable>

      {(customer.phone || customer.email) && (
        <View style={styles.contactList}>
          <ContactDetail icon={Phone} value={customer.phone} />

          <ContactDetail icon={Mail} value={customer.email} />
        </View>
      )}

      <View style={styles.divider} />

      <View style={styles.cardFooter}>
        <Button variant="link" size="sm" disabled={disabled} onPress={onView}>
          Ver cliente
        </Button>

        <View style={styles.cardActions}>
          <Button
            variant="ghostSecondary"
            size="sm"
            icon={Pencil}
            iconOnly
            disabled={disabled}
            accessibilityLabel={`Editar ${customer.name}`}
            onPress={onEdit}
          />

          <Button
            variant="ghostSecondary"
            size="sm"
            icon={Trash2}
            iconOnly
            disabled={disabled}
            accessibilityLabel={`Eliminar ${customer.name}`}
            onPress={onDelete}
          />
        </View>
      </View>
    </View>
  );
}

// INDICADOR DEL CLIENTE

function CustomerMetric({ label, value, icon: Icon }) {
  return (
    <View style={styles.metric}>
      <Icon size={tokens.iconSize.md} color={tokens.colors.primary} />

      <Text size="sm" color="textSecondary">
        {label}
      </Text>

      <Text size="xl" weight="bold">
        {value}
      </Text>
    </View>
  );
}

// DETALLE DEL CLIENTE

function CustomerDetails({ customer, summary, isLoading, error, onRefresh }) {
  if (!customer) return null;

  return (
    <View style={styles.detailContainer}>
      {/* PERFIL */}

      <View style={styles.customerProfile}>
        <View style={styles.largeAvatar}>
          <Text size="2xl" weight="bold" color="primary">
            {getInitials(customer.name)}
          </Text>
        </View>

        <Text size="xl" weight="bold" style={styles.centerText}>
          {customer.name}
        </Text>

        <Text size="sm" color="textSecondary">
          {customer.document_number
            ? `${customer.document_type}: ${customer.document_number}`
            : "Sin documento registrado"}
        </Text>

        <Text size="xs" color="textSecondary">
          Cliente desde {formatCustomerDate(customer.created_at)}
        </Text>
      </View>

      {/* RESUMEN DE COMPRAS */}

      <View style={styles.detailSection}>
        <Text size="lg" weight="semibold">
          Resumen de compras
        </Text>

        {isLoading ? (
          <View style={styles.summaryLoading}>
            <ActivityIndicator color={tokens.colors.primary} />

            <Text size="sm" color="textSecondary">
              Consultando compras...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.summaryLoading}>
            <CircleAlert size={tokens.iconSize.lg} color={tokens.colors.gray} />

            <Text size="sm" color="textSecondary" style={styles.centerText}>
              {error}
            </Text>

            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onPress={onRefresh}
            >
              Reintentar
            </Button>
          </View>
        ) : summary ? (
          <>
            {/* IMPORTE TOTAL */}

            <View style={styles.totalCard}>
              <Wallet size={tokens.iconSize.lg} color={tokens.colors.primary} />

              <Text size="sm" color="textSecondary">
                Total comprado
              </Text>

              {summary.totals.length ? (
                summary.totals.map((item) => (
                  <Text key={item.currency} size="3xl" weight="bold">
                    {formatCustomerMoney(item.totalMinor, item.currency)}
                  </Text>
                ))
              ) : (
                <Text size="3xl" weight="bold">
                  S/ 0.00
                </Text>
              )}
            </View>

            {/* ESTADÍSTICAS */}

            <View style={styles.row}>
              <CustomerMetric
                icon={ShoppingBag}
                label="Compras realizadas"
                value={summary.purchaseCount}
              />

              <CustomerMetric
                icon={Repeat2}
                label="Recompras"
                value={summary.repeatPurchases}
              />
            </View>

            {/* PRIMERA Y ÚLTIMA COMPRA */}

            <View style={styles.detailCard}>
              <ContactDetail
                icon={CalendarDays}
                label="Primera compra"
                value={formatCustomerDate(summary.firstPurchaseDate)}
              />

              <View style={styles.divider} />

              <ContactDetail
                icon={CalendarDays}
                label="Última compra"
                value={formatCustomerDate(summary.lastPurchaseDate)}
              />
            </View>
          </>
        ) : null}
      </View>

      {/* DATOS DE CONTACTO */}

      <View style={styles.detailSection}>
        <Text size="lg" weight="semibold">
          Datos de contacto
        </Text>

        <View style={styles.detailCard}>
          <ContactDetail
            icon={Phone}
            label="Teléfono o WhatsApp"
            value={customer.phone || "Sin registrar"}
          />

          <View style={styles.divider} />

          <ContactDetail
            icon={Mail}
            label="Correo electrónico"
            value={customer.email || "Sin registrar"}
          />

          <View style={styles.divider} />

          <ContactDetail
            icon={MapPin}
            label="Dirección"
            value={customer.address || "Sin registrar"}
          />
        </View>
      </View>

      {/* NOTAS */}

      {customer.notes ? (
        <View style={styles.detailSection}>
          <Text size="lg" weight="semibold">
            Notas
          </Text>

          <View style={styles.detailCard}>
            <Text color="textSecondary">{customer.notes}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

// PANTALLA PRINCIPAL

export default function Customers() {
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const operationRef = useRef(false);
  const mutationAttemptRef = useRef(null);

  const [search, setSearch] = useState("");

  const {
    businessId,
    customers,
    filteredCustomers,
    total,
    isLoading,
    isRefreshing,
    isSaving,
    error,
    refresh,
    save,
    remove,
  } = useCustomers({ search });

  const [form, setForm] = useState(createEmptyForm);
  const [editing, setEditing] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [sheetMode, setSheetMode] = useState("form");

  const [verifiedDocument, setVerifiedDocument] = useState(null);

  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    summary,
    isLoading: summaryLoading,
    error: summaryError,
    refresh: refreshSummary,
  } = useCustomerSummary(
    businessId,
    selectedCustomer?.id,
    sheetVisible && sheetMode === "detail",
  );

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

  // VER CLIENTE

  const handleView = (customer) => {
    if (busy || operationRef.current) return;

    setSelectedCustomer(customer);
    setSheetMode("detail");
    setSheetVisible(true);
  };

  // NUEVO CLIENTE

  const handleNew = () => {
    if (busy || operationRef.current || !businessId) return;

    mutationAttemptRef.current = null;

    setSelectedCustomer(null);

    setEditing({
      id: Crypto.randomUUID(),
      version: 0,
      businessId,
    });

    setForm(createEmptyForm());
    setVerifiedDocument(null);

    setSheetMode("form");
    setSheetVisible(true);
  };

  // EDITAR CLIENTE

  const handleEdit = (customer) => {
    if (!customer || busy || operationRef.current) return;

    mutationAttemptRef.current = null;

    const validDocumentType = ["DNI", "RUC"].includes(customer.document_type);

    setEditing({
      id: customer.id,
      version: customer.version,
      businessId,
    });

    setForm({
      document_type: validDocumentType ? customer.document_type : "DNI",

      document_number: validDocumentType ? customer.document_number || "" : "",

      name: customer.name || "",
      email: customer.email || "",
      phone: customer.phone || "",
      address: customer.address || "",
      notes: customer.notes || "",
    });

    setVerifiedDocument(null);

    setSheetMode("form");
    setSheetVisible(true);
  };

  // CERRAR

  const resetEditor = () => {
    Keyboard.dismiss();

    setSheetVisible(false);
    setVerifiedDocument(null);

    mutationAttemptRef.current = null;
  };

  const handleClose = () => {
    if (busy || operationRef.current) return;

    if (sheetMode === "document") {
      setSheetMode("form");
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

    setSheetMode("form");
  };

  // CAMBIAR DOCUMENTO

  const handleChangeDocument = (value) => {
    const document = value.replace(/\D/g, "").slice(0, isRuc ? 11 : 8);

    updateField("document_number", document);

    setVerifiedDocument(null);
  };

  // CONSULTAR DNI O RUC

  const handleValidateDocument = async () => {
    if (busy || operationRef.current || !editing) return;

    if (!isDocumentValid) {
      toast.warning("Ingresa un documento válido.");
      return;
    }

    const documentType = form.document_type;
    const documentNumber = form.document_number.trim();

    const duplicated = customers.some(
      (customer) =>
        customer.id !== editing.id &&
        customer.document_type === documentType &&
        customer.document_number === documentNumber,
    );

    if (duplicated) {
      toast.warning("Ya existe un cliente con este documento.");

      return;
    }

    Keyboard.dismiss();

    operationRef.current = true;
    setIsValidating(true);
    setVerifiedDocument(null);

    try {
      const result = await lookupCustomerDocument(documentType, documentNumber);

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

  // GUARDAR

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
      const data = normalizeCustomer(form);

      const duplicated = customers.some(
        (customer) =>
          customer.id !== editing.id &&
          customer.document_type === data.document_type &&
          customer.document_number === data.document_number,
      );

      if (duplicated) {
        throw new Error("Ya existe un cliente con este documento.");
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

      const result = await save(data, editing, mutationAttemptRef.current.id);

      toast.success(
        editing.version > 0
          ? "Cliente actualizado correctamente."
          : "Cliente registrado correctamente.",
      );

      mutationAttemptRef.current = null;

      setVerifiedDocument(null);
      setSelectedCustomer(result);
      setSheetMode("detail");
    } catch (error) {
      toast.warning(error.message);
    } finally {
      operationRef.current = false;
      setIsSubmitting(false);
    }
  };

  // ELIMINAR CLIENTE

  const handleDelete = (customer) => {
    if (busy || operationRef.current) return;

    Alert.alert(
      "Eliminar cliente",
      `¿Deseas eliminar "${customer.name}"? Sus ventas anteriores se conservarán.`,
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
              await remove(customer);

              toast.success("Cliente eliminado correctamente.");

              if (selectedCustomer?.id === customer.id) {
                resetEditor();
              }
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

  // TÍTULO DEL BOTTOMSHEET

  const sheetTitle =
    sheetMode === "document"
      ? "Tipo de documento"
      : sheetMode === "detail"
        ? "Información del cliente"
        : editing?.version > 0
          ? "Editar cliente"
          : "Nuevo cliente";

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
              enabled={!busy && !sheetVisible}
              colors={[tokens.colors.primary]}
              tintColor={tokens.colors.primary}
            />
          }
        >
          {/* ENCABEZADO */}

          <View style={styles.header}>
            <Text size="3xl" weight="bold">
              Clientes
            </Text>

            <Text size="sm" color="textSecondary">
              Administra tus clientes y conoce sus compras.
            </Text>

            <Input
              placeholder="Buscar por nombre, DNI o RUC"
              icon={Search}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {/* CARGANDO */}

          {isLoading && (
            <View style={styles.empty}>
              <ActivityIndicator color={tokens.colors.primary} />

              <Text color="textSecondary">Cargando clientes...</Text>
            </View>
          )}

          {/* ERROR */}

          {!isLoading && error && (
            <View style={styles.empty}>
              <CircleAlert
                size={tokens.iconSize.xl}
                color={tokens.colors.gray}
              />

              <Text weight="semibold">No pudimos cargar los clientes</Text>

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
                  Tus clientes
                </Text>

                <Text size="sm" color="textSecondary">
                  {search.trim()
                    ? `${filteredCustomers.length} de ${total}`
                    : `${total} registrados`}
                </Text>
              </View>

              {!filteredCustomers.length && !error ? (
                <View style={styles.empty}>
                  <View style={styles.emptyIcon}>
                    {search.trim() ? (
                      <Search
                        size={tokens.iconSize.xl}
                        color={tokens.colors.gray}
                      />
                    ) : (
                      <Users
                        size={tokens.iconSize.xl}
                        color={tokens.colors.gray}
                      />
                    )}
                  </View>

                  <Text weight="semibold">
                    {search.trim()
                      ? "No encontramos clientes"
                      : "No tienes clientes registrados"}
                  </Text>

                  <Text
                    size="sm"
                    color="textSecondary"
                    style={styles.centerText}
                  >
                    {search.trim()
                      ? "Prueba con otro nombre o documento."
                      : "Agrega tu primer cliente para registrar y conocer sus compras."}
                  </Text>
                </View>
              ) : (
                filteredCustomers.map((customer) => (
                  <CustomerCard
                    key={customer.id}
                    customer={customer}
                    disabled={busy || sheetVisible || isRefreshing}
                    onView={() => handleView(customer)}
                    onEdit={() => handleEdit(customer)}
                    onDelete={() => handleDelete(customer)}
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
          accessibilityLabel="Nuevo cliente"
          disabled={
            busy || isLoading || isRefreshing || Boolean(error) || sheetVisible
          }
          onPress={handleNew}
        />

        {/* BOTTOMSHEET */}

        <BottomSheet
          visible={sheetVisible}
          onClose={handleClose}
          dismissible={!busy}
          showClose={!busy}
          title={sheetTitle}
          footer={
            sheetMode === "document" ? (
              <Button
                variant="outline"
                icon={ArrowLeft}
                fullWidth
                onPress={() => setSheetMode("form")}
              >
                Volver
              </Button>
            ) : sheetMode === "detail" ? (
              <Button
                variant="outline"
                fullWidth
                icon={Pencil}
                disabled={busy}
                onPress={() => handleEdit(selectedCustomer)}
              >
                Editar cliente
              </Button>
            ) : (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Button
                    variant="outline"
                    fullWidth
                    disabled={busy}
                    onPress={handleClose}
                  >
                    Cancelar
                  </Button>
                </View>

                <View style={styles.flex}>
                  <Button
                    fullWidth
                    icon={Check}
                    loading={isSaving || isSubmitting}
                    disabled={busy || !isDocumentValid || !form.name.trim()}
                    onPress={handleSave}
                  >
                    Guardar
                  </Button>
                </View>
              </View>
            )
          }
        >
          {sheetMode === "detail" ? (
            /* FICHA DEL CLIENTE */

            <ScrollView
              key="customer-detail"
              style={styles.sheetScroll}
              contentContainerStyle={styles.formContent}
              showsVerticalScrollIndicator={false}
            >
              <CustomerDetails
                customer={selectedCustomer}
                summary={summary}
                isLoading={summaryLoading}
                error={summaryError}
                onRefresh={refreshSummary}
              />
            </ScrollView>
          ) : sheetMode === "document" ? (
            /* TIPO DE DOCUMENTO */

            <ScrollView
              key="document-selector"
              style={styles.sheetScroll}
              contentContainerStyle={styles.formContent}
              showsVerticalScrollIndicator={false}
            >
              {customerDocumentTypes.map((option) => {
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
                    <UserRound
                      size={tokens.iconSize.md}
                      color={
                        selected ? tokens.colors.primary : tokens.colors.gray
                      }
                    />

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
              key="customer-form"
              style={styles.sheetScroll}
              contentContainerStyle={styles.formContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* DOCUMENTO */}

              <View style={styles.row}>
                <View style={styles.documentType}>
                  <Field label="Documento">
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      style={styles.select}
                      onPress={() => {
                        Keyboard.dismiss();
                        setSheetMode("document");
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

                  <View style={styles.cardContent}>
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

              {/* NOMBRE */}

              <Field label={isRuc ? "Razón social" : "Nombres y apellidos"}>
                <Input
                  placeholder={
                    isRuc
                      ? "Razón social del cliente"
                      : "Nombre completo del cliente"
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

              {/* CORREO */}

              <Field label="Correo electrónico">
                <Input
                  placeholder="Correo del cliente"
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
                  placeholder="Dirección del cliente"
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
                  placeholder="Información adicional del cliente"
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
    borderRadius: tokens.radius.full,
    backgroundColor: tokens.colors.surfaceSecondary,
  },

  largeAvatar: {
    width: tokens.spacing[20],
    height: tokens.spacing[20],
    alignItems: "center",
    justifyContent: "center",
    borderRadius: tokens.radius.full,
    backgroundColor: tokens.colors.surfaceSecondary,
  },

  contactList: {
    gap: tokens.spacing[2],
  },

  contactDetail: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: tokens.spacing[3],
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

  detailContainer: {
    gap: tokens.spacing[6],
  },

  detailSection: {
    gap: tokens.spacing[3],
  },

  customerProfile: {
    paddingVertical: tokens.spacing[3],
    alignItems: "center",
    gap: tokens.spacing[2],
  },

  detailCard: {
    padding: tokens.spacing[4],
    gap: tokens.spacing[4],
    borderRadius: tokens.radius.lg,
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
  },

  totalCard: {
    padding: tokens.spacing[4],
    gap: tokens.spacing[2],
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.colors.surfaceSecondary,
  },

  metric: {
    flex: 1,
    alignSelf: "stretch",
    padding: tokens.spacing[3],
    gap: tokens.spacing[2],
    borderRadius: tokens.radius.lg,
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
  },

  summaryLoading: {
    padding: tokens.spacing[6],
    gap: tokens.spacing[3],
    alignItems: "center",
    justifyContent: "center",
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
