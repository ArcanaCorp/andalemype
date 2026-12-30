-- Only the signed-in session can register a device. Tokens are never returned by the API.
create table if not exists mype_private.push_devices(
 token text primary key, actor uuid not null references auth.users on delete cascade,
 session_id uuid not null references auth.sessions on delete cascade,
 business_id uuid not null references core.businesses on delete cascade,
 refreshed_at timestamptz not null default now(), unique(session_id,business_id)
);
create table if not exists mype_private.push_jobs(
 id bigint generated always as identity primary key,
 token text not null references mype_private.push_devices(token) on delete cascade,
 business_id uuid not null, event_key text not null, title text not null, body text not null,
 created_at timestamptz not null default now(), request_id bigint, ticket text,
 state text not null default 'queued', updated_at timestamptz not null default now(),
 unique(token,business_id,event_key)
);
alter table mype_private.push_devices enable row level security;
alter table mype_private.push_jobs enable row level security;
revoke all on mype_private.push_devices,mype_private.push_jobs from public,anon,authenticated;
create index if not exists push_devices_business on mype_private.push_devices(business_id);
create index if not exists push_jobs_state on mype_private.push_jobs(state,created_at);

create or replace function public.mype_push_device(biz uuid, operation text, expo_token text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid(); sid uuid:=(auth.jwt()->>'session_id')::uuid;
begin
 if actor_id is null or sid is null or not exists(select from auth.sessions where id=sid and user_id=actor_id)
 then raise exception 'authentication_required' using errcode='42501'; end if;
 if operation='remove' then
   delete from mype_private.push_devices where actor=actor_id and session_id=sid and business_id=biz;
   return true;
 end if;
 perform commerce.require_manager(actor_id,biz,true);
 if operation='register' then
   if expo_token is null or expo_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,180}\]$' then raise exception 'invalid_token'; end if;
   delete from mype_private.push_devices where session_id=sid and business_id=biz and token<>expo_token;
   delete from mype_private.push_devices where token=expo_token and (actor<>actor_id or business_id<>biz or session_id<>sid);
   insert into mype_private.push_devices(token,actor,session_id,business_id) values(expo_token,actor_id,sid,biz)
    on conflict(token) do update set refreshed_at=now();
   return true;
 elsif operation='test' then
   insert into mype_private.push_jobs(token,business_id,event_key,title,body)
    select d.token,biz,'test:'||floor(extract(epoch from now())/60)::text,'Ándale MYPE','La prueba push llegó desde Supabase.'
    from mype_private.push_devices d join commerce.notification_preferences p using(business_id)
    where d.session_id=sid and d.actor=actor_id and d.business_id=biz and p.push_enabled
    on conflict do nothing;
   return found;
 end if;
 return false;
end $$;
revoke all on function public.mype_push_device(uuid,text,text) from public,anon;
grant execute on function public.mype_push_device(uuid,text,text) to authenticated;

create or replace function mype_private.queue_stock() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind in ('low_stock','out_of_stock') and new.resolved_at is null then
   insert into mype_private.push_jobs(token,business_id,event_key,title,body)
    select d.token,new.business_id,'stock:'||new.id::text,'Ándale MYPE · Inventario',
      case when new.kind='low_stock' then 'Hay un producto con pocas existencias.' else 'Un producto se ha agotado.' end
    from mype_private.push_devices d join commerce.notification_preferences p using(business_id)
    where d.business_id=new.business_id and p.push_enabled and
      ((new.kind='low_stock' and p.stock_low) or (new.kind='out_of_stock' and p.stock_out))
    on conflict do nothing;
 end if;
 return null;
exception when others then raise warning 'push queue error (%)',sqlstate;return null;
end $$;
revoke all on function mype_private.queue_stock() from public,anon,authenticated;
drop trigger if exists mype_stock_push on commerce.notifications;
create trigger mype_stock_push after insert on commerce.notifications for each row execute function mype_private.queue_stock();

