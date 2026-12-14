-- ============================================================
-- NG Nursery Vehicles (Fast, Super, Porter), Vehicle # & OTP Upgrade
-- Safe to run on your existing Supabase project (keeps all data)
-- Paste into Supabase -> SQL Editor -> Run
-- ============================================================

create table if not exists ng_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  order_date date not null default current_date,
  vehicle_type text not null check (vehicle_type in ('Fast', 'Super', 'Porter')),
  vehicle_number text default '',
  dispatch_otp text default '',
  nursery_note text default '',
  status text not null default 'pending'
    check (status in ('pending', 'partial', 'shortage_pending', 'loaded', 'dispatched_short')),
  dispatched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table ng_orders add column if not exists dispatched_at timestamptz;
alter table ng_orders add column if not exists vehicle_number text default '';
alter table ng_orders add column if not exists dispatch_otp text default '';

alter table ng_orders drop constraint if exists ng_orders_status_check;
alter table ng_orders add constraint ng_orders_status_check
  check (status in ('pending', 'partial', 'shortage_pending', 'loaded', 'dispatched_short'));

alter table ng_orders drop constraint if exists ng_orders_vehicle_type_check;
alter table ng_orders add constraint ng_orders_vehicle_type_check
  check (vehicle_type in ('Fast', 'Super', 'Porter'));

alter table app_settings add column if not exists auto_cleanup_days integer not null default 60;

create table if not exists ng_order_items (
  id uuid primary key default gen_random_uuid(),
  ng_order_id uuid not null references ng_orders(id) on delete cascade,
  product_name text not null,
  ordered_qty integer not null check (ordered_qty >= 0),
  loaded_qty integer not null default 0 check (loaded_qty >= 0),
  loaded_at timestamptz,
  pin_verified boolean not null default false
);

alter table ng_orders enable row level security;
alter table ng_order_items enable row level security;

drop policy if exists "allow_all_ng_orders" on ng_orders;
create policy "allow_all_ng_orders" on ng_orders for all using (true) with check (true);

drop policy if exists "allow_all_ng_order_items" on ng_order_items;
create policy "allow_all_ng_order_items" on ng_order_items for all using (true) with check (true);
