/**
 * Server-side Supabase Auth Admin & PostgreSQL REST Integration.
 * Reads SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and optional SUPABASE_ANON_KEY strictly from process.env.
 * Never exposes private keys to browser bundles.
 * Supports Supabase-primary Auth + public.profiles on Vercel Serverless and synchronized local SQLite mode.
 */
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isUuid(val) {
    return Boolean(val && UUID_REGEX.test(val.trim()));
}
function getDefaultRoleTitle(role) {
    switch (String(role || '').toLowerCase()) {
        case 'admin':
            return 'Administrator Sistem';
        case 'ketua_rw':
            return 'Ketua RW 08';
        case 'pengurus_rw':
            return 'Pengurus RW 08';
        case 'ketua_rt':
            return 'Ketua RT';
        case 'sekretaris':
            return 'Sekretaris RW 08';
        case 'jumantik_lead':
            return 'Koordinator Jumantik';
        case 'pkk_lead':
            return 'Ketua Tim Penggerak PKK';
        case 'keamanan_lead':
            return 'Koordinator Keamanan & Linmas';
        case 'kebersihan_lead':
            return 'Koordinator Kebersihan & TPS';
        default:
            return 'Warga Terdaftar';
    }
}
export function getSupabaseServerConfig() {
    const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const anonKey = (process.env.SUPABASE_ANON_KEY ||
        process.env.VITE_SUPABASE_ANON_KEY ||
        serviceKey).trim();
    return {
        enabled: Boolean(url && serviceKey),
        url,
        serviceKey,
        anonKey,
    };
}
function getServiceHeaders(extra) {
    const cfg = getSupabaseServerConfig();
    return {
        'Content-Type': 'application/json',
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        ...(extra || {}),
    };
}
export function formatProfileRow(row) {
    const role = String(row?.role || 'warga').toLowerCase().trim() || 'warga';
    const name = String(row?.name || row?.nama_lengkap || row?.email || 'Warga').trim();
    return {
        id: String(row?.id || row?.app_user_id || ''),
        name,
        email: String(row?.email || '').trim().toLowerCase(),
        role,
        roleTitle: String(row?.role_title || getDefaultRoleTitle(role)).trim(),
        phone: String(row?.phone || ''),
        rtNumber: String(row?.rt_number || row?.rt || 'RT 01'),
        avatarUrl: row?.avatar_url || '',
        status: row?.status === 'inactive' ? 'inactive' : 'active',
        createdAt: String(row?.created_at || new Date().toISOString()),
        updatedAt: String(row?.updated_at || row?.created_at || new Date().toISOString()),
    };
}
async function upsertRow(table, row, options) {
    const cfg = getSupabaseServerConfig();
    if (!cfg.enabled)
        return { mirrored: false };
    const preferHeader = options?.returnRepresentation
        ? 'resolution=merge-duplicates,return=representation'
        : 'resolution=merge-duplicates,return=minimal';
    const attemptUpsert = async (payload) => {
        const res = await fetch(`${cfg.url}/rest/v1/${encodeURIComponent(table)}`, {
            method: 'POST',
            headers: getServiceHeaders({ Prefer: preferHeader }),
            body: JSON.stringify(payload),
        });
        const text = await res.text().catch(() => '');
        let parsed = null;
        if (text) {
            try {
                parsed = JSON.parse(text);
            }
            catch { }
        }
        return { ok: res.ok, status: res.status, text, parsed };
    };
    try {
        let result = await attemptUpsert(row);
        // Resilience: if public.profiles lacks optional alias columns (app_user_id / nama_lengkap / rt), retry with core columns
        if (!result.ok &&
            table === 'profiles' &&
            result.status === 400 &&
            (result.text.includes('PGRST204') || result.text.toLowerCase().includes('could not find'))) {
            const coreRow = {
                id: row.id,
                name: row.name,
                email: row.email,
                role: row.role,
                role_title: row.role_title,
                phone: row.phone,
                rt_number: row.rt_number,
                avatar_url: row.avatar_url,
                status: row.status,
                updated_at: row.updated_at,
            };
            result = await attemptUpsert(coreRow);
        }
        if (!result.ok) {
            console.warn(`[Supabase Sync] Upsert ke ${table} gagal (${result.status}):`, result.text);
            return {
                mirrored: false,
                status: result.status,
                error: result.parsed?.message || result.text || `HTTP ${result.status}`,
            };
        }
        const returnedRow = Array.isArray(result.parsed) ? result.parsed[0] : result.parsed;
        return { mirrored: true, data: returnedRow };
    }
    catch (err) {
        console.warn(`[Supabase Sync] Kendala koneksi saat sinkron ${table}:`, err?.message || err);
        return { mirrored: false, status: 502, error: err?.message || 'Connection error' };
    }
}
export const supabaseMirror = {
    isEnabled() {
        return getSupabaseServerConfig().enabled;
    },
    isServerlessRuntime() {
        return Boolean(process.env.VERCEL ||
            process.env.VERCEL_ENV ||
            process.env.AWS_LAMBDA_FUNCTION_NAME ||
            process.env.NETLIFY);
    },
    getMissingConfigVars() {
        const missing = [];
        if (!(process.env.SUPABASE_URL || '').trim())
            missing.push('SUPABASE_URL');
        if (!(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim())
            missing.push('SUPABASE_SERVICE_ROLE_KEY');
        return missing;
    },
    getStatus() {
        const cfg = getSupabaseServerConfig();
        const serverless = this.isServerlessRuntime();
        return {
            configured: cfg.enabled,
            serverless,
            missingEnvVars: this.getMissingConfigVars(),
            mode: cfg.enabled
                ? serverless
                    ? 'supabase-primary'
                    : 'sqlite+supabase-sync'
                : serverless
                    ? 'serverless-unconfigured'
                    : 'sqlite-local',
        };
    },
    async getProfileById(id) {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled || !id)
            return null;
        try {
            const res = await fetch(`${cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(id)}&select=*&limit=1`, {
                method: 'GET',
                headers: getServiceHeaders(),
            });
            if (!res.ok)
                return null;
            const rows = (await res.json().catch(() => []));
            if (!Array.isArray(rows) || rows.length === 0)
                return null;
            return formatProfileRow(rows[0]);
        }
        catch (err) {
            console.warn('[Supabase] getProfileById failed:', err?.message || err);
            return null;
        }
    },
    async getProfileByEmail(email) {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled || !email)
            return null;
        const cleanEmail = email.trim().toLowerCase();
        try {
            const res = await fetch(`${cfg.url}/rest/v1/profiles?email=ilike.${encodeURIComponent(cleanEmail)}&select=*&limit=1`, {
                method: 'GET',
                headers: getServiceHeaders(),
            });
            if (!res.ok)
                return null;
            const rows = (await res.json().catch(() => []));
            if (!Array.isArray(rows) || rows.length === 0)
                return null;
            return formatProfileRow(rows[0]);
        }
        catch (err) {
            console.warn('[Supabase] getProfileByEmail failed:', err?.message || err);
            return null;
        }
    },
    async getAllProfiles() {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled)
            return [];
        try {
            const res = await fetch(`${cfg.url}/rest/v1/profiles?select=*&order=created_at.asc`, {
                method: 'GET',
                headers: getServiceHeaders(),
            });
            if (!res.ok)
                return [];
            const rows = (await res.json().catch(() => []));
            if (!Array.isArray(rows))
                return [];
            return rows.map(formatProfileRow);
        }
        catch (err) {
            console.warn('[Supabase] getAllProfiles failed:', err?.message || err);
            return [];
        }
    },
    async getPublicRegistrationAllowed() {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled)
            return true;
        try {
            const res = await fetch(`${cfg.url}/rest/v1/system_settings?select=*&limit=1`, {
                method: 'GET',
                headers: getServiceHeaders(),
            });
            if (!res.ok)
                return true;
            const rows = (await res.json().catch(() => []));
            if (!Array.isArray(rows) || rows.length === 0)
                return true;
            const row = rows[0];
            if (row?.allow_public_registration === false)
                return false;
            if (row?.data_json?.allowPublicRegistration === false)
                return false;
            return true;
        }
        catch {
            return true;
        }
    },
    async signInWithPassword(email, password) {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled) {
            return { ok: false, status: 503, error: 'Supabase belum dikonfigurasi.' };
        }
        try {
            const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    apikey: cfg.anonKey,
                    Authorization: `Bearer ${cfg.anonKey}`,
                },
                body: JSON.stringify({
                    email: email.trim().toLowerCase(),
                    password,
                }),
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok || !body?.access_token) {
                const msg = String(body?.error_description || body?.msg || body?.message || '');
                const lower = msg.toLowerCase();
                return {
                    ok: false,
                    status: res.status,
                    invalidCredentials: res.status === 400 || lower.includes('invalid login credentials'),
                    emailNotConfirmed: lower.includes('email not confirmed'),
                    error: msg || `Gagal autentikasi ke Supabase (HTTP ${res.status}).`,
                };
            }
            return {
                ok: true,
                accessToken: body.access_token,
                refreshToken: body.refresh_token,
                authUserId: body.user?.id,
                authUser: body.user,
            };
        }
        catch (err) {
            return {
                ok: false,
                status: 502,
                networkError: true,
                error: err?.message || 'Gagal menghubungi server autentikasi Supabase.',
            };
        }
    },
    async verifyAccessToken(accessToken) {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled || !accessToken) {
            return { ok: false, status: 401 };
        }
        try {
            const res = await fetch(`${cfg.url}/auth/v1/user`, {
                method: 'GET',
                headers: {
                    apikey: cfg.serviceKey,
                    Authorization: `Bearer ${accessToken}`,
                },
            });
            if (!res.ok) {
                return { ok: false, status: res.status };
            }
            const authUser = await res.json().catch(() => null);
            if (!authUser?.id) {
                return { ok: false, status: 401 };
            }
            return { ok: true, authUser };
        }
        catch (err) {
            return { ok: false, status: 502, error: err?.message };
        }
    },
    async ensureProfileForAuthUser(authUser) {
        if (!authUser?.id)
            return null;
        const existing = await this.getProfileById(authUser.id);
        if (existing)
            return existing;
        const meta = authUser.user_metadata || {};
        const appMeta = authUser.app_metadata || {};
        const role = String(appMeta.role || 'warga').toLowerCase().trim() || 'warga';
        const name = String(meta.name || meta.nama_lengkap || authUser.email?.split('@')[0] || 'Warga').trim();
        const rtNumber = String(meta.rt_number || meta.rt || 'RT 01').trim();
        const phone = String(meta.phone || '').trim();
        const now = new Date().toISOString();
        const upRes = await upsertRow('profiles', {
            id: authUser.id,
            app_user_id: authUser.id,
            name,
            nama_lengkap: name,
            email: String(authUser.email || '').toLowerCase(),
            role,
            role_title: getDefaultRoleTitle(role),
            phone,
            rt_number: rtNumber,
            rt: rtNumber,
            avatar_url: '',
            status: 'active',
            updated_at: now,
        }, { returnRepresentation: true });
        if (upRes.mirrored && upRes.data) {
            return formatProfileRow(upRes.data);
        }
        return this.getProfileById(authUser.id);
    },
    /**
     * Creates user in Supabase Auth Admin API AND upserts + verifies linked row in public.profiles.
     * Automatically rolls back (deletes) the auth.users record if profile insertion/verification fails.
     */
    async createAuthUserAndProfile(params) {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled) {
            return { enabled: false, ok: true };
        }
        const cleanEmail = params.email.trim().toLowerCase();
        // Check existing profile first to provide clean 409 conflict
        const existingProfile = await this.getProfileByEmail(cleanEmail);
        if (existingProfile) {
            return {
                enabled: true,
                ok: false,
                duplicateEmail: true,
                status: 409,
                error: 'Alamat email ini sudah terdaftar pada database profil.',
            };
        }
        let createdAuthId;
        try {
            const authRes = await fetch(`${cfg.url}/auth/v1/admin/users`, {
                method: 'POST',
                headers: getServiceHeaders(),
                body: JSON.stringify({
                    email: cleanEmail,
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
            const authBody = await authRes.json().catch(() => ({}));
            if (!authRes.ok) {
                const rawMsg = String(authBody?.msg || authBody?.message || authBody?.error_description || '');
                const isDuplicate = authRes.status === 422 ||
                    authRes.status === 409 ||
                    rawMsg.toLowerCase().includes('already') ||
                    rawMsg.toLowerCase().includes('registered') ||
                    rawMsg.toLowerCase().includes('exists');
                return {
                    enabled: true,
                    ok: false,
                    duplicateEmail: isDuplicate,
                    status: isDuplicate ? 409 : authRes.status,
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
            const now = new Date().toISOString();
            const profilePayload = {
                id: createdAuthId,
                app_user_id: createdAuthId,
                name: params.name,
                nama_lengkap: params.name,
                email: cleanEmail,
                role: params.role,
                role_title: params.roleTitle,
                phone: params.phone || '',
                rt_number: params.rtNumber || 'RT 01',
                rt: params.rtNumber || 'RT 01',
                avatar_url: params.avatarUrl || '',
                status: params.status === 'inactive' ? 'inactive' : 'active',
                updated_at: now,
            };
            const profRes = await upsertRow('profiles', profilePayload, { returnRepresentation: true });
            const verifiedProfile = profRes.mirrored
                ? (profRes.data ? formatProfileRow(profRes.data) : await this.getProfileById(createdAuthId))
                : null;
            if (!profRes.mirrored || !verifiedProfile) {
                // Rollback orphan auth user so no ghost account remains
                await this.deleteAuthUser(createdAuthId);
                return {
                    enabled: true,
                    ok: false,
                    status: profRes.status || 502,
                    error: `Gagal menyimpan atau memverifikasi profil pengguna ke public.profiles (${profRes.error || 'profile row missing'}). Akun auth dibatalkan.`,
                };
            }
            return {
                enabled: true,
                ok: true,
                authUserId: createdAuthId,
                profile: verifiedProfile,
            };
        }
        catch (err) {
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
    async syncProfile(user) {
        if (!this.isEnabled() || !isUuid(user.id))
            return { mirrored: false };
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
            avatar_url: user.avatarUrl || '',
            status: user.status === 'inactive' ? 'inactive' : 'active',
            updated_at: new Date().toISOString(),
        }, { returnRepresentation: true });
    },
    async updateAuthUser(userId, patch) {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled || !isUuid(userId))
            return { ok: true };
        try {
            const body = {};
            if (patch.email)
                body.email = patch.email.toLowerCase();
            if (patch.password)
                body.password = patch.password;
            if (patch.role)
                body.app_metadata = { role: patch.role };
            if (patch.name)
                body.user_metadata = { name: patch.name, nama_lengkap: patch.name };
            if (Object.keys(body).length === 0)
                return { ok: true };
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
        }
        catch (err) {
            return { ok: false, error: err?.message || 'Supabase Auth update failed' };
        }
    },
    async deleteProfileById(userId) {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled || !isUuid(userId))
            return { ok: true };
        try {
            const res = await fetch(`${cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`, {
                method: 'DELETE',
                headers: getServiceHeaders(),
            });
            if (!res.ok && res.status !== 404) {
                const errText = await res.text().catch(() => '');
                return { ok: false, error: errText };
            }
            return { ok: true };
        }
        catch (err) {
            return { ok: false, error: err?.message || 'Supabase profile delete failed' };
        }
    },
    async deleteAuthUser(userId) {
        const cfg = getSupabaseServerConfig();
        if (!cfg.enabled || !isUuid(userId))
            return { ok: true };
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
        }
        catch (err) {
            return { ok: false, error: err?.message || 'Supabase Auth delete failed' };
        }
    },
    async syncIuranMaster(iuran) {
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
    async syncTagihanWarga(bill) {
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
    async syncPembayaran(tx) {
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
    async syncRiwayatPembayaran(history) {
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
