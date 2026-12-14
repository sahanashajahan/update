-- Apply in the Supabase SQL Editor after verifying the referenced columns and
-- UUID types against the deployed schema. Keep the private schema out of the
-- schemas exposed by the Supabase Data API.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_super_admin is true
  );
$$;

create or replace function private.has_active_boutique_access(p_boutique_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.boutique_members bm
    where bm.boutique_id = p_boutique_id
      and bm.user_id = auth.uid()
      and bm.is_active is true
  );
$$;

create or replace function private.has_active_boutique_role(
  p_boutique_id uuid,
  p_role text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.boutique_members bm
    where bm.boutique_id = p_boutique_id
      and bm.user_id = auth.uid()
      and bm.is_active is true
      and bm.role = p_role
  );
$$;

create or replace function private.has_boutique_permission(
  p_boutique_id uuid,
  p_permission text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_super_admin() or exists (
    select 1
    from public.boutique_members bm
    left join public.staff_permissions sp on sp.member_id = bm.id
    where bm.boutique_id = p_boutique_id
      and bm.user_id = auth.uid()
      and bm.is_active is true
      and (
        bm.role = 'owner'
        or coalesce((to_jsonb(sp) ->> p_permission)::boolean, false)
      )
  );
$$;

create or replace function private.can_read_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_profile_id = auth.uid()
    or private.is_super_admin()
    or exists (
      select 1
      from public.boutique_members mine
      join public.boutique_members teammate
        on teammate.boutique_id = mine.boutique_id
      where mine.user_id = auth.uid()
        and mine.is_active is true
        and teammate.user_id = p_profile_id
        and teammate.is_active is true
    );
$$;

revoke all on function private.is_super_admin() from public, anon;
revoke all on function private.has_active_boutique_access(uuid) from public, anon;
revoke all on function private.has_active_boutique_role(uuid, text) from public, anon;
revoke all on function private.has_boutique_permission(uuid, text) from public, anon;
revoke all on function private.can_read_profile(uuid) from public, anon;
grant execute on function private.is_super_admin() to authenticated;
grant execute on function private.has_active_boutique_access(uuid) to authenticated;
grant execute on function private.has_active_boutique_role(uuid, text) to authenticated;
grant execute on function private.has_boutique_permission(uuid, text) to authenticated;
grant execute on function private.can_read_profile(uuid) to authenticated;

-- Protect the profile flag used by the privileged policies below.
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
drop policy if exists "Stitchora profile read access" on public.profiles;
drop policy if exists "Stitchora profile read boundary" on public.profiles;
create policy "Stitchora profile read access"
on public.profiles
for select to authenticated
using (private.can_read_profile(id));
create policy "Stitchora profile read boundary"
on public.profiles
as restrictive
for select to authenticated
using (private.can_read_profile(id));

-- Membership and permission rows are visible only inside the same boutique.
alter table public.boutique_members enable row level security;
revoke all on public.boutique_members from public, anon, authenticated;
grant select on public.boutique_members to authenticated;
drop policy if exists "Stitchora members read boutique memberships" on public.boutique_members;
drop policy if exists "Stitchora memberships read boundary" on public.boutique_members;
create policy "Stitchora members read boutique memberships"
on public.boutique_members
for select to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
);
create policy "Stitchora memberships read boundary"
on public.boutique_members
as restrictive
for select to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
);

alter table public.staff_permissions enable row level security;
revoke all on public.staff_permissions from public, anon, authenticated;
grant select on public.staff_permissions to authenticated;
drop policy if exists "Stitchora members read boutique permissions" on public.staff_permissions;
drop policy if exists "Stitchora permissions read boundary" on public.staff_permissions;
create policy "Stitchora members read boutique permissions"
on public.staff_permissions
for select to authenticated
using (
  private.is_super_admin()
  or exists (
    select 1
    from public.boutique_members bm
    where bm.id = staff_permissions.member_id
      and private.has_active_boutique_access(bm.boutique_id)
  )
);
create policy "Stitchora permissions read boundary"
on public.staff_permissions
as restrictive
for select to authenticated
using (
  private.is_super_admin()
  or exists (
    select 1
    from public.boutique_members bm
    where bm.id = staff_permissions.member_id
      and private.has_active_boutique_access(bm.boutique_id)
  )
);

