/**
 * Server-side Supabase Auth Admin & PostgreSQL REST Integration.
 * Reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY strictly from process.env (never exposed to browser).
 * When configured, synchronizes Auth users, public.profiles, and billing tables atomically with rollback support.
 * When unset (local SQLite-only mode), returns disabled status cleanly without blocking.
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(val?: string | null): boolean {
  return Boolean(val && UUID_REGEX.test(val.trim()));
}

function getSupabaseServerConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return {
    enabled: Boolean(url && serviceKey),
    url,
    serviceKey,
  };
}

function getServiceHeaders(extra?: Record<string, string>) {
  const cfg = getSupabaseServerConfig();
  return {
    'Content-Type': 'application/json',
    apikey: cfg.serviceKey,
    Authorization: `Bearer ${cfg.serviceKey}`,
    ...(extra || {}),
  };
}

async function upsertRow(table: string, row: Record<string, any>) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled) return { mirrored: false };

  try {
    const res = await fetch(`${cfg.url}/rest/v1/${encodeURIComponent(table)}`, {
      method: 'POST',
      headers: getServiceHeaders({
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify(row),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[Supabase Sync] Upsert ke ${table} gagal (${res.status}):`, errText);
      return { mirrored: false, status: res.status, error: errText };
    }
    return { mirrored: true };
  } catch (err: any) {
    console.warn(`[Supabase Sync] Kendala koneksi saat sinkron ${table}:`, err?.message || err);
    return { mirrored: false, error: err?.message || 'Connection error' };
  }
}

export interface SupabaseAuthCreateResult {
  enabled: boolean;
  ok: boolean;
  authUserId?: string;
  duplicateEmail?: boolean;
  status?: number;
  error?: string;
}

export const supabaseMirror = {
  isEnabled(): boolean {
    return getSupabaseServerConfig().enabled;
  },

  getStatus() {
    const cfg = getSupabaseServerConfig();
    return {
      configured: cfg.enabled,
      mode: cfg.enabled ? 'sqlite+supabase-sync' : 'sqlite-local',
    };
  },

  /**
   * Creates user in Supabase Auth Admin API AND upserts linked row into public.profiles.
   * Automatically rolls back (deletes) the auth.users record if profile insertion fails.
   */
  async createAuthUserAndProfile(params: {
    name: string;
    email: string;
    password: string;
    role: string;
    roleTitle: string;
    phone: string;
    rtNumber: string;
    status?: 'active' | 'inactive';
    avatarUrl?: string;
  }): Promise<SupabaseAuthCreateResult> {
    const cfg = getSupabaseServerConfig();
    if (!cfg.enabled) {
      return { enabled: false, ok: true };
    }

    let createdAuthId: string | undefined;
    try {
      const authRes = await fetch(`${cfg.url}/auth/v1/admin/users`, {
        method: 'POST',
        headers: getServiceHeaders(),
        body: JSON.stringify({
          email: params.email.toLowerCase(),
          password: params.password,
          email_confirm: true,
          user_metadata: {
            name: params.name,
            nama_lengkap: params.name,
            phone: params.phone || '',
            rt_number: params.rtNumber || 'RT 01',
            rt: params.rtNumber || 'RT 01',
          },
          app_metadata: {
            role: params.role,
          },
        }),
      });

      const authBody: any = await authRes.json().catch(() => ({}));
      if (!authRes.ok) {
        const rawMsg = String(authBody?.msg || authBody?.message || authBody?.error_description || '');
        const isDuplicate =
          authRes.status === 422 ||
          rawMsg.toLowerCase().includes('already') ||
          rawMsg.toLowerCase().includes('registered') ||
          rawMsg.toLowerCase().includes('exists');
        return {
          enabled: true,
          ok: false,
          duplicateEmail: isDuplicate,
          status: authRes.status,
          error: rawMsg || `Supabase Auth gagal membuat akun (HTTP ${authRes.status}).`,
        };
      }

      createdAuthId = authBody?.id || authBody?.user?.id;
      if (!createdAuthId || !isUuid(createdAuthId)) {
        return {
          enabled: true,
          ok: false,
          status: 502,
          error: 'Supabase Auth tidak mengembalikan UUID pengguna yang valid.',
        };
      }

      // Sync profile row with the exact auth.users UUID
      const profilePayload = {
        id: createdAuthId,
        app_user_id: createdAuthId,
        name: params.name,
        nama_lengkap: params.name,
        email: params.email.toLowerCase(),
        role: params.role,
        role_title: params.roleTitle,
        phone: params.phone || '',
        rt_number: params.rtNumber || 'RT 01',
        rt: params.rtNumber || 'RT 01',
        avatar_url: params.avatarUrl || null,
        status: params.status === 'inactive' ? 'inactive' : 'active',
        updated_at: new Date().toISOString(),
      };

      const profRes = await upsertRow('profiles', profilePayload);
      if (!profRes.mirrored) {
        // Rollback orphan auth user so no ghost account remains
        await this.deleteAuthUser(createdAuthId);
        return {
          enabled: true,
          ok: false,
          status: profRes.status || 502,
          error: `Gagal menyimpan profil pengguna ke public.profiles (${profRes.error || 'unknown error'}). Akun auth dibatalkan.`,
        };
      }

      return {
        enabled: true,
        ok: true,
        authUserId: createdAuthId,
      };
    } catch (err: any) {
      if (createdAuthId) {
        await this.deleteAuthUser(createdAuthId);
      }
      return {
        enabled: true,
        ok: false,
        status: 502,
        error: err?.message || 'Gagal menghubungi layanan autentikasi Supabase.',
      };
    }
  },

  async syncProfile(user: {
    id: string;
    name: string;
    email: string;
    role: string;
    roleTitle: string;
    phone?: string;
    rtNumber?: string;
    avatarUrl?: string;
    status?: string;
  }) {
    if (!this.isEnabled() || !isUuid(user.id)) return { mirrored: false };
    return upsertRow('profiles', {
      id: user.id,
      app_user_id: user.id,
      name: user.name,
      nama_lengkap: user.name,
      email: user.email.toLowerCase(),
      role: user.role,
      role_title: user.roleTitle,
      phone: user.phone || '',
      rt_number: user.rtNumber || 'RT 01',
      rt: user.rtNumber || 'RT 01',
      avatar_url: user.avatarUrl || null,
      status: user.status === 'inactive' ? 'inactive' : 'active',
      updated_at: new Date().toISOString(),
    });
  },

  async updateAuthUser(
    userId: string,
    patch: { email?: string; password?: string; role?: string; name?: string }
  ): Promise<{ ok: boolean; error?: string }> {
    const cfg = getSupabaseServerConfig();
    if (!cfg.enabled || !isUuid(userId)) return { ok: true };

    try {
      const body: Record<string, any> = {};
      if (patch.email) body.email = patch.email.toLowerCase();
      if (patch.password) body.password = patch.password;
      if (patch.role) body.app_metadata = { role: patch.role };
      if (patch.name) body.user_metadata = { name: patch.name, nama_lengkap: patch.name };

      if (Object.keys(body).length === 0) return { ok: true };

      const res = await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: getServiceHeaders(),
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return { ok: false, error: errText || `HTTP ${res.status}` };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Supabase Auth update failed' };
    }
  },

  async deleteAuthUser(userId: string): Promise<{ ok: boolean; error?: string }> {
    const cfg = getSupabaseServerConfig();
    if (!cfg.enabled || !isUuid(userId)) return { ok: true };

    try {
      const res = await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: getServiceHeaders(),
      });
      if (!res.ok && res.status !== 404) {
        const errText = await res.text().catch(() => '');
        console.warn(`[Supabase Auth] Delete user ${userId} gagal (${res.status}):`, errText);
        return { ok: false, error: errText };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Supabase Auth delete failed' };
    }
  },

  async syncIuranMaster(iuran: any) {
    return upsertRow('iuran', {
      id: iuran.id,
      nama_iuran: iuran.namaIuran,
      kategori: iuran.kategori,
      nominal: Math.round(Number(iuran.nominal || 0)),
      periode: iuran.periode,
      tanggal_jatuh_tempo: iuran.tanggalJatuhTempo,
      target_mode: iuran.targetMode || 'all_warga',
      rt_target: iuran.rtTarget || null,
      created_by: isUuid(iuran.createdByUserId) ? iuran.createdByUserId : null,
      created_by_app_id: iuran.createdByUserId || null,
      created_at: iuran.createdAt || new Date().toISOString(),
    });
  },

  async syncTagihanWarga(bill: any) {
    return upsertRow('tagihan_warga', {
      id: bill.id,
      iuran_id: bill.billGroupId || null,
      user_id: bill.userId,
      profile_id: isUuid(bill.userId) ? bill.userId : null,
      nama_warga: bill.namaWarga,
      no_kk: bill.noKK || '',
      rt: bill.rt || 'RT 01',
      judul_tagihan: bill.judulTagihan,
      kategori: bill.kategori,
      periode: bill.periode,
      nominal: Math.round(Number(bill.nominal || 0)),
      status: bill.status,
      metode_pembayaran: bill.metodePembayaran || null,
      channel_pembayaran: bill.channelPembayaran || null,
      referensi_bayar: bill.referensiBayar || null,
      tanggal_jatuh_tempo: bill.tanggalJatuhTempo,
      waktu_bayar: bill.waktuBayar || null,
      receipt_number: bill.receiptNumber || null,
      updated_at: bill.updatedAt || new Date().toISOString(),
    });
  },

  async syncPembayaran(tx: any) {
    return upsertRow('pembayaran', {
      id: tx.id,
      transaction_code: tx.transactionCode,
      tagihan_id: tx.billId,
      user_id: tx.userId,
      profile_id: isUuid(tx.userId) ? tx.userId : null,
      gateway_transaction_id: tx.gatewayTransactionId || tx.transactionCode,
      payment_method: tx.paymentMethod,
      payment_channel: tx.paymentChannel,
      gateway_provider: tx.gatewayProvider || 'simulasi',
      nominal: Math.round(Number(tx.nominal || 0)),
      qr_string: tx.qrString || null,
      va_number: tx.vaNumber || null,
      va_bank: tx.vaBank || null,
      bill_key: tx.billKey || null,
      is_simulation: true,
      status: tx.status,
      paid_at: tx.paidAt || null,
      expires_at: tx.expiresAt || null,
      receipt_number: tx.receiptNumber || null,
      created_at: tx.createdAt || new Date().toISOString(),
      updated_at: tx.updatedAt || new Date().toISOString(),
    });
  },

  async syncRiwayatPembayaran(history: any) {
    return upsertRow('riwayat_pembayaran', {
      id: history.id,
      pembayaran_id: history.transactionId,
      tagihan_id: history.billId,
      user_id: history.userId,
      profile_id: isUuid(history.userId) ? history.userId : null,
      nama_warga: history.namaWarga,
      no_kk: history.noKK || '',
      rt: history.rt,
      jenis_iuran: history.kategori,
      judul_tagihan: history.judulTagihan,
      periode: history.periode,
      nominal: Math.round(Number(history.nominal || 0)),
      metode_pembayaran: history.metodePembayaran,
      channel_pembayaran: history.channelPembayaran || 'qris',
      is_simulation: true,
      transaction_code: history.transactionCode,
      receipt_number: history.receiptNumber,
      status: history.status || 'Berhasil',
      paid_at: history.paidAt || new Date().toISOString(),
      created_at: history.createdAt || new Date().toISOString(),
    });
  },
};
