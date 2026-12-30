export function businessDay(date, timezone = "America/Lima") {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: timezone || "America/Lima" }).format(new Date(date));
}

export async function project(store, body, layer, actor) {
    const { action, payload: p, business_id } = body;
    const now = p.occurred_at || new Date().toISOString();
    const put = async (entity, id, data) => {
        const row = { business_id, created_at: now, updated_at: now, ...data };
        await store.put(entity, id, row, layer);
        return row;
    };
    const required = async (entity, id) => {
        const row = await store.get(entity, id);
        if (!row || row.deleted_at) throw new Error("Registro no disponible en este dispositivo.");
        return row;
    };
    const move = async (product_id, id, movement_type, delta, extra = {}) => {
        const balance = await store.get("inventory", product_id);
        const stock_before = Number(balance?.quantity || 0);
        const stock_after = Math.round((stock_before + Number(delta)) * 1000) / 1000;
        if (!Number.isFinite(stock_after) || stock_after < 0) throw new Error("Stock insuficiente.");
        await put("inventory", product_id, { product_id, quantity: stock_after, version: Number(balance?.version || 0) + 1 });
        return put("movements", id, { id, product_id, movement_type, stock_before, stock_after,
            quantity_delta: Number(delta), occurred_at: now, created_by: actor, ...extra });
    };

    if (action === "business.update") {
        const current = await store.get("profile", business_id) || await store.meta("business");
        if (!current || current.updated_at !== p.expected_updated_at) throw new Error("Actualiza los datos del negocio.");
        return put("profile", business_id, { ...current, ...p.data, updated_at: now });
    }
    if (action === "notification.read") {
        const current = await required("notifications", p.id);
        return put("notifications", p.id, { ...current, read_at: now });
    }
    if (action === "entity.save" || action === "entity.archive") {
        const id = p.id || business_id;
        const current = await store.get(p.entity, id);
        if (Number(p.expected_version ?? 0) !== Number(current?.version ?? 0)) {
            throw new Error("La versión local cambió. Actualiza antes de editar.");
        }
        return put(p.entity, id, {
            ...(p.id ? { id } : {}), ...current, ...p.data, version: Number(current?.version || 0) + 1,
            updated_at: now, deleted_at: action === "entity.archive" ? now : null
        });
    }
    if (action === "products.import") {
        const products = [];
        const categories = await store.list("categories");
        for (const row of p.rows) {
            const { id, name, initial_stock, category_name, ...data } = row;
            if (!id || await store.get("products", id)) throw new Error("Producto duplicado.");
            const category = categories.find(c => !c.deleted_at && c.name.toLowerCase() === category_name?.toLowerCase());
            await put("products", id, { ...data, id, name, version: 1, is_published: false,
                category_name, category_id: data.category_id || category?.id || null });
            await put("inventory", id, { product_id: id, quantity: 0, version: 1 });
            if (row.image_id && row.image_path) {
                await put("product_images", row.image_id, { id: row.image_id, product_id: id,
                    object_path: row.image_path, sort_order: 0, version: 1 });
            }
            if (Number(initial_stock) > 0) await move(id, "opening-" + id, "opening", initial_stock, { reason: "Stock inicial" });
            products.push({ id, name });
        }
        return { products, created: products.length };
    }
    if (action === "inventory.move") {
        const product = await required("products", p.product_id);
        const balance = await store.get("inventory", product.id);
        if (p.target_quantity != null && Number(p.expected_version) !== Number(balance?.version || 0)) {
            throw new Error("Actualiza el stock antes de ajustar.");
        }
        const delta = p.quantity_delta ?? Number(p.target_quantity) - Number(balance?.quantity || 0);
        return move(product.id, p.id, p.type, delta, { supplier_id: p.supplier_id ?? null,
            unit_cost_minor: p.unit_cost_minor ?? null, reason: p.reason });
    }
    if (action === "sale.void") {
        const sale = await required("sales", p.id);
        if (sale.status !== "completed") throw new Error("Venta ya anulada.");
        if (p.expected_version !== sale.version) throw new Error("Actualiza la venta antes de anular.");
        const related = async entity => (await store.list(entity)).filter(x => x.sale_id === p.id);
        const items = await related("sale_items");
        for (const item of items) {
            if (item.track_inventory) await move(item.product_id, "void-" + item.id, "sale_void", item.quantity,
                { sale_id: p.id, sale_item_id: item.id, reason: p.reason });
        }
        return { sale: await put("sales", p.id, { ...sale, version: sale.version + 1, status: "voided", voided_at: now, void_reason: p.reason }),
            items, payments: await related("sale_payments"), note: (await related("sale_notes"))[0] };
    }
    if (action !== "sale.create") throw new Error("Esta operación requiere conexión.");
    const business = await store.get("profile", business_id) || await store.meta("business");
    const settings = await store.get("business_settings", business_id);
    if (business && settings) business.settings = settings;
    const customer = p.customer_id ? await required("customers", p.customer_id) : null;
    const items = [], payments = [];
    let subtotal_minor = 0;
    for (const line of p.items) {
        const product = await required("products", line.product_id);
        if (!product.is_active || !(line.quantity > 0)) throw new Error("Producto no disponible.");
        const line_total_minor = Math.round(Math.round(line.quantity * 1000) * line.unit_price_minor / 1000);
        subtotal_minor += line_total_minor;
        items.push(await put("sale_items", line.id, { ...line, sale_id: p.id, product_name: product.name,
            unit: product.unit, sku: product.sku, unit_cost_minor: product.cost_minor,
            track_inventory: product.track_inventory, line_total_minor }));
        if (product.track_inventory) await move(product.id, "sale-" + line.id, "sale", -line.quantity,
            { sale_id: p.id, sale_item_id: line.id, reason: "Venta" });
    }
    for (const payment of p.payments) {
        const method = await required("payment_methods", payment.payment_method_id);
        if (!method.is_active || payment.amount_minor <= 0) throw new Error("Método de pago no disponible.");
        payments.push(await put("sale_payments", payment.id, { ...payment, sale_id: p.id,
            method_name: method.name, method_kind: method.kind }));
    }
    const discount_minor = Number(p.discount_minor || 0);
    const total_minor = subtotal_minor - discount_minor;
    if (!items.length || total_minor < 0 || payments.reduce((sum, x) => sum + x.amount_minor, 0) !== total_minor) {
        throw new Error("El importe de la venta no coincide con los pagos.");
    }
    const number = "LOCAL-" + p.id.slice(0, 8).toUpperCase();
    const totals = { subtotal_minor, discount_minor, total_minor, occurred_at: now };
    const sale = await put("sales", p.id, { ...totals, id: p.id, version: 1, sale_number: number, business_snapshot: business,
        customer_id: p.customer_id, customer_snapshot: customer, currency_code: "PEN", notes: p.notes,
        status: "completed", created_by: actor, business_date: businessDay(now, business?.timezone) });
    const note = await put("sale_notes", p.note_id, { id: p.note_id, sale_id: p.id, note_number: number,
        document_data: { ...totals, number, business, customer, currency: "PEN", payments,
            items: items.map(({ product_name, sku, quantity, unit, unit_price_minor, line_total_minor }) =>
                ({ product_name, sku, quantity, unit, unit_price_minor, line_total_minor })),
            footer: "Numeración provisional · Pendiente de sincronizar" } });
    return { sale, items, payments, note };
}
