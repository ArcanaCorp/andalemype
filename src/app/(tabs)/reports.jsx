import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Download, ArrowDownLeft, ArrowUpRight, TriangleAlert, PackageX } from "lucide-react-native";

import Text from "../../components/ui/Text";
import Button from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";
import { tokens } from "../../theme/tokens";
import { useBusiness } from "../../features/business/hooks/useBusiness";
import { useReports } from "../../features/reports/hooks/useReports";
import { exportReports, reportMoney, reportDate, movementTime } from "../../features/reports/services/reports.service";
import { movementTypes } from "../../features/movements/services/movements.service";

const quantity = (value) => Number(value).toLocaleString("es-PE", { maximumFractionDigits: 3 });
const signedQuantity = (value) => (Number(value) > 0 ? "+" : "") + quantity(value);

function Metric({ label, value, caption, emphasis, compact }) {
    return (
        <View style={[styles.metric, compact && styles.flexMetric, emphasis && styles.highlight]}>
            <Text size="sm" color="textSecondary">{label}</Text>
            <Text size="2xl" weight="bold">{value}</Text>
            {caption && <Text size="xs" color="textSecondary">{caption}</Text>}
        </View>
    );
}

function ReportSection({ title, subtitle, page, onMore, onRetry, empty, children }) {
    return (
        <View style={styles.section}>
            <View style={styles.heading}>
                <Text size="xl" weight="bold">{title}</Text>
                {subtitle && <Text size="sm" color="textSecondary">{subtitle}</Text>}
            </View>
            <View style={styles.panel}>
                {page.rows.length > 0 ? children : !page.error && !page.loading && <Text color="textSecondary">{empty}</Text>}
                {page.error && <>
                    <Text color="textSecondary" size="sm">{page.error}</Text>
                    <Button variant="link" disabled={page.loading} onPress={onRetry}>Reintentar</Button>
                </>}
                {page.loading && <ActivityIndicator color={tokens.colors.primary} />}
                {page.hasMore && !page.loading && !page.error && <Button variant="ghostSecondary" fullWidth onPress={onMore}>Ver más</Button>}
            </View>
        </View>
    );
}

