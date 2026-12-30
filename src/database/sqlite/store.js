export async function createStore(db) {
    const { user_version } = await db.getFirstAsync("PRAGMA user_version");
    if (user_version > 1) throw new Error("La base de datos requiere una versión más reciente de Ándale.");
    await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        PRAGMA synchronous = FULL;
        CREATE TEMP TABLE IF NOT EXISTS inbound (
            scope TEXT, page INTEGER, changes TEXT, PRIMARY KEY(scope,page)
        );
    `);
    if (user_version === 0) await db.execAsync(`
        BEGIN IMMEDIATE;
        CREATE TABLE IF NOT EXISTS meta (
            scope TEXT, key TEXT, value TEXT NOT NULL, PRIMARY KEY(scope,key)
        );
        CREATE TABLE IF NOT EXISTS queue (
            seq INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT NOT NULL,
            mutation TEXT NOT NULL, body TEXT NOT NULL, result TEXT,
            state TEXT NOT NULL DEFAULT 'pending', error TEXT, UNIQUE(scope,mutation)
        );
        CREATE INDEX IF NOT EXISTS queue_order ON queue(scope,state,seq);
        CREATE TABLE IF NOT EXISTS records (
            scope TEXT, entity TEXT, id TEXT, layer INTEGER, value TEXT NOT NULL,
            PRIMARY KEY(scope,entity,id,layer)
        );
        CREATE INDEX IF NOT EXISTS record_layer ON records(scope,layer);
        PRAGMA user_version = 1;
        COMMIT;
    `);

    // One private connection. Serialize transactions, including reads, across scopes.
    let tail = Promise.resolve();
    return (scope, work) => {
        const run = (sql, ...args) => db.runAsync(sql, scope, ...args);
        const one = (sql, ...args) => db.getFirstAsync(sql, scope, ...args);
        const store = {
            async hasAccountPending() {
                return Boolean(await one("SELECT 1 FROM queue WHERE scope LIKE ? || ':%' AND state!='done' LIMIT 1"));
            },
            async eraseAccount() {
                const photos = await db.getAllAsync("SELECT DISTINCT id,scope FROM records WHERE scope LIKE ? || ':%' AND entity='product_images'", scope);
                for (const table of ["records", "meta", "queue", "inbound"]) {
                    await run("DELETE FROM " + table + " WHERE scope=?1 OR scope LIKE ?1 || ':%'");
                }
                return photos;
            },
            async meta(key) {
                const row = await one("SELECT value FROM meta WHERE scope=? AND key=?", key);
                return row && JSON.parse(row.value);
            },
            set: (key, value) => run("INSERT OR REPLACE INTO meta VALUES(?,?,?)", key, JSON.stringify(value)),
            put: (entity, id, row, layer = 0) => run(
                "INSERT OR REPLACE INTO records VALUES(?,?,?,?,?)", entity, id, layer, JSON.stringify(row)),
            remove: (entity, id) => run("DELETE FROM records WHERE scope=? AND entity=? AND id=? AND layer=0", entity, id),
            async get(entity, id) {
                if (!id) return null;
                const row = await one("SELECT value FROM records WHERE scope=? AND entity=? AND id=? ORDER BY layer DESC LIMIT 1", entity, id);
                return row && JSON.parse(row.value);
            },
            async list(entity, after = "", limit = -1) {
                // SQLite returns value from the row holding the unique maximum layer.
                const rows = await db.getAllAsync(
                    "SELECT value,max(layer) FROM records WHERE scope=? AND entity=? AND id>? GROUP BY id ORDER BY id LIMIT ?",
                    scope, entity, after, limit);
                return rows.map(row => JSON.parse(row.value));
            },
            find: id => one("SELECT * FROM queue WHERE scope=? AND mutation=?", id),
            stage: (page, changes) => run("INSERT OR REPLACE INTO inbound VALUES(?,?,?)", page, JSON.stringify(changes)),
            async staged(page) {
                return JSON.parse((await one("SELECT changes FROM inbound WHERE scope=? AND page=?", page)).changes);
            },
            clearStage: () => run("DELETE FROM inbound WHERE scope=?"),
            clearLayer: seq => run("DELETE FROM records WHERE scope=? AND layer=?", seq),
            clearRejected: () => run(`DELETE FROM records WHERE scope=?1 AND layer IN
                (SELECT seq FROM queue WHERE scope=?1 AND state='conflict')`),
            stockLayers: () => db.getAllAsync(`SELECT layer,id,value FROM records
                WHERE scope=? AND layer>0 AND entity='movements' ORDER BY layer,rowid`,scope),
            async base(entity, id) {
                const row = await one("SELECT value FROM records WHERE scope=? AND entity=? AND id=? AND layer=0", entity,id);
                return row && JSON.parse(row.value);
            },
            next: () => one("SELECT * FROM queue WHERE scope=? AND state='pending' ORDER BY seq LIMIT 1"),
            status: () => one(`SELECT count(*) pending, count(error) conflicts, min(error) error
                FROM queue WHERE scope=? AND state!='done'`),
            enqueue: body => run("INSERT INTO queue(scope,mutation,body) VALUES(?,?,?)", body.payload.mutation_id, JSON.stringify(body)),
            project: (id, result) => run("UPDATE queue SET result=?2 WHERE scope=?1 AND seq=?3", JSON.stringify(result), id),
            conflict: (id, error) => run("UPDATE queue SET state='conflict',error=?2 WHERE scope=?1 AND seq=?3", error, id),
            retry: () => run("UPDATE queue SET state='pending',error=NULL WHERE scope=? AND state='conflict'"),
            drop: id => run("DELETE FROM queue WHERE scope=? AND seq=?", id),
            async finish(id, result) {
                await run("DELETE FROM records WHERE scope=? AND layer=?", id);
                await run("UPDATE queue SET state='done',error=NULL,result=?2 WHERE scope=?1 AND seq=?3", JSON.stringify(result), id);
                await run("DELETE FROM queue WHERE scope=? AND state='done' AND seq < ?-300", id);
            }
        };
        const task = tail.then(async () => {
            await db.execAsync("BEGIN IMMEDIATE");
            try {
                const result = await work(store);
                await db.execAsync("COMMIT");
                return result;
            } catch (error) {
                await db.execAsync("ROLLBACK");
                throw error;
            }
        });
        tail = task.catch(() => {});
        return task;
    };
}
