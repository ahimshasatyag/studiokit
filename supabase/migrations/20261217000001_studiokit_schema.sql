-- StudioKit MVP Schema, RLS Policies, RPCs & Storage Security
-- Version: 1.1 (PRD Compliant: Anti Double-Booking, Anti Self-Approval, QC Gatekeeping)

create extension if not exists "pgcrypto";
create extension if not exists "btree_gist";

-- ============================================================================
-- 1. ENUM TYPES
-- ============================================================================
do $$ begin
  create type public.user_role as enum ('owner', 'admin', 'staff_qc', 'renter');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.unit_status as enum ('available', 'rented', 'maintenance', 'retired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.booking_status as enum ('pending', 'approved', 'active', 'returned', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.guarantee_type as enum ('deposit', 'document', 'external_person', 'internal_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.guarantee_status as enum ('pending', 'verified', 'rejected', 'released');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.qc_type as enum ('checkout', 'checkin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.item_condition as enum ('ok', 'missing', 'damaged');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_type as enum ('dp', 'settlement', 'deposit', 'penalty', 'refund');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pending', 'verified', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.maintenance_status as enum ('open', 'in_progress', 'resolved');
exception when duplicate_object then null; end $$;

-- ============================================================================
-- 2. TABLES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role public.user_role not null default 'renter',
  can_guarantee boolean not null default false,
  guarantee_limit numeric(14,2) not null default 0 check (guarantee_limit >= 0),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.equipment_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order int not null default 0
);

create table if not exists public.equipments (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.equipment_categories(id) on delete restrict,
  name text not null,
  brand text not null,
  daily_rate numeric(14,2) not null check (daily_rate >= 0),
  deposit_amount numeric(14,2) not null default 0 check (deposit_amount >= 0),
  specs jsonb not null default '{}'::jsonb,
  thumbnail_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.equipment_kit_templates (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipments(id) on delete cascade,
  item_name text not null,
  qty_default int not null default 1 check (qty_default > 0),
  is_critical boolean not null default false
);

create table if not exists public.equipment_units (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipments(id) on delete restrict,
  serial_number text not null unique,
  qr_code text not null unique,
  status public.unit_status not null default 'available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  renter_id uuid not null references public.profiles(id) on delete restrict,
  booking_code text not null unique,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status public.booking_status not null default 'pending',
  total_price numeric(14,2) not null default 0 check (total_price >= 0),
  deposit_total numeric(14,2) not null default 0 check (deposit_total >= 0),
  penalty_total numeric(14,2) not null default 0 check (penalty_total >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_valid_range check (end_at > start_at)
);

create table if not exists public.booking_guarantees (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  guarantee_type public.guarantee_type not null,
  guarantor_profile_id uuid references public.profiles(id) on delete set null,
  external_name text,
  external_phone text,
  doc_type text,
  doc_storage_path text,
  status public.guarantee_status not null default 'pending',
  verified_by uuid references public.profiles(id) on delete set null,
  reason text,
  verified_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  equipment_id uuid not null references public.equipments(id) on delete restrict,
  unit_id uuid references public.equipment_units(id) on delete restrict,
  daily_rate_snapshot numeric(14,2) not null check (daily_rate_snapshot >= 0),
  subtotal numeric(14,2) not null check (subtotal >= 0)
);

create table if not exists public.qc_inspections (
  id uuid primary key default gen_random_uuid(),
  booking_item_id uuid not null references public.booking_items(id) on delete restrict,
  unit_id uuid not null references public.equipment_units(id) on delete restrict,
  inspector_id uuid not null references public.profiles(id) on delete restrict,
  type public.qc_type not null,
  overall_condition text not null check (overall_condition in ('good', 'minor_issue', 'damaged')),
  signature_url text,
  notes text,
  captured_at_device timestamptz not null,
  synced_at_server timestamptz not null default now()
);

create table if not exists public.qc_checklist_results (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.qc_inspections(id) on delete cascade,
  item_name_snapshot text not null,
  expected_qty int not null check (expected_qty >= 0),
  actual_qty int not null check (actual_qty >= 0),
  condition public.item_condition not null,
  note text
);

create table if not exists public.qc_photos (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.qc_inspections(id) on delete cascade,
  storage_path text not null,
  angle_label text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  type public.payment_type not null,
  amount numeric(14,2) not null check (amount >= 0),
  method text not null,
  status public.payment_status not null default 'pending',
  proof_path text,
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_logs (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.equipment_units(id) on delete restrict,
  source_inspection_id uuid references public.qc_inspections(id) on delete set null,
  issue_description text not null,
  repair_cost numeric(14,2) not null default 0 check (repair_cost >= 0),
  status public.maintenance_status not null default 'open',
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- Indexes for performance
create index if not exists idx_equipments_category on public.equipments(category_id);
create index if not exists idx_units_equipment_status on public.equipment_units(equipment_id, status);
create index if not exists idx_bookings_renter_status on public.bookings(renter_id, status);
create index if not exists idx_bookings_dates on public.bookings(start_at, end_at);
create index if not exists idx_booking_items_booking on public.booking_items(booking_id);
create index if not exists idx_booking_items_unit on public.booking_items(unit_id);
create index if not exists idx_qc_inspections_item on public.qc_inspections(booking_item_id);
create index if not exists idx_maintenance_unit_status on public.maintenance_logs(unit_id, status);

-- ============================================================================
-- 3. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Prevent hard delete of units that have active or historical bookings (Soft Delete to 'retired')
create or replace function public.prevent_delete_booked_unit()
returns trigger
language plpgsql
as $$
begin
  if exists (select 1 from public.booking_items where unit_id = old.id) then
    raise exception 'Unit tidak boleh dihapus permanen karena memiliki riwayat transaksi. Ubah status ke retired.';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_prevent_delete_booked_unit on public.equipment_units;
create trigger trg_prevent_delete_booked_unit
  before delete on public.equipment_units
  for each row execute function public.prevent_delete_booked_unit();

-- Safe status-only view for staff_qc (never exposes KTP/guarantee document paths)
create or replace view public.booking_guarantee_status_view
with (security_invoker = false) as
select
  bg.id,
  bg.booking_id,
  bg.guarantee_type,
  bg.status,
  bg.verified_at,
  bg.released_at
from public.booking_guarantees bg;

grant select on public.booking_guarantee_status_view to authenticated;

-- ============================================================================
-- 4. SECURE RPCs (ANTI DOUBLE-BOOKING, ANTI SELF-APPROVAL, QC GATEKEEPING)
-- ============================================================================
create or replace function public.create_booking_with_lock(
  p_unit_ids uuid[],
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_guarantee_type public.guarantee_type,
  p_external_name text default null,
  p_external_phone text default null,
  p_doc_type text default null,
  p_doc_storage_path text default null,
  p_guarantor_profile_id uuid default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booking_id uuid;
  v_booking_code text;
  v_days int;
  v_unit record;
  v_total_price numeric(14,2) := 0;
  v_deposit_total numeric(14,2) := 0;
  v_conflict_count int;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  if p_end_at <= p_start_at then
    raise exception 'Tanggal kembali harus lebih besar dari tanggal mulai.';
  end if;

  if array_length(p_unit_ids, 1) is null or array_length(p_unit_ids, 1) = 0 then
    raise exception 'Minimal satu unit alat wajib dipilih.';
  end if;

  v_days := greatest(1, ceil(extract(epoch from (p_end_at - p_start_at)) / 86400.0)::int);
  v_booking_code := 'SK-' || to_char(now(), 'YYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 4));

  -- Lock target physical units in deterministic order to prevent deadlocks & race conditions
  for v_unit in
    select u.id as unit_id, u.status, u.equipment_id, e.daily_rate, e.deposit_amount
    from public.equipment_units u
    join public.equipments e on e.id = u.equipment_id
    where u.id = any(p_unit_ids)
    order by u.id
    for update of u
  loop
    if v_unit.status in ('maintenance', 'retired') then
      raise exception 'Unit % sedang tidak tersedia (status: %).', v_unit.unit_id, v_unit.status;
    end if;

    select count(*) into v_conflict_count
    from public.booking_items bi
    join public.bookings b on b.id = bi.booking_id
    where bi.unit_id = v_unit.unit_id
      and b.status in ('pending', 'approved', 'active')
      and tstzrange(b.start_at, b.end_at, '[]') && tstzrange(p_start_at, p_end_at, '[]');

    if v_conflict_count > 0 then
      raise exception 'Jadwal unit % bentrok dengan booking lain (anti double-booking).', v_unit.unit_id;
    end if;

    v_total_price := v_total_price + (v_unit.daily_rate * v_days);
    v_deposit_total := v_deposit_total + v_unit.deposit_amount;
  end loop;

  insert into public.bookings (
    renter_id, booking_code, start_at, end_at, status, total_price, deposit_total, notes
  ) values (
    auth.uid(), v_booking_code, p_start_at, p_end_at, 'pending', v_total_price, v_deposit_total, p_notes
  )
  returning id into v_booking_id;

  insert into public.booking_items (booking_id, equipment_id, unit_id, daily_rate_snapshot, subtotal)
  select
    v_booking_id,
    u.equipment_id,
    u.id,
    e.daily_rate,
    e.daily_rate * v_days
  from public.equipment_units u
  join public.equipments e on e.id = u.equipment_id
  where u.id = any(p_unit_ids);

  insert into public.booking_guarantees (
    booking_id,
    guarantee_type,
    guarantor_profile_id,
    external_name,
    external_phone,
    doc_type,
    doc_storage_path,
    status
  ) values (
    v_booking_id,
    p_guarantee_type,
    p_guarantor_profile_id,
    p_external_name,
    p_external_phone,
    p_doc_type,
    p_doc_storage_path,
    'pending'
  );

  return v_booking_id;
end;
$$;

create or replace function public.verify_booking_guarantee(
  p_booking_id uuid,
  p_decision public.guarantee_status,
  p_reason text default null,
  p_as_internal_guarantor boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller public.profiles%rowtype;
  v_booking public.bookings%rowtype;
  v_guarantee public.booking_guarantees%rowtype;
  v_active_exposure numeric(14,2) := 0;
begin
  select * into v_caller from public.profiles where id = auth.uid();
  if v_caller.id is null or v_caller.role not in ('owner', 'admin') then
    raise exception 'Hanya owner atau admin yang dapat memverifikasi jaminan.';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if v_booking.id is null then
    raise exception 'Booking tidak ditemukan.';
  end if;

  select * into v_guarantee from public.booking_guarantees where booking_id = p_booking_id for update;
  if v_guarantee.id is null then
    raise exception 'Data jaminan tidak ditemukan.';
  end if;

  -- Anti Self-Approval: admin cannot approve or guarantee their own booking
  if v_caller.role <> 'owner' and v_booking.renter_id = v_caller.id then
    raise exception 'Self-approval dilarang: admin tidak boleh menyetujui atau menjamin transaksi sendiri.';
  end if;

  if p_decision = 'verified' and (v_guarantee.guarantee_type = 'internal_admin' or p_as_internal_guarantor) then
    if not v_caller.can_guarantee and v_caller.role <> 'owner' then
      raise exception 'Akun admin belum diaktifkan sebagai penjamin internal (can_guarantee = false).';
    end if;

    select coalesce(sum(b.total_price + b.deposit_total), 0)
    into v_active_exposure
    from public.booking_guarantees bg
    join public.bookings b on b.id = bg.booking_id
    where bg.guarantor_profile_id = v_caller.id
      and bg.status = 'verified'
      and b.status in ('approved', 'active', 'returned');

    if v_caller.role <> 'owner' and (v_active_exposure + v_booking.total_price + v_booking.deposit_total) > v_caller.guarantee_limit then
      raise exception 'Plafon penjaminan admin terlampaui. Memerlukan override dari Owner.';
    end if;
  end if;

  update public.booking_guarantees
  set
    status = p_decision,
    verified_by = v_caller.id,
    guarantor_profile_id = case
      when p_decision = 'verified' and (guarantee_type = 'internal_admin' or p_as_internal_guarantor) then v_caller.id
      else guarantor_profile_id
    end,
    reason = p_reason,
    verified_at = case when p_decision = 'verified' then now() else verified_at end,
    released_at = case when p_decision = 'released' then now() else released_at end
  where id = v_guarantee.id;

  if p_decision = 'verified' and v_booking.status = 'pending' then
    update public.bookings set status = 'approved', updated_at = now() where id = v_booking.id;
  elsif p_decision = 'rejected' and v_booking.status = 'pending' then
    update public.bookings set status = 'cancelled', updated_at = now() where id = v_booking.id;
  end if;
end;
$$;

create or replace function public.submit_qc_inspection(
  p_booking_item_id uuid,
  p_type public.qc_type,
  p_overall_condition text,
  p_signature_url text,
  p_notes text,
  p_captured_at_device timestamptz,
  p_checklist jsonb,
  p_photo_paths jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role;
  v_item public.booking_items%rowtype;
  v_guarantee_status public.guarantee_status;
  v_inspection_id uuid;
  v_has_issue boolean := false;
  v_entry jsonb;
  v_photo jsonb;
begin
  v_role := public.current_user_role();
  if v_role not in ('owner', 'admin', 'staff_qc') then
    raise exception 'Akses ditolak: hanya staff_qc, admin, atau owner.';
  end if;

  select * into v_item from public.booking_items where id = p_booking_item_id for update;
  if v_item.id is null or v_item.unit_id is null then
    raise exception 'Item booking atau unit fisik tidak ditemukan.';
  end if;

  -- Gatekeeping QC: Checkout locked until guarantee is verified
  if p_type = 'checkout' then
    select status into v_guarantee_status
    from public.booking_guarantees
    where booking_id = v_item.booking_id;

    if v_guarantee_status is distinct from 'verified' then
      raise exception 'Check-out terkunci: status jaminan wajib verified terlebih dahulu.';
    end if;
  end if;

  insert into public.qc_inspections (
    booking_item_id, unit_id, inspector_id, type, overall_condition,
    signature_url, notes, captured_at_device, synced_at_server
  ) values (
    v_item.id, v_item.unit_id, auth.uid(), p_type, p_overall_condition,
    p_signature_url, p_notes, coalesce(p_captured_at_device, now()), now()
  )
  returning id into v_inspection_id;

  for v_entry in select * from jsonb_array_elements(coalesce(p_checklist, '[]'::jsonb))
  loop
    insert into public.qc_checklist_results (
      inspection_id, item_name_snapshot, expected_qty, actual_qty, condition, note
    ) values (
      v_inspection_id,
      v_entry->>'item_name_snapshot',
      coalesce((v_entry->>'expected_qty')::int, 1),
      coalesce((v_entry->>'actual_qty')::int, 1),
      (v_entry->>'condition')::public.item_condition,
      v_entry->>'note'
    );

    if (v_entry->>'condition') in ('missing', 'damaged') then
      v_has_issue := true;
    end if;
  end loop;

  for v_photo in select * from jsonb_array_elements(coalesce(p_photo_paths, '[]'::jsonb))
  loop
    insert into public.qc_photos (inspection_id, storage_path, angle_label)
    values (v_inspection_id, v_photo->>'storage_path', coalesce(v_photo->>'angle_label', 'front'));
  end loop;

  if p_type = 'checkout' then
    update public.equipment_units set status = 'rented', updated_at = now() where id = v_item.unit_id;
    update public.bookings set status = 'active', updated_at = now() where id = v_item.booking_id;
  else
    if p_overall_condition = 'damaged' or v_has_issue then
      update public.equipment_units set status = 'maintenance', updated_at = now() where id = v_item.unit_id;
      insert into public.maintenance_logs (unit_id, source_inspection_id, issue_description, status)
      values (v_item.unit_id, v_inspection_id, coalesce(p_notes, 'Kerusakan/kehilangan ditemukan saat QC check-in'), 'open');
      update public.bookings set status = 'returned', updated_at = now() where id = v_item.booking_id;
    else
      update public.equipment_units set status = 'available', updated_at = now() where id = v_item.unit_id;
      update public.bookings set status = 'completed', updated_at = now() where id = v_item.booking_id;
      update public.booking_guarantees set status = 'released', released_at = now() where booking_id = v_item.booking_id;
    end if;
  end if;

  return v_inspection_id;
end;
$$;

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.equipment_categories enable row level security;
alter table public.equipments enable row level security;
alter table public.equipment_kit_templates enable row level security;
alter table public.equipment_units enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_guarantees enable row level security;
alter table public.booking_items enable row level security;
alter table public.qc_inspections enable row level security;
alter table public.qc_checklist_results enable row level security;
alter table public.qc_photos enable row level security;
alter table public.payments enable row level security;
alter table public.maintenance_logs enable row level security;

-- Profiles
create policy "profiles_select_self_or_staff" on public.profiles
  for select using (id = auth.uid() or public.current_user_role() in ('owner', 'admin', 'staff_qc'));
create policy "profiles_update_self_or_owner" on public.profiles
  for update using (id = auth.uid() or public.current_user_role() = 'owner');

-- Catalog & Units (readable by authenticated, writable by owner/admin)
create policy "categories_select_all" on public.equipment_categories for select to authenticated using (true);
create policy "categories_write_admin" on public.equipment_categories for all using (public.current_user_role() in ('owner', 'admin'));

create policy "equipments_select_all" on public.equipments for select to authenticated using (true);
create policy "equipments_write_admin" on public.equipments for all using (public.current_user_role() in ('owner', 'admin'));

create policy "kit_templates_select_all" on public.equipment_kit_templates for select to authenticated using (true);
create policy "kit_templates_write_admin" on public.equipment_kit_templates for all using (public.current_user_role() in ('owner', 'admin'));

create policy "units_select_all" on public.equipment_units for select to authenticated using (true);
create policy "units_write_admin" on public.equipment_units for all using (public.current_user_role() in ('owner', 'admin'));

-- Bookings & Items
create policy "bookings_select_role_scoped" on public.bookings
  for select using (renter_id = auth.uid() or public.current_user_role() in ('owner', 'admin', 'staff_qc'));
create policy "bookings_update_admin_only" on public.bookings
  for update using (public.current_user_role() in ('owner', 'admin'));

create policy "booking_items_select_role_scoped" on public.booking_items
  for select using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_items.booking_id
        and (b.renter_id = auth.uid() or public.current_user_role() in ('owner', 'admin', 'staff_qc'))
    )
  );

-- Booking Guarantees (STRICT: staff_qc excluded from raw table with doc_storage_path)
create policy "guarantees_select_owner_admin_or_renter" on public.booking_guarantees
  for select using (
    public.current_user_role() in ('owner', 'admin')
    or exists (
      select 1 from public.bookings b
      where b.id = booking_guarantees.booking_id and b.renter_id = auth.uid()
    )
  );

-- QC Tables
create policy "qc_inspections_select_scoped" on public.qc_inspections
  for select using (
    public.current_user_role() in ('owner', 'admin', 'staff_qc')
    or exists (
      select 1 from public.booking_items bi
      join public.bookings b on b.id = bi.booking_id
      where bi.id = qc_inspections.booking_item_id and b.renter_id = auth.uid()
    )
  );

create policy "qc_checklist_select_scoped" on public.qc_checklist_results
  for select using (
    exists (select 1 from public.qc_inspections qi where qi.id = qc_checklist_results.inspection_id)
  );

create policy "qc_photos_select_scoped" on public.qc_photos
  for select using (
    exists (select 1 from public.qc_inspections qi where qi.id = qc_photos.inspection_id)
  );

-- Payments
create policy "payments_select_scoped" on public.payments
  for select using (
    public.current_user_role() in ('owner', 'admin')
    or exists (
      select 1 from public.bookings b
      where b.id = payments.booking_id and b.renter_id = auth.uid()
    )
  );
create policy "payments_insert_renter" on public.payments
  for insert with check (
    exists (
      select 1 from public.bookings b
      where b.id = payments.booking_id and b.renter_id = auth.uid()
    )
  );
create policy "payments_update_admin" on public.payments
  for update using (public.current_user_role() in ('owner', 'admin'));

-- Maintenance Logs (owner & admin only)
create policy "maintenance_owner_admin_only" on public.maintenance_logs
  for all using (public.current_user_role() in ('owner', 'admin'));

-- ============================================================================
-- 6. STORAGE BUCKETS & POLICIES
-- ============================================================================
insert into storage.buckets (id, name, public)
values
  ('equipment-images', 'equipment-images', true),
  ('qc-evidence', 'qc-evidence', false),
  ('guarantee-docs', 'guarantee-docs', false)
on conflict (id) do nothing;

create policy "equipment_images_public_read" on storage.objects
  for select using (bucket_id = 'equipment-images');

create policy "qc_evidence_staff_access" on storage.objects
  for all using (
    bucket_id = 'qc-evidence'
    and public.current_user_role() in ('owner', 'admin', 'staff_qc')
  );

create policy "guarantee_docs_strict_owner_admin" on storage.objects
  for select using (
    bucket_id = 'guarantee-docs'
    and public.current_user_role() in ('owner', 'admin')
  );

create policy "guarantee_docs_renter_upload" on storage.objects
  for insert with check (
    bucket_id = 'guarantee-docs'
    and auth.uid() is not null
    and public.current_user_role() <> 'staff_qc'
  );
