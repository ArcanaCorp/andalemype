-- SOLO PRUEBAS con PGlite vacío. No desplegar.
-- Extracto de Supabase, sin datos. Se omiten políticas, relaciones externas y acciones ajenas al inventario.
-- Se simulan permisos, perfil y alertas. Las tablas usan los campos y valores por defecto del servidor.
create schema commerce;create schema catalog;
create table commerce.business_state (business_id uuid, next_sale_number bigint default 1, created_at timestamp with time zone default now(), primary key (business_id));
create table commerce.change_log (seq bigserial, business_id uuid, entity text, operation text, record_key text, data jsonb, created_at timestamp with time zone default now(), primary key (seq));
create table commerce.customers (id uuid default gen_random_uuid(), business_id uuid, name text, document_type text, document_number text, email text, phone text, address text, notes text, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now(), version bigint default 1, deleted_at timestamp with time zone, primary key (id));
create table commerce.inventory_balances (business_id uuid, product_id uuid, quantity numeric(18,3) default 0, updated_at timestamp with time zone default now(), version bigint default 1, primary key (business_id,product_id));
create table commerce.inventory_movements (id uuid default gen_random_uuid(), business_id uuid, product_id uuid, supplier_id uuid, sale_id uuid, sale_item_id uuid, movement_type text, quantity_delta numeric(18,3), stock_after numeric(18,3), unit_cost_minor bigint, reason text, occurred_at timestamp with time zone default now(), created_by uuid, created_at timestamp with time zone default now(), primary key (id));
create table commerce.mutation_receipts (business_id uuid, mutation_id uuid, actor_id uuid, action text, request_data jsonb, response_data jsonb, created_at timestamp with time zone default now(), primary key (business_id,mutation_id));
create table commerce.payment_methods (id uuid default gen_random_uuid(), business_id uuid, kind text, name text, holder_name text, account_number text, phone text, bank_name text, qr_path text, instructions text, is_active boolean default true, sort_order integer default 0, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now(), version bigint default 1, deleted_at timestamp with time zone, primary key (id));
create table catalog.products (id uuid default gen_random_uuid(), business_id uuid, category_id uuid, name text, description text, sku text, barcode text, unit text default 'unidad'::text, price_minor bigint default 0, cost_minor bigint default 0, track_inventory boolean default true, minimum_stock numeric(18,3), is_active boolean default true, is_published boolean default false, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now(), version bigint default 1, deleted_at timestamp with time zone, unit_id uuid, primary key (id));
create table commerce.sale_items (id uuid default gen_random_uuid(), business_id uuid, sale_id uuid, product_id uuid, product_name text, sku text, unit text, quantity numeric(18,3), unit_price_minor bigint, unit_cost_minor bigint, line_total_minor bigint, track_inventory boolean, created_at timestamp with time zone default now(), primary key (id));
create table commerce.sale_notes (id uuid default gen_random_uuid(), business_id uuid, sale_id uuid, note_number text, document_data jsonb, issued_at timestamp with time zone default now(), primary key (id));
create table commerce.sale_payments (id uuid default gen_random_uuid(), business_id uuid, sale_id uuid, payment_method_id uuid, method_name text, method_kind text, amount_minor bigint, reference text, created_at timestamp with time zone default now(), primary key (id));
create table commerce.sales (id uuid default gen_random_uuid(), business_id uuid, sale_number bigint, customer_id uuid, customer_snapshot jsonb, business_snapshot jsonb, currency_code character(3) default 'PEN'::bpchar, subtotal_minor bigint, discount_minor bigint default 0, total_minor bigint, status text default 'completed'::text, occurred_at timestamp with time zone, business_date date, notes text, created_by uuid, voided_at timestamp with time zone, voided_by uuid, void_reason text, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now(), version bigint default 1, primary key (id));
create table commerce.suppliers (id uuid default gen_random_uuid(), business_id uuid, name text, document_type text, document_number text, email text, phone text, address text, notes text, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now(), version bigint default 1, deleted_at timestamp with time zone, primary key (id));
create unique index sale_number on commerce.sales(business_id,sale_number);
create unique index sale_stock on commerce.inventory_movements(business_id,sale_item_id,movement_type) where sale_item_id is not null;
create table commerce.business_settings(business_id uuid primary key);
create table commerce.notification_preferences(business_id uuid primary key);
create table catalog.storefronts(business_id uuid primary key);
create function commerce.require_manager(uuid,uuid,boolean) returns jsonb language sql as $$select '{}'::jsonb$$;
create function commerce.business_profile(uuid) returns jsonb language sql as $$select '{"timezone":"America/Lima"}'::jsonb$$;
create function commerce.refresh_stock_alert(uuid,uuid) returns void language sql as $$select null::void$$;
CREATE FUNCTION commerce.lock_business(p_business uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$ begin
 insert into commerce.business_state(business_id) values(p_business) on conflict do nothing;
 perform 1 from commerce.business_state where business_id=p_business for update;
 insert into commerce.business_settings(business_id) values(p_business) on conflict do nothing;
 insert into commerce.notification_preferences(business_id) values(p_business) on conflict do nothing;
 insert into catalog.storefronts(business_id) values(p_business) on conflict do nothing;
end $function$
;
CREATE FUNCTION commerce.capture_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare j jsonb; k text;
begin
 j:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 k:=coalesce(j->>'id',j->>'product_id',j->>'business_id');
 insert into commerce.change_log(business_id,entity,operation,record_key,data) values((j->>'business_id')::uuid,tg_table_schema||'.'||tg_table_name,case when tg_op='DELETE' then 'delete' else 'upsert' end,k,j);
 return null;
end $function$
;
CREATE FUNCTION commerce.register_sale(p_user uuid, p_business uuid, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare sid uuid:=(p_payload->>'id')::uuid; cid uuid:=(p_payload->>'customer_id')::uuid; business jsonb; customer jsonb; x jsonb; y jsonb; pr catalog.products%rowtype; pm commerce.payment_methods%rowtype; d numeric; unitprice bigint; line_total bigint; subtotal bigint:=0; discount bigint:=coalesce((p_payload->>'discount_minor')::bigint,0); total bigint; paid bigint:=0; amount bigint; items jsonb:='[]'; payments jsonb:='[]'; iid uuid; pid uuid; number bigint; when_sale timestamptz:=coalesce((p_payload->>'occurred_at')::timestamptz,now()); date_local date; note_id uuid; note_no text; sale_data jsonb;
begin
 if sid is null or jsonb_typeof(p_payload->'items') is distinct from 'array' or jsonb_array_length(p_payload->'items') not between 1 and 100 or jsonb_typeof(p_payload->'payments') is distinct from 'array' or jsonb_array_length(p_payload->'payments')>20 or discount<0 or when_sale>now()+interval '5 minutes' then raise exception 'invalid_sale' using errcode='22023';end if;
 business:=commerce.business_profile(p_business);
 date_local:=(when_sale at time zone coalesce(business->>'timezone','America/Lima'))::date;
 if cid is not null then
 select jsonb_build_object('id',c.id,'name',c.name,'document_type',c.document_type,'document_number',c.document_number,'address',c.address,'email',c.email,'phone',c.phone) into customer from commerce.customers c where c.business_id=p_business and c.id=cid and c.deleted_at is null;
 if not found then raise exception 'customer_unavailable' using errcode='22023';end if;end if;
 for x in select value from jsonb_array_elements(p_payload->'items') loop
 select * into pr from catalog.products where business_id=p_business and id=(x->>'product_id')::uuid and is_active and deleted_at is null;
 if not found then raise exception 'product_unavailable' using errcode='22023';end if;
 d:=(x->>'quantity')::numeric;unitprice:=coalesce((x->>'unit_price_minor')::bigint,pr.price_minor);
 if d is null or d<=0 or d<>round(d,3) or d>1000000000 or unitprice<0 or unitprice>999999999999 then raise exception 'invalid_sale_item' using errcode='22023';end if;
 line_total:=round(d*unitprice)::bigint; subtotal:=subtotal+line_total;
 iid:=coalesce((x->>'id')::uuid,gen_random_uuid());
 items:=items||jsonb_build_array(jsonb_build_object('id',iid,'product_id',pr.id,'product_name',pr.name,'sku',pr.sku,'unit',pr.unit,'quantity',d,'unit_price_minor',unitprice,'unit_cost_minor',pr.cost_minor,'line_total_minor',line_total,'track_inventory',pr.track_inventory));
 end loop;
 if discount>subtotal then raise exception 'invalid_discount' using errcode='22023';end if;total:=subtotal-discount;
 for x in select value from jsonb_array_elements(p_payload->'payments') loop
 select * into pm from commerce.payment_methods where business_id=p_business and id=(x->>'payment_method_id')::uuid and is_active and deleted_at is null;
 if not found then raise exception 'payment_method_unavailable' using errcode='22023';end if;
 amount:=(x->>'amount_minor')::bigint;
 if amount is null or amount<=0 or amount>total then raise exception 'invalid_payment' using errcode='22023';end if;
 paid:=paid+amount;
 payments:=payments||jsonb_build_array(jsonb_build_object('id',coalesce((x->>'id')::uuid,gen_random_uuid()),'payment_method_id',pm.id,'method_name',pm.name,'method_kind',pm.kind,'amount_minor',amount,'reference',x->>'reference'));
 end loop;
 if paid<>total then raise exception 'payment_total_mismatch' using errcode='22023';end if;
 update commerce.business_state set next_sale_number=next_sale_number+1 where business_id=p_business returning next_sale_number-1 into number;
 insert into commerce.sales(id,business_id,sale_number,customer_id,customer_snapshot,business_snapshot,subtotal_minor,discount_minor,total_minor,occurred_at,business_date,notes,created_by)
 values(sid,p_business,number,cid,customer,business,subtotal,discount,total,when_sale,date_local,p_payload->>'notes',p_user);
 for x in select value from jsonb_array_elements(items) loop
 insert into commerce.sale_items(id,business_id,sale_id,product_id,product_name,sku,unit,quantity,unit_price_minor,unit_cost_minor,line_total_minor,track_inventory) values((x->>'id')::uuid,p_business,sid,(x->>'product_id')::uuid,x->>'product_name',x->>'sku',x->>'unit',(x->>'quantity')::numeric,(x->>'unit_price_minor')::bigint,(x->>'unit_cost_minor')::bigint,(x->>'line_total_minor')::bigint,(x->>'track_inventory')::boolean);
 if (x->>'track_inventory')::boolean then perform commerce.record_stock_change(p_user,p_business,gen_random_uuid(),(x->>'product_id')::uuid,'sale',-(x->>'quantity')::numeric,null,sid,(x->>'id')::uuid,null,'Venta',when_sale);end if;
 end loop;
 for x in select value from jsonb_array_elements(payments) loop
 insert into commerce.sale_payments(id,business_id,sale_id,payment_method_id,method_name,method_kind,amount_minor,reference) values((x->>'id')::uuid,p_business,sid,(x->>'payment_method_id')::uuid,x->>'method_name',x->>'method_kind',(x->>'amount_minor')::bigint,x->>'reference');
 end loop;
 note_id:=coalesce((p_payload->>'note_id')::uuid,gen_random_uuid());note_no:='NV-'||lpad(number::text,greatest(8,length(number::text)),'0');
 insert into commerce.sale_notes(id,business_id,sale_id,note_number,document_data) values(note_id,p_business,sid,note_no,jsonb_build_object('document_type','NOTA_DE_VENTA','fiscal_document',false,'number',note_no,'business',business,'customer',customer,'items',(select jsonb_agg(value-'unit_cost_minor'-'track_inventory') from jsonb_array_elements(items)),'payments',payments,'subtotal_minor',subtotal,'discount_minor',discount,'total_minor',total,'currency','PEN','occurred_at',when_sale,'footer',coalesce(business->'settings'->>'receipt_footer','Gracias por su compra')));
 return commerce.sale_detail(p_business,sid);
end $function$
;
CREATE FUNCTION commerce.touch_record()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$ begin new.updated_at=clock_timestamp();new.version=old.version+1;return new;end $function$
;
CREATE FUNCTION public.andale_mype_api(p_user uuid, p_business uuid, p_action text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare ctx jsonb; mid uuid; prev commerce.mutation_receipts%rowtype; result jsonb; payload jsonb:=coalesce(p_payload,'{}'); idval uuid; data jsonb; entity text; delta numeric; qty numeric; kind text; app uuid; media_path text; ext text; actor uuid; is_mutation boolean; need_license boolean; rel text;
begin
 if jsonb_typeof(payload)<>'object' or octet_length(payload::text)>262144 then raise exception 'invalid_payload' using errcode='22023';end if;
 need_license:=p_action not in ('business.get','backup.list','backup.get','backup.create','backup.delete','app.info','legal.accept','device.list');
 ctx:=commerce.require_manager(p_user,p_business,need_license);
 is_mutation:=p_action in ('products.import','entity.save','entity.archive','business.update','inventory.move','sale.create','sale.void','notification.read','backup.create','backup.delete','device.register','device.revoke','legal.accept');
 if is_mutation then
 mid:=(payload->>'mutation_id')::uuid;if mid is null then raise exception 'mutation_id_required' using errcode='22023';end if;
 perform commerce.lock_business(p_business);
 select * into prev from commerce.mutation_receipts where business_id=p_business and mutation_id=mid;
 if found then
 if prev.actor_id<>p_user or prev.action<>p_action or prev.request_data is distinct from payload then raise exception 'mutation_id_conflict' using errcode='40001';end if;
 return prev.response_data;
 end if;
 end if;
 case p_action
 when 'inventory.move' then
 kind:=payload->>'type';idval:=(payload->>'product_id')::uuid;
 if kind is null or kind not in ('opening','purchase','entry','restock','exit','adjustment','correction') then raise exception 'invalid_movement_type' using errcode='22023';end if;
 if kind in ('adjustment','correction') and length(btrim(coalesce(payload->>'reason','')))=0 then raise exception 'reason_required' using errcode='22023';end if;
 if payload?'target_quantity' then
 if kind<>'adjustment' or payload?'quantity_delta' then raise exception 'invalid_adjustment' using errcode='22023';end if;
 select coalesce((select quantity from commerce.inventory_balances where business_id=p_business and product_id=idval),0) into qty;
 if (payload->>'expected_version')::bigint is distinct from coalesce((select version from commerce.inventory_balances where business_id=p_business and product_id=idval),0) then raise exception 'version_conflict' using errcode='40001';end if;
 delta:=(payload->>'target_quantity')::numeric-qty;
 else delta:=(payload->>'quantity_delta')::numeric;end if;
 result:=commerce.record_stock_change(p_user,p_business,(payload->>'id')::uuid,idval,kind,delta,(payload->>'supplier_id')::uuid,null,null,(payload->>'unit_cost_minor')::bigint,payload->>'reason',coalesce((payload->>'occurred_at')::timestamptz,now()));
 when 'sale.create' then result:=commerce.register_sale(p_user,p_business,payload);
 when 'sale.void' then result:=commerce.void_sale(p_user,p_business,payload);
 when 'sync.pull' then result:=commerce.pull_changes(p_business,(payload->>'cursor')::bigint,(payload->>'limit')::integer);
 else raise exception 'unknown_action' using errcode='22023';end case;
 if result is null then raise exception 'record_unavailable' using errcode='22023';end if;
 if is_mutation then insert into commerce.mutation_receipts(business_id,mutation_id,actor_id,action,request_data,response_data) values(p_business,mid,p_user,p_action,payload,result);end if;
 return result;
end $function$
;
CREATE FUNCTION commerce.sale_detail(p_business uuid, p_sale uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object('sale',to_jsonb(s),'items',coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at,i.id) from commerce.sale_items i where i.business_id=p_business and i.sale_id=s.id),'[]'),'payments',coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at,p.id) from commerce.sale_payments p where p.business_id=p_business and p.sale_id=s.id),'[]'),'note',(select to_jsonb(n) from commerce.sale_notes n where n.business_id=p_business and n.sale_id=s.id))
 from commerce.sales s where s.business_id=p_business and s.id=p_sale
