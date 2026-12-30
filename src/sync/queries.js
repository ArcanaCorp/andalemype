import { businessDay } from "./mutations.js";

const sum = (rows, fn) => rows.reduce((n, row) => n + Number(fn(row) || 0), 0);
const byTime = (a,b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at) || a.id.localeCompare(b.id);
const byName = (a,b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
const low = p => p.track_inventory && p.stock > 0 && p.stock <= p.minimum_stock;
const out = p => p.track_inventory && p.stock === 0;
const index = (rows, key = "id") => new Map(rows.map(row => [row[key], row]));
const active = x => !x.deleted_at;
function group(rows, key) {
    const groups = new Map();
    for (const row of rows) {
        const id = row[key];
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(row);
    }
    return groups;
}

export async function query(db, { action, payload: p = {}, business_id: id }) {
    const limit = Math.min(p.limit || 50, 100), offset = p.offset || 0;
    const search = (p.search || "").toLowerCase().trim();
    const matches = (...fields) => fields.some(value => String(value ?? "").toLowerCase().includes(search));
    const page = rows => ({ count: rows.length, offset, limit, rows: rows.slice(offset, offset + limit),
        next_offset: Math.min(offset + limit, rows.length), has_more: rows.length > offset + limit });
    const after = (rows, cursor) => {
        const start = p.cursor ? rows.findIndex(x => x.id === p.cursor.id) + 1 : 0;
        if (p.cursor && !start) throw new Error("Actualiza la lista para continuar.");
        const slice = rows.slice(start, start + limit);
        return { rows: slice, has_more: start + limit < rows.length, next_cursor: slice.length ? cursor(slice.at(-1)) : null };
    };
    if (action === "entity.get") return db.get(p.entity, p.id);
    if (action === "entity.list") {
        const rows = [];
        let key = p.after_id || "";
        while (rows.length < limit) {
            const batch = await db.list(p.entity, key, limit - rows.length);
            if (!batch.length) break;
            rows.push(...batch.filter(row => p.include_archived || active(row)));
            key = batch.at(-1).id || batch.at(-1).product_id;
            if (!key) break;
        }
        return { rows, next_id: rows.length ? key : null, has_more: rows.length === limit };
    }
    const business = await db.get("profile", id) || await db.meta("business");
    const settings = await db.get("business_settings", id);
    if (settings && business) business.settings = settings;
    if (action === "business.get") return business;
    if (action === "bootstrap") return { business, settings, preferences: await db.get("notification_preferences",id),
        storefront: await db.get("storefronts",id), schema_version: 1, cursor: await db.meta("cursor") };
    if (action === "products.options") return db.meta("options");
    const timezone = business?.timezone || "America/Lima";
    const today = p.date || businessDay(Date.now(), timezone);
    const inPeriod = date => (!p.from || date >= p.from) && (!p.to || date <= p.to);
    if (action === "sale.get" || action === "note.get") {
        const saleId = p.sale_id || p.id;
        const sale = await db.get("sales", saleId);
        if (!sale) return null;
        const related = async entity => (await db.list(entity)).filter(x => x.sale_id === saleId);
        const note = (await related("sale_notes"))[0];
        if (action === "note.get") return { note, sale_status: sale.status, voided_at: sale.voided_at, void_reason: sale.void_reason };
        return { sale, items: await related("sale_items"), payments: await related("sale_payments"), note };
    }
    if (action === "reports.sales") {
        const paid = p.payment_method_id && new Set((await db.list("sale_payments"))
            .filter(x => x.payment_method_id === p.payment_method_id).map(x => x.sale_id));
        const rows = (await db.list("sales")).filter(s => inPeriod(s.business_date) &&
            (p.status === "all" || (p.status || "completed") === s.status) && (!paid || paid.has(s.id)) &&
            matches(s.customer_snapshot?.name, s.customer_snapshot?.document_number, s.sale_number)).sort(byTime);
        const completed = rows.filter(x => x.status === "completed");
        const totalMinor = sum(completed, x => x.total_minor);
        return { ...page(rows), completedCount: completed.length, totalMinor,
            averageMinor: Math.round(totalMinor / (completed.length || 1)) };
    }

    const catalog = await db.list("products");
    const categories = index((await db.list("categories")).filter(active));
    const inventory = index(await db.list("inventory"), "product_id");
    const products = catalog.filter(active).map(row => {
        const balance = inventory.get(row.id), category = categories.get(row.category_id);
        return { ...row, stock: Number(balance?.quantity || 0), stock_version: balance?.version ?? 0,
            category: category || null, category_name: category?.name || row.category_name || null };
    });
    if (action === "products.list") {
        const images = group((await db.list("product_images")).filter(active), "product_id");
        const units = index((await db.meta("options"))?.units || []);
        const filtered = products.filter(x => (!p.id || p.id === x.id) && (!p.category_id || p.category_id === x.category_id)
            && matches(x.name,x.sku,x.barcode,x.category_name) && (!p.filter || p.filter === "all" ||
            (p.filter === "inactive" ? !x.is_active : x.is_active && (p.filter === "active" ||
            (p.filter === "low_stock" ? low(x) : out(x)))))).sort(byName);
        const result = after(filtered, row => ({ id: row.id, name: row.name.toLowerCase() }));
        result.rows.forEach(row => {
            row.images = (images.get(row.id) || []).sort((a,b) => a.sort_order - b.sort_order);
            row.measurement_unit = units.get(row.unit_id) || null;
        });
        return result;
    }
    const movementRows = async () => {
        const byId = index(catalog), suppliers = index(await db.list("suppliers"));
        const items = p.section === "movements" ? index(await db.list("sale_items")) : new Map();
        return (await db.list("movements")).sort(byTime).map(m => {
            const product = byId.get(m.product_id), line = items.get(m.sale_item_id);
            const cost = m.unit_cost_minor ?? line?.unit_cost_minor;
            return { ...m, product_name: line?.product_name ?? product?.name, product_sku: product?.sku,
                product_unit: product?.unit, product_barcode: product?.barcode, category_name: categories.get(product?.category_id)?.name,
                supplier_name: suppliers.get(m.supplier_id)?.name, unit_cost_minor: cost, sale_line_minor: line?.line_total_minor,
                movement_cost_minor: cost == null ? null : Math.round(Math.abs(m.quantity_delta) * cost) };
        });
    };
    if (action === "inventory.movements") {
        const rows = (await movementRows()).filter(m => matches(m.product_name,m.product_sku,m.product_barcode,m.category_name)
            && (!p.filter || p.filter === "all" || m.movement_type === p.filter ||
            (p.filter === "in" && m.quantity_delta > 0) || (p.filter === "out" && m.quantity_delta < 0)));
        return after(rows, m => ({ id: m.id, occurred_at: m.occurred_at }));
    }
    const tracked = products.filter(x => x.track_inventory);
    const valuation = (rows, key) => Math.round(sum(rows, x => x.stock * x[key]));
    if (action === "dashboard") {
        const enabled = products.filter(x => x.is_active);
        const sales = (await db.list("sales")).filter(x => x.business_date === today && x.status === "completed");
        const totalMinor = sum(sales, x => x.total_minor);
        return { business, date: today, currency: "PEN", sales: { totalMinor, count: sales.length,
            averageMinor: Math.round(totalMinor / (sales.length || 1)) }, inventory: { products: enabled.length,
            lowStock: enabled.filter(low).length, outOfStock: enabled.filter(out).length,
            totalValueMinor: valuation(enabled.filter(x => x.track_inventory), "cost_minor") },
            alerts: (await db.list("notifications")).filter(x => !x.resolved_at && !x.read_at).slice(0,3),
            recentMovements: (await movementRows()).slice(0,5) };
    }
    if (action === "reports.overview") {
        const sale_minor = valuation(tracked,"price_minor"), cost_minor = valuation(tracked,"cost_minor");
        return { timezone, currency: "PEN", generated_at: new Date().toISOString(), to: today,
            from: new Date(Date.parse(today) - 6 * 86400000).toISOString().slice(0,10),
            valuation: { sale_minor, cost_minor, potential_margin_minor: sale_minor - cost_minor,
                margin_percent: sale_minor ? (sale_minor - cost_minor) * 100 / sale_minor : null, tracked_products: tracked.length },
            alerts: { low_stock: tracked.filter(x => x.is_active && low(x)).length,
                out_of_stock: tracked.filter(x => x.is_active && out(x)).length } };
    }
    if (p.section === "alerts") return page(tracked.filter(x => x.is_active && (low(x) || out(x)))
        .sort((a,b) => a.stock - b.stock).map(x => ({ ...x, status: out(x) ? "out_of_stock" : "low_stock" })));
    if (p.section === "categories") return page([...group(tracked,"category_id")].map(([category_id, rows]) => {
        const sale_value_minor = valuation(rows,"price_minor"), cost_value_minor = valuation(rows,"cost_minor");
        return { category_id, category_name: rows[0].category_name || "Sin categoría", product_count: rows.length,
            sale_value_minor, cost_value_minor, potential_margin_minor: sale_value_minor - cost_value_minor };
    }).sort((a,b) => b.sale_value_minor - a.sale_value_minor));
    if (p.section === "movements") return page((await movementRows()).map(m => ({
        ...m, movement_date: businessDay(m.occurred_at,timezone) })).filter(m => inPeriod(m.movement_date)));
    if (p.section === "top_sellers") {
        const sold = new Set((await db.list("sales")).filter(s => s.status === "completed" && inPeriod(s.business_date)).map(s => s.id));
        const items = (await db.list("sale_items")).filter(x => sold.has(x.sale_id));
        return page([...group(items,"product_id")].map(([product_id, lines]) => ({
            product_id, product_name: lines[0].product_name, sku: lines[0].sku, unit: lines[0].unit,
            quantity: sum(lines,x => x.quantity), gross_sales_minor: sum(lines,x => x.line_total_minor),
            sale_count: new Set(lines.map(x => x.sale_id)).size
        })).sort((a,b) => b.quantity - a.quantity));
    }
    throw new Error("Consulta no disponible sin conexión.");
}
