const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { createStore } = require("../src/database/sqlite/store.js");
const { createEngine } = require("../src/sync/engine.js");

async function fixture(interrupted = false) {
    const db = new DatabaseSync(":memory:");
    const transaction = await createStore({
        execAsync: sql => db.exec(sql),
        runAsync: (sql,...params) => ({ lastInsertRowId: db.prepare(sql).run(...params).lastInsertRowid }),
        getFirstAsync: (sql,...params) => db.prepare(sql).get(...params),
        getAllAsync: (sql,...params) => db.prepare(sql).all(...params)
    });
    const product = { business_id:"b", id:"p", name:"Arroz", version:1, track_inventory:true, is_active:true, price_minor:300 };
    const seed = { products:[product], inventory:[{ business_id:"b", product_id:"p", quantity:10, version:1 }],
        payment_methods:[{ business_id:"b", id:"cash", name:"Efectivo", is_active:true }] };
    const env = { online:true, sent:[], changes:[], transaction,
        respond: body => ({data:{...body.payload.data,id:body.payload.id}}) };
    const remote = async body => {
        const p = body.payload;
        switch(body.action) {
            case "bootstrap": return {data:{business:{id:"b",timezone:"America/Lima"}}};
            case "products.options": return {data:{units:[]}};
            case "entity.list":
                if (interrupted && p.entity === "inventory") {
                    interrupted = false;
                    return {error:{name:"FunctionsFetchError"}};
                }
                return {data:{rows:seed[p.entity] || [],has_more:false}};
            case "sync.pull": {
                const changes = env.changes.slice(p.cursor,p.cursor+1);
                return {data:{changes,next_cursor:p.cursor+changes.length,has_more:p.cursor+changes.length < env.changes.length}};
            }
            default: env.sent.push(body); return env.respond(body);
        }
    };
    env.alerts=[];
    env.open = () => createEngine({ transaction, business:"b", actor:"u", remote, onAlert:alerts=>env.alerts.push(...alerts),
        connected:()=>env.online, notify:s=>{env.status=s;} });
    env.engine = env.open();
    await env.engine.sync();
    if (!env.status.delayed) assert.equal(env.status.ready,true);
    env.online=false;
    env.call = async (action,payload={}) => (await env.engine.invoke({business_id:"b",action,payload})).data;
    env.stock = async () => (await env.call("products.list")).rows[0].stock;
    return env;
}
function sale(id, quantity) {
    return {id,mutation_id:id,note_id:"note-"+id,occurred_at:"2026-12-29T15:00:00Z",
        items:[{id:"line-"+id,product_id:"p",quantity,unit_price_minor:300}],
        payments:[{id:"payment-"+id,payment_method_id:"cash",amount_minor:quantity*300}]};
}
test("two offline sales, rollback, restart, pagination, scoped isolation",async()=>{
    const f=await fixture();
    await f.call("sale.create",sale("a",2));
    await f.call("sale.create",sale("a",2));
    await f.call("sale.create",sale("b",3));
    const bad=sale("bad",1);
    bad.payments[0].amount_minor=1;
    await assert.rejects(f.call("sale.create",bad));
    await assert.rejects(f.call("sale.create",sale("large",20)));
    f.engine=f.open();
    assert.equal(await f.stock(),5);
    assert.equal(f.status.pending,2);
    assert.equal((await f.call("reports.sales")).totalMinor,1500);
    assert.equal((await f.call("dashboard",{date:"2026-12-29"})).sales.count,2);
    assert.equal((await f.call("sale.get",{id:"a"})).note.note_number,"LOCAL-A");
    assert.equal((await f.call("inventory.movements")).rows.length,2);
    assert.equal((await f.transaction("other:b",db=>db.list("sales"))).length,0);
    assert.equal((await f.transaction("u:other",db=>db.list("sales"))).length,0);
    f.respond=body=>{
        const id=body.payload.id;
        const sale={id,sale_number:id==="a"?1:2};
        f.changes.push({entity:"commerce.sales",operation:"upsert",record_key:id,data:sale},
            {entity:"commerce.inventory_balances",operation:"upsert",record_key:"p",data:{product_id:"p",quantity:id==="a"?8:5}});
        return {data:{sale}};
    };
    f.online=true;
    await Promise.all([f.engine.sync(),f.engine.sync()]);
    assert.deepEqual(f.sent.map(x=>x.payload.id),["a","b"]);
    assert.equal(f.status.pending,0);
    f.online=false;
    assert.equal(await f.stock(),5);
    assert.equal((await f.call("sale.get",{id:"a"})).sale.sale_number,1);
    assert.equal(await f.transaction("u:b",db=>db.meta("cursor")),4);
});
test("offline import, edit, stock, archive and rejected version",async()=>{
    const f=await fixture();
    await f.call("products.import",{rows:[{id:"q",name:"Pan",is_active:true,initial_stock:5}],mutation_id:"imp"});
    await f.call("inventory.move",{product_id:"q",id:"m",type:"exit",quantity_delta:-2,mutation_id:"move"});
    assert.equal((await f.call("products.list",{search:"PAN"})).rows[0].stock,3);
    const save={entity:"customers",id:"c",mutation_id:"add",expected_version:0,data:{name:"Ana"}};
    await f.call("entity.save",save);
    await f.call("entity.save",{...save,expected_version:1,mutation_id:"edit",data:{name:"Juan"}});
    assert.equal((await f.call("entity.get",save)).name,"Juan");
    await f.call("entity.archive",{...save,expected_version:2,mutation_id:"archive"});
    assert.equal((await f.call("entity.list",save)).rows.length,0);
    f.online=true;
    f.respond=()=>({error:{context:{status:409}}});
    await f.engine.sync();
    assert.equal(f.status.conflicts,5);
    assert.equal(f.status.pending,5);
});
test("lost response retries original id, explicit denial never falls back",async()=>{
    const f=await fixture();
    f.online=true;
    f.respond=()=>({error:{name:"FunctionsFetchError"}});
    await f.call("sale.create",sale("s",1));
    assert.equal(await f.stock(),9);
    f.respond=()=>({data:{sale:{id:"s"}}});
    await f.engine.sync();
    assert.equal(f.sent.filter(x=>x.payload.mutation_id==="s").length,2);
    f.respond=()=>({error:{context:{status:403}}});
    assert.equal(await f.call("products.list"),undefined);
    assert.equal(await f.call("sale.create",sale("x",1)),undefined);
    assert.equal(f.status.pending,0);
});
test("interrupted bootstrap never exposes a partial inventory", async()=>{
    const f = await fixture(true);
    assert.equal(f.status.ready,false);
    await assert.rejects(f.stock());
    await assert.rejects(f.call("sale.create",sale("x",1)));
    f.online=true;
    await f.engine.sync();
    f.online=false;
    assert.equal(await f.stock(),10);
});
test("offline product keeps photo metadata and initial stock through restart and retry",async()=>{
    const f=await fixture();
    const row={id:"q",image_id:"pic",image_path:"b/products/pic.jpg",name:"Pan",track_inventory:true,
        price_minor:100,initial_stock:"4",is_active:true,unit_id:"unit"};
    await f.call("products.import",{mutation_id:"photo",rows:[row]});
    f.engine=f.open();
    const product=async()=> (await f.call("products.list",{id:"q"})).rows[0];
    assert.equal((await product()).images[0].object_path,row.image_path);
    assert.equal((await product()).stock,4);
    f.online=true;
    f.respond=()=>({error:{name:"FunctionsFetchError"}});
    await f.engine.sync();
    assert.equal(f.status.pending,1);
    f.respond=()=>{
        f.changes.push({entity:"catalog.products",record_key:"q",data:row},
            {entity:"catalog.product_images",record_key:"pic",data:{id:"pic",product_id:"q",object_path:row.image_path}},
            {entity:"commerce.inventory_balances",record_key:"q",data:{product_id:"q",quantity:4,version:2}});
        return {data:{created:1,products:[{id:"q",name:"Pan"}]}};
    };
    await f.engine.sync();
    f.online=false;
    assert.equal(f.status.pending,0);
    assert.equal((await product()).images.length,1);
    assert.equal((await product()).stock,4);
    assert.deepEqual(f.sent[0],f.sent[1]);
});
test("replayed stock alerts only notify once, resolved alerts stay silent", async()=>{
    const f=await fixture();
    f.online=true;
    const add=(id,resolved_at=null)=>f.changes.push({entity:"commerce.notifications",record_key:id,
        data:{id,kind:"low_stock",resolved_at}});
    add("a"); add("b"); add("b",new Date().toISOString());
    await f.engine.sync();
    add("a");
    await f.engine.sync();
    assert.deepEqual(f.alerts.map(x=>x.id),["a"]);
});
test("account deletion checks all its businesses and preserves other accounts",async()=>{
    const f=await fixture();
    await f.call("sale.create",sale("pending",1));
    assert.equal(await f.transaction("u",db=>db.hasAccountPending()),true);
    assert.equal(await f.transaction("other",db=>db.hasAccountPending()),false);
    await f.transaction("other:b",db=>db.set("ready",true));
    await f.transaction("u",db=>db.eraseAccount());
    assert.equal(await f.transaction("u",db=>db.hasAccountPending()),false);
    assert.equal((await f.transaction("u:b",db=>db.list("sales"))).length,0);
    assert.equal(await f.transaction("other:b",db=>db.meta("ready")),true);
});
test("commit followed by lost response reconciles once after restart",async()=>{
    const f=await fixture();
    const receipts=new Map();
    f.online=true;
    f.respond=({payload})=>{
        if(receipts.has(payload.mutation_id)) return receipts.get(payload.mutation_id);
        const data={sale:{id:payload.id,sale_number:33}};
        receipts.set(payload.mutation_id,{data});
        f.changes.push({entity:"commerce.sales",operation:"upsert",record_key:payload.id,data:data.sale},
            {entity:"commerce.inventory_balances",operation:"upsert",record_key:"p",data:{product_id:"p",quantity:8}});
        return {error:{name:"FunctionsFetchError"}};
    };
    await f.call("sale.create",sale("sale-1",2));
    f.online=false;
    assert.equal(await f.stock(),8);
    f.engine=f.open();
    f.online=true;
    await f.engine.sync();
    assert.equal(f.status.pending,0);
    assert.equal(receipts.size,1);
    f.online=false;
    assert.equal(await f.stock(),8);
    assert.equal((await f.call("sale.get",{id:"sale-1"})).sale.sale_number,33);
});