$function$
;
CREATE FUNCTION commerce.pull_changes(p_business uuid, p_after bigint, p_limit integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with p as materialized(select seq,entity,operation,record_key,data,created_at from commerce.change_log where business_id=p_business and seq>greatest(coalesce(p_after,0),0) order by seq limit least(greatest(coalesce(p_limit,100),1),200)+1),
 page as(select * from p order by seq limit least(greatest(coalesce(p_limit,100),1),200))
 select jsonb_build_object('changes',coalesce((select jsonb_agg(to_jsonb(page) order by seq) from page),'[]'),'next_cursor',coalesce((select max(seq) from page),greatest(coalesce(p_after,0),0)),'has_more',(select count(*) from p)>least(greatest(coalesce(p_limit,100),1),200))
$function$
;
CREATE FUNCTION commerce.void_sale(p_user uuid, p_business uuid, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare sid uuid:=(p_payload->>'id')::uuid; s commerce.sales%rowtype;i commerce.sale_items%rowtype; rs text:=btrim(coalesce(p_payload->>'reason',''));
begin
 if sid is null or length(rs) not between 1 and 1000 then raise exception 'void_reason_required' using errcode='22023';end if;
 select * into s from commerce.sales where business_id=p_business and id=sid;
 if not found or s.status<>'completed' then raise exception 'sale_unavailable' using errcode='22023';end if;
 if (p_payload->>'expected_version')::bigint is distinct from s.version then raise exception 'version_conflict' using errcode='40001';end if;
 for i in select * from commerce.sale_items where business_id=p_business and sale_id=sid and track_inventory loop
 perform commerce.record_stock_change(p_user,p_business,gen_random_uuid(),i.product_id,'sale_void',i.quantity,null,sid,i.id,null,rs,now());
 end loop;
 update commerce.sales set status='voided',voided_at=now(),voided_by=p_user,void_reason=rs where business_id=p_business and id=sid;
 return commerce.sale_detail(p_business,sid);
end $function$
;
CREATE FUNCTION commerce.record_stock_change(p_user uuid, p_business uuid, p_id uuid, p_product uuid, p_type text, p_delta numeric, p_supplier uuid, p_sale uuid, p_item uuid, p_cost bigint, p_reason text, p_occurred timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare pr catalog.products%rowtype; qty numeric; res jsonb;
begin
 if p_id is null or p_product is null or p_delta is null or p_delta=0 or p_delta<>round(p_delta,3) or p_occurred is null or p_occurred>now()+interval '5 minutes' then raise exception 'invalid_movement' using errcode='22023';end if;
 select * into pr from catalog.products where business_id=p_business and id=p_product;
 if not found or (p_type<>'sale_void' and (pr.deleted_at is not null or not pr.track_inventory or not pr.is_active)) then raise exception 'product_unavailable' using errcode='22023';end if;
 if p_supplier is not null and not exists(select 1 from commerce.suppliers where business_id=p_business and id=p_supplier and deleted_at is null) then raise exception 'supplier_unavailable' using errcode='22023';end if;
 if p_type='opening' and exists(select 1 from commerce.inventory_movements where business_id=p_business and product_id=p_product) then raise exception 'opening_already_registered' using errcode='22023';end if;
 if p_type in ('opening','entry','purchase','restock','sale_void') and p_delta<=0 or p_type in ('exit','sale') and p_delta>=0 then raise exception 'invalid_movement_direction' using errcode='22023';end if;
 insert into commerce.inventory_balances(business_id,product_id) values(p_business,p_product) on conflict do nothing;
 update commerce.inventory_balances set quantity=quantity+p_delta where business_id=p_business and product_id=p_product and quantity+p_delta>=0 returning quantity into qty;
 if not found then raise exception 'insufficient_stock' using errcode='40001';end if;
 insert into commerce.inventory_movements as m(id,business_id,product_id,supplier_id,sale_id,sale_item_id,movement_type,quantity_delta,stock_after,unit_cost_minor,reason,occurred_at,created_by)
 values(p_id,p_business,p_product,p_supplier,p_sale,p_item,p_type,p_delta,qty,p_cost,p_reason,p_occurred,p_user) returning to_jsonb(m) into res;
 perform commerce.refresh_stock_alert(p_business,p_product);
 return res;
end $function$
;
create trigger capture_change after insert or update or delete on commerce.sales for each row execute function commerce.capture_change();
create trigger capture_change after insert or update or delete on commerce.sale_items for each row execute function commerce.capture_change();
create trigger capture_change after insert or update or delete on commerce.sale_payments for each row execute function commerce.capture_change();
create trigger capture_change after insert or update or delete on commerce.sale_notes for each row execute function commerce.capture_change();
create trigger capture_change after insert or update or delete on commerce.inventory_balances for each row execute function commerce.capture_change();
create trigger capture_change after insert or update or delete on commerce.inventory_movements for each row execute function commerce.capture_change();
create trigger touch_record before update on commerce.inventory_balances for each row execute function commerce.touch_record();
create trigger touch_record before update on commerce.sales for each row execute function commerce.touch_record();
