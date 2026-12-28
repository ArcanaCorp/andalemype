const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

config.maxWorkers = 2;

function createLimiter(limit) {
    let active = 0;
    const waiting = [];

    return async function run(task) {
        if (active < limit) {
            active++;
        } else {
            await new Promise((resolve) => {
                waiting.push(resolve);
            });
        }

        try {
            return await task();
        } finally {
            const next = waiting.shift();

            if (next) {
                next();
            } else {
                active--;
            }
        }
    };
}

// Limitar operaciones simultáneas de caché en Windows.
if (process.platform === "win32" && Array.isArray(config.cacheStores)) {
    const limitCacheIO = createLimiter(16);

    for (const store of config.cacheStores) {
        for (const method of ["get", "set"]) {
            if (typeof store[method] !== "function") {
                continue;
            }

            const original = store[method].bind(store);

            store[method] = (...args) => limitCacheIO(() => original(...args));
        }
    }
}

module.exports = config;