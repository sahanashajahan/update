-- Align access and activation with the existing app_settings and
-- subscription_plan_requests schemas. Run once in the Supabase SQL Editor.

insert into storage.buckets (id, name, public)
values ('stitchora-assets', 'stitchora-assets', true)
on conflict (id) do update set public = true;

insert into storage.buckets
  (id, name, public, file_size_limit, allowed_mime_types)
values (
  'subscription-payment-qr',
  'subscription-payment-qr',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']::text[]
)
on conflict (id) do update set public = true;

drop policy if exists "Super admins upload subscription QR assets" on storage.objects;
create policy "Super admins upload subscription QR assets"
on storage.objects
for insert to authenticated
with check (
  bucket_id in ('stitchora-assets', 'subscription-payment-qr')
  and (storage.foldername(name))[1] = 'admin'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  )
);

drop policy if exists "Super admins delete subscription QR assets" on storage.objects;
create policy "Super admins delete subscription QR assets"
on storage.objects
for delete to authenticated
using (
  bucket_id in ('stitchora-assets', 'subscription-payment-qr')
  and (storage.foldername(name))[1] = 'admin'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  )
);

alter table public.app_settings enable row level security;
grant select, insert, update on public.app_settings to authenticated;

drop policy if exists "Users read subscription UPI QR setting" on public.app_settings;
create policy "Users read subscription UPI QR setting"
on public.app_settings
for select to authenticated
using (
  "key" = 'super_admin_upi_qr'
  or exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  )
);

drop policy if exists "Super admins insert subscription UPI QR setting" on public.app_settings;
create policy "Super admins insert subscription UPI QR setting"
on public.app_settings
for insert to authenticated
with check (
  "key" = 'super_admin_upi_qr'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  )
);

drop policy if exists "Super admins update subscription UPI QR setting" on public.app_settings;
create policy "Super admins update subscription UPI QR setting"
on public.app_settings
for update to authenticated
using (
  "key" = 'super_admin_upi_qr'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  )
)
with check (
  "key" = 'super_admin_upi_qr'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  )
);

alter table public.subscription_plan_requests enable row level security;
grant select, insert, update on public.subscription_plan_requests to authenticated;

drop policy if exists "Owners and super admins read subscription plan requests"
  on public.subscription_plan_requests;
create policy "Owners and super admins read subscription plan requests"
on public.subscription_plan_requests
for select to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  )
);

drop policy if exists "Boutique owners create subscription plan requests"
  on public.subscription_plan_requests;
create policy "Boutique owners create subscription plan requests"
on public.subscription_plan_requests
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.boutique_members bm
    where bm.boutique_id = subscription_plan_requests.boutique_id
      and bm.user_id = auth.uid()
      and bm.role = 'owner'
      and bm.is_active = true
  )
);

drop policy if exists "Super admins update subscription plan requests"
  on public.subscription_plan_requests;
create policy "Super admins update subscription plan requests"
on public.subscription_plan_requests
for update to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  )
);

drop function if exists public.review_subscription_plan_request(uuid, text);
drop function if exists public.review_subscription_plan_request(text, text);

create function public.review_subscription_plan_request(
  p_request_id text,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.subscription_plan_requests%rowtype;
begin
  if not exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.is_super_admin = true
  ) then
    raise exception 'Super Admin access required';
  end if;

  if p_action is null or p_action not in ('approve', 'reject') then
    raise exception 'Unsupported subscription request action';
  end if;

  select *
  into v_request
  from public.subscription_plan_requests
  where id::text = p_request_id
  for update;

  if not found then
    raise exception 'Subscription request not found';
  end if;

  if v_request.status is distinct from 'pending_verification' then
    raise exception 'Subscription request has already been reviewed';
  end if;

  if p_action = 'reject' then
    update public.subscription_plan_requests
    set status = 'rejected',
        reviewed_at = now()
    where id = v_request.id;
    return;
  end if;

  if v_request.plan_code = 'lookbook_extension' then
    insert into public.subscription_addons (
      boutique_id,
      addon_name,
      extra_lookbook_items,
      is_active,
      expires_at,
      payment_reference
    )
    values (
      v_request.boutique_id,
      'Lookbook Extension Pack (+10 Items)',
      10,
      true,
      now() + interval '30 days',
      v_request.transaction_ref
    );
  elsif v_request.plan_code in ('starter', 'growth') then
    update public.subscriptions
    set plan = v_request.plan_code,
        status = 'active',
        current_period_start = now(),
        current_period_end = now() + interval '30 days',
        updated_by = auth.uid()
    where boutique_id = v_request.boutique_id;

    if not found then
      raise exception 'Subscription record not found for boutique %', v_request.boutique_id;
    end if;
  else
    raise exception 'Unsupported plan code %', v_request.plan_code;
  end if;

  update public.subscription_plan_requests
  set status = 'approved',
      reviewed_at = now()
  where id = v_request.id;
end;
$$;

revoke all on function public.review_subscription_plan_request(text, text) from public;
grant execute on function public.review_subscription_plan_request(text, text) to authenticated;
