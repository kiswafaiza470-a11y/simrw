-- ============================================================================
-- SIM-RW TERPADU: DIGITAL DUES PAYMENT SIMULATION MIGRATION (SUPABASE)
-- Covers: profiles, iuran, tagihan_warga, pembayaran, riwayat_pembayaran
-- Security: RLS isolation, DB-derived amounts, anti-double-payment RPC
-- Realtime: supabase_realtime publication enabled for all billing tables
-- Idempotent: Safe to run multiple times in Supabase SQL Editor
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles table (linked to auth.users & 5-role RBAC, unified columns)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  app_user_id text UNIQUE,
  name text NOT NULL DEFAULT '',
  nama_lengkap text NOT NULL DEFAULT '',
  email text,
  role text NOT NULL DEFAULT 'warga' CHECK (
    role IN (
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
  role_title text NOT NULL DEFAULT 'Warga Terdaftar',
  phone text DEFAULT '',
  no_kk text,
  rt_number text DEFAULT 'RT 01',
  rt text DEFAULT 'RT 01',
  avatar_url text,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS app_user_id text,
  ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS nama_lengkap text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS role_title text NOT NULL DEFAULT 'Warga Terdaftar',
  ADD COLUMN IF NOT EXISTS phone text DEFAULT '',
  ADD COLUMN IF NOT EXISTS no_kk text,
  ADD COLUMN IF NOT EXISTS rt_number text DEFAULT 'RT 01',
  ADD COLUMN IF NOT EXISTS rt text DEFAULT 'RT 01',
  ADD COLUMN IF NOT EXISTS avatar_url text;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_role_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
  END IF;
END $$;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check CHECK (
    role IN (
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

-- 2. Master Dues Types / Billing Batches (iuran)
CREATE TABLE IF NOT EXISTS public.iuran (
  id text PRIMARY KEY,
  nama_iuran text NOT NULL,
  kategori text NOT NULL,
  nominal integer NOT NULL CHECK (nominal >= 1000),
  periode text NOT NULL,
  tanggal_jatuh_tempo date NOT NULL,
  target_mode text NOT NULL DEFAULT 'all_warga',
  rt_target text,
  catatan text DEFAULT '',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by_app_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Individual Citizen Bills (tagihan_warga)
CREATE TABLE IF NOT EXISTS public.tagihan_warga (
  id text PRIMARY KEY,
  iuran_id text REFERENCES public.iuran(id) ON DELETE SET NULL,
  user_id text NOT NULL,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  nama_warga text NOT NULL,
  no_kk text DEFAULT '',
  rt text NOT NULL,
  judul_tagihan text NOT NULL,
  kategori text NOT NULL,
  periode text NOT NULL,
  nominal integer NOT NULL CHECK (nominal >= 1000),
  tanggal_jatuh_tempo date NOT NULL,
  status text NOT NULL DEFAULT 'Belum Dibayar' CHECK (
    status IN (
      'Belum Dibayar',
      'Menunggu Pembayaran',
      'Sedang Diproses',
      'Lunas',
      'Kedaluwarsa',
      'Gagal',
      'Dibatalkan'
    )
  ),
  metode_pembayaran text,
  channel_pembayaran text,
  referensi_bayar text,
  receipt_number text,
  waktu_bayar timestamptz,
  catatan_pembayaran text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Simulated Digital Payment Transactions (pembayaran)
CREATE TABLE IF NOT EXISTS public.pembayaran (
  id text PRIMARY KEY,
  tagihan_id text NOT NULL REFERENCES public.tagihan_warga(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  transaction_code text NOT NULL UNIQUE,
  gateway_transaction_id text NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('QRIS', 'Virtual Account', 'E-Wallet')),
  payment_channel text NOT NULL,
  gateway_provider text NOT NULL DEFAULT 'simulasi',
  is_simulation boolean NOT NULL DEFAULT true,
  nominal integer NOT NULL CHECK (nominal >= 1000),
  status text NOT NULL DEFAULT 'Menunggu Pembayaran' CHECK (
    status IN ('Menunggu Pembayaran', 'Sedang Diproses', 'Berhasil', 'Kedaluwarsa', 'Gagal')
  ),
  qr_string text,
  va_number text,
  va_bank text,
  bill_key text,
  receipt_number text,
  paid_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate settled transactions for the same bill
CREATE UNIQUE INDEX IF NOT EXISTS uq_pembayaran_berhasil_per_tagihan
  ON public.pembayaran (tagihan_id)
  WHERE status = 'Berhasil';

-- 5. Verified Payment History Ledger (riwayat_pembayaran)
CREATE TABLE IF NOT EXISTS public.riwayat_pembayaran (
  id text PRIMARY KEY,
  pembayaran_id text NOT NULL UNIQUE REFERENCES public.pembayaran(id) ON DELETE CASCADE,
  tagihan_id text NOT NULL UNIQUE REFERENCES public.tagihan_warga(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  transaction_code text NOT NULL UNIQUE,
  receipt_number text NOT NULL UNIQUE,
  nama_warga text NOT NULL,
  no_kk text DEFAULT '',
  rt text NOT NULL,
  jenis_iuran text NOT NULL,
  judul_tagihan text NOT NULL,
  periode text NOT NULL,
  nominal integer NOT NULL CHECK (nominal >= 1000),
  metode_pembayaran text NOT NULL,
  channel_pembayaran text NOT NULL,
  is_simulation boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'Berhasil' CHECK (status = 'Berhasil'),
  paid_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Helper: Check current user role cleanly without RLS recursion
CREATE OR REPLACE FUNCTION public.current_simrw_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1),
    'warga'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_simrw_rt()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT UPPER(TRIM(COALESCE(
    (SELECT NULLIF(COALESCE(rt_number, rt), '') FROM public.profiles WHERE id = auth.uid() LIMIT 1),
    ''
  )));
$$;

CREATE OR REPLACE FUNCTION public.simrw_staff_can_access_rt(p_rt text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.current_simrw_role() IN (
      'admin',
      'ketua_rw',
      'pengurus_rw',
      'sekretaris',
      'jumantik_lead',
      'pkk_lead',
      'keamanan_lead',
      'kebersihan_lead'
    )
    OR (
      public.current_simrw_role() = 'ketua_rt'
      AND (
        public.current_simrw_rt() = ''
        OR public.current_simrw_rt() = 'SEMUA RT'
        OR UPPER(TRIM(COALESCE(p_rt, ''))) = public.current_simrw_rt()
      )
    );
$$;

-- Helper: Guard against manual client tampering of status='Lunas' or status='Berhasil'
CREATE OR REPLACE FUNCTION public.protect_simulated_payment_settlement()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- Allow trusted SECURITY DEFINER RPC / service role bypass flag
  IF current_setting('simrw.bypass_settlement_guard', true) = 'on' THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'tagihan_warga' AND NEW.status = 'Lunas' AND (OLD.status IS DISTINCT FROM 'Lunas') THEN
    RAISE EXCEPTION 'Status Lunas hanya dapat ditetapkan melalui fungsi konfirmasi pembayaran simulasi resmi.';
  END IF;

  IF TG_TABLE_NAME = 'pembayaran' AND NEW.status = 'Berhasil' AND (OLD.status IS DISTINCT FROM 'Berhasil') THEN
    RAISE EXCEPTION 'Status Berhasil hanya dapat ditetapkan melalui fungsi konfirmasi pembayaran simulasi resmi.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_tagihan_settlement ON public.tagihan_warga;
CREATE TRIGGER trg_protect_tagihan_settlement
  BEFORE UPDATE ON public.tagihan_warga
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_simulated_payment_settlement();

DROP TRIGGER IF EXISTS trg_protect_pembayaran_settlement ON public.pembayaran;
CREATE TRIGGER trg_protect_pembayaran_settlement
  BEFORE UPDATE ON public.pembayaran
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_simulated_payment_settlement();

-- Secure Atomic Simulation Confirmation RPC
-- Validates ownership (profile_id = auth.uid()), prevents double-payment via FOR UPDATE lock,
-- settles pembayaran -> Berhasil, updates tagihan_warga -> Lunas, and inserts riwayat_pembayaran.
CREATE OR REPLACE FUNCTION public.confirm_simulated_payment(p_pembayaran_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_tx public.pembayaran%ROWTYPE;
  v_bill public.tagihan_warga%ROWTYPE;
  v_now timestamptz := now();
  v_receipt text;
  v_hist_id text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Autentikasi diperlukan.';
  END IF;

  SELECT * INTO v_tx
  FROM public.pembayaran
  WHERE id = p_pembayaran_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Transaksi simulasi tidak ditemukan.';
  END IF;

  SELECT * INTO v_bill
  FROM public.tagihan_warga
  WHERE id = v_tx.tagihan_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Tagihan tidak ditemukan.';
  END IF;

  -- Ownership check: Warga can only confirm their own bill/transaction
  IF v_tx.profile_id IS DISTINCT FROM v_uid AND v_bill.profile_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN: Anda hanya dapat mengonfirmasi pembayaran tagihan milik sendiri.';
  END IF;

  IF v_bill.status = 'Dibatalkan' THEN
    RAISE EXCEPTION 'CANCELLED: Tagihan sudah dibatalkan.';
  END IF;

  IF v_tx.status = 'Berhasil' OR v_bill.status = 'Lunas' THEN
    RAISE EXCEPTION 'ALREADY_PAID: Tagihan ini sudah berstatus Lunas. Pembayaran ganda dicegah.';
  END IF;

  v_receipt := COALESCE(
    NULLIF(v_tx.receipt_number, ''),
    'KWT-SIM-' || to_char(v_now, 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  );
  v_hist_id := 'hist-' || replace(gen_random_uuid()::text, '-', '');

  PERFORM set_config('simrw.bypass_settlement_guard', 'on', true);

  UPDATE public.pembayaran
  SET
    status = 'Berhasil',
    paid_at = v_now,
    receipt_number = v_receipt,
    updated_at = v_now
  WHERE id = v_tx.id
  RETURNING * INTO v_tx;

  UPDATE public.tagihan_warga
  SET
    status = 'Lunas',
    metode_pembayaran = v_tx.payment_method,
    channel_pembayaran = v_tx.payment_channel,
    referensi_bayar = v_tx.transaction_code,
    receipt_number = v_receipt,
    waktu_bayar = v_now,
    updated_at = v_now
  WHERE id = v_bill.id
  RETURNING * INTO v_bill;

  INSERT INTO public.riwayat_pembayaran (
    id, pembayaran_id, tagihan_id, user_id, profile_id,
    transaction_code, receipt_number, nama_warga, no_kk, rt,
    jenis_iuran, judul_tagihan, periode, nominal,
    metode_pembayaran, channel_pembayaran, is_simulation, status, paid_at
  ) VALUES (
    v_hist_id, v_tx.id, v_bill.id, v_bill.user_id, v_bill.profile_id,
    v_tx.transaction_code, v_receipt, v_bill.nama_warga, COALESCE(v_bill.no_kk, ''), v_bill.rt,
    v_bill.kategori, v_bill.judul_tagihan, v_bill.periode, v_bill.nominal,
    v_tx.payment_method, v_tx.payment_channel, true, 'Berhasil', v_now
  );

  RETURN jsonb_build_object(
    'success', true,
    'is_simulation', true,
    'transaction', to_jsonb(v_tx),
    'bill', to_jsonb(v_bill),
    'receipt_number', v_receipt
  );
END;
$$;

-- Enable Row Level Security on all billing tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iuran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tagihan_warga ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pembayaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.riwayat_pembayaran ENABLE ROW LEVEL SECURITY;

-- Profiles RLS
DROP POLICY IF EXISTS profiles_select_own_or_staff ON public.profiles;
CREATE POLICY profiles_select_own_or_staff ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR public.current_simrw_role() IN (
      'admin',
      'ketua_rw',
      'pengurus_rw',
      'sekretaris',
      'jumantik_lead',
      'pkk_lead',
      'keamanan_lead',
      'kebersihan_lead'
    )
    OR (
      public.current_simrw_role() = 'ketua_rt'
      AND public.simrw_staff_can_access_rt(COALESCE(rt_number, rt))
    )
  );

-- Iuran Master RLS (Staff write; authenticated read)
DROP POLICY IF EXISTS iuran_select_authenticated ON public.iuran;
CREATE POLICY iuran_select_authenticated ON public.iuran
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS iuran_staff_write ON public.iuran;
CREATE POLICY iuran_staff_write ON public.iuran
  FOR ALL USING (public.simrw_staff_can_access_rt(rt_target))
  WITH CHECK (public.simrw_staff_can_access_rt(rt_target));

-- Tagihan Warga RLS (Warga sees ONLY own bills; Ketua RT scoped to own RT; RW Staff & Admin see & manage all)
DROP POLICY IF EXISTS tagihan_warga_select ON public.tagihan_warga;
CREATE POLICY tagihan_warga_select ON public.tagihan_warga
  FOR SELECT USING (
    profile_id = auth.uid() OR public.simrw_staff_can_access_rt(rt)
  );

DROP POLICY IF EXISTS tagihan_warga_staff_insert ON public.tagihan_warga;
CREATE POLICY tagihan_warga_staff_insert ON public.tagihan_warga
  FOR INSERT WITH CHECK (public.simrw_staff_can_access_rt(rt));

DROP POLICY IF EXISTS tagihan_warga_staff_update ON public.tagihan_warga;
CREATE POLICY tagihan_warga_staff_update ON public.tagihan_warga
  FOR UPDATE USING (public.simrw_staff_can_access_rt(rt))
  WITH CHECK (public.simrw_staff_can_access_rt(rt));

DROP POLICY IF EXISTS tagihan_warga_staff_delete ON public.tagihan_warga;
CREATE POLICY tagihan_warga_staff_delete ON public.tagihan_warga
  FOR DELETE USING (public.simrw_staff_can_access_rt(rt) AND status <> 'Lunas');

-- Pembayaran RLS (Warga sees & creates ONLY own simulation transactions; Ketua RT scoped via bill RT)
DROP POLICY IF EXISTS pembayaran_select ON public.pembayaran;
CREATE POLICY pembayaran_select ON public.pembayaran
  FOR SELECT USING (
    profile_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.tagihan_warga t
      WHERE t.id = tagihan_id
        AND public.simrw_staff_can_access_rt(t.rt)
    )
  );

DROP POLICY IF EXISTS pembayaran_insert_own ON public.pembayaran;
CREATE POLICY pembayaran_insert_own ON public.pembayaran
  FOR INSERT WITH CHECK (
    profile_id = auth.uid()
    AND status = 'Menunggu Pembayaran'
    AND EXISTS (
      SELECT 1 FROM public.tagihan_warga t
      WHERE t.id = tagihan_id
        AND t.profile_id = auth.uid()
        AND t.status NOT IN ('Lunas', 'Dibatalkan')
        AND t.nominal = nominal
    )
  );

-- Riwayat Pembayaran RLS (Warga sees ONLY own payment history; Ketua RT scoped by RT; immutable ledger)
DROP POLICY IF EXISTS riwayat_pembayaran_select ON public.riwayat_pembayaran;
CREATE POLICY riwayat_pembayaran_select ON public.riwayat_pembayaran
  FOR SELECT USING (
    profile_id = auth.uid() OR public.simrw_staff_can_access_rt(rt)
  );

-- Enable Realtime on all 5 payment simulation tables
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles', 'iuran', 'tagihan_warga', 'pembayaran', 'riwayat_pembayaran']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;