export default function Reports() {
    const toast = useToast();
    const { businessId } = useBusiness();
    const { overview, sections, isLoading, isRefreshing, error, refresh, loadMore } = useReports();
    const [exporting, setExporting] = useState(false);
    const exportLock = useRef(false);
    const refreshRef = useRef(refresh);
    refreshRef.current = refresh;
    const focusedOnce = useRef(false);
    useFocusEffect(useCallback(() => {
        if (focusedOnce.current) refreshRef.current();
        focusedOnce.current = true;
    }, []));

    const handleExport = async () => {
        if (!businessId || exportLock.current) return;
        exportLock.current = true;
        setExporting(true);
        try {
            await exportReports(businessId);
        } catch (e) {
            toast.warning(e.message);
        } finally {
            exportLock.current = false;
            setExporting(false);
        }
    };

    const v = overview?.valuation;
    const range = overview ? reportDate(overview.from) + " – " + reportDate(overview.to) : "";
    const props = (name) => ({
        page: sections[name], onMore: () => loadMore(name), onRetry: () => loadMore(name, true),
    });

    return (
        <ScrollView style={styles.screen} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => refresh()} colors={[tokens.colors.primary]} tintColor={tokens.colors.primary} />}>
            <View style={styles.header}>
                <Text size="3xl" weight="bold">Reportes</Text>
                <Button variant="ghostSecondary" size="sm" icon={Download} disabled={exporting || isLoading || !overview} onPress={handleExport}>
                    {exporting ? "Exportando..." : "Exportar"}
                </Button>
            </View>
            {isLoading ? (
                <View style={styles.center}><ActivityIndicator color={tokens.colors.primary} /><Text color="textSecondary">Cargando reportes...</Text></View>
            ) : !overview ? (
                <View style={styles.center}><Text color="textSecondary">{error || "No hay reportes disponibles."}</Text>
                    <Button variant="ghostSecondary" onPress={() => refresh()}>Reintentar</Button>
                </View>
            ) : <>
                {error && <View style={styles.section}><Text size="sm" color="textSecondary">{error}</Text><Button variant="link" onPress={() => refresh()}>Reintentar</Button></View>}
                <View style={styles.section}>
                    <Metric label="Valor de venta" value={reportMoney(v.sale_minor)} emphasis />
                    <View style={styles.gridRow}>
                        <Metric compact label="Costo registrado" value={reportMoney(v.cost_minor)} />
                        <Metric compact label="Margen bruto potencial" value={reportMoney(v.potential_margin_minor)}
                            caption={v.margin_percent == null ? undefined : Number(v.margin_percent).toLocaleString("es-PE") + "% sobre venta"} />
                    </View>
                    <Text size="xs" color="textSecondary">Estimación con el precio y costo actual registrado por producto. No es ganancia realizada.</Text>
                </View>

                <ReportSection {...props("movements")} title="Movimientos semanales" subtitle={range} empty="No hay movimientos en este período.">
                    {sections.movements.rows.map((r) => {
                        const positive = Number(r.quantity_delta) > 0;
                        const Icon = positive ? ArrowDownLeft : ArrowUpRight;
                        return (
                            <View style={styles.listRow} key={r.id}>
                                <View style={styles.row}>
                                    <View style={styles.icon}><Icon size={tokens.iconSize.lg} color={tokens.colors.primary} /></View>
                                    <View style={styles.flex}>
                                        <Text weight="semibold">{r.product_name}</Text>
                                        <Text size="xs" color="textSecondary">{movementTypes[r.movement_type] || r.movement_type} · {r.product_sku || "Sin SKU"}</Text>
                                        <Text size="xs" color="textSecondary">{reportDate(r.movement_date)} · {movementTime(r.occurred_at, overview.timezone)}</Text>
                                    </View>
                                    <View style={styles.alignEnd}>
                                        <Text weight="bold">{signedQuantity(r.quantity_delta)} {r.product_unit}</Text>
                                        <Text size="xs" color="textSecondary">Stock: {quantity(r.stock_after)}</Text>
                                    </View>
                                </View>
                                <View style={styles.between}>
                                    <Text size="xs" color="textSecondary">Valor al costo</Text>
                                    <Text size="sm" weight="medium">{r.movement_cost_minor == null ? "Sin costo registrado" : reportMoney(r.movement_cost_minor)}</Text>
                                </View>
                                {r.sale_line_minor != null && <View style={styles.between}><Text size="xs" color="textSecondary">Importe bruto de venta</Text><Text size="sm">{reportMoney(r.sale_line_minor)}</Text></View>}
                                {r.supplier_name && <Text size="xs" color="textSecondary">Proveedor: {r.supplier_name}</Text>}
                                {r.reason && <Text size="xs" color="textSecondary">{r.reason}</Text>}
                            </View>
                        );
                    })}
                </ReportSection>

                <ReportSection {...props("categories")} title="Distribución por categoría" subtitle="Participación en el valor de venta del inventario" empty="No hay inventario por categoría.">
                    {sections.categories.rows.map((r) => {
                        const share = Number(v.sale_minor) > 0 ? Number(r.sale_value_minor) * 100 / Number(v.sale_minor) : 0;
                        return (
                            <View style={styles.listRow} key={r.category_id || "uncategorized"}>
                                <View style={styles.between}>
                                    <View style={styles.flex}><Text weight="semibold">{r.category_name}</Text><Text size="xs" color="textSecondary">{r.product_count} productos</Text></View>
                                    <Text weight="bold">{reportMoney(r.sale_value_minor)}</Text>
                                </View>
                                <View style={styles.barTrack}><View style={[styles.barFill, { width: Math.min(100, Math.max(0, share)) + "%" }]} /></View>
                                <View style={styles.between}>
                                    <Text size="xs" color="textSecondary">Costo: {reportMoney(r.cost_value_minor)}</Text>
                                    <Text size="xs" color="textSecondary">{share.toFixed(1)}%</Text>
                                </View>
                            </View>
                        );
                    })}
                </ReportSection>

                <View style={styles.section}>
                    <Text size="xl" weight="bold">Alertas de stock</Text>
                    <View style={styles.gridRow}>
                        <View style={[styles.metric, styles.flexMetric]}>
                            <TriangleAlert size={tokens.iconSize.lg} color={tokens.colors.primary} />
                            <Text size="2xl" weight="bold">{overview.alerts.low_stock}</Text>
                            <Text size="sm" color="textSecondary">Stock bajo</Text>
                        </View>
                        <View style={[styles.metric, styles.flexMetric]}>
                            <PackageX size={tokens.iconSize.lg} color={tokens.colors.gray} />
                            <Text size="2xl" weight="bold">{overview.alerts.out_of_stock}</Text>
                            <Text size="sm" color="textSecondary">Agotados</Text>
                        </View>
                    </View>
                    <View style={styles.panel}>
                        {sections.alerts.rows.length === 0 && !sections.alerts.error && !sections.alerts.loading && <Text color="textSecondary">No hay productos con stock bajo o agotado.</Text>}
                        {sections.alerts.rows.map((r) => <View style={styles.listRow} key={r.id}>
                            <View style={styles.between}><View style={styles.flex}><Text weight="semibold">{r.name}</Text><Text size="xs" color="textSecondary">{r.sku || "Sin SKU"} · {r.category_name}</Text></View>
                                <Text weight="medium">{r.status === "out_of_stock" ? "Agotado" : "Stock bajo"}</Text></View>
                            <Text size="sm" color="textSecondary">Actual: {quantity(r.stock)} {r.unit} · Mínimo: {r.minimum_stock == null ? "No definido" : quantity(r.minimum_stock)}</Text>
                        </View>)}
                        {sections.alerts.error && <><Text color="textSecondary">{sections.alerts.error}</Text><Button variant="link" onPress={() => loadMore("alerts", true)}>Reintentar</Button></>}
                        {sections.alerts.loading && <ActivityIndicator color={tokens.colors.primary} />}
                        {sections.alerts.hasMore && !sections.alerts.loading && !sections.alerts.error && <Button variant="ghostSecondary" fullWidth onPress={() => loadMore("alerts")}>Ver más</Button>}
                    </View>
                </View>

                <ReportSection {...props("top_sellers")} title="Productos más vendidos" subtitle={range + " · Ventas completadas, orden por cantidad"} empty="Todavía no hay ventas completadas en este período.">
                    {sections.top_sellers.rows.map((r, i) => (
                        <View style={styles.listRow} key={r.product_id + ":" + r.unit}>
                            <View style={styles.row}>
                                <View style={styles.rank}><Text weight="bold">{i + 1}</Text></View>
                                <View style={styles.flex}><Text weight="semibold">{r.product_name}</Text><Text size="xs" color="textSecondary">{quantity(r.quantity)} {r.unit} · {r.sale_count} ventas</Text></View>
                                <Text weight="bold">{reportMoney(r.gross_sales_minor)}</Text>
                            </View>
                        </View>
                    ))}
                    {!!sections.top_sellers.rows.length && <Text size="xs" color="textSecondary">Importes brutos por línea, antes del descuento general de la venta.</Text>}
                </ReportSection>
            </>}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    container: { paddingBottom: tokens.spacing[8], gap: tokens.spacing[6] },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.spacing[4], padding: tokens.spacing[4], backgroundColor: tokens.colors.white },
    section: { paddingHorizontal: tokens.spacing[4], gap: tokens.spacing[3] },
    heading: { gap: tokens.spacing[1] },
    metric: { gap: tokens.spacing[2], padding: tokens.spacing[4], borderRadius: tokens.radius.lg, backgroundColor: tokens.colors.surface, borderWidth: tokens.borderWidth.hairline, borderColor: tokens.colors.border },
    flexMetric: { flex: 1, minWidth: 0 },
    highlight: { borderColor: tokens.colors.primary },
    gridRow: { flexDirection: "row", gap: tokens.spacing[3] },
    panel: { gap: tokens.spacing[3], padding: tokens.spacing[4], borderRadius: tokens.radius.lg, backgroundColor: tokens.colors.surface, borderWidth: tokens.borderWidth.hairline, borderColor: tokens.colors.border },
    listRow: { gap: tokens.spacing[2], paddingBottom: tokens.spacing[3], borderBottomWidth: tokens.borderWidth.hairline, borderBottomColor: tokens.colors.border },
    row: { flexDirection: "row", alignItems: "center", gap: tokens.spacing[2] },
    between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.spacing[2] },
    flex: { flex: 1, gap: tokens.spacing[1] },
    alignEnd: { alignItems: "flex-end", gap: tokens.spacing[1] },
    icon: { padding: tokens.spacing[2], borderRadius: tokens.radius.md, backgroundColor: tokens.colors.surfaceSecondary },
    rank: { padding: tokens.spacing[2], borderRadius: tokens.radius.md, backgroundColor: tokens.colors.surfaceSecondary, alignItems: "center" },
    barTrack: { height: tokens.spacing[2], borderRadius: tokens.radius.full, backgroundColor: tokens.colors.surfaceSecondary, overflow: "hidden" },
    barFill: { height: "100%", borderRadius: tokens.radius.full, backgroundColor: tokens.colors.primary },
    center: { alignItems: "center", gap: tokens.spacing[3], padding: tokens.spacing[6] },
});
