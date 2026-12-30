import { project } from "./mutations.js";
import { query } from "./queries.js";

const names = { inventory_balances: "inventory", inventory_movements: "movements" };
const entities = ["products","categories","product_images","inventory","movements","sales","sale_items",
    "sale_notes","sale_payments","payment_methods","customers","suppliers","notifications"];
const writes = new Set(["products.import","entity.save","entity.archive","inventory.move","sale.create","sale.void","notification.read","business.update"]);
const reads = new Set(["bootstrap","business.get","products.options","entity.get","entity.list","dashboard",
    "products.list","inventory.movements","sale.get","note.get","reports.sales","reports.rows","reports.overview"]);
export const supported = action => writes.has(action) || reads.has(action);
export const unavailable = response => response?.error?.name === "FunctionsFetchError" ||
    [502,503,504].includes(response?.error?.context?.status);

// Reapply only unconfirmed deltas, never a balance computed before the other device sold.
async function reconcileStock(db) {
    await db.clearRejected();
    const balances = new Map();
    const confirmed = new Set();
    for (const { layer, id, value } of await db.stockLayers()) {
        if (confirmed.has(layer)) continue;
        const movement = JSON.parse(value);
        // A different device may have uploaded this exact sale before our receipt
        // arrived. Keep its queue entry for idempotent confirmation, not its effects.
        if (movement.sale_id) {
            const sale = await db.base("sales", movement.sale_id);
            if (sale && (movement.movement_type === "sale" || sale.status === "voided")) {
                confirmed.add(layer);
                await db.clearLayer(layer);
                continue;
            }
        } else if (await db.base("movements", id)) {
            // Manual movements keep their UUID on the server. The downloaded
            // balance already includes this delta even if its receipt was lost.
            await db.clearLayer(layer);
            continue;
        }
        const product = movement.product_id;
        if (!balances.has(product)) {
            balances.set(product, await db.base("inventory", product) ||
                { product_id: product, business_id: movement.business_id, quantity: 0, version: 1 });
        }
        const balance = balances.get(product);
        const before = Number(balance.quantity);
        const after = Math.round((before + Number(movement.quantity_delta)) * 1000) / 1000;
        // Reserve the remaining units until the server accepts or rejects this operation.
        balance.quantity = Math.max(0, after);
        balance.version = Number(balance.version || 0) + 1;
        await db.put("inventory", product, balance, layer);
        await db.put("movements", id, { ...movement, stock_before: before, stock_after: balance.quantity }, layer);
    }
}

function sameSale(detail, payload) {
    const linesMatch = (rows, submitted, fields) => rows.length === submitted.length &&
        submitted.every(item => rows.some(row => row.id === item.id &&
            fields.every(field => (row[field] ?? null) === (item[field] ?? null))));
    return detail.note?.id === payload.note_id &&
        detail.sale.discount_minor === (payload.discount_minor ?? 0) &&
        (detail.sale.customer_id ?? null) === (payload.customer_id ?? null) &&
        linesMatch(detail.items, payload.items, ["product_id","quantity","unit_price_minor"]) &&
        linesMatch(detail.payments, payload.payments, ["payment_method_id","amount_minor","reference"]);
}

