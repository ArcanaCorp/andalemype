import { useRef, useState } from "react";
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

import {
    Building2,
    CheckCircle2,
    Download,
    ReceiptText,
    Wallet,
} from "lucide-react-native";

import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import Button from "../../../components/ui/Button";
import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import { useToast } from "../../../components/ui/Toast";

import { tokens } from "../../../theme/tokens";

import { useBillingAccount } from "../../../features/billing/hooks/useBillingAccount";
import { getInvoiceDownload } from "../../../features/billing/services/billing-account.service";
import { businessTypes } from "../../../lib/businessType";

const formatMoney = (amount, currency = "PEN") => {
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency,
  }).format(Number(amount));
};

const formatDate = (value, timezone = "America/Lima") => {
  if (!value) return "Sin definir";

  return new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: timezone,
  }).format(new Date(value));
};

const paymentStatuses = {
  succeeded: "Pagado",
  pending: "Pendiente",
  processing: "Procesando",
  failed: "Fallido",
  canceled: "Cancelado",
  refunded: "Reembolsado",
  partially_refunded: "Reembolso parcial",
};

const subscriptionStatuses = {
  active: "Activo",
  trialing: "Periodo de prueba",
  canceled: "Cancelado",
  expired: "Vencido",
  suspended: "Suspendido",
  past_due: "Pago pendiente",
};

const intervalLabels = {
  day: "día",
  week: "semana",
  month: "mes",
  year: "año",
};

function DetailRow({ label, value }) {
  return (
    <View style={styles.detailRow}>
      <Text size="sm" color="textSecondary">
        {label}
      </Text>

      <Text weight="medium" style={styles.detailValue}>
        {value || "Sin registrar"}
      </Text>
    </View>
  );
}

function EmptyState({ icon: Icon, title, description }) {
  return (
    <View style={styles.emptyState}>
      <Icon size={tokens.iconSize.xl} color={tokens.colors.textSecondary} />

      <Text weight="semibold">{title}</Text>

      <Text size="sm" color="textSecondary" style={styles.centerText}>
        {description}
      </Text>
    </View>
  );
}

