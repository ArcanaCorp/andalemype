-- Business-scoped invalidation only. No customer, payment or token data in Realtime.
create schema if not exists mype_private;
revoke all on schema mype_private from public, anon, authenticated;
grant usage on schema mype_private to authenticated;

create or replace function mype_private.may_listen(topic text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare biz uuid;
begin
 if auth.uid() is null or topic !~ '^mype:[a-f0-9-]{36}$' then return false; end if;
 biz := substring(topic from 6)::uuid;
 return coalesce((public.andale_business_context(auth.uid(),biz)->0->>'can_manage')::boolean,false);
exception when invalid_text_representation then return false;
end $$;
revoke all on function mype_private.may_listen(text) from public,anon;
grant execute on function mype_private.may_listen(text) to authenticated;
drop policy if exists mype_listen on realtime.messages;
create policy mype_listen on realtime.messages for select to authenticated
 using (extension='broadcast' and mype_private.may_listen((select realtime.topic())));

create or replace function mype_private.signal_business()
returns trigger language plpgsql security definer set search_path='' as $$
declare biz uuid; flag text;
begin
 if tg_table_name='businesses' then
   biz:=case when tg_op='DELETE' then old.id else new.id end;
 else
   biz:=case when tg_op='DELETE' then old.business_id else new.business_id end;
 end if;
 if biz is null then return null; end if;
 flag:='mype.sent_'||replace(biz::text,'-','');
 if current_setting(flag,true) is distinct from 'yes' then
   perform realtime.send('{}'::jsonb,'refresh','mype:'||biz::text,true);
   perform set_config(flag,'yes',true);
 end if;
 return null;
exception when others then
 raise warning 'MYPE Realtime unavailable (%)',sqlstate;
 return null;
end $$;
revoke all on function mype_private.signal_business() from public,anon,authenticated;
-- All synchronized entities already emit rows in change_log. Include other
-- business-scoped tables via private invalidations without publishing raw rows.
do $$
declare rel record;
begin
 for rel in select n.nspname s,c.relname t from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where c.relkind='r' and n.nspname in ('commerce','billing','devices','catalog','core')
 and ((n.nspname='core' and c.relname='businesses') or exists(
 select from pg_attribute a where a.attrelid=c.oid and a.attname='business_id' and not a.attisdropped))
 and not exists(select from pg_trigger g where g.tgrelid=c.oid and g.tgname='capture_change' and g.tgenabled<>'D')
 loop
 execute format('drop trigger if exists mype_signal on %I.%I',rel.s,rel.t);
 execute format('create trigger mype_signal after insert or update or delete on %I.%I for each row execute function mype_private.signal_business()',rel.s,rel.t);
 end loop;
end $$;
