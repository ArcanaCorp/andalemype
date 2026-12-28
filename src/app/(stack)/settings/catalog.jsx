import { useRef, useState } from "react";

import {
    ActivityIndicator,
    Alert,
    Linking,
    RefreshControl,
    ScrollView,
    Share,
    StyleSheet,
    Switch,
    View,
} from "react-native";

import { useRouter } from "expo-router";

import {
    Check,
    CircleAlert,
    ExternalLink,
    Eye,
    EyeOff,
    Globe,
    MessageCircle,
    Package,
    RefreshCw,
    Search,
    Settings2,
    Share2,
    Store,
} from "lucide-react-native";

import BottomSheet from "../../../components/ui/BottomSheet";
import Button from "../../../components/ui/Button";
import ChipGroup from "../../../components/ui/ChipGroup";
import Input from "../../../components/ui/Input";
import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import { useToast } from "../../../components/ui/Toast";

import { tokens } from "../../../theme/tokens";

import { useCatalog } from "../../../features/catalog/hooks/useCatalog";

import { formatCatalogMoney } from "../../../features/catalog/services/catalog.service";

const filters = [
  {
    label: "Todos",
    value: "all",
  },
  {
    label: "Publicados",
    value: "published",
  },
  {
    label: "No publicados",
    value: "unpublished",
  },
];

// TARJETA DE PRODUCTO

function CatalogProductCard({ product, disabled, onToggle }) {
  const available = !product.track_inventory || Number(product.stock) > 0;

  return (
    <View style={styles.productCard}>
      <View style={styles.productIcon}>
        <Package size={tokens.iconSize.lg} color={tokens.colors.gray} />
      </View>

      <View style={styles.productContent}>
        <Text weight="semibold">{product.name}</Text>

        <Text size="xs" color="textSecondary">
          {product.category_name || "Sin categoría"}
        </Text>

        <Text weight="medium">{formatCatalogMoney(product.price_minor)}</Text>

        <Text size="xs" color="textSecondary">
          {available ? "Disponible" : "Agotado"}
        </Text>
      </View>

      <View style={styles.productStatus}>
        <Switch
          value={product.is_published}
          disabled={disabled}
          onValueChange={onToggle}
          trackColor={{
            false: tokens.colors.border,
            true: tokens.colors.primary,
          }}
          thumbColor={tokens.colors.white}
          accessibilityLabel={`Publicar ${product.name}`}
        />

        <Text size="xs" color="textSecondary">
          {product.is_published ? "Publicado" : "Oculto"}
        </Text>
      </View>
    </View>
  );
}

