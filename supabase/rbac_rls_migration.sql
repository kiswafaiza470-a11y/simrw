-- =============================================================================
-- SIM-RW TERPADU: Supabase PostgreSQL Schema, RBAC (5 Role) & RLS Migration
-- Roles: admin | ketua_rw | pengurus_rw | ketua_rt | warga (+ sub-roles legacy)
-- Idempotent script (aman dijalankan ulang pada proyek Supabase yang sudah ada)
-- =============================================================================

-- 1. PROFILES TABLE (terhubung ke auth.users, kolom terpadu lintas migrasi)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  app_user_id text unique,
  name text not null default '',
  nama_lengkap text not null default '',
  email text not null unique,
  role text not null default 'warga' check (
    role in (
      'admin',
      'ketua_rw',
      'pengurus_rw',
      'ketua_rt',
      'warga',
      'sekretaris',
      'jumantik_lead',
      'pkk_lead',
      'keamanan_lead',
      'kebersihan_lead'
    )
  ),
  role_title text not null default 'Warga Terdaftar',
  phone text default '',
  rt_number text default 'RT 01',
  rt text default 'RT 01',
  no_kk text,
  avatar_url text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists app_user_id text,
  add column if not exists name text not null default '',
  add column if not exists nama_lengkap text not null default '',
  add column if not exists role_title text not null default 'Warga Terdaftar',
  add column if not exists phone text default '',
  add column if not exists rt_number text default 'RT 01',
  add column if not exists rt text default 'RT 01',
  add column if not exists no_kk text,
  add column if not exists avatar_url text,
  add column if not exists status text not null default 'active';

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'profiles_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles drop constraint profiles_role_check;
  end if;
end $$;

alter table public.profiles
  add constraint profiles_role_check check (
    role in (
      'admin',
      'ketua_rw',
      'pengurus_rw',
      'ketua_rt',
      'warga',
      'sekretaris',
      'jumantik_lead',
      'pkk_lead',
      'keamanan_lead',
      'kebersihan_lead'
    )
  );

-- 2. HELPER FUNCTIONS (SECURITY DEFINER agar bebas infinite recursion RLS)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role from public.profiles where id = auth.uid() limit 1), 'warga');
$$;

create or replace function public.current_user_rt()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select upper(trim(coalesce(
    (select nullif(coalesce(rt_number, rt), '') from public.profiles where id = auth.uid() limit 1),
    ''
  )));
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() = 'admin';
$$;

create or replace function public.is_ketua_rw()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() in ('admin', 'ketua_rw');
$$;

create or replace function public.is_ketua_rt()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() = 'ketua_rt';
$$;

create or replace function public.is_rw_wide_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() in (
    'admin',
    'ketua_rw',
    'pengurus_rw',
    'sekretaris',
    'jumantik_lead',
    'pkk_lead',
    'keamanan_lead',
    'kebersihan_lead'
  );
$$;

create or replace function public.is_pengurus_rw()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_rw_wide_staff() or public.is_ketua_rt();
$$;

create or replace function public.rt_matches(row_rt text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_rw_wide_staff()
    or (
      public.is_ketua_rt()
      and (
        public.current_user_rt() = ''
        or public.current_user_rt() = 'SEMUA RT'
        or upper(trim(coalesce(row_rt, ''))) = public.current_user_rt()
      )
    );
$$;

-- 3. ANTI-PRIVILEGE ESCALATION TRIGGER ON PROFILES
create or replace function public.prevent_role_self_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Jika bukan admin yang mengedit, role & status tidak boleh diubah oleh user sendiri
  if not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Forbidden: Hanya Administrator yang dapat mengubah role akun.';
    end if;
    if new.status is distinct from old.status then
      raise exception 'Forbidden: Hanya Administrator yang dapat mengubah status akun.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_escalation on public.profiles;
create trigger trg_prevent_role_self_escalation
  before update on public.profiles
  for each row
  execute function public.prevent_role_self_escalation();

-- Auto-create profile with locked 'warga' role on signup
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, nama_lengkap, email, role, role_title, phone, rt_number, rt, status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'nama_lengkap', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'nama_lengkap', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    'warga',
    'Warga Terdaftar',
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'rt_number', new.raw_user_meta_data->>'rt', 'RT 01'),
    coalesce(new.raw_user_meta_data->>'rt', new.raw_user_meta_data->>'rt_number', 'RT 01'),
    'active'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();

-- 4. DOMAIN TABLES
create table if not exists public.rt_units (
  id text primary key,
  nomor_rt text not null,
  ketua_rt text not null,
  no_hp_ketua text default '',
  sekretaris_rt text default '',
  jumlah_kk_target int default 0,
  jumlah_warga_terdata int default 0,
  alamat_sekretariat text default '',
  status_pos text default 'Aktif',
  catatan text default ''
);

