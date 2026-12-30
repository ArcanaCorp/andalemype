import { AppState } from "react-native";
import { openDatabaseAsync } from "expo-sqlite";
import { addNetworkStateListener, getNetworkStateAsync } from "expo-network";
import { supabase } from "../database/supabase/client";
import { createStore } from "../database/sqlite/store";
import { createEngine, supported, unavailable } from "./engine";
import { sendPhotos, removePhoto } from "../features/products/services/pending-photo";
import { watchPush } from "../features/notifications/services/push";
import { showStockAlerts } from "../features/notifications/services/notification-device.service";

let database, user, active, status;
let online = true;
const listeners = new Set();
export const snapshot = () => status;
// The auth observer already owns the restored session. A sale must not force a token refresh offline.
export const currentSeller = async () => user;
export const hasPending = actor => transaction(actor, db => db.hasAccountPending());
export async function eraseAccount(actor) {
    if (actor === user) setSyncUser(null);
    const photos = await transaction(actor, db => db.eraseAccount());
    for (const photo of photos) removePhoto(photo.scope.split(":")[1], photo.id);
}
export function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}
function notify(next) {
    status = next;
    listeners.forEach(fn => fn());
}

async function transaction(scope, work) {
    database ??= openDatabaseAsync("andale-commercial.db").then(createStore)
        .catch(error => { database = null; throw error; });
    return (await database)(scope, work);
}

export function setSyncUser(id) {
    if (user === id) return;
    user = id;
    online = true;
    active = null;
    notify(null);
}

function engineFor(business) {
    if (active?.business === business && active.actor === user) return active;
    const actor = user;
    const entry = { actor, business };
    const current = () => active === entry && user === actor;
    const engine = createEngine({
        transaction, actor, business,
        connected: () => current() && online,
        onAlert: alerts => {
            if (current() && AppState.currentState === "active") return showStockAlerts(business,alerts);
        },
        notify: next => {
            if (!current()) return;
            notify(next);
        },
        remote: async body => {
            if (!current()) throw new Error("Cambió la sesión del negocio.");
            if (body.action === "products.import") {
                try {
                    await sendPhotos(business, body.payload.rows);
                } catch {
                    // Keep the image and import together until Storage confirms upload.
                    return offlineError;
                }
                if (!current()) throw new Error("Cambió la sesión del negocio.");
            }
            return supabase.functions.invoke("mype-api", { body, timeout: 15000 });
        }
    });
    entry.invoke = engine.invoke;
    entry.run = (retry = false) => {
        if (!current()) return;
        if (entry.running) {
            // A reconnection can arrive while the failed request is still unwinding.
            entry.again = Boolean(entry.again || retry);
            return;
        }
        entry.running = engine.sync(retry)
            .then(() => { if (current() && online) entry.push?.refresh(); })
            .catch(() => { if (current()) notify({ ...status, delayed: true }); })
            .finally(() => {
                entry.running = null;
                if (entry.again !== undefined) {
                    const nextRetry = entry.again;
                    entry.again = undefined;
                    entry.run(nextRetry);
                }
            });
    };
    active = entry;
    return entry;
}

export function retrySync() {
    active?.run(true);
}

export function startSync(business) {
    if (!user || !business) return () => {};
    const entry = engineFor(business);
    let stopped = false;
    entry.push = watchPush(business, () => transaction(entry.actor + ":" + business,
        async db => (await db.get("notification_preferences",business))?.push_enabled));
    let debounce;
    const wake = () => {
        clearTimeout(debounce);
        debounce = setTimeout(() => { if (!stopped && online) entry.run(); }, 400);
    };
    const channel = supabase.channel("mype:" + business, { config: { private: true } })
        .on("broadcast", { event: "refresh" }, wake)
        .subscribe(state => { if (state === "SUBSCRIBED") wake(); });
    const update = state => {
        if (stopped) return;
        online = state.isConnected !== false && state.isInternetReachable !== false;
        entry.run();
    };
    const check = () => getNetworkStateAsync().then(update).catch(() => { if (!stopped) entry.run(); });
    const network = addNetworkStateListener(update);
    const app = AppState.addEventListener("change", state => { if (state === "active") check(); });
    const timer = setInterval(() => { if (AppState.currentState === "active") check(); }, 60000);
    check();
    return () => {
        stopped = true;
        clearTimeout(debounce);
        entry.push?.remove();
        void supabase.removeChannel(channel).catch(() => {});
        network.remove();
        app.remove();
        clearInterval(timer);
        if (active === entry) {
            active = null;
            online = true;
            notify(null);
        }
    };
}

const offlineError = { error: { name: "FunctionsFetchError", message: "Sin conexión" }, data: null };

async function access(name, options, actor) {
    const key = name === "billing-check-access" ? "billing:" + options.body.business_id : "onboarding";
    const result = await supabase.functions.invoke(name, { ...options, timeout: 12000 });
    if (actor !== user) return offlineError;
    try {
        return await transaction(actor, async db => {
            if (unavailable(result) && name !== "onboarding-complete") {
                const cached = await db.meta(key);
                if (key === "onboarding" && cached?.businesses?.length) return { data: cached, error: null };
                if (cached?.status === "active" && Date.parse(cached.license?.expires_at) > Date.now()) {
                    return { data: cached, error: null };
                }
            } else if (result.data?.status || [401,403].includes(result.error?.context?.status)) {
                await db.set(key, result.data || null);
            }
            return result;
        });
    } catch {
        return result;
    }
}

export async function invokeCloud(name, options) {
    const body = options?.body;
    if (user && ["billing-check-access","onboarding-status","onboarding-complete"].includes(name)) {
        if (name !== "onboarding-complete" || online) return access(name, options, user);
    }
    if (name !== "mype-api" || !user || !body?.business_id || !supported(body.action)) {
        return supabase.functions.invoke(name, options);
    }
    if (!active || active.business !== body.business_id) {
        if (body.action === "business.get" && !active) {
            const response = await supabase.functions.invoke(name, options);
            if (unavailable(response) && user) {
                const data = await transaction(user + ":" + body.business_id, db => db.meta("business"));
                if (data) return { data, error: null };
            }
            return response;
        }
        return supabase.functions.invoke(name, options);
    }
    return active.invoke(body);
}
