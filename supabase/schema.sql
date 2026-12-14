-- ============================================================
-- Warehouse PO & Packaging Hub - Supabase Database Schema
-- Paste this entire file into Supabase -> SQL Editor -> Run
-- ============================================================

-- 1. White-Label Partners (Companies)
create table if not exists partners (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text not null,
  color_hex text not null default '#02682F',
  payment_terms_days integer not null default 11,
  default_lead_days integer not null default 7,
  created_at timestamptz not null default now()
);

-- 2. Packaging Weight Variants & Time Estimates (Editable in Settings)
create table if not exists pack_variants (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  sealing_type text not null default 'Heat Seal',
  minutes_per_unit numeric(6,2) not null default 1.5,
  sort_order integer not null default 10
);

-- 3. Global App Settings (Factory PIN, Lead Time, 24h Buffer, Daily Capacity)
create table if not exists app_settings (
  id integer primary key default 1 check (id = 1),
  factory_pin text not null default '4321',
  admin_pin text not null default '9999',
  standard_lead_days integer not null default 7,
  buffer_hours integer not null default 24,
  daily_capacity_minutes integer not null default 2400,
  payment_reminder_days integer not null default 11,
  auto_cleanup_days integer not null default 60,
  updated_at timestamptz not null default now()
);

-- 4. Purchase Orders (POs)
create table if not exists purchase_orders (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references partners(id) on delete restrict,
  po_number text not null unique,
  po_date date not null default current_date,
  received_at timestamptz not null default now(),
  release_after_at timestamptz not null default (now() + interval '24 hours'),
  issued_to_warehouse_at timestamptz,
  expected_dispatch_date date not null,
  packing_started_at timestamptz,
  packing_completed_at timestamptz,
  dispatched_at timestamptz,
  destination_warehouse text default '',
  total_amount numeric(12,2) not null default 0,
  status text not null default 'queued_buffer'
    check (status in ('queued_buffer', 'ready_for_factory', 'packing', 'packed', 'dispatched')),
  is_short_lead boolean not null default false,
  priority_rank integer not null default 50,
  pdf_url text default '',
  notes text default '',
  updated_at timestamptz not null default now()
);

-- 5. Line Items inside each PO
create table if not exists po_items (
  id uuid primary key default gen_random_uuid(),
  po_id uuid not null references purchase_orders(id) on delete cascade,
  sku_code text default '',
  product_name text not null,
  pack_variant text not null default '1 kg',
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null default 0,
  line_total numeric(12,2) not null default 0,
  is_packed boolean not null default false,
  packed_at timestamptz,
  packed_by_pin boolean not null default false
);

-- 6. Lump-Sum / Random-Amount Partner Payments
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references partners(id) on delete restrict,
  payment_date date not null default current_date,
  amount numeric(12,2) not null check (amount > 0),
  reference_note text default '',
  created_at timestamptz not null default now()
);

-- ============================================================
-- Seed Default Data (Safe to run multiple times)
-- ============================================================

insert into app_settings (id, factory_pin, admin_pin, standard_lead_days, buffer_hours, daily_capacity_minutes, payment_reminder_days)
values (1, '4321', '9999', 7, 24, 2400, 11)
on conflict (id) do nothing;

insert into partners (name, code, color_hex, payment_terms_days, default_lead_days) values
  ('Kyari', 'KYARI', '#02682F', 11, 7),
  ('TrustBasket', 'TB', '#0369A1', 11, 7),
  ('Blinkit', 'BLINKIT', '#CA8A04', 11, 7),
  ('Other Partner', 'OTHER', '#6D28D9', 11, 7)
on conflict (name) do nothing;

insert into pack_variants (label, sealing_type, minutes_per_unit, sort_order) values
  ('250 ml', 'Bottle / Seal', 1.2, 1),
  ('450 gm', 'Heat Seal', 1.8, 2),
  ('1 kg', 'Heat Seal (Slowest)', 2.5, 3),
  ('2 kg', 'Heat Seal', 2.0, 4),
  ('5 kg', 'Stitched Bag', 1.5, 5),
  ('10 kg', 'Stitched Bag', 1.2, 6),
  ('25 kg', 'Stitched Bag', 1.4, 7),
  ('Pieces / Box', 'Manual / Box', 1.0, 8)
on conflict (label) do nothing;

-- ============================================================
-- Row-Level Security (Open for your private Vercel link + PINs)
-- ============================================================

alter table partners enable row level security;
alter table pack_variants enable row level security;
alter table app_settings enable row level security;
alter table purchase_orders enable row level security;
alter table po_items enable row level security;
alter table payments enable row level security;

drop policy if exists "allow_all_partners" on partners;
create policy "allow_all_partners" on partners for all using (true) with check (true);

drop policy if exists "allow_all_pack_variants" on pack_variants;
create policy "allow_all_pack_variants" on pack_variants for all using (true) with check (true);

drop policy if exists "allow_all_app_settings" on app_settings;
create policy "allow_all_app_settings" on app_settings for all using (true) with check (true);

drop policy if exists "allow_all_purchase_orders" on purchase_orders;
create policy "allow_all_purchase_orders" on purchase_orders for all using (true) with check (true);

drop policy if exists "allow_all_po_items" on po_items;
create policy "allow_all_po_items" on po_items for all using (true) with check (true);

drop policy if exists "allow_all_payments" on payments;
create policy "allow_all_payments" on payments for all using (true) with check (true);

-- ============================================================
-- Storage Bucket for PO PDFs (po-pdfs)
-- ============================================================
insert into storage.buckets (id, name, public)
values ('po-pdfs', 'po-pdfs', true)
on conflict (id) do nothing;

drop policy if exists "public_read_po_pdfs" on storage.objects;
create policy "public_read_po_pdfs" on storage.objects for select using (bucket_id = 'po-pdfs');

drop policy if exists "public_upload_po_pdfs" on storage.objects;
create policy "public_upload_po_pdfs" on storage.objects for insert with check (bucket_id = 'po-pdfs');

drop policy if exists "public_delete_po_pdfs" on storage.objects;
create policy "public_delete_po_pdfs" on storage.objects for delete using (bucket_id = 'po-pdfs');

-- ============================================================
-- NG Nursery Vehicles & Monthly Production Upgrade Script
-- Safe to run on your existing Supabase project (keeps all POs)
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
  status text not null default 'pending' check (status in ('pending', 'partial', 'shortage_pending', 'loaded', 'dispatched_short')),
  dispatched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