export function createEngine({ transaction, actor, business, remote, connected, notify, onAlert }) {
    const tx = work => transaction(actor + ":" + business, work);
    let tail = Promise.resolve();
    function exclusive(fn) {
        const task = tail.then(fn);
        tail = task.catch(() => {});
        return task;
    }
    async function fetchData(action, payload = {}) {
        const reply = await remote({ business_id: business, action, payload });
        if (reply.error || reply.data?.error || !reply.data) throw new Error("No se pudo actualizar la copia local.");
        return reply.data;
    }

    async function pull(receipt) {
        let cursor = await tx(db => db.meta("cursor")) || 0;
        const initial = cursor;
        const fresh = new Map();
        let pages = 0;
        // One transaction can span pages. Stage them privately, without holding a SQLite
        // transaction open during network I/O or exposing half a sale after a timeout.
        while (true) {
            const page = await fetchData("sync.pull", { cursor, limit: 200 });
            if (!Array.isArray(page.changes) || !Number.isSafeInteger(page.next_cursor) ||
                page.next_cursor < cursor || (page.has_more && page.next_cursor === cursor)) {
                throw new Error("Respuesta de sincronización inválida.");
            }
            await tx(db => db.stage(pages, page.changes));
            pages++;
            cursor = page.next_cursor;
            if (!page.has_more) break;
        }
        await tx(async db => {
            if ((await db.meta("cursor") || 0) !== initial) throw new Error("El cursor cambió durante la descarga.");
            const show = onAlert && await db.meta("ready");
            for (let i = 0; i < pages; i++) {
                for (const change of await db.staged(i)) {
                    const name = change.entity.split(".").pop();
                    const entity = names[name] || name;
                    const row = change.data;
                    if (row?.business_id && row.business_id !== business) throw new Error("Negocio incorrecto.");
                    if (entity === "businesses") {
                        const previous = await db.meta("business");
                        await db.set("business", { ...previous, ...row });
                    } else {
                        const key = ["notification_preferences","business_settings","storefronts"].includes(entity)
                            ? business : change.record_key;
                        if (show && entity === "notifications") {
                            if (change.operation === "delete" || row.read_at || row.resolved_at) fresh.delete(key);
                            else if (!await db.base(entity,key)) fresh.set(key,row);
                        }
                        if (change.operation === "delete") await db.remove(entity, key);
                        else await db.put(entity, key, row);
                    }
                }
            }
            await db.clearStage();
            await db.set("cursor", cursor);
            if (receipt) await db.finish(receipt.id, receipt.data);
            await reconcileStock(db);
        });
        if (fresh.size) Promise.resolve().then(() => onAlert([...fresh.values()])).catch(() => {});
    }

    async function bootstrap() {
        const [base, options] = await Promise.all([fetchData("bootstrap"), fetchData("products.options")]);
        await tx(async db => {
            await db.set("business", base.business);
            await db.set("options", options);
            if (base.settings) await db.put("business_settings", business, base.settings);
            if (base.preferences) await db.put("notification_preferences", business, base.preferences);
            if (base.storefront) await db.put("storefronts", business, base.storefront);
        });
        // Cover rows predating change capture. Replay changes since the baseline afterwards.
        for (const entity of entities) {
            let after_id = null;
            do {
                const page = await fetchData("entity.list", { entity, after_id, limit: 100, include_archived: true });
                if (!Array.isArray(page.rows) || (page.has_more && (!page.next_id || page.next_id === after_id))) {
                    throw new Error("Descarga inicial incompleta.");
                }
                await tx(async db => {
                    for (const row of page.rows) {
                        if (row.business_id !== business) throw new Error("Negocio incorrecto.");
                        await db.put(entity, row.id || row.product_id, row);
                    }
                });
                after_id = page.has_more ? page.next_id : null;
            } while (after_id);
        }
        await exclusive(async () => {
            await pull();
            await tx(db => db.set("ready", true));
        });
    }

    async function publish(extra = {}) {
        const status = await tx(async db => ({ ...await db.status(), ready: Boolean(await db.meta("ready")),
            cursor: await db.meta("cursor") }));
        notify({ ...status, offline: !connected(), ...extra });
    }

    async function deliver(row, direct) {
        const body = JSON.parse(row.body);
        const reply = await remote(body);
        if (unavailable(reply)) return null;
        if (reply.error || reply.data?.error) {
            const status = reply.error?.context?.status;
            if (direct && (reply.data?.error || [400,401,403,404,409,422].includes(status))) {
                await tx(db => db.drop(row.seq));
            } else if (reply.data?.error || [400,409,422].includes(status)) {
                let code = reply.data?.error;
                try { code ||= (await reply.error.context.clone().json()).error; } catch {}
                await tx(async db => {
                    const label = body.action === "sale.create" ? "Venta " + body.payload.id.slice(0,8) : body.action;
                    await db.conflict(row.seq, label + " · " + (code === "insufficient_stock" ? "stock insuficiente" : code || "rechazada"));
                    await reconcileStock(db);
                });
            }
            return reply;
        }
        if (!reply.data || (body.action === "sale.create" && reply.data.sale?.id !== body.payload.id)) {
            throw new Error("No se recibió confirmación de la operación.");
        }
        if (!await tx(db => db.meta("ready"))) {
            // The initial snapshot replays the log from zero, including this write.
            await tx(db => db.finish(row.seq, reply.data));
            return reply;
        }
        try {
            await pull({ id: row.seq, data: reply.data });
        } catch {
            // A successful POST can be followed by an interrupted download. Keep the
            // confirmed sale visible offline and reserve stock until the log catches up.
            try {
                await tx(async db => {
                    if (!row.result) await project(db, body, row.seq, actor);
                    if (body.action === "sale.create") {
                        const { sale, note } = reply.data;
                        await db.put("sales", sale.id, sale, row.seq);
                        if (note?.id) await db.put("sale_notes", note.id, note, row.seq);
                    }
                    await db.project(row.seq, reply.data);
                });
            } catch {
                // The device may lack a recently created product or payment method.
                // Never reject an already committed operation or change its mutation ID.
                await tx(db => db.project(row.seq, reply.data));
            }
        }
        return reply;
    }

    let running;
    async function synchronize(retry) {
        if (!connected()) return publish({ offline: true });
        try {
            if (!await tx(db => db.meta("ready"))) {
                await publish();
                await bootstrap();
            }
            await tx(async db => {
                await db.clearRejected();
                if (retry) await db.retry();
            });
            while (connected()) {
                const more = await exclusive(async () => {
                    const row = await tx(db => db.next());
                    if (!row) return false;
                    const reply = await deliver(row, false);
                    const current = await tx(db => db.find(row.mutation));
                    if (!reply || current?.state === "pending") throw new Error("Envío pendiente.");
                    return true;
                });
                if (!more) break;
            }
            if (connected()) await exclusive(() => pull());
            await publish();
        } catch {
            await publish({ delayed: true });
        }
    }
    function sync(retry = false) {
        running ??= synchronize(retry).finally(() => { running = null; });
        return running;
    }

    async function write(body) {
        const id = body.payload.mutation_id;
        const existing = await tx(db => db.find(id));
        if (existing) {
            if (existing.body !== "{}" && existing.body !== JSON.stringify(body)) throw new Error("El intento ya existe con otros datos.");
            if (existing.state === "conflict") throw new Error(existing.error);
            if (existing.result) return { data: JSON.parse(existing.result), error: null };
        }
        if (body.action === "sale.create") {
            const detail = await tx(db => query(db, { action: "sale.get", payload: { id: body.payload.id }, business_id: business }));
            if (detail) {
                if (!sameSale(detail, body.payload)) throw new Error("La venta ya existe con otros datos.");
                return { data: detail, error: null };
            }
        }
        const ready = await tx(db => db.meta("ready"));
        const offline = !connected();
        if (!ready && offline) throw new Error("Completa la primera sincronización con Internet.");
        // When disconnected, validation, journal and projections commit together.
        if (!existing && (offline || await tx(db => db.next()))) {
            if (!ready) throw new Error("Falta sincronizar operaciones anteriores.");
            try {
                return await tx(async db => {
                    const { lastInsertRowId } = await db.enqueue(body);
                    const data = await project(db, body, lastInsertRowId, actor);
                    await db.project(lastInsertRowId, data);
                    return { data, error: null };
                });
            } catch (error) {
                // No request was sent and SQLite rolled the entire operation back.
                error.rejected = true;
                throw error;
            }
        }
        const row = existing || await tx(async db => {
            await db.enqueue(body);
            return db.find(id);
        });
        const first = await tx(db => db.next());
        if (!offline && first?.seq === row.seq) {
            const response = await deliver(row, !existing);
            if (response) return response;
        }
        try {
            if (!ready) throw new Error("Esperando confirmación de Supabase.");
            const data = await tx(async db => {
                const result = await project(db, body, row.seq, actor);
                await db.project(row.seq, result);
                return result;
            });
            return { data, error: null };
        } catch (error) {
            if (!existing && (offline || first?.seq !== row.seq)) await tx(db => db.drop(row.seq));
            throw error;
        }
    }

    async function invoke(body) {
        if (writes.has(body.action)) {
            if (!body.payload?.mutation_id) return remote(body);
            return exclusive(async () => {
                try { return await write(body); }
                finally { await publish({ offline: !connected() }); }
            });
        }
        const { ready, pending } = await tx(async db => ({ ready: await db.meta("ready"), ...await db.status() }));
        if (connected() && (!ready || !pending)) {
            const result = await remote(body);
            if (!unavailable(result) || !ready) return result;
        }
        if (!ready) throw new Error("Primera sincronización pendiente.");
        return { data: await tx(db => query(db, body)), error: null };
    }
    return { invoke, sync };
}
