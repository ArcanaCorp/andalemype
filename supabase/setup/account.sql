-- Keep shared businesses accessible when the only manager leaves.
create or replace function public.mype_can_delete_account(actor uuid)
returns boolean language sql stable security definer set search_path='' as $$
select actor is not null and not exists (
 select from core.businesses b
 where (public.andale_business_context(actor,b.id)->0->>'can_manage')::boolean is true
 and exists (select from core.organization_members om where om.organization_id=b.organization_id
   and om.membership_status='active' and om.user_id<>actor
   and public.andale_business_context(om.user_id,b.id)->0 is not null)
 and not exists (select from core.organization_members om where om.organization_id=b.organization_id
   and om.membership_status='active' and om.user_id<>actor
   and (public.andale_business_context(om.user_id,b.id)->0->>'can_manage')::boolean is true)
);
$$;
revoke all on function public.mype_can_delete_account(uuid) from public, anon, authenticated;
grant execute on function public.mype_can_delete_account(uuid) to service_role;