create table if not exists public.keluarga (
  id text primary key,
  no_kk text not null,
  kepala_keluarga text not null,
  rt text not null,
  alamat text default '',
  no_hp text default '',
  jumlah_anggota int default 1,
  anggota jsonb not null default '[]'::jsonb,
  status_ekonomi text default 'Reguler',
  owner_user_id uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.warga (
  id text primary key,
  nik text not null,
  no_kk text not null,
  nama_lengkap text not null,
  jenis_kelamin text not null,
  tempat_lahir text,
  tanggal_lahir text,
  rt text not null,
  alamat text default '',
  no_hp text default '',
  pekerjaan text default '',
  status_tinggal text default 'Tetap',
  status_kependudukan text default 'Aktif',
  owner_user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.pengajuan_surat (
  id text primary key,
  nomor_surat text,
  jenis_surat text not null,
  keperluan text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  nama_pemohon text not null,
  nik_pemohon text not null,
  rt text not null,
  no_hp_pemohon text default '',
  status text not null default 'Menunggu Verifikasi',
  catatan_verifikator text,
  verifikator_nama text,
  tanggal_pengajuan text not null,
  tanggal_verifikasi text
);

create table if not exists public.pembayaran_iuran (
  id text primary key,
  judul_tagihan text not null,
  kategori text not null,
  periode text not null,
  nominal int not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  nama_warga text not null,
  rt text not null,
  status text not null default 'Belum Lunas',
  metode_pembayaran text,
  referensi_bayar text,
  catatan_pembayaran text,
  tanggal_jatuh_tempo text not null,
  tanggal_bayar text,
  diverifikasi_oleh text
);

create table if not exists public.pengaduan (
  id text primary key,
  tipe text not null check (tipe in ('Pengaduan', 'Aspirasi')),
  kategori text not null,
  judul text not null,
  deskripsi text not null,
  lokasi text default '',
  rt text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  nama_pelapor text not null,
  status text not null default 'Baru',
  tanggapan_pengurus text,
  ditangani_oleh text,
  foto_url text,
  tanggal text not null,
  updated_at timestamptz
);

alter table public.pengaduan add column if not exists foto_url text;

create table if not exists public.pengumuman (
  id text primary key,
  judul text not null,
  isi text not null,
  kategori text not null,
  prioritas text not null default 'Normal',
  penulis_nama text not null,
  penulis_role text not null,
  status text not null default 'Aktif',
  tanggal text not null
);

create table if not exists public.kegiatan (
  id text primary key,
  judul text not null,
  deskripsi text not null,
  kategori text not null,
  tanggal text not null,
  waktu text not null,
  lokasi text not null,
  rt_terkait text not null,
  penanggung_jawab text not null,
  status text not null default 'Akan Datang'
);

create table if not exists public.activity_logs (
  id text primary key,
  timestamp timestamptz not null default now(),
  actor_id text not null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  module text not null,
  description text not null,
  target_id text
);

create table if not exists public.system_settings (
  id text primary key default 'global',
  app_name text not null default 'SIM-RW 08 Terpadu',
  rw_code text not null default '08',
  kelurahan text not null default 'Kelurahan Sukamaju',
  kecamatan text not null default 'Kecamatan Cilodong',
  kota text not null default 'Kota Depok',
  allow_public_registration boolean not null default true,
  maintenance_mode boolean not null default false,
  enable_realtime_notifications boolean not null default true,
  enable_warga_surat boolean not null default true,
  enable_warga_iuran boolean not null default true,
  enable_warga_pengaduan boolean not null default true,
  retention_days_logs int not null default 90,
  updated_at timestamptz not null default now(),
  updated_by text
);

-- 5. ENABLE ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.rt_units enable row level security;
alter table public.keluarga enable row level security;
alter table public.warga enable row level security;
alter table public.pengajuan_surat enable row level security;
alter table public.pembayaran_iuran enable row level security;
alter table public.pengaduan enable row level security;
alter table public.pengumuman enable row level security;
alter table public.kegiatan enable row level security;
alter table public.activity_logs enable row level security;
alter table public.system_settings enable row level security;

-- 6. RLS POLICIES (DROP IF EXISTS + CREATE agar idempotent tanpa ERROR 42710)

-- PROFILES: User lihat/edit profil sendiri; Ketua RT lihat warga se-RT; hanya Admin kelola penuh
drop policy if exists "profiles_select_own_or_admin_rt" on public.profiles;
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (
    id = auth.uid()
    or public.is_admin()
    or (public.is_ketua_rt() and public.rt_matches(coalesce(rt_number, rt)))
  );

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_insert_admin_only" on public.profiles;
create policy "profiles_insert_admin_only" on public.profiles
  for insert with check (public.is_admin());

drop policy if exists "profiles_delete_admin_only" on public.profiles;
create policy "profiles_delete_admin_only" on public.profiles
  for delete using (public.is_admin() and id <> auth.uid());

-- RT UNITS: Admin & RW Staff penuh; Ketua RT hanya RT-nya sendiri
drop policy if exists "rt_units_staff_all" on public.rt_units;
create policy "rt_units_staff_all" on public.rt_units
  for all using (public.rt_matches(nomor_rt))
  with check (public.rt_matches(nomor_rt));

-- KELUARGA: RW Staff penuh; Ketua RT se-RT; Warga hanya milik sendiri
drop policy if exists "keluarga_select_scoped" on public.keluarga;
create policy "keluarga_select_scoped" on public.keluarga
  for select using (public.rt_matches(rt) or owner_user_id = auth.uid());

drop policy if exists "keluarga_modify_scoped" on public.keluarga;
create policy "keluarga_modify_scoped" on public.keluarga
  for all using (public.rt_matches(rt) or owner_user_id = auth.uid())
  with check (public.rt_matches(rt) or owner_user_id = auth.uid());

-- WARGA: RW Staff penuh; Ketua RT se-RT
drop policy if exists "warga_staff_all" on public.warga;
create policy "warga_staff_all" on public.warga
  for all using (public.rt_matches(rt))
  with check (public.rt_matches(rt));

-- PENGAJUAN SURAT: Warga hanya miliknya + status awal terkunci; Ketua RT se-RT; Pengurus RW & Admin semua
drop policy if exists "surat_select_scoped" on public.pengajuan_surat;
create policy "surat_select_scoped" on public.pengajuan_surat
  for select using (public.rt_matches(rt) or user_id = auth.uid());

drop policy if exists "surat_insert_warga_or_staff" on public.pengajuan_surat;
create policy "surat_insert_warga_or_staff" on public.pengajuan_surat
  for insert with check (
    public.rt_matches(rt)
    or (user_id = auth.uid() and status = 'Menunggu Verifikasi' and nomor_surat is null)
  );

drop policy if exists "surat_update_staff_only" on public.pengajuan_surat;
create policy "surat_update_staff_only" on public.pengajuan_surat
  for update using (public.rt_matches(rt))
  with check (public.rt_matches(rt));

drop policy if exists "surat_delete_scoped" on public.pengajuan_surat;
create policy "surat_delete_scoped" on public.pengajuan_surat
  for delete using (public.is_admin() or (user_id = auth.uid() and status = 'Menunggu Verifikasi'));

-- PEMBAYARAN IURAN: Warga baca miliknya; Ketua RT se-RT; RW Staff & Admin penuh (Lunas hanya via server/RPC)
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

-- PENGADUAN & ASPIRASI: Warga kelola laporan sendiri; Ketua RT se-RT; RW Staff & Admin semua
drop policy if exists "pengaduan_select_scoped" on public.pengaduan;
create policy "pengaduan_select_scoped" on public.pengaduan
  for select using (public.rt_matches(rt) or user_id = auth.uid());

drop policy if exists "pengaduan_insert_scoped" on public.pengaduan;
create policy "pengaduan_insert_scoped" on public.pengaduan
  for insert with check (
    public.rt_matches(rt)
    or (user_id = auth.uid() and status = 'Baru')
  );

drop policy if exists "pengaduan_update_staff_only" on public.pengaduan;
create policy "pengaduan_update_staff_only" on public.pengaduan
  for update using (public.rt_matches(rt))
  with check (public.rt_matches(rt));

drop policy if exists "pengaduan_delete_scoped" on public.pengaduan;
create policy "pengaduan_delete_scoped" on public.pengaduan
  for delete using (public.is_admin() or (user_id = auth.uid() and status = 'Baru'));

-- PENGUMUMAN & KEGIATAN: Semua user terautentikasi boleh baca; hanya Admin/Pengurus kelola
drop policy if exists "pengumuman_read_auth" on public.pengumuman;
create policy "pengumuman_read_auth" on public.pengumuman
  for select using (auth.uid() is not null);

drop policy if exists "pengumuman_staff_write" on public.pengumuman;
create policy "pengumuman_staff_write" on public.pengumuman
  for all using (public.is_pengurus_rw())
  with check (public.is_pengurus_rw());

drop policy if exists "kegiatan_read_auth" on public.kegiatan;
create policy "kegiatan_read_auth" on public.kegiatan
  for select using (auth.uid() is not null);

drop policy if exists "kegiatan_staff_write" on public.kegiatan;
create policy "kegiatan_staff_write" on public.kegiatan
  for all using (public.is_pengurus_rw())
  with check (public.is_pengurus_rw());

-- ACTIVITY LOGS & SYSTEM SETTINGS: Eksklusif Administrator
drop policy if exists "activity_logs_admin_only" on public.activity_logs;
create policy "activity_logs_admin_only" on public.activity_logs
  for all using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "system_settings_admin_write" on public.system_settings;
create policy "system_settings_admin_write" on public.system_settings
  for all using (public.is_admin())
  with check (public.is_admin());

-- 7. SUPABASE REALTIME PUBLICATION
do $$
declare
  tbl text;
  tables text[] := array[
    'profiles',
    'rt_units',
    'keluarga',
    'warga',
    'pengajuan_surat',
    'pembayaran_iuran',
    'pengaduan',
    'pengumuman',
    'kegiatan',
    'activity_logs',
    'system_settings'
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
