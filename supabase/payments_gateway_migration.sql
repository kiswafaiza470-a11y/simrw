-- =============================================================================
-- SIM-RW TERPADU: Supabase Digital Payment Gateway & Billing Migration
-- Idempotent PostgreSQL Migration (Safe to run on existing Supabase projects)
-- Supports Midtrans & Xendit Webhooks, Strictly Verified Status & RLS
-- =============================================================================

-- 1. EXTEND PEMBAYARAN_IURAN FOR DIGITAL GATEWAY BILLING
alter table public.pembayaran_iuran
  add column if not exists bill_group_id text,
  add column if not exists no_kk text,
  add column if not exists channel_pembayaran text,
  add column if not exists gateway_provider text,
  add column if not exists gateway_transaction_id text,
  add column if not exists active_transaction_id text,
  add column if not exists waktu_bayar timestamptz,
  add column if not exists receipt_number text,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by text,
  add column if not exists cancel_reason text,
  add column if not exists created_by_user_id uuid references public.profiles(id) on delete set null,
  add column if not exists created_by_name text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- Normalize legacy manual payment statuses into digital statuses
update public.pembayaran_iuran set status = 'Belum Dibayar' where status = 'Belum Lunas';
update public.pembayaran_iuran set status = 'Menunggu Pembayaran' where status = 'Menunggu Konfirmasi';
update public.pembayaran_iuran set status = 'Gagal' where status = 'Ditolak';
update public.pembayaran_iuran set metode_pembayaran = null where metode_pembayaran = 'Tunai ke Bendahara';

alter table public.pembayaran_iuran
  alter column status set default 'Belum Dibayar';

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'pembayaran_iuran_status_check'
      and conrelid = 'public.pembayaran_iuran'::regclass
  ) then
    alter table public.pembayaran_iuran drop constraint pembayaran_iuran_status_check;
  end if;
end $$;

alter table public.pembayaran_iuran
  add constraint pembayaran_iuran_status_check check (
    status in (
      'Belum Dibayar',
      'Menunggu Pembayaran',
      'Sedang Diproses',
      'Lunas',
      'Kedaluwarsa',
      'Gagal',
      'Dibatalkan'
    )
  );