-- Boutique profiles: public viewers see only the explicitly granted public
-- contact columns, and only for boutiques with an active public lookbook.
alter table public.boutiques enable row level security;
revoke all on public.boutiques from public, anon, authenticated;
grant select, insert, update on public.boutiques to authenticated;
grant select (id, name, whatsapp_number, phone, city, currency_symbol)
  on public.boutiques to anon;
drop policy if exists "Stitchora members read own boutiques" on public.boutiques;
drop policy if exists "Stitchora public lookbook boutique info" on public.boutiques;
drop policy if exists "Stitchora boutique read boundary" on public.boutiques;
drop policy if exists "Stitchora owners create boutiques" on public.boutiques;
drop policy if exists "Stitchora owners update boutiques" on public.boutiques;
drop policy if exists "Stitchora boutique insert boundary" on public.boutiques;
drop policy if exists "Stitchora boutique update boundary" on public.boutiques;
create policy "Stitchora members read own boutiques"
on public.boutiques
for select to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(id)
);
create policy "Stitchora public lookbook boutique info"
on public.boutiques
for select to anon
using (
  exists (
    select 1
    from public.lookbooks lb
    where lb.boutique_id = boutiques.id
      and lb.is_active is true
  )
);
create policy "Stitchora boutique read boundary"
on public.boutiques
as restrictive
for select to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(id)
);
create policy "Stitchora public boutique read boundary"
on public.boutiques
as restrictive
for select to anon
using (
  exists (
    select 1
    from public.lookbooks lb
    where lb.boutique_id = boutiques.id
      and lb.is_active is true
  )
);
create policy "Stitchora owners create boutiques"
on public.boutiques
for insert to authenticated
with check (private.is_super_admin() or owner_id = auth.uid());
create policy "Stitchora owners update boutiques"
on public.boutiques
for update to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_role(id, 'owner')
)
with check (
  private.is_super_admin()
  or (private.has_active_boutique_role(id, 'owner') and owner_id = auth.uid())
);
create policy "Stitchora boutique insert boundary"
on public.boutiques
as restrictive
for insert to authenticated
with check (private.is_super_admin() or owner_id = auth.uid());
create policy "Stitchora boutique update boundary"
on public.boutiques
as restrictive
for update to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_role(id, 'owner')
)
with check (
  private.is_super_admin()
  or (private.has_active_boutique_role(id, 'owner') and owner_id = auth.uid())
);

-- Boutique-owned operational records.
alter table public.customers enable row level security;
revoke all on public.customers from public, anon, authenticated;
grant select, insert, update, delete on public.customers to authenticated;
drop policy if exists "Stitchora members access own customers" on public.customers;
drop policy if exists "Stitchora customers boutique boundary" on public.customers;
create policy "Stitchora members access own customers"
on public.customers
for all to authenticated
using (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
with check (private.is_super_admin() or private.has_active_boutique_access(boutique_id));
create policy "Stitchora customers boutique boundary"
on public.customers
as restrictive
for all to authenticated
using (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
with check (private.is_super_admin() or private.has_active_boutique_access(boutique_id));

alter table public.customer_measurements enable row level security;
revoke all on public.customer_measurements from public, anon, authenticated;
grant select, insert, update, delete on public.customer_measurements to authenticated;
drop policy if exists "Stitchora members access own measurements" on public.customer_measurements;
drop policy if exists "Stitchora measurements boutique boundary" on public.customer_measurements;
create policy "Stitchora members access own measurements"
on public.customer_measurements
for all to authenticated
using (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.customers c
    where c.id = customer_measurements.customer_id
      and c.boutique_id = customer_measurements.boutique_id
  )
)
with check (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.customers c
    where c.id = customer_measurements.customer_id
      and c.boutique_id = customer_measurements.boutique_id
  )
);
create policy "Stitchora measurements boutique boundary"
on public.customer_measurements
as restrictive
for all to authenticated
using (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.customers c
    where c.id = customer_measurements.customer_id
      and c.boutique_id = customer_measurements.boutique_id
  )
)
with check (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.customers c
    where c.id = customer_measurements.customer_id
      and c.boutique_id = customer_measurements.boutique_id
  )
);