create or replace function mype_private.process_push() returns void language plpgsql security definer set search_path='' as $$
declare j record; res jsonb; request bigint; r record; now_local timestamp;
begin
 delete from mype_private.push_devices where refreshed_at < now()-interval '60 days';
 delete from mype_private.push_jobs where created_at < now()-interval '7 days';
 if not exists(select from mype_private.push_devices) then return; end if;
 for r in select d.token,d.business_id,b.timezone from mype_private.push_devices d
 join core.businesses b on b.id=d.business_id join commerce.notification_preferences p on p.business_id=d.business_id
 where p.push_enabled and p.sales_summary loop
   now_local:=now() at time zone r.timezone;
   if now_local::time>=time '08:00' and now_local::time<time '08:10' then
     insert into mype_private.push_jobs(token,business_id,event_key,title,body)
     select r.token,r.business_id,'sales:'||(now_local::date-1)::text,'Ándale MYPE · Resumen de ayer',
       count(*)::text||' ventas registradas. Abre Reportes para ver los importes.'
       from commerce.sales s where s.business_id=r.business_id and s.business_date=now_local::date-1 and s.status='completed'
       on conflict do nothing;
   end if;
 end loop;
 for j in select q.*,d.actor,p.push_enabled,p.sales_summary from mype_private.push_jobs q
 join mype_private.push_devices d on d.token=q.token and d.business_id=q.business_id
 join commerce.notification_preferences p on p.business_id=q.business_id
 where q.state in ('queued','sent','waiting','checking') and (q.state<>'waiting' or q.updated_at<now()-interval '15 minutes')
 order by q.id limit 100 for update of q skip locked loop
 begin
   if j.created_at<now()-interval '2 hours' or not j.push_enabled or
    (j.event_key like 'sales:%' and not j.sales_summary) or
    (j.event_key like 'stock:%' and not exists(select from commerce.notifications n where n.id::text=substring(j.event_key from 7)
      and n.business_id=j.business_id and n.resolved_at is null and n.read_at is null)) or
    (public.andale_business_context(j.actor,j.business_id)->0->>'can_manage')::boolean is not true then
      update mype_private.push_jobs set state='expired' where id=j.id; continue;
   end if;
   if j.state='queued' then
     request:=net.http_post(url:='https://exp.host/--/api/v2/push/send',
       body:=jsonb_build_array(jsonb_build_object('to',j.token,'title',j.title,'body',j.body,'sound','default',
        'channelId',case when j.event_key like 'stock:%' then 'mype-inventory' when j.event_key like 'sales:%' then 'mype-sales' else 'mype-general' end,
        'data',jsonb_build_object('businessId',j.business_id,'event',j.event_key))),timeout_milliseconds:=10000);
     update mype_private.push_jobs set state='sent',request_id=request,updated_at=now() where id=j.id;
   elsif j.state='waiting' then
     request:=net.http_post(url:='https://exp.host/--/api/v2/push/getReceipts',
       body:=jsonb_build_object('ids',jsonb_build_array(j.ticket)),timeout_milliseconds:=10000);
     update mype_private.push_jobs set state='checking',request_id=request,updated_at=now() where id=j.id;
   else
     select content::jsonb->'data' into res from net._http_response where id=j.request_id;
     if not found then continue; end if;
     res:=case when j.state='sent' then res->0 else res->j.ticket end;
     if res#>>'{details,error}'='DeviceNotRegistered' then
       delete from mype_private.push_devices where token=j.token;
     elsif res->>'status'='ok' then
       update mype_private.push_jobs set state=case when j.state='sent' then 'waiting' else 'accepted' end,
         ticket=coalesce(res->>'id',ticket),updated_at=now() where id=j.id;
     elsif j.state='checking' and res is null then
       update mype_private.push_jobs set state='waiting',updated_at=now() where id=j.id;
     else
       update mype_private.push_jobs set state='failed',updated_at=now() where id=j.id;
     end if;
   end if;
 exception when others then update mype_private.push_jobs set state='failed',updated_at=now() where id=j.id;
 end;
 end loop;
end $$;
revoke all on function mype_private.process_push() from public,anon,authenticated;
select cron.schedule('andale-push-minute','* * * * *','select mype_private.process_push()');