-- 2. DIGITAL PAYMENT METHODS CATALOG
create table if not exists public.payment_methods (
  id text primary key,
  method text not null check (method in ('QRIS', 'Virtual Account', 'E-Wallet')),
  channel text not null,
  label text not null,
  description text not null default '',
  providers text[] not null default array['simulasi', 'midtrans', 'xendit']::text[],
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.payment_methods (id, method, channel, label, description, providers, is_active)
values
  ('pm-qris', 'QRIS', 'qris', 'QRIS (Semua E-Wallet & Mobile Banking)', 'Scan QRIS Simulasi langsung untuk GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, BRI, BNI', array['simulasi', 'midtrans', 'xendit'], true),
  ('pm-va-bca', 'Virtual Account', 'bca', 'BCA Virtual Account', 'Transfer simulasi melalui m-BCA / KlikBCA / ATM BCA', array['simulasi', 'midtrans', 'xendit'], true),
  ('pm-va-bni', 'Virtual Account', 'bni', 'BNI Virtual Account', 'Transfer simulasi melalui BNI Mobile Banking / ATM BNI', array['simulasi', 'midtrans', 'xendit'], true),
  ('pm-va-bri', 'Virtual Account', 'bri', 'BRI Virtual Account (BRIVA)', 'Transfer simulasi melalui BRImo / ATM BRI', array['simulasi', 'midtrans', 'xendit'], true),
  ('pm-va-mandiri', 'Virtual Account', 'mandiri', 'Mandiri Bill / Virtual Account', 'Transfer simulasi melalui Livin by Mandiri / ATM Mandiri', array['simulasi', 'midtrans', 'xendit'], true),
  ('pm-ew-gopay', 'E-Wallet', 'gopay', 'GoPay', 'Pembayaran simulasi instan melalui GoPay', array['simulasi', 'midtrans', 'xendit'], true),
  ('pm-ew-shopeepay', 'E-Wallet', 'shopeepay', 'ShopeePay', 'Pembayaran simulasi instan melalui ShopeePay', array['simulasi', 'midtrans', 'xendit'], true),
  ('pm-ew-dana', 'E-Wallet', 'dana', 'DANA', 'Pembayaran simulasi instan melalui dompet digital DANA', array['simulasi', 'midtrans', 'xendit'], true),
  ('pm-ew-ovo', 'E-Wallet', 'ovo', 'OVO', 'Pembayaran simulasi instan melalui dompet digital OVO', array['simulasi', 'midtrans', 'xendit'], true)
on conflict (id) do update set
  method = excluded.method,
  channel = excluded.channel,
  label = excluded.label,
  description = excluded.description,
  providers = excluded.providers,
  is_active = excluded.is_active,
  updated_at = now();

-- 3. PAYMENT TRANSACTIONS (GATEWAY CHECKOUT RECORDS)
create table if not exists public.payment_transactions (
  id text primary key,
  transaction_code text not null unique,
  bill_id text not null references public.pembayaran_iuran(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  nama_warga text not null,
  no_kk text,
  rt text not null,
  kategori text not null,
  judul_tagihan text not null,
  periode text not null,
  nominal int not null check (nominal >= 1000),
  payment_method text not null check (payment_method in ('QRIS', 'Virtual Account', 'E-Wallet')),
  payment_channel text not null,
  gateway_provider text not null default 'simulasi' check (gateway_provider in ('simulasi', 'midtrans', 'xendit')),
  gateway_transaction_id text not null,
  gateway_order_id text not null,
  payment_url text,
  snap_token text,
  qr_string text,
  qr_image_url text,
  va_number text,
  va_bank text,
  biller_code text,
  bill_key text,
  status text not null default 'Menunggu Pembayaran' check (
    status in ('Menunggu Pembayaran', 'Sedang Diproses', 'Berhasil', 'Kedaluwarsa', 'Gagal')
  ),
  expires_at timestamptz,
  paid_at timestamptz,
  webhook_verified boolean not null default false,
  receipt_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'payment_transactions_gateway_provider_check'
      and conrelid = 'public.payment_transactions'::regclass
  ) then
    alter table public.payment_transactions drop constraint payment_transactions_gateway_provider_check;
  end if;
end $$;

alter table public.payment_transactions
  add constraint payment_transactions_gateway_provider_check check (
    gateway_provider in ('simulasi', 'midtrans', 'xendit')
  );

create index if not exists idx_pg_payment_tx_bill on public.payment_transactions (bill_id);
create index if not exists idx_pg_payment_tx_user on public.payment_transactions (user_id);

-- 4. IDEMPOTENT WEBHOOK AUDIT LOGS (SERVICE ROLE ONLY)
create table if not exists public.payment_webhook_events (
  event_key text primary key,
  provider text not null,
  transaction_code text not null,
  status text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now()
);

-- 5. ANTI-TAMPER TRIGGER: ONLY SERVICE_ROLE / WEBHOOK MAY MARK BILL OR TX AS LUNAS/BERHASIL
create or replace function public.protect_gateway_settlement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow server service_role (webhooks & verified gateway sync) to perform settlement transitions
  if coalesce(auth.role(), '') = 'service_role' then
    new.updated_at := now();
    return new;
  end if;

  if tg_table_name = 'pembayaran_iuran' then
    if new.status is distinct from old.status and new.status = 'Lunas' then
      raise exception 'Forbidden: Status Lunas hanya dapat ditetapkan secara otomatis melalui verifikasi Payment Gateway.';
    end if;
    if old.status = 'Lunas' then
      raise exception 'Forbidden: Tagihan yang sudah Lunas tidak dapat dimodifikasi.';
    end if;
  end if;

  if tg_table_name = 'payment_transactions' then
    if new.status is distinct from old.status and new.status = 'Berhasil' then
      raise exception 'Forbidden: Status transaksi Berhasil hanya ditetapkan melalui verifikasi Payment Gateway.';
    end if;
    if new.nominal is distinct from old.nominal then
      raise exception 'Forbidden: Nominal transaksi tidak dapat diubah.';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_bill_settlement on public.pembayaran_iuran;
create trigger trg_protect_bill_settlement
  before update on public.pembayaran_iuran
  for each row
  execute function public.protect_gateway_settlement();

drop trigger if exists trg_protect_tx_settlement on public.payment_transactions;
create trigger trg_protect_tx_settlement
  before update on public.payment_transactions
  for each row
  execute function public.protect_gateway_settlement();

-- 6. ROW LEVEL SECURITY (RLS) HARDENING
alter table public.payment_methods enable row level security;
alter table public.pembayaran_iuran enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.payment_webhook_events enable row level security;

-- Payment Methods: Authenticated users can view active methods; Admin/Pengurus manage
drop policy if exists "payment_methods_read_auth" on public.payment_methods;
create policy "payment_methods_read_auth" on public.payment_methods
  for select using (auth.uid() is not null);

drop policy if exists "payment_methods_staff_write" on public.payment_methods;
create policy "payment_methods_staff_write" on public.payment_methods
  for all using (public.is_pengurus_rw())
  with check (public.is_pengurus_rw());

-- Pembayaran Iuran: Warga ONLY read own bills; Ketua RT se-RT; RW Staff & Admin penuh
drop policy if exists "iuran_select_scoped" on public.pembayaran_iuran;
create policy "iuran_select_scoped" on public.pembayaran_iuran
  for select using (public.rt_matches(rt) or user_id = auth.uid());

drop policy if exists "iuran_insert_staff_only" on public.pembayaran_iuran;
create policy "iuran_insert_staff_only" on public.pembayaran_iuran
  for insert with check (public.rt_matches(rt));

drop policy if exists "iuran_update_scoped" on public.pembayaran_iuran;
create policy "iuran_update_scoped" on public.pembayaran_iuran
  for update using (public.rt_matches(rt))
  with check (public.rt_matches(rt) and status <> 'Lunas');

drop policy if exists "iuran_delete_staff_only" on public.pembayaran_iuran;
create policy "iuran_delete_staff_only" on public.pembayaran_iuran
  for delete using (public.rt_matches(rt) and status <> 'Lunas');

-- Payment Transactions: Warga ONLY read own transactions; Ketua RT se-RT; RW Staff & Admin all; writes strictly server/service_role
drop policy if exists "payment_tx_select_scoped" on public.payment_transactions;
create policy "payment_tx_select_scoped" on public.payment_transactions
  for select using (public.rt_matches(rt) or user_id = auth.uid());

drop policy if exists "payment_tx_service_write" on public.payment_transactions;
create policy "payment_tx_service_write" on public.payment_transactions
  for all using (coalesce(auth.role(), '') = 'service_role')
  with check (coalesce(auth.role(), '') = 'service_role');

-- Webhook Events: Strictly service_role (never exposed to browser clients)
drop policy if exists "payment_webhooks_service_only" on public.payment_webhook_events;
create policy "payment_webhooks_service_only" on public.payment_webhook_events
  for all using (coalesce(auth.role(), '') = 'service_role')
  with check (coalesce(auth.role(), '') = 'service_role');

-- 7. SUPABASE REALTIME PUBLICATION
do $$
declare
  tbl text;
  tables text[] := array[
    'payment_methods',
    'pembayaran_iuran',
    'payment_transactions'
  ];
begin
  foreach tbl in array tables loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