export default function Catalog() {
  const router = useRouter();
  const toast = useToast();

  const operationRef = useRef(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [settingsVisible, setSettingsVisible] = useState(false);

  const [description, setDescription] = useState("");
  const [showPrices, setShowPrices] = useState(true);

  const [editingStorefront, setEditingStorefront] = useState(null);

  const {
    businessId,
    business,
    storefront,
    products,
    filteredProducts,
    publishedCount,
    total,
    publicUrl,
    whatsapp,
    isPublished,
    isLoading,
    isRefreshing,
    isSaving,
    error,
    refresh,
    updateSettings,
    toggleCatalog,
    toggleProduct,
  } = useCatalog({
    search,
    filter,
  });

  const busy = isSaving || isRefreshing;

  const canPublish =
    Boolean(publicUrl) && Boolean(whatsapp) && publishedCount > 0;

  // PUBLICAR O DESPUBLICAR

  const handleToggleCatalog = () => {
    if (busy || operationRef.current || !storefront) return;

    if (!isPublished) {
      if (!publicUrl) {
        toast.warning(
          "La página web del catálogo todavía no está configurada.",
        );

        return;
      }

      if (!whatsapp) {
        toast.warning(
          "Registra un número de WhatsApp válido en los datos de tu negocio.",
        );

        return;
      }

      if (!publishedCount) {
        toast.warning("Publica al menos un producto para activar tu catálogo.");

        return;
      }
    }

    Alert.alert(
      isPublished ? "Despublicar catálogo" : "Publicar catálogo",

      isPublished
        ? "Tu página dejará de estar disponible públicamente."
        : "Tu nombre comercial, logo, WhatsApp y productos seleccionados estarán disponibles públicamente.",

      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: isPublished ? "Despublicar" : "Publicar",

          onPress: async () => {
            if (operationRef.current) return;

            operationRef.current = true;

            try {
              await toggleCatalog(storefront);

              toast.success(
                isPublished
                  ? "Catálogo despublicado."
                  : "Catálogo publicado correctamente.",
              );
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

  // ABRIR PÁGINA WEB

  const handleOpenCatalog = async () => {
    if (!publicUrl || !isPublished) {
      toast.warning("El catálogo todavía no está disponible.");

      return;
    }

    try {
      await Linking.openURL(publicUrl);
    } catch {
      toast.warning("No se pudo abrir la página web.");
    }
  };

  // COMPARTIR CATÁLOGO

  const handleShareCatalog = async () => {
    if (!publicUrl || !isPublished) {
      toast.warning("Publica tu catálogo antes de compartirlo.");

      return;
    }

    try {
      await Share.share({
        message:
          `Conoce el catálogo de ${business?.display_name || "nuestro negocio"}.\n\n` +
          publicUrl,
      });
    } catch {
      toast.warning("No se pudo compartir el catálogo.");
    }
  };

  // ABRIR CONFIGURACIÓN

  const handleOpenSettings = () => {
    if (busy || !storefront) return;

    setEditingStorefront({
      ...storefront,
      businessId,
    });

    setDescription(storefront.description || "");
    setShowPrices(storefront.show_prices);

    setSettingsVisible(true);
  };

  // GUARDAR CONFIGURACIÓN

  const handleSaveSettings = async () => {
    if (busy || operationRef.current || !editingStorefront) return;

    if (editingStorefront.businessId !== businessId) {
      toast.warning("El negocio seleccionado cambió.");
      setSettingsVisible(false);
      return;
    }

    operationRef.current = true;

    try {
      await updateSettings(editingStorefront, {
        description: description.trim() || null,
        show_prices: showPrices,
      });

      setSettingsVisible(false);

      toast.success("Configuración del catálogo actualizada.");
    } catch (error) {
      toast.warning(error.message);
    } finally {
      operationRef.current = false;
    }
  };

  // PUBLICAR O DESPUBLICAR PRODUCTO

  const handleToggleProduct = async (product) => {
    if (busy || operationRef.current) return;

    operationRef.current = true;

    try {
      await toggleProduct(product);

      toast.success(
        product.is_published
          ? "Producto ocultado del catálogo."
          : "Producto publicado en el catálogo.",
      );
    } catch (error) {
      toast.warning(error.message);
    } finally {
      operationRef.current = false;
    }
  };

  if (isLoading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={tokens.colors.primary} />

          <Text color="textSecondary">Cargando catálogo...</Text>
        </View>
      </Screen>
    );
  }

  if (!storefront || error) {
    return (
      <Screen>
        <View style={styles.center}>
          <CircleAlert size={tokens.iconSize.xl} color={tokens.colors.gray} />

          <Text weight="semibold">No pudimos cargar el catálogo</Text>

          <Text color="textSecondary" style={styles.centerText}>
            {error || "No encontramos la configuración del catálogo."}
          </Text>

          <Button variant="outline" icon={RefreshCw} onPress={refresh}>
            Reintentar
          </Button>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            enabled={!busy && !settingsVisible}
            colors={[tokens.colors.primary]}
            tintColor={tokens.colors.primary}
          />
        }
      >
        {/* ENCABEZADO */}

        <View style={styles.header}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text size="3xl" weight="bold">
                Catálogo
              </Text>
            </View>

            <Button
              variant="ghostSecondary"
              icon={Settings2}
              iconOnly
              disabled={busy}
              accessibilityLabel="Configurar catálogo"
              onPress={handleOpenSettings}
            />
          </View>

          <Text color="textSecondary" size="sm">
            Publica tus productos y recibe pedidos por WhatsApp.
          </Text>
        </View>

        {/* PÁGINA WEB DEL NEGOCIO */}

        <View style={styles.section}>
          <View style={styles.storefrontCard}>
            <View style={styles.row}>
              <View style={styles.iconContainer}>
                <Globe
                  size={tokens.iconSize.xl}
                  color={tokens.colors.primary}
                />
              </View>

              <View style={styles.flex}>
                <Text size="xl" weight="bold">
                  Tu catálogo virtual
                </Text>

                <Text size="sm" color="textSecondary">
                  {isPublished ? "Publicado" : "No publicado"}
                </Text>
              </View>

              <Switch
                value={isPublished}
                disabled={busy}
                onValueChange={handleToggleCatalog}
                trackColor={{
                  false: tokens.colors.border,
                  true: tokens.colors.primary,
                }}
                thumbColor={tokens.colors.white}
                accessibilityLabel="Publicar catálogo"
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.storeInformation}>
              <Store size={tokens.iconSize.md} color={tokens.colors.gray} />

              <View style={styles.flex}>
                <Text weight="semibold">{business?.display_name}</Text>

                {storefront.description ? (
                  <Text size="sm" color="textSecondary">
                    {storefront.description}
                  </Text>
                ) : null}
              </View>
            </View>

            {publicUrl ? (
              <View style={styles.urlContainer}>
                <Globe size={tokens.iconSize.sm} color={tokens.colors.gray} />

                <View style={styles.flex}>
                  <Text size="xs" color="textSecondary">
                    Enlace público
                  </Text>

                  <Text size="sm" weight="medium" selectable>
                    {publicUrl}
                  </Text>
                </View>
              </View>
            ) : (
              <Text size="sm" color="textSecondary">
                El dominio público del catálogo todavía no está configurado.
              </Text>
            )}

            <View style={styles.row}>
              <View style={styles.flex}>
                <Button
                  fullWidth
                  variant="outline"
                  icon={ExternalLink}
                  disabled={!isPublished || !publicUrl}
                  onPress={handleOpenCatalog}
                >
                  Ver página
                </Button>
              </View>

              <View style={styles.flex}>
                <Button
                  fullWidth
                  icon={Share2}
                  disabled={!isPublished || !publicUrl}
                  onPress={handleShareCatalog}
                >
                  Compartir
                </Button>
              </View>
            </View>

            {!isPublished && !canPublish && (
              <Text size="xs" color="textSecondary">
                Para publicar necesitas configurar el sitio web, un WhatsApp
                válido y seleccionar al menos un producto.
              </Text>
            )}
          </View>
        </View>

        {/* PEDIDOS POR WHATSAPP */}

        <View style={styles.section}>
          <Text size="lg" weight="semibold">
            Recepción de pedidos
          </Text>

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.iconContainer}>
                <MessageCircle
                  size={tokens.iconSize.lg}
                  color={tokens.colors.primary}
                />
              </View>

              <View style={styles.flex}>
                <Text weight="semibold">WhatsApp del negocio</Text>

                <Text size="sm" color="textSecondary">
                  {whatsapp
                    ? `+${whatsapp}`
                    : "Sin configurar o número inválido"}
                </Text>
              </View>

              <Button
                variant="link"
                size="sm"
                onPress={() => router.push("/(stack)/business")}
              >
                {whatsapp ? "Editar" : "Configurar"}
              </Button>
            </View>

            <Text size="xs" color="textSecondary">
              Los clientes podrán enviarte sus pedidos directamente por WhatsApp
              desde tu catálogo.
            </Text>
          </View>
        </View>

        {/* RESUMEN */}

        <View style={styles.section}>
          <Text size="lg" weight="semibold">
            Productos del catálogo
          </Text>

          <View style={styles.row}>
            <View style={styles.metric}>
              <Eye size={tokens.iconSize.lg} color={tokens.colors.primary} />

              <Text size="sm" color="textSecondary">
                Publicados
              </Text>

              <Text size="2xl" weight="bold">
                {publishedCount}
              </Text>
            </View>

            <View style={styles.metric}>
              <EyeOff size={tokens.iconSize.lg} color={tokens.colors.gray} />

              <Text size="sm" color="textSecondary">
                No publicados
              </Text>

              <Text size="2xl" weight="bold">
                {total - publishedCount}
              </Text>
            </View>
          </View>

          <Input
            placeholder="Buscar producto"
            icon={Search}
            value={search}
            onChangeText={setSearch}
          />

          <ChipGroup options={filters} value={filter} onChange={setFilter} />

          {/* LISTA DE PRODUCTOS */}

          {!filteredProducts.length ? (
            <View style={styles.empty}>
              <Package size={tokens.iconSize.xl} color={tokens.colors.gray} />

              <Text weight="semibold">
                {products.length
                  ? "No encontramos productos"
                  : "No tienes productos activos"}
              </Text>

              <Text size="sm" color="textSecondary" style={styles.centerText}>
                {products.length
                  ? "Prueba con otro filtro o búsqueda."
                  : "Registra productos para agregarlos a tu catálogo."}
              </Text>
            </View>
          ) : (
            filteredProducts.map((product) => (
              <CatalogProductCard
                key={product.id}
                product={product}
                disabled={busy}
                onToggle={() => handleToggleProduct(product)}
              />
            ))
          )}
        </View>
      </ScrollView>

      {/* CONFIGURACIÓN DEL CATÁLOGO */}

      <BottomSheet
        visible={settingsVisible}
        title="Configurar catálogo"
        onClose={() => {
          if (!operationRef.current && !busy) {
            setSettingsVisible(false);
          }
        }}
        dismissible={!busy}
        showClose={!busy}
        footer={
          <Button
            fullWidth
            icon={Check}
            loading={isSaving}
            disabled={busy}
            onPress={handleSaveSettings}
          >
            Guardar cambios
          </Button>
        }
      >
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* DESCRIPCIÓN */}

          <View style={styles.field}>
            <Text weight="medium">Descripción comercial</Text>

            <Input
              placeholder="Describe tu negocio"
              value={description}
              maxLength={2000}
              disabled={busy}
              editable={!busy}
              onChangeText={setDescription}
            />

            <Text size="xs" color="textSecondary">
              Esta información aparecerá en tu página pública.
            </Text>
          </View>

          <View style={styles.divider} />

          {/* MOSTRAR PRECIOS */}

          <View style={styles.row}>
            <View style={styles.flex}>
              <Text weight="medium">Mostrar precios</Text>

              <Text size="sm" color="textSecondary">
                Permite que tus clientes consulten el precio de cada producto.
              </Text>
            </View>

            <Switch
              value={showPrices}
              disabled={busy}
              onValueChange={setShowPrices}
              trackColor={{
                false: tokens.colors.border,
                true: tokens.colors.primary,
              }}
              thumbColor={tokens.colors.white}
            />
          </View>
        </ScrollView>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },

  container: {
    gap: tokens.spacing[6],
    paddingBottom: tokens.spacing[8],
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

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[3],
  },

  flex: {
    flex: 1,
    gap: tokens.spacing[1],
  },

  card: {
    padding: tokens.spacing[4],
    gap: tokens.spacing[3],
    backgroundColor: tokens.colors.white,
    borderRadius: tokens.radius.lg,
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
  },

  storefrontCard: {
    padding: tokens.spacing[4],
    gap: tokens.spacing[4],
    backgroundColor: tokens.colors.white,
    borderRadius: tokens.radius.xl,
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
  },

  iconContainer: {
    width: tokens.spacing[12],
    height: tokens.spacing[12],
    alignItems: "center",
    justifyContent: "center",
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.colors.surfaceSecondary,
  },

  divider: {
    height: tokens.borderWidth.hairline,
    backgroundColor: tokens.colors.border,
  },

  storeInformation: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: tokens.spacing[3],
  },

  urlContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[3],
    padding: tokens.spacing[3],
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.colors.surfaceSecondary,
  },

  metric: {
    flex: 1,
    gap: tokens.spacing[2],
    padding: tokens.spacing[4],
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.colors.white,
  },

  productCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing[3],
    padding: tokens.spacing[3],
    borderRadius: tokens.radius.lg,
    borderWidth: tokens.borderWidth.hairline,
    borderColor: tokens.colors.border,
    backgroundColor: tokens.colors.white,
  },

  productIcon: {
    width: tokens.spacing[12],
    height: tokens.spacing[12],
    borderRadius: tokens.radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tokens.colors.surfaceSecondary,
  },

  productContent: {
    flex: 1,
    gap: tokens.spacing[1],
  },

  productStatus: {
    alignItems: "center",
    gap: tokens.spacing[1],
  },

  sheetScroll: {
    flexShrink: 1,
  },

  sheetContent: {
    paddingHorizontal: tokens.spacing[4],
    paddingBottom: tokens.spacing[4],
    gap: tokens.spacing[5],
  },

  field: {
    gap: tokens.spacing[2],
  },

  empty: {
    alignItems: "center",
    justifyContent: "center",
    padding: tokens.spacing[6],
    gap: tokens.spacing[3],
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