alter table public.orders enable row level security;
revoke all on public.orders from public, anon, authenticated;
grant select, insert, update, delete on public.orders to authenticated;
drop policy if exists "Stitchora members access own orders" on public.orders;
drop policy if exists "Stitchora orders boutique boundary" on public.orders;
create policy "Stitchora members access own orders"
on public.orders
for all to authenticated
using (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and (
    customer_id is null
    or exists (
      select 1 from public.customers c
      where c.id = orders.customer_id
        and c.boutique_id = orders.boutique_id
    )
  )
)
with check (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and (
    customer_id is null
    or exists (
      select 1 from public.customers c
      where c.id = orders.customer_id
        and c.boutique_id = orders.boutique_id
    )
  )
);
create policy "Stitchora orders boutique boundary"
on public.orders
as restrictive
for all to authenticated
using (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and (
    customer_id is null
    or exists (
      select 1 from public.customers c
      where c.id = orders.customer_id
        and c.boutique_id = orders.boutique_id
    )
  )
)
with check (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and (
    customer_id is null
    or exists (
      select 1 from public.customers c
      where c.id = orders.customer_id
        and c.boutique_id = orders.boutique_id
    )
  )
);

alter table public.order_items enable row level security;
revoke all on public.order_items from public, anon, authenticated;
grant select, insert, update, delete on public.order_items to authenticated;
drop policy if exists "Stitchora members access own order items" on public.order_items;
drop policy if exists "Stitchora order items boutique boundary" on public.order_items;
create policy "Stitchora members access own order items"
on public.order_items
for all to authenticated
using (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and o.boutique_id = order_items.boutique_id
  )
)
with check (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and o.boutique_id = order_items.boutique_id
  )
);
create policy "Stitchora order items boutique boundary"
on public.order_items
as restrictive
for all to authenticated
using (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and o.boutique_id = order_items.boutique_id
  )
)
with check (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and o.boutique_id = order_items.boutique_id
  )
);