export default function Plan() {
  const toast = useToast();

  const {
    business,
    subscription,
    payments,
    invoices,
    isLoading,
    error,
    refresh,
  } = useBillingAccount();

  const [downloadingId, setDownloadingId] = useState(null);
  const downloadLock = useRef(false);

  const timezone = business?.timezone || "America/Lima";

  const handleDownload = async (invoice) => {
    if (downloadLock.current || !business?.id || !invoice.downloadAvailable)
      return;

    downloadLock.current = true;
    setDownloadingId(invoice.id);

    try {
      const result = await getInvoiceDownload(business.id, invoice.id);

      if (!result.success || !result.data?.url) {
        throw new Error("La factura no está disponible.");
      }

      if (!FileSystem.cacheDirectory) {
        throw new Error("Almacenamiento no disponible.");
      }

      const filename = `factura-${invoice.id}.pdf`;

      const file = await FileSystem.downloadAsync(
        result.data.url,
        `${FileSystem.cacheDirectory}${filename}`,
      );

      if (file.status < 200 || file.status >= 300) {
        await FileSystem.deleteAsync(file.uri, {
          idempotent: true,
        });

        throw new Error("No se pudo descargar la factura.");
      }

      if (!(await Sharing.isAvailableAsync())) {
        throw new Error("No se puede compartir el archivo.");
      }

      await Sharing.shareAsync(file.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Guardar factura",
        UTI: "com.adobe.pdf",
      });
    } catch (error) {
      toast.warning(error.message || "No se pudo descargar la factura.");
    } finally {
      downloadLock.current = false;
      setDownloadingId(null);
    }
  };

  if (isLoading && !business) {
    return (
      <Screen>
        <View style={styles.loading}>
          <ActivityIndicator color={tokens.colors.primary} />
          <Text color="textSecondary">Consultando tu suscripción...</Text>
        </View>
      </Screen>
    );
  }

  if (error && !business) {
    return (
      <Screen>
        <View style={styles.loading}>
          <Text weight="semibold">No pudimos consultar tu suscripción</Text>

          <Text color="textSecondary" style={styles.centerText}>
            Verifica tu conexión y los permisos de tu cuenta.
          </Text>

          <Button variant="outline" onPress={refresh}>
            Reintentar
          </Button>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={refresh}
            tintColor={tokens.colors.primary}
            colors={[tokens.colors.primary]}
          />
        }
      >
        {/* ENCABEZADO */}
        <View style={styles.heading}>
          <Text size="3xl" weight="bold">
            Mi suscripción
          </Text>

          <Text color="textSecondary">
            Administra tu plan, pagos y facturación.
          </Text>
        </View>

        {error && (
          <Text size="sm" color="textSecondary">
            No se pudo actualizar la información. Desliza hacia abajo para
            reintentar.
          </Text>
        )}

        {/* PLAN CONTRATADO */}
        <View style={styles.section}>
          {subscription ? (
            <View style={styles.card}>
              <View style={styles.row}>
                <Text color="textSecondary">Tu plan actual</Text>

                <View style={styles.status}>
                  {subscription.licenseActive && (
                    <CheckCircle2
                      size={tokens.iconSize.sm}
                      color={tokens.colors.primary}
                    />
                  )}

                  <Text size="sm" weight="medium">
                    {subscription.licenseActive
                      ? "Activo"
                      : subscription.status === "active"
                        ? "Sin licencia vigente"
                        : subscriptionStatuses[subscription.status] ||
                          "Sin acceso"}
                  </Text>
                </View>
              </View>

              <Text size="3xl" weight="bold">
                {subscription.name}
              </Text>

              <View style={styles.price}>
                <Text size="4xl" weight="bold">
                  {formatMoney(subscription.amount, subscription.currency)}
                </Text>

                <Text color="textSecondary">
                  /{" "}
                  {subscription.intervalCount > 1
                    ? `${subscription.intervalCount} `
                    : ""}
                  {intervalLabels[subscription.interval] ||
                    subscription.interval}
                </Text>
              </View>

              <View style={styles.divider} />

              <DetailRow
                label="Inicio del periodo"
                value={formatDate(subscription.periodStart, timezone)}
              />

              <DetailRow
                label="Vigente hasta"
                value={formatDate(subscription.periodEnd, timezone)}
              />

              <DetailRow
                label="Cantidad contratada"
                value={String(subscription.quantity)}
              />

              <Button variant="outline" fullWidth disabled>
                Cambiar plan
              </Button>

              <Text size="xs" color="textSecondary" style={styles.centerText}>
                El cambio de plan aún no está disponible.
              </Text>
            </View>
          ) : (
            <EmptyState
              icon={Wallet}
              title="Sin suscripción"
              description="No tienes un plan contratado."
            />
          )}
        </View>

        {/* NEGOCIO */}
        <View style={styles.section}>
          <Text size="xl" weight="bold">
            Datos del negocio
          </Text>

          <View style={styles.card}>
            <View style={styles.item}>
              <View style={styles.iconContainer}>
                <Building2
                  size={tokens.iconSize.lg}
                  color={tokens.colors.icon}
                />
              </View>

              <View style={styles.itemContent}>
                <Text weight="semibold">{business?.name}</Text>

                <Text size="sm" color="textSecondary">
                  Negocio asociado a tu licencia
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <DetailRow label="Razón social" value={business?.legalName} />

            <DetailRow label="RUC" value={business?.taxId} />

            <DetailRow
              label="Tipo de negocio"
              value={businessTypes[business?.type]}
            />
          </View>
        </View>

        {/* HISTORIAL DE PAGOS */}
        <View style={styles.section}>
          <Text size="xl" weight="bold">
            Historial de pagos
          </Text>

          {payments.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="Sin pagos registrados"
              description="Tus próximos pagos aparecerán aquí."
            />
          ) : (
            <View style={styles.card}>
              {payments.map((payment, index) => (
                <View key={payment.id} style={styles.section}>
                  {index > 0 && <View style={styles.divider} />}

                  <View style={styles.item}>
                    <View style={styles.iconContainer}>
                      <Wallet
                        size={tokens.iconSize.lg}
                        color={tokens.colors.icon}
                      />
                    </View>

                    <View style={styles.itemContent}>
                      <Text weight="semibold">Pago de suscripción</Text>

                      <Text size="xs" color="textSecondary">
                        {formatDate(
                          payment.paidAt || payment.createdAt,
                          timezone,
                        )}
                      </Text>

                      <Text size="xs" color="textSecondary">
                        {payment.provider === "mercadopago"
                          ? "Mercado Pago"
                          : payment.provider}
                      </Text>

                      <Text size="xs" weight="medium">
                        {paymentStatuses[payment.status] || payment.status}
                      </Text>
                    </View>

                    <Text weight="bold">
                      {formatMoney(payment.amount, payment.currency)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* FACTURAS */}
        <View style={styles.section}>
          <Text size="xl" weight="bold">
            Facturas
          </Text>

          {invoices.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="Sin facturas emitidas"
              description="Tus facturas aparecerán aquí cuando estén disponibles."
            />
          ) : (
            <View style={styles.list}>
              {invoices.map((invoice) => (
                <View key={invoice.id} style={styles.card}>
                  <View style={styles.item}>
                    <View style={styles.iconContainer}>
                      <ReceiptText
                        size={tokens.iconSize.lg}
                        color={tokens.colors.icon}
                      />
                    </View>

                    <View style={styles.itemContent}>
                      <Text weight="semibold">
                        {invoice.number || "Factura sin numeración"}
                      </Text>

                      <Text size="xs" color="textSecondary">
                        {formatDate(invoice.issuedAt, timezone)}
                      </Text>
                    </View>

                    <Text weight="bold">
                      {formatMoney(invoice.total, invoice.currency)}
                    </Text>
                  </View>

                  <Button
                    variant="outline"
                    icon={Download}
                    fullWidth
                    disabled={
                      Boolean(downloadingId) || !invoice.downloadAvailable
                    }
                    onPress={() => handleDownload(invoice)}
                  >
                    {downloadingId === invoice.id
                      ? "Descargando..."
                      : invoice.downloadAvailable
                        ? "Descargar PDF"
                        : "PDF no disponible"}
                  </Button>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: tokens.spacing[10],
    gap: tokens.spacing[6],
    backgroundColor: tokens.colors.backgroundTertiary,
  },

  heading: {
    gap: tokens.spacing[2],
    padding: tokens.spacing[6],
    backgroundColor: tokens.colors.white,
  },

  section: {
    gap: tokens.spacing[3],
    paddingHorizontal: tokens.spacing[6],
  },

  card: {
    padding: tokens.spacing[4],
    gap: tokens.spacing[4],
    backgroundColor: tokens.colors.surface,
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[1],
  },

  price: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: tokens.spacing[2],
  },

  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: tokens.spacing[4],
  },

  detailValue: {
    flex: 1,
    textAlign: "right",
  },

  divider: {
    height: tokens.borderWidth.hairline,
    backgroundColor: tokens.colors.border,
  },

  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[3],
  },

  itemContent: {
    flex: 1,
    gap: tokens.spacing[1],
  },

  iconContainer: {
    padding: tokens.spacing[3],
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tokens.colors.surfaceSecondary,
    borderRadius: tokens.radius.md,
  },

  list: {
    gap: tokens.spacing[3],
  },

  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    padding: tokens.spacing[6],
    gap: tokens.spacing[2],
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
  },

  centerText: {
    textAlign: "center",
  },

  loading: {
    flex: 1,
    padding: tokens.spacing[6],
    gap: tokens.spacing[4],
    alignItems: "center",
    justifyContent: "center",
  },
});
