const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID: uuid } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { createStore } = require("../src/database/sqlite/store.js");
const { createEngine } = require("../src/sync/engine.js");

// Optional integration suite. Only an isolated, empty PGlite instance receives writes.
const schema = require.resolve("./fixtures/commerce.pg.sql");
let skip = false;
try { require.resolve("@electric-sql/pglite"); }
catch { skip = "Requiere @electric-sql/pglite 0.6.4 en NODE_PATH"; }
test("two devices, one PostgreSQL business", { skip }, async t => {
    const { PGlite } = require("@electric-sql/pglite");
    const pg = new PGlite();
    t.after(() => pg.close());
    await pg.exec(readFileSync(schema, "utf8"));
    const business = uuid(), product = uuid(), cash = uuid(), actor = uuid();
    const rows = async (sql, args = []) => (await pg.query(sql,args)).rows;
    await rows("insert into catalog.products(id,business_id,name,price_minor) values ($1,$2,'Arroz',100)",[product,business]);
    await rows("insert into commerce.payment_methods(id,business_id,name,kind) values ($1,$2,'Efectivo','cash')",[cash,business]);
    const rpc = async (action, payload) => (await rows(
        "select public.andale_mype_api($1,$2,$3,$4::jsonb) as data", [actor,business,action,JSON.stringify(payload)]))[0];
    await rpc("inventory.move",{id:uuid(),product_id:product,type:"opening",quantity_delta:10,mutation_id:uuid()});
    const disconnected = { error:{name:"FunctionsFetchError"} };
    async function device() {
        const db = new DatabaseSync(":memory:");
        t.after(() => db.close());
        const transaction = await createStore({
            execAsync: sql => db.exec(sql),
            runAsync: (sql,...args) => ({lastInsertRowId:db.prepare(sql).run(...args).lastInsertRowid}),
            getAllAsync: (sql,...args) => db.prepare(sql).all(...args),
            getFirstAsync: (sql,...args) => db.prepare(sql).get(...args)
        });
        const d = {online:true};
        const remote = async ({action,payload}) => {
            if (action==="bootstrap") return {data:{business:{id:business}}};
            if (action==="products.options") return {data:{units:[]}};
            if (action==="entity.list") {
                const table = {products:"catalog.products",payment_methods:"commerce.payment_methods"}[payload.entity];
                return {data:{rows:table ? await rows("select * from "+table) : [],has_more:false}};
            }
            if (action==="sync.pull") {
                if (d.failPage && --d.failPage===0) return disconnected;
                return rpc(action,{...payload,limit:d.pageSize || 1});
            }
            try {
                if (d.stopAt === payload.mutation_id) return disconnected;
                const response=await rpc(action,payload);
                if (d.loseReply) { d.loseReply=false; return disconnected; }
                return response;
            } catch(e) {
                if (e.code!=="40001" && e.code!=="23505") { d.failure=e.message; throw e; }
                return {error:{context:new Response(JSON.stringify({error:e.message}),{status:409})}};
            }
        };
        d.restart=()=>{ d.engine=createEngine({actor,business,transaction,remote,
            connected:()=>d.online,notify:s=>{d.status=s;}}); };
        d.restart();
        d.call=async(action,payload={})=>(await d.engine.invoke({business_id:business,action,payload})).data;
        d.sync=async(retry=false)=>{d.online=true; await d.engine.sync(retry); d.online=false; assert.equal(d.failure,undefined);};
        await d.sync();
        assert.equal(d.status.ready,true);
        return d;
    }
    const a=await device(), b=await device();
    const sale=quantity=>({id:uuid(),note_id:uuid(),mutation_id:uuid(),occurred_at:new Date().toISOString(),
        items:[{id:uuid(),product_id:product,unit_price_minor:100,quantity}],
        payments:[{id:uuid(),payment_method_id:cash,amount_minor:Math.round(100*quantity)}]});
    async function check(d,stock,count,moves) {
        assert.equal((await d.call("products.list")).rows[0].stock,stock);
        assert.equal((await d.call("reports.sales")).count,count);
        assert.equal((await d.call("inventory.movements")).rows.length,moves);
    }
    async function settle(stock,count,moves) {
        await Promise.all([a.sync(),b.sync()]);
        await Promise.all([a.sync(),b.sync()]);
        const [actual]=await rows(`select quantity::float8 stock,
            (select sum(quantity_delta)::float8 from commerce.inventory_movements) as ledger,
            (select count(*)::int from commerce.sales) as sales,
            (select count(*)::int from commerce.mutation_receipts where action='sale.create') as receipts,
            (select count(*)::int from commerce.inventory_movements) as movements from commerce.inventory_balances`);
        assert.deepEqual(actual,{stock,ledger:stock,sales:count,receipts:count,movements:moves});
        for (const d of [a,b]) await check(d,stock,count,moves);
    }
    const first=sale(2);
    await a.call("sale.create",first);
    await b.call("sale.create",sale(3));
    a.loseReply=true;
    await settle(5,2,3);
    await b.call("sale.create",first);
    await check(b,5,2,3);
    await settle(5,2,3);
    await a.call("sale.create",sale(1));
    a.failPage=6;
    await a.sync();
    await check(a,4,3,4);
    a.restart();
    await settle(4,3,4);
    await a.call("sale.create",sale(3));
    await b.call("sale.create",sale(3));
    await settle(1,4,5);
    const rejected=a.status.conflicts ? a : b;
    assert.equal(rejected.status.conflicts,1);
    await rejected.sync(true);
    await settle(1,4,5);
    await a.call("inventory.move",{id:uuid(),product_id:product,type:"entry",quantity_delta:4,mutation_id:uuid()});
    await settle(5,4,6);
    await rejected.sync(true);
    await settle(2,5,7);
    await b.call("sale.void",{id:first.id,expected_version:1,reason:"Corrección",mutation_id:uuid()});
    await Promise.all([a.sync(),b.sync()]);
    await a.sync();
    for (const d of [a,b]) await check(d,4,4,8);
    const direct=sale(0.25);
    a.online=true;
    a.failPage=3;
    await a.call("sale.create",direct);
    a.online=false;
    await check(a,3.75,5,9);
    await a.sync();
    await b.sync();
    for (const d of [a,b]) await check(d,3.75,5,9);
    // A second pending sale must reserve stock against the new shared balance.
    const queued=sale(0.5);
    await a.call("sale.create",sale(0.75));
    await a.call("sale.create",queued);
    await b.call("sale.create",sale(1));
    await b.sync();
    a.stopAt=queued.mutation_id;
    await a.sync();
    await check(a,1.5,8,12);
    a.stopAt=null;
    await a.sync();
    await b.sync();
    for (const d of [a,b]) await check(d,1.5,8,12);

    // Same receipt submitted by both devices, then a burst of different tiny sales.
    a.pageSize=7;
    b.pageSize=4;
    const shared=sale(0.25);
    await Promise.all([a.call("sale.create",shared),b.call("sale.create",shared)]);
    await Promise.all([a.sync(),b.sync()]);
    await Promise.all(Array.from({length:20},(_,i)=>
        (i%2 ? a : b).call("sale.create", sale(0.05))));
    a.loseReply=b.loseReply=true;
    await Promise.all([a.sync(),b.sync()]);
    a.restart();
    b.restart();
    for(let i=0;i<3;i++) await Promise.all([a.sync(),b.sync(),a.sync(),b.sync()]);
    for (const d of [a,b]) {
        await check(d,0.25,29,33);
        assert.equal(d.status.pending,0);
    }
    const [summary]=await rows(`select quantity::float8 stock,
        (select sum(quantity_delta)::float8 from commerce.inventory_movements) ledger,
        (select count(*)::int from commerce.sales) sales,
        (select count(*)::int from commerce.mutation_receipts where action='sale.create') receipts,
        (select count(*)::int from commerce.inventory_movements where movement_type='sale') deductions
        from commerce.inventory_balances`);
    assert.deepEqual(summary,{stock:0.25,ledger:0.25,sales:30,receipts:30,deductions:30});
    // Another device uploaded a shared operation behind our first pending item.
    const last = sale(0.1);
    await a.call("sale.create",sale(0.05));
    await a.call("sale.create",last);
    await b.call("sale.create",last);
    await b.sync();
    a.stopAt=last.mutation_id;
    await a.sync();
    await check(a,0.1,31,35);
    a.stopAt=null;
    await a.sync();
    await b.sync();
    for (const d of [a,b]) await check(d,0.1,31,35);
    const [final] = await rows(`select quantity::float8 stock,
        (select sum(quantity_delta)::float8 from commerce.inventory_movements) ledger,
        (select count(*)::int from commerce.sales) sales,
        (select count(*)::int from commerce.mutation_receipts where action='sale.create') receipts,
        (select count(*)::int from commerce.inventory_movements where movement_type='sale') deductions
        from commerce.inventory_balances`);
    assert.deepEqual(final,{stock:0.1,ledger:0.1,sales:32,receipts:32,deductions:32});
    // A shared restock reaches the server before A can upload its copy.
    const entry=()=>({id:uuid(),product_id:product,type:"entry",quantity_delta:100,mutation_id:uuid()});
    const sharedEntry=entry();
    await a.call("inventory.move",entry());
    for (const d of [a,b]) await d.call("inventory.move",sharedEntry);
    await b.sync();
    a.stopAt=sharedEntry.mutation_id;
    await a.sync();
    await check(a,200.1,31,37);
    a.stopAt=null;
    await a.sync();
    await b.sync();

    // Simulate seven days offline, restarting both engines with their SQLite queues.
    a.pageSize=b.pageSize=100;
    for (let day=7;day>0;day--) {
        await Promise.all([a,b].map(async d=>{
            for (let i=0;i<15;i++) {
                const order=sale(1);
                order.occurred_at=new Date(Date.now()-day*86400000+i*1000).toISOString();
                await d.call("sale.create",order);
            }
            d.restart();
        }));
    }
    a.loseReply=b.loseReply=true;
    await Promise.all([a.sync(),b.sync()]);
    for (const d of [a,b]) d.restart();
    await Promise.all([a.sync(),b.sync()]);
    await Promise.all([a.sync(),b.sync()]);
    assert.equal(a.status.conflicts+b.status.conflicts,10);
    for (const d of [a,b]) {
        assert.equal((await d.call("products.list")).rows[0].stock,0.1);
        assert.equal((await d.call("reports.sales")).count,231);
    }
    const [audit]=await rows(`select quantity::float8 stock,
        (select sum(quantity_delta)::float8 from commerce.inventory_movements) ledger,
        (select count(*)::int from commerce.sales) sales,
        (select count(*)::int from commerce.mutation_receipts where action='sale.create') receipts,
        (select count(*)::int from commerce.inventory_movements where movement_type='sale') deductions
        from commerce.inventory_balances`);
    assert.deepEqual(audit,{stock:0.1,ledger:0.1,sales:232,receipts:232,deductions:232});
    await a.call("inventory.move",{...entry(),quantity_delta:12});
    await a.sync();
    for (let i=0;i<2;i++) await Promise.all([a.sync(true),b.sync(true)]);
    a.online=b.online=true;
    await Promise.all([a,b].map(d=>d.call("sale.create",sale(1))));
    await Promise.all([a.sync(),b.sync()]);
    for (const d of [a,b]) {
        assert.equal(d.status.pending,0);
        assert.equal((await d.call("products.list")).rows[0].stock,0.1);
        assert.equal((await d.call("reports.sales")).count,243);
    }
    const [recovered]=await rows(`select quantity::float8 stock,
        (select sum(quantity_delta)::float8 from commerce.inventory_movements) ledger,
        (select count(*)::int from commerce.sales) sales,
        (select count(*)::int from commerce.mutation_receipts where action='sale.create') receipts,
        (select count(*)::int from commerce.inventory_movements where movement_type='sale') deductions
        from commerce.inventory_balances`);
    assert.deepEqual(recovered,{stock:0.1,ledger:0.1,sales:244,receipts:244,deductions:244});
});