-- The payments table used by the app is named order_payments.
alter table public.order_payments enable row level security;
revoke all on public.order_payments from public, anon, authenticated;
grant select, insert, update, delete on public.order_payments to authenticated;
drop policy if exists "Stitchora members read own order payments" on public.order_payments;
drop policy if exists "Stitchora permitted users manage order payments" on public.order_payments;
drop policy if exists "Stitchora permitted users create order payments" on public.order_payments;
drop policy if exists "Stitchora permitted users update order payments" on public.order_payments;
drop policy if exists "Stitchora permitted users delete order payments" on public.order_payments;
drop policy if exists "Stitchora order payment read boundary" on public.order_payments;
drop policy if exists "Stitchora order payment insert boundary" on public.order_payments;
drop policy if exists "Stitchora order payment update boundary" on public.order_payments;
drop policy if exists "Stitchora order payment delete boundary" on public.order_payments;
create policy "Stitchora members read own order payments"
on public.order_payments
for select to authenticated
using (
  private.has_boutique_permission(boutique_id, 'can_view_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
);
create policy "Stitchora permitted users create order payments"
on public.order_payments
for insert to authenticated
with check (
  private.has_boutique_permission(boutique_id, 'can_record_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
);
create policy "Stitchora permitted users update order payments"
on public.order_payments
for update to authenticated
using (
  private.has_boutique_permission(boutique_id, 'can_record_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
)
with check (
  private.has_boutique_permission(boutique_id, 'can_record_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
);
create policy "Stitchora permitted users delete order payments"
on public.order_payments
for delete to authenticated
using (
  private.has_boutique_permission(boutique_id, 'can_record_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
);
create policy "Stitchora order payment read boundary"
on public.order_payments
as restrictive
for select to authenticated
using (
  private.has_boutique_permission(boutique_id, 'can_view_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
);
create policy "Stitchora order payment insert boundary"
on public.order_payments
as restrictive
for insert to authenticated
with check (
  private.has_boutique_permission(boutique_id, 'can_record_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
);
create policy "Stitchora order payment update boundary"
on public.order_payments
as restrictive
for update to authenticated
using (
  private.has_boutique_permission(boutique_id, 'can_record_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
)
with check (
  private.has_boutique_permission(boutique_id, 'can_record_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
);
create policy "Stitchora order payment delete boundary"
on public.order_payments
as restrictive
for delete to authenticated
using (
  private.has_boutique_permission(boutique_id, 'can_record_payments')
  and exists (
    select 1 from public.orders o
    where o.id = order_payments.order_id
      and o.boutique_id = order_payments.boutique_id
  )
);

-- Subscription rows are readable within a boutique but writable only by a
-- super-admin. The SECURITY DEFINER approval RPC continues to run as owner.
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.subscriptions to authenticated;
drop policy if exists "Stitchora members read own subscription" on public.subscriptions;
drop policy if exists "Stitchora super admins manage subscriptions" on public.subscriptions;
drop policy if exists "Stitchora subscription read boundary" on public.subscriptions;
drop policy if exists "Stitchora subscription insert boundary" on public.subscriptions;
drop policy if exists "Stitchora subscription update boundary" on public.subscriptions;
drop policy if exists "Stitchora subscription delete boundary" on public.subscriptions;
create policy "Stitchora members read own subscription"
on public.subscriptions
for select to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
);
create policy "Stitchora super admins manage subscriptions"
on public.subscriptions
for all to authenticated
using (private.is_super_admin())
with check (private.is_super_admin());
create policy "Stitchora subscription read boundary"
on public.subscriptions
as restrictive
for select to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
);
create policy "Stitchora subscription insert boundary"
on public.subscriptions
as restrictive
for insert to authenticated
with check (private.is_super_admin());
create policy "Stitchora subscription update boundary"
on public.subscriptions
as restrictive
for update to authenticated
using (private.is_super_admin())
with check (private.is_super_admin());
create policy "Stitchora subscription delete boundary"
on public.subscriptions
as restrictive
for delete to authenticated
using (private.is_super_admin());

alter table public.subscription_addons enable row level security;
revoke all on public.subscription_addons from public, anon, authenticated;
grant select, insert, update, delete on public.subscription_addons to authenticated;
drop policy if exists "Stitchora members read own subscription add-ons" on public.subscription_addons;
drop policy if exists "Stitchora super admins manage subscription add-ons" on public.subscription_addons;
drop policy if exists "Stitchora add-on read boundary" on public.subscription_addons;
drop policy if exists "Stitchora add-on insert boundary" on public.subscription_addons;
drop policy if exists "Stitchora add-on update boundary" on public.subscription_addons;
drop policy if exists "Stitchora add-on delete boundary" on public.subscription_addons;
create policy "Stitchora members read own subscription add-ons"
on public.subscription_addons
for select to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
);
create policy "Stitchora super admins manage subscription add-ons"
on public.subscription_addons
for all to authenticated
using (private.is_super_admin())
with check (private.is_super_admin());
create policy "Stitchora add-on read boundary"
on public.subscription_addons
as restrictive
for select to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
);
create policy "Stitchora add-on insert boundary"
on public.subscription_addons
as restrictive
for insert to authenticated
with check (private.is_super_admin());
create policy "Stitchora add-on update boundary"
on public.subscription_addons
as restrictive
for update to authenticated
using (private.is_super_admin())
with check (private.is_super_admin());
create policy "Stitchora add-on delete boundary"
on public.subscription_addons
as restrictive
for delete to authenticated
using (private.is_super_admin());

-- Public lookbooks remain readable only while active. Authenticated members
-- can manage their own lookbooks only with the existing permission flag.
alter table public.lookbooks enable row level security;
revoke all on public.lookbooks from public, anon, authenticated;
grant select, insert, update, delete on public.lookbooks to authenticated;
grant select (id, boutique_id, title, description, slug, show_prices, is_active)
  on public.lookbooks to anon;
drop policy if exists "Stitchora public reads active lookbooks" on public.lookbooks;
drop policy if exists "Stitchora members access own lookbooks" on public.lookbooks;
drop policy if exists "Stitchora lookbook boutique boundary" on public.lookbooks;
drop policy if exists "Stitchora public active lookbook boundary" on public.lookbooks;
drop policy if exists "Stitchora lookbook write permission boundary" on public.lookbooks;
drop policy if exists "Stitchora lookbook update permission boundary" on public.lookbooks;
drop policy if exists "Stitchora lookbook delete permission boundary" on public.lookbooks;
create policy "Stitchora public reads active lookbooks"
on public.lookbooks
for select to anon
using (is_active is true);
create policy "Stitchora members access own lookbooks"
on public.lookbooks
for all to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
)
with check (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
);
create policy "Stitchora lookbook boutique boundary"
on public.lookbooks
as restrictive
for all to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
)
with check (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
);
create policy "Stitchora public active lookbook boundary"
on public.lookbooks
as restrictive
for select to anon
using (is_active is true);
create policy "Stitchora lookbook write permission boundary"
on public.lookbooks
as restrictive
for insert to authenticated
with check (private.has_boutique_permission(boutique_id, 'can_manage_lookbooks'));
create policy "Stitchora lookbook update permission boundary"
on public.lookbooks
as restrictive
for update to authenticated
using (private.has_boutique_permission(boutique_id, 'can_manage_lookbooks'))
with check (private.has_boutique_permission(boutique_id, 'can_manage_lookbooks'));
create policy "Stitchora lookbook delete permission boundary"
on public.lookbooks
as restrictive
for delete to authenticated
using (private.has_boutique_permission(boutique_id, 'can_manage_lookbooks'));

alter table public.lookbook_items enable row level security;
revoke all on public.lookbook_items from public, anon, authenticated;
grant select, insert, update, delete on public.lookbook_items to authenticated;
grant select (id, lookbook_id, design_name, description, image_url, price, sort_order)
  on public.lookbook_items to anon;
drop policy if exists "Stitchora public reads active lookbook items" on public.lookbook_items;
drop policy if exists "Stitchora members access own lookbook items" on public.lookbook_items;
drop policy if exists "Stitchora lookbook item boutique boundary" on public.lookbook_items;
drop policy if exists "Stitchora public active item boundary" on public.lookbook_items;
drop policy if exists "Stitchora lookbook item insert permission boundary" on public.lookbook_items;
drop policy if exists "Stitchora lookbook item update permission boundary" on public.lookbook_items;
drop policy if exists "Stitchora lookbook item delete permission boundary" on public.lookbook_items;
create policy "Stitchora public reads active lookbook items"
on public.lookbook_items
for select to anon
using (
  exists (
    select 1 from public.lookbooks lb
    where lb.id = lookbook_items.lookbook_id
      and lb.boutique_id = lookbook_items.boutique_id
      and lb.is_active is true
  )
);
create policy "Stitchora members access own lookbook items"
on public.lookbook_items
for all to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
)
with check (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.lookbooks lb
    where lb.id = lookbook_items.lookbook_id
      and lb.boutique_id = lookbook_items.boutique_id
  )
);
create policy "Stitchora lookbook item boutique boundary"
on public.lookbook_items
as restrictive
for all to authenticated
using (
  private.is_super_admin()
  or private.has_active_boutique_access(boutique_id)
)
with check (
  (private.is_super_admin() or private.has_active_boutique_access(boutique_id))
  and exists (
    select 1 from public.lookbooks lb
    where lb.id = lookbook_items.lookbook_id
      and lb.boutique_id = lookbook_items.boutique_id
  )
);
create policy "Stitchora public active item boundary"
on public.lookbook_items
as restrictive
for select to anon
using (
  exists (
    select 1 from public.lookbooks lb
    where lb.id = lookbook_items.lookbook_id
      and lb.boutique_id = lookbook_items.boutique_id
      and lb.is_active is true
  )
);
create policy "Stitchora lookbook item insert permission boundary"
on public.lookbook_items
as restrictive
for insert to authenticated
with check (private.has_boutique_permission(boutique_id, 'can_manage_lookbooks'));
create policy "Stitchora lookbook item update permission boundary"
on public.lookbook_items
as restrictive
for update to authenticated
using (private.has_boutique_permission(boutique_id, 'can_manage_lookbooks'))
with check (private.has_boutique_permission(boutique_id, 'can_manage_lookbooks'));
create policy "Stitchora lookbook item delete permission boundary"
on public.lookbook_items
as restrictive
for delete to authenticated
using (private.has_boutique_permission(boutique_id, 'can_manage_lookbooks'));
