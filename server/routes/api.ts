import { Router, Request, Response } from 'express';
import { dbService, SafeUser } from '../db.js';
import authRouter, { authMiddleware } from './auth.js';
import usersRouter from './users.js';
import { canReceiveNotification, realtimeBroker, sanitizeUserForViewer } from '../realtime.js';
import { computeDashboardAnalytics, computePublicStats } from '../stats.js';
import { resolveRoleGroup } from '../../src/types/index.js';
import {
  canKetuaRtAccessRt,
  canReadRecord,
  CITIZEN_SCOPED_TABLES,
  filterRecordsForViewer,
  getRecordOwnerId,
  getRecordRt,
  isAdminRole,
  isKetuaRtRole,
  isRwWideRtTag,
  isStaffRole,
  normalizeRtCode,
  RT_SCOPED_TABLES,
} from '../rbac.js';
import { paymentsRouter, webhooksRouter } from './payments.js';
import { getGatewayStatus } from '../services/paymentGateway.js';
import { supabaseMirror } from '../services/supabaseMirror.js';

const router = Router();

// Official Payment Gateway Webhooks (signature/token verified, no user session required)
router.use('/webhooks', webhooksRouter);

// Apply auth middleware to all API routes
router.use(authMiddleware);

// Mount Auth routes under /api/auth
router.use('/auth', authRouter);

// Mount Admin Users routes under /api/users (Admin-only)
router.use('/users', usersRouter);

// Mount Digital Payment & Billing routes under /api/payments
router.use('/payments', paymentsRouter);

const ENTITY_TABLES = [
  'pengurus',
  'jumantik',
  'dasawisma',
  'keamanan',
  'kebersihan',
  'aset',
  'peminjaman',
  'evaluasi',
  'rt_units',
  'keluarga',
  'warga',
  'pengajuan_surat',
  'pembayaran_iuran',
  'pengaduan',
  'pengumuman',
  'kegiatan',
];

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function validateOptionalImageDataUrl(val: unknown): { ok: boolean; value?: string; message?: string } {
  if (val === undefined || val === null || val === '') {
    return { ok: true, value: undefined };
  }
  if (typeof val !== 'string') {
    return { ok: false, message: 'Format lampiran foto tidak valid.' };
  }
  const trimmed = val.trim();
  if (!trimmed) return { ok: true, value: undefined };
  if (trimmed.length > 2_800_000) {
    return { ok: false, message: 'Ukuran lampiran foto melebihi batas maksimal (2 MB).' };
  }
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return {
      ok: false,
      message: 'Lampiran foto harus berupa gambar PNG, JPG, atau WEBP yang valid.',
    };
  }
  return { ok: true, value: trimmed };
}

function requireAuth(req: Request, res: Response): SafeUser | null {
  const user: SafeUser | undefined = (req as any).user;
  if (!user || user.status === 'inactive') {
    res.status(401).json({
      success: false,
      message: 'Tidak terotentikasi. Silakan masuk terlebih dahulu.',
    });
    return null;
  }
  return user;
}

function checkEntityReadPermission(
  user: SafeUser,
  tableName: string
): { allowed: boolean; status?: number; message?: string } {
  const group = resolveRoleGroup(user.role);
  if (group === 'admin' || group === 'pengurus_rw') {
    return { allowed: true };
  }

  // Warga can read announcements, events, assets, and their own citizen-scoped tables
  if (
    tableName === 'pengumuman' ||
    tableName === 'kegiatan' ||
    tableName === 'aset' ||
    CITIZEN_SCOPED_TABLES.has(tableName)
  ) {
    return { allowed: true };
  }

  return {
    allowed: false,
    status: 403,
    message: 'Akses ditolak. Data operasional ini hanya tersedia untuk Pengurus RW dan Administrator.',
  };
}

function checkEntityWritePermission(
  user: SafeUser,
  tableName: string,
  targetRt?: string,
  action: 'create' | 'update' | 'delete' = 'create',
  existingRecord?: any
): { allowed: boolean; status?: number; message?: string } {
  const role = (user.role || '').toLowerCase().trim();
  const group = resolveRoleGroup(user.role);

  if (group === 'admin') {
    return { allowed: true };
  }

  if (group === 'pengurus_rw') {
    if (isKetuaRtRole(user.role)) {
      const userRtNorm = normalizeRtCode(user.rtNumber);
      if (userRtNorm && userRtNorm !== 'SEMUA RT') {
        if (RT_SCOPED_TABLES.has(tableName)) {
          if (action !== 'create') {
            const existingRt = existingRecord ? getRecordRt(existingRecord) : null;
            if (!existingRt || !canKetuaRtAccessRt(user, existingRt)) {
              return {
                allowed: false,
                status: 403,
                message: `Akses ditolak. Ketua ${user.rtNumber} hanya dapat mengubah data milik wilayah ${user.rtNumber}.`,
              };
            }
          }
          if (targetRt && !canKetuaRtAccessRt(user, targetRt)) {
            return {
              allowed: false,
              status: 403,
              message: `Akses ditolak. Ketua ${user.rtNumber} tidak dapat mengubah data milik ${targetRt}.`,
            };
          }
        } else if (tableName === 'pengumuman' || tableName === 'kegiatan') {
          if (action !== 'create') {
            const ownerId = existingRecord ? getRecordOwnerId(existingRecord) : null;
            const existingRt = existingRecord ? getRecordRt(existingRecord) : null;
            const isOwnRecord = Boolean(ownerId && ownerId === user.id);
            const isOwnRtTag = Boolean(existingRt && !isRwWideRtTag(existingRt) && canKetuaRtAccessRt(user, existingRt));
            if (!isOwnRecord && !isOwnRtTag) {
              return {
                allowed: false,
                status: 403,
                message: `Akses ditolak. Ketua ${user.rtNumber} hanya dapat mengubah informasi wilayah ${user.rtNumber}.`,
              };
            }
          }
          if (targetRt && !isRwWideRtTag(targetRt) && !canKetuaRtAccessRt(user, targetRt)) {
            return {
              allowed: false,
              status: 403,
              message: `Akses ditolak. Ketua ${user.rtNumber} tidak dapat membuat atau memindahkan informasi ke ${targetRt}.`,
            };
          }
        } else if (tableName === 'pengurus' || tableName === 'evaluasi') {
          if (action !== 'create') {
            const existingRt = existingRecord ? getRecordRt(existingRecord) : null;
            if (!existingRt || !canKetuaRtAccessRt(user, existingRt)) {
              return {
                allowed: false,
                status: 403,
                message: `Akses ditolak. Ketua ${user.rtNumber} hanya dapat mengubah data wilayah ${user.rtNumber}.`,
              };
            }
          }
          if (targetRt && !canKetuaRtAccessRt(user, targetRt)) {
            return {
              allowed: false,
              status: 403,
              message: `Akses ditolak. Ketua ${user.rtNumber} tidak dapat mengubah data milik ${targetRt}.`,
            };
          }
        } else if (tableName === 'aset') {
          return {
            allowed: false,
            status: 403,
            message: 'Akses ditolak. Inventaris master aset RW dikelola oleh Ketua RW dan Pengurus RW.',
          };
        }
      }
    }
    return { allowed: true };
  }

  // Citizen (Warga) write permissions — strictly scoped to own citizen service records
  if (tableName === 'pengajuan_surat') {
    if (action === 'create') return { allowed: true };
    if (existingRecord && getRecordOwnerId(existingRecord) === user.id) {
      if (action === 'delete' || existingRecord.status === 'Menunggu Verifikasi') {
        return { allowed: true };
      }
      return {
        allowed: false,
        status: 403,
        message: 'Pengajuan surat yang sudah diproses tidak dapat diubah oleh warga.',
      };
    }
    return { allowed: false, status: 403, message: 'Anda tidak memiliki izin mengubah pengajuan warga lain.' };
  }

  if (tableName === 'pengaduan') {
    if (action === 'create') return { allowed: true };
    if (existingRecord && getRecordOwnerId(existingRecord) === user.id) {
      return { allowed: true };
    }
    return { allowed: false, status: 403, message: 'Anda tidak memiliki izin mengubah pengaduan warga lain.' };
  }

  if (tableName === 'pembayaran_iuran') {
    return {
      allowed: false,
      status: 403,
      message: 'Pembayaran iuran dilakukan secara digital melalui halaman Pembayaran Iuran Simulasi.',
    };
  }

  if (tableName === 'keluarga') {
    if (action === 'update' && existingRecord && getRecordOwnerId(existingRecord) === user.id) {
      return { allowed: true };
    }
    return {
      allowed: false,
      status: 403,
      message: 'Warga hanya dapat memperbarui data kartu keluarga miliknya sendiri.',
    };
  }

  if (tableName === 'peminjaman') {
    if (action === 'create') return { allowed: true };
    if (existingRecord && getRecordOwnerId(existingRecord) === user.id) {
      return { allowed: true };
    }
    return {
      allowed: false,
      status: 403,
      message: 'Akses ditolak. Hanya Pengurus RW atau Admin yang dapat memproses peminjaman ini.',
    };
  }

  return {
    allowed: false,
    status: 403,
    message: 'Akses ditolak. Fitur pengelolaan ini hanya tersedia untuk Pengurus RW dan Administrator.',
  };
}

function emitOperationalNotification(
  tableName: string,
  action: 'create' | 'update' | 'delete' | 'batch_delete',
  itemOrCount: any,
  actor: SafeUser
) {
  let notifPayload: any = null;

  if (action === 'create') {
    switch (tableName) {
      case 'pengurus':
        notifPayload = {
          judul: 'Pengurus Baru Terdaftar',
          pesan: `${itemOrCount.nama} (${itemOrCount.jabatan}) ditambahkan oleh ${actor.name}.`,
          kategori: 'Umum',
          tingkat: 'info',
          linkTab: 'pengurus',
          targetRoles: ['admin', 'pengurus_rw'],
        };
        break;
      case 'jumantik':
        notifPayload = itemOrCount.temuanJentik
          ? {
              judul: `Peringatan: Temuan Jentik di ${itemOrCount.rt}!`,
              pesan: `Ditemukan jentik di ${itemOrCount.alamat} (${(itemOrCount.lokasiJentik || []).join(', ') || 'Area rumah'}). Tindakan: ${itemOrCount.tindakan}`,
              kategori: 'Jumantik',
              tingkat: 'critical',
              linkTab: 'jumantik',
              targetRoles: ['*'],
            }
          : {
              judul: `Pemeriksaan Jumantik ${itemOrCount.rt}`,
              pesan: `Rumah ${itemOrCount.kepalaKeluarga} (${itemOrCount.rt}) dinyatakan Bebas Jentik.`,
              kategori: 'Jumantik',
              tingkat: 'success',
              linkTab: 'jumantik',
              targetRoles: ['admin', 'pengurus_rw'],
            };
        break;
      case 'dasawisma':
        notifPayload = {
          judul: `Data Dasawisma ${itemOrCount.rt} Diperbarui`,
          pesan: `${itemOrCount.namaKelompok}: ${itemOrCount.jumlahKK} KK, ${itemOrCount.jumlahJiwa} Jiwa tercatat.`,
          kategori: 'Umum',
          tingkat: 'info',
          linkTab: 'dasawisma',
          targetRoles: ['admin', 'pengurus_rw'],
        };
        break;
      case 'keamanan': {
        const isAlert = itemOrCount.kondisiKeamanan && itemOrCount.kondisiKeamanan !== 'Aman Terkendali';
        notifPayload = {
          judul: isAlert ? `Laporan Keamanan: ${itemOrCount.kondisiKeamanan}` : 'Log Jaga Keamanan Masuk',
          pesan: `${itemOrCount.namaPetugas} (${itemOrCount.regu}): ${itemOrCount.catatanPatroli || itemOrCount.lokasiPos}`,
          kategori: 'Keamanan',
          tingkat: isAlert ? 'warning' : 'success',
          linkTab: 'keamanan',
          targetRoles: isAlert ? ['*'] : ['admin', 'pengurus_rw'],
        };
        break;
      }
      case 'kebersihan':
        notifPayload = String(itemOrCount.kondisiTPS || '').includes('Overload')
          ? {
              judul: 'PERINGATAN: TPS Sentral Overload!',
              pesan: `Armada ${itemOrCount.armada} (${itemOrCount.ruteJalur}) melaporkan TPS overload. Perlu pengangkutan darurat.`,
              kategori: 'Kebersihan',
              tingkat: 'critical',
              linkTab: 'kebersihan',
              targetRoles: ['admin', 'pengurus_rw'],
            }
          : {
              judul: 'Laporan Pengangkutan Sampah',
              pesan: `${itemOrCount.armada} di rute ${itemOrCount.ruteJalur}: ${itemOrCount.statusPelaksanaan} (${itemOrCount.volumeSampahEst} kg).`,
              kategori: 'Kebersihan',
              tingkat: 'info',
              linkTab: 'kebersihan',
              targetRoles: ['admin', 'pengurus_rw'],
            };
        break;
      case 'aset':
        notifPayload = {
          judul: 'Aset Baru Ditambahkan',
          pesan: `${itemOrCount.namaBarang} (${itemOrCount.jumlahTotal} unit) masuk ke inventaris RW.`,
          kategori: 'Aset',
          tingkat: 'info',
          linkTab: 'aset',
          targetRoles: ['admin', 'pengurus_rw'],
        };
        break;
      case 'peminjaman':
        notifPayload = {
          judul: 'Pengajuan Peminjaman Aset Baru',
          pesan: `${itemOrCount.namaPeminjam} (${itemOrCount.rtPeminjam}) mengajukan pinjam ${itemOrCount.namaAset} (${itemOrCount.jumlahPinjam} unit).`,
          kategori: 'Aset',
          tingkat: 'info',
          linkTab: 'aset',
          targetRoles: ['admin', 'pengurus_rw'],
          targetUserId: actor.id,
        };
        break;
      case 'pengajuan_surat':
        notifPayload = {
          judul: 'Pengajuan Surat Warga Baru',
          pesan: `${itemOrCount.namaPemohon} (${itemOrCount.rt}) mengajukan ${itemOrCount.jenisSurat}.`,
          kategori: 'Umum',
          tingkat: 'info',
          linkTab: 'surat',
          targetRoles: ['admin', 'pengurus_rw'],
          targetUserId: itemOrCount.userId,
        };
        break;
      case 'pembayaran_iuran':
        notifPayload = {
          judul: 'Tagihan Iuran Baru Diterbitkan',
          pesan: `${itemOrCount.judulTagihan} sebesar Rp ${Number(itemOrCount.nominal || 0).toLocaleString('id-ID')} untuk ${itemOrCount.namaWarga}.`,
          kategori: 'Umum',
          tingkat: 'info',
          linkTab: 'pembayaran',
          targetRoles: ['admin', 'pengurus_rw'],
          targetUserId: itemOrCount.userId,
        };
        break;
      case 'pengaduan':
        notifPayload = {
          judul: `${itemOrCount.tipe || 'Pengaduan'} Warga Baru`,
          pesan: `${itemOrCount.namaPelapor} (${itemOrCount.rt}): ${itemOrCount.judul}`,
          kategori: 'Umum',
          tingkat: 'warning',
          linkTab: 'pengaduan',
          targetRoles: ['admin', 'pengurus_rw'],
          targetUserId: itemOrCount.userId,
        };
        break;
      case 'pengumuman':
        notifPayload = {
          judul: `Pengumuman RW: ${itemOrCount.judul}`,
          pesan: String(itemOrCount.isi || '').slice(0, 140),
          kategori: 'Umum',
          tingkat: itemOrCount.prioritas === 'Darurat' ? 'critical' : itemOrCount.prioritas === 'Penting' ? 'warning' : 'info',
          linkTab: 'pengumuman',
          targetRoles: ['*'],
        };
        break;
      case 'kegiatan':
        notifPayload = {
          judul: `Jadwal Kegiatan Baru: ${itemOrCount.judul}`,
          pesan: `${itemOrCount.tanggal} (${itemOrCount.waktu}) di ${itemOrCount.lokasi}.`,
          kategori: 'Umum',
          tingkat: 'success',
          linkTab: 'kegiatan',
          targetRoles: ['*'],
        };
        break;
      case 'evaluasi':
        notifPayload = {
          judul: 'Penilaian Kinerja Disimpan',
          pesan: `Evaluasi ${itemOrCount.nama} (${itemOrCount.roleTipe}): Skor ${itemOrCount.skorAkhir} (${itemOrCount.predikat}).`,
          kategori: 'Umum',
          tingkat: 'success',
          linkTab: 'evaluasi',
          targetRoles: ['admin', 'pengurus_rw'],
        };
        break;
      case 'rt_units':
        notifPayload = {
          judul: `Unit Wilayah ${itemOrCount.nomorRT} Ditambahkan`,
          pesan: `Ketua ${itemOrCount.ketuaRT} tercatat oleh ${actor.name}.`,
          kategori: 'Umum',
          tingkat: 'info',
          linkTab: 'data-rt',
          targetRoles: ['admin', 'pengurus_rw'],
        };
        break;
      case 'warga':
        notifPayload = {
          judul: 'Data Warga Baru Terdaftar',
          pesan: `${itemOrCount.namaLengkap} (${itemOrCount.rt}) ditambahkan ke basis data kependudukan.`,
          kategori: 'Umum',
          tingkat: 'info',
          linkTab: 'warga-keluarga',
          targetRoles: ['admin', 'pengurus_rw'],
        };
        break;
      case 'keluarga':
        notifPayload = {
          judul: 'Kartu Keluarga Baru Ditambahkan',
          pesan: `KK No. ${itemOrCount.noKK} (${itemOrCount.kepalaKeluarga}, ${itemOrCount.rt}) berhasil dicatat.`,
          kategori: 'Umum',
          tingkat: 'info',
          linkTab: 'warga-keluarga',
          targetRoles: ['admin', 'pengurus_rw'],
        };
        break;
    }
  } else if (action === 'update') {
    if (tableName === 'peminjaman') {
      const status = itemOrCount.statusPeminjaman;
      notifPayload = {
        judul: `Status Peminjaman: ${status}`,
        pesan: `Peminjaman ${itemOrCount.namaAset} untuk ${itemOrCount.namaPeminjam} kini berstatus ${status}.`,
        kategori: 'Aset',
        tingkat: status === 'Disetujui' ? 'success' : status === 'Ditolak' ? 'warning' : 'info',
        linkTab: 'aset',
        targetRoles: ['admin', 'pengurus_rw'],
        targetUserId: itemOrCount.createdByUserId,
      };
    } else if (tableName === 'pengajuan_surat') {
      notifPayload = {
        judul: `Status Surat: ${itemOrCount.status}`,
        pesan: `${itemOrCount.jenisSurat} (${itemOrCount.namaPemohon}) kini berstatus ${itemOrCount.status}.`,
        kategori: 'Umum',
        tingkat: itemOrCount.status === 'Disetujui' ? 'success' : itemOrCount.status === 'Ditolak' ? 'warning' : 'info',
        linkTab: 'riwayat-surat',
        targetRoles: ['admin', 'pengurus_rw'],
        targetUserId: itemOrCount.userId,
      };
    } else if (tableName === 'pembayaran_iuran') {
      notifPayload = {
        judul: `Status Tagihan: ${itemOrCount.status}`,
        pesan: `${itemOrCount.judulTagihan} (${itemOrCount.namaWarga}) kini berstatus ${itemOrCount.status}.`,
        kategori: 'Umum',
        tingkat:
          itemOrCount.status === 'Lunas'
            ? 'success'
            : itemOrCount.status === 'Gagal' || itemOrCount.status === 'Dibatalkan' || itemOrCount.status === 'Kedaluwarsa'
            ? 'warning'
            : 'info',
        linkTab: itemOrCount.status === 'Lunas' ? 'riwayat-pembayaran' : 'pembayaran',
        targetRoles: ['admin', 'pengurus_rw'],
        targetUserId: itemOrCount.userId,
      };
    } else if (tableName === 'pengaduan') {
      notifPayload = {
        judul: `Pembaruan ${itemOrCount.tipe || 'Pengaduan'}: ${itemOrCount.status}`,
        pesan: `${itemOrCount.judul} — ${itemOrCount.tanggapanPengurus || 'Sedang ditangani pengurus RW.'}`,
        kategori: 'Umum',
        tingkat: itemOrCount.status === 'Selesai' ? 'success' : 'info',
        linkTab: 'pengaduan',
        targetRoles: ['admin', 'pengurus_rw'],
        targetUserId: itemOrCount.userId,
      };
    } else if (tableName === 'rt_units') {
      notifPayload = {
        judul: `Data Wilayah ${itemOrCount.nomorRT} Diperbarui`,
        pesan: `Informasi Ketua RT ${itemOrCount.ketuaRT} diperbarui oleh ${actor.name}.`,
        kategori: 'Umum',
        tingkat: 'info',
        linkTab: 'data-rt',
        targetRoles: ['admin', 'pengurus_rw'],
      };
    } else if (tableName === 'warga') {
      notifPayload = {
        judul: 'Pembaruan Data Kependudukan',
        pesan: `Data warga ${itemOrCount.namaLengkap} (${itemOrCount.rt}) diperbarui oleh ${actor.name}.`,
        kategori: 'Umum',
        tingkat: 'info',
        linkTab: 'warga-keluarga',
        targetRoles: ['admin', 'pengurus_rw'],
      };
    } else if (tableName === 'keluarga') {
      notifPayload = {
        judul: 'Pembaruan Kartu Keluarga',
        pesan: `Data KK ${itemOrCount.kepalaKeluarga} (${itemOrCount.rt}) diperbarui.`,
        kategori: 'Umum',
        tingkat: 'info',
        linkTab: 'warga-keluarga',
        targetRoles: ['admin', 'pengurus_rw'],
        targetUserId: itemOrCount.ownerUserId,
      };
    }
  }

  if (notifPayload) {
    const saved = dbService.addNotification({
      ...notifPayload,
      actorId: actor.id,
      eventKey: `${tableName}-${action}-${itemOrCount?.id || Date.now()}-${Date.now()}`,
    });
    realtimeBroker.broadcastNotification(saved);
  }
}

// Public aggregate statistics endpoint for Landing Page (Zero citizen PII)
router.get('/public-stats', async (req: Request, res: Response) => {
  try {
    const stats = computePublicStats();
    if (supabaseMirror.isEnabled()) {
      const profiles = await supabaseMirror.getAllProfiles();
      if (profiles.length > 0) {
        stats.registeredUsersCount = profiles.length;
      }
    }
    res.json({ success: true, data: stats });
  } catch (error: any) {
    console.error('[API Public Stats Error]:', error);
    res.status(500).json({ success: false, message: 'Gagal memuat statistik wilayah.' });
  }
});

// SSE realtime stream & serverless heartbeat endpoint
router.get('/realtime/stream', async (req: Request, res: Response) => {
  try {
    const tokenFromQuery = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    const tokenFromHeader = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.substring(7).trim()
      : '';
    const token = tokenFromHeader || tokenFromQuery || '';
    const isServerless = supabaseMirror.isServerlessRuntime();
    const isHeartbeatCheck =
      req.query.heartbeat === '1' ||
      req.query.mode === 'heartbeat' ||
      (String(req.headers.accept || '').includes('application/json') &&
        !String(req.headers.accept || '').includes('text/event-stream'));

    if (isServerless || isHeartbeatCheck) {
      let activeUser: SafeUser | null = (req as any).user || null;
      if (!activeUser && token) {
        if (supabaseMirror.isEnabled() && token.split('.').length === 3) {
          const verified = await supabaseMirror.verifyAccessToken(token);
          if (verified.ok && verified.authUser?.id) {
            const profile = await supabaseMirror.ensureProfileForAuthUser(verified.authUser);
            if (profile && profile.status !== 'inactive') {
              activeUser = profile;
            }
          }
        } else if (!supabaseMirror.isEnabled() || dbService.isPersistentLocalSqlite()) {
          const localUser = dbService.getUserByToken(token);
          if (localUser && localUser.status !== 'inactive') {
            activeUser = localUser;
          }
        }
      }

      const stats = computePublicStats();
      if (supabaseMirror.isEnabled()) {
        const profiles = await supabaseMirror.getAllProfiles();
        if (profiles.length > 0) {
          stats.registeredUsersCount = profiles.length;
        }
      }

      const serverTime = new Date().toISOString();
      const heartbeatIntervalMs = 25000;

      if (isHeartbeatCheck) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        return res.json({
          success: true,
          type: 'pong',
          transport: 'sse',
          mode: isServerless ? 'serverless' : 'persistent',
          heartbeatIntervalMs,
          authenticated: Boolean(activeUser),
          userId: activeUser?.id || null,
          role: activeUser?.role || null,
          serverTime,
          stats,
        });
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
      const payload = {
        type: 'connected',
        clientId: `sse-serverless-${Date.now()}`,
        transport: 'sse',
        mode: 'serverless',
        heartbeatIntervalMs,
        authenticated: Boolean(activeUser),
        userId: activeUser?.id || null,
        role: activeUser?.role || null,
        serverTime,
        stats,
      };
      res.write(`retry: 30000\ndata: ${JSON.stringify(payload)}\n\n`);
      res.end();
      return;
    }

    await realtimeBroker.addSseClient(req, res, token);
  } catch (err: any) {
    console.error('[API Realtime Stream Error]:', err);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        code: 'REALTIME_STREAM_ERROR',
        message: err?.message || 'Gagal membuka stream realtime.',
      });
    }
  }
});

// Authenticated endpoint to fetch complete role-scoped synchronized state
router.get('/initial-state', async (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  try {
    const isAdmin = isAdminRole(currentUser.role);
    const staff = isStaffRole(currentUser.role);

    const pengurus = staff ? dbService.getAll('pengurus') : [];
    const jumantik = staff ? filterRecordsForViewer(currentUser, 'jumantik', dbService.getAll('jumantik')) : [];
    const dasawisma = staff ? filterRecordsForViewer(currentUser, 'dasawisma', dbService.getAll('dasawisma')) : [];
    const keamanan = staff ? dbService.getAll('keamanan') : [];
    const kebersihan = staff ? dbService.getAll('kebersihan') : [];
    const evaluasi = staff ? dbService.getAll('evaluasi') : [];
    const rtUnits = staff ? filterRecordsForViewer(currentUser, 'rt_units', dbService.getAll('rt_units')) : [];

    const aset = dbService.getAll('aset');
    const peminjaman = filterRecordsForViewer(currentUser, 'peminjaman', dbService.getAll('peminjaman'));
    const keluarga = filterRecordsForViewer(currentUser, 'keluarga', dbService.getAll('keluarga'));
    const warga = filterRecordsForViewer(currentUser, 'warga', dbService.getAll('warga'));
    const pengajuanSurat = filterRecordsForViewer(currentUser, 'pengajuan_surat', dbService.getAll('pengajuan_surat'));
    const pembayaranIuran = filterRecordsForViewer(currentUser, 'pembayaran_iuran', dbService.getAll('pembayaran_iuran'));
    const paymentTransactions = filterRecordsForViewer(
      currentUser,
      'payment_transactions',
      dbService.getPaymentTransactions()
    );
    const paymentMethods = dbService.getPaymentMethods();
    const proto = req.headers['x-forwarded-proto']
      ? String(req.headers['x-forwarded-proto']).split(',')[0].trim()
      : req.protocol || 'http';
    const paymentGatewayStatus = getGatewayStatus(`${proto}://${req.get('host') || 'localhost:3000'}`);
    const pengaduan = filterRecordsForViewer(currentUser, 'pengaduan', dbService.getAll('pengaduan'));
    const pengumuman = filterRecordsForViewer(currentUser, 'pengumuman', dbService.getAll('pengumuman'));
    const kegiatan = filterRecordsForViewer(currentUser, 'kegiatan', dbService.getAll('kegiatan'));

    const laporanConfig = dbService.getLaporanConfig();
    const fullSettings = dbService.getSystemSettings();
    const systemSettings = isAdmin
      ? fullSettings
      : {
          appName: fullSettings.appName,
          rwCode: fullSettings.rwCode,
          kelurahan: fullSettings.kelurahan,
          kecamatan: fullSettings.kecamatan,
          kota: fullSettings.kota,
          enableWargaSurat: fullSettings.enableWargaSurat,
          enableWargaIuran: fullSettings.enableWargaIuran,
          enableWargaPengaduan: fullSettings.enableWargaPengaduan,
          maintenanceMode: fullSettings.maintenanceMode,
        };

    const activityLogs = isAdmin ? dbService.getActivityLogs(150) : [];

    const notifications = dbService
      .getNotifications()
      .filter((n) => canReceiveNotification(n, currentUser));

    const sourceUsers = supabaseMirror.isEnabled()
      ? await supabaseMirror.getAllProfiles()
      : dbService.getAllUsers();
    const effectiveUsers = sourceUsers.length > 0 ? sourceUsers : [currentUser];

    const users = effectiveUsers
      .map((u) => sanitizeUserForViewer(u, currentUser))
      .filter((u): u is NonNullable<typeof u> => Boolean(u));

    const publicStats = computePublicStats();
    if (supabaseMirror.isEnabled() && effectiveUsers.length > 0) {
      publicStats.registeredUsersCount = effectiveUsers.length;
    }

    res.json({
      success: true,
      data: {
        users,
        pengurus,
        jumantik,
        dasawisma,
        keamanan,
        kebersihan,
        aset,
        peminjaman,
        evaluasi,
        rtUnits,
        keluarga,
        warga,
        pengajuanSurat,
        pembayaranIuran,
        paymentTransactions,
        paymentMethods,
        paymentGatewayStatus,
        pengaduan,
        pengumuman,
        kegiatan,
        activityLogs,
        systemSettings,
        laporanConfig,
        notifications,
        publicStats,
      },
    });
  } catch (error: any) {
    console.error('[API Initial State Error]:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Register authenticated RBAC-enforced CRUD routes for all entity tables
ENTITY_TABLES.forEach((tableName) => {
  // GET all
  router.get(`/${tableName}`, (req: Request, res: Response) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser) return;

    const readPerm = checkEntityReadPermission(currentUser, tableName);
    if (!readPerm.allowed) {
      return res.status(readPerm.status || 403).json({ success: false, message: readPerm.message });
    }

    try {
      const raw = dbService.getAll(tableName);
      const data = filterRecordsForViewer(currentUser, tableName, raw);
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // GET single
  router.get(`/${tableName}/:id`, (req: Request, res: Response) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser) return;
    try {
      const item = dbService.getById(tableName, req.params.id);
      if (!item) {
        return res.status(404).json({ success: false, message: 'Data tidak ditemukan' });
      }
      if (!canReadRecord(currentUser, tableName, item)) {
        return res.status(403).json({
          success: false,
          message: 'Akses ditolak. Anda tidak memiliki izin melihat data ini.',
        });
      }
      res.json({ success: true, data: item });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // POST create
  router.post(`/${tableName}`, (req: Request, res: Response) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser) return;

    try {
      const perm = checkEntityWritePermission(
        currentUser,
        tableName,
        req.body?.rt || req.body?.rtPeminjam || req.body?.rtNumber || req.body?.nomorRT || req.body?.rtTerkait,
        'create'
      );
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ success: false, message: perm.message });
      }

      const group = resolveRoleGroup(currentUser.role);
      const createdBy = `${currentUser.name} (${currentUser.roleTitle})`;
      const payload = { ...req.body };

      // Force RT scope for Ketua RT when creating RT-scoped or RT-tagged data
      if (
        isKetuaRtRole(currentUser.role) &&
        currentUser.rtNumber &&
        normalizeRtCode(currentUser.rtNumber) !== 'SEMUA RT'
      ) {
        if (RT_SCOPED_TABLES.has(tableName)) {
          if (tableName === 'rt_units') {
            payload.nomorRT = currentUser.rtNumber;
          } else if (tableName === 'peminjaman') {
            payload.rtPeminjam = currentUser.rtNumber;
          } else {
            payload.rt = currentUser.rtNumber;
          }
        } else if (tableName === 'pengumuman') {
          payload.rt = currentUser.rtNumber;
          payload.createdByUserId = currentUser.id;
        } else if (tableName === 'kegiatan') {
          payload.rtTerkait = currentUser.rtNumber;
          payload.createdByUserId = currentUser.id;
        } else if (tableName === 'pengurus' || tableName === 'evaluasi') {
          payload.rt = currentUser.rtNumber;
          payload.createdByUserId = currentUser.id;
        }
      }

      if (tableName === 'peminjaman') {
        payload.statusPeminjaman = 'Menunggu Persetujuan';
        payload.createdByUserId = currentUser.id;
        payload.createdAt = payload.createdAt || new Date().toISOString().split('T')[0];
      } else if (tableName === 'pengajuan_surat') {
        if (group === 'warga') {
          payload.userId = currentUser.id;
          payload.namaPemohon = payload.namaPemohon || currentUser.name;
          payload.rt = payload.rt || currentUser.rtNumber;
          payload.status = 'Menunggu Verifikasi';
          delete payload.nomorSurat;
          delete payload.verifikatorNama;
          delete payload.tanggalVerifikasi;
        } else {
          payload.userId = payload.userId || currentUser.id;
          payload.status = payload.status || 'Menunggu Verifikasi';
        }
        payload.tanggalPengajuan = payload.tanggalPengajuan || new Date().toISOString().split('T')[0];
      } else if (tableName === 'pengaduan') {
        const imgCheck = validateOptionalImageDataUrl(payload.fotoUrl);
        if (!imgCheck.ok) {
          return res.status(400).json({ success: false, message: imgCheck.message });
        }
        payload.fotoUrl = imgCheck.value;
        if (group === 'warga') {
          payload.userId = currentUser.id;
          payload.namaPelapor = currentUser.name;
          payload.rt = payload.rt || currentUser.rtNumber;
          payload.status = 'Baru';
          delete payload.tanggapanPengurus;
          delete payload.ditanganiOleh;
        } else {
          payload.userId = payload.userId || currentUser.id;
          payload.status = payload.status || 'Baru';
        }
        payload.tanggal = payload.tanggal || new Date().toISOString().split('T')[0];
      } else if (tableName === 'pengumuman') {
        payload.penulisNama = payload.penulisNama || currentUser.name;
        payload.penulisRole = payload.penulisRole || currentUser.roleTitle;
        payload.tanggal = payload.tanggal || new Date().toISOString().split('T')[0];
        payload.status = payload.status || 'Aktif';
      }

      const createdItem = dbService.insertItem(tableName, payload, createdBy);

      realtimeBroker.broadcastDbChange({
        table: tableName,
        action: 'INSERT',
        record: createdItem,
        actorId: currentUser.id,
        ownerUserId: getRecordOwnerId(createdItem),
      });

      const actLog = dbService.addActivityLog({
        actorId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE',
        module: tableName,
        description: `Menambahkan data pada modul ${tableName} (${createdItem.id}).`,
        targetId: createdItem.id,
      });
      realtimeBroker.broadcastActivityLog(actLog);

      emitOperationalNotification(tableName, 'create', createdItem, currentUser);

      res.status(201).json({ success: true, data: createdItem });
    } catch (err: any) {
      console.error(`[API Create ${tableName} Error]:`, err);
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // PUT update
  router.put(`/${tableName}/:id`, (req: Request, res: Response) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser) return;

    try {
      const { id } = req.params;
      const existing = dbService.getById(tableName, id) as any;
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Data tidak ditemukan' });
      }

      const perm = checkEntityWritePermission(
        currentUser,
        tableName,
        req.body?.rt || req.body?.rtPeminjam || req.body?.rtNumber || req.body?.nomorRT || req.body?.rtTerkait,
        'update',
        existing
      );
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ success: false, message: perm.message });
      }

      const group = resolveRoleGroup(currentUser.role);
      const patch = { ...req.body };

      // Lock RT field on updates by Ketua RT so records cannot be moved to another RT
      if (
        isKetuaRtRole(currentUser.role) &&
        currentUser.rtNumber &&
        normalizeRtCode(currentUser.rtNumber) !== 'SEMUA RT'
      ) {
        if (RT_SCOPED_TABLES.has(tableName)) {
          if (tableName === 'rt_units') patch.nomorRT = currentUser.rtNumber;
          else if (tableName === 'peminjaman') patch.rtPeminjam = currentUser.rtNumber;
          else patch.rt = currentUser.rtNumber;
        } else if (tableName === 'pengumuman') {
          patch.rt = currentUser.rtNumber;
        } else if (tableName === 'kegiatan') {
          patch.rtTerkait = currentUser.rtNumber;
        } else if (tableName === 'pengurus' || tableName === 'evaluasi') {
          patch.rt = currentUser.rtNumber;
        }
      }

      // Guard citizen-only update rules (prevent status self-approval / payment self-lunas)
      if (group === 'warga') {
        if (tableName === 'peminjaman') {
          delete patch.statusPeminjaman;
          delete patch.catatanPersetujuan;
          delete patch.createdByUserId;
        } else if (tableName === 'pengajuan_surat') {
          if (req.body?.status !== undefined || req.body?.nomorSurat !== undefined) {
            return res.status(403).json({
              success: false,
              message: 'Warga tidak diizinkan mengubah status verifikasi atau nomor surat.',
            });
          }
          delete patch.status;
          delete patch.nomorSurat;
          delete patch.catatanVerifikator;
          delete patch.verifikatorNama;
          delete patch.tanggalVerifikasi;
          delete patch.userId;
        } else if (tableName === 'pembayaran_iuran') {
          return res.status(403).json({
            success: false,
            message: 'Pembayaran warga hanya diproses melalui sistem konfirmasi pembayaran digital.',
          });
        } else if (tableName === 'pengaduan') {
          if (patch.fotoUrl !== undefined) {
            const imgCheck = validateOptionalImageDataUrl(patch.fotoUrl);
            if (!imgCheck.ok) {
              return res.status(400).json({ success: false, message: imgCheck.message });
            }
            patch.fotoUrl = imgCheck.value;
          }
          delete patch.status;
          delete patch.tanggapanPengurus;
          delete patch.ditanganiOleh;
          delete patch.userId;
        } else if (tableName === 'keluarga') {
          delete patch.ownerUserId;
        }
      } else {
        // Staff/Admin verification enrichment
        if (tableName === 'pengajuan_surat' && patch.status && patch.status !== existing.status) {
          if (patch.status === 'Ditolak' && !String(patch.catatanVerifikator ?? existing.catatanVerifikator ?? '').trim()) {
            return res.status(400).json({
              success: false,
              message: 'Catatan verifikator wajib diisi saat menolak pengajuan surat.',
            });
          }
          patch.verifikatorNama = currentUser.name;
          patch.tanggalVerifikasi = new Date().toISOString().split('T')[0];
          if (patch.status === 'Disetujui' && !patch.nomorSurat && !existing.nomorSurat) {
            patch.nomorSurat = `${String(Math.floor(100 + Math.random() * 900))}/SRT-RW08/${new Date().getFullYear()}`;
          }
        }
        if (tableName === 'pembayaran_iuran') {
          if (existing.status === 'Lunas') {
            return res.status(400).json({
              success: false,
              message: 'Tagihan yang sudah Lunas tidak dapat dimodifikasi.',
            });
          }
          if (patch.status === 'Lunas') {
            return res.status(403).json({
              success: false,
              message: 'Status Lunas hanya ditetapkan secara otomatis setelah konfirmasi pembayaran digital terverifikasi.',
            });
          }
          patch.updatedAt = new Date().toISOString();
        }
        if (tableName === 'pengaduan') {
          if (patch.fotoUrl !== undefined) {
            const imgCheck = validateOptionalImageDataUrl(patch.fotoUrl);
            if (!imgCheck.ok) {
              return res.status(400).json({ success: false, message: imgCheck.message });
            }
            patch.fotoUrl = imgCheck.value;
          }
          if (patch.status && patch.status !== existing.status) {
            patch.ditanganiOleh = currentUser.name;
            patch.updatedAt = new Date().toISOString();
          }
        }
      }

      // Atomic stock adjustment when peminjaman status changes
      if (tableName === 'peminjaman' && patch.statusPeminjaman && patch.statusPeminjaman !== existing.statusPeminjaman) {
        const asset = dbService.getById('aset', existing.asetId) as any;
        if (asset) {
          let nextAvail = Number(asset.jumlahTersedia ?? 0);
          const qty = Number(existing.jumlahPinjam ?? 1);
          const nextStatus = patch.statusPeminjaman;

          if (
            (nextStatus === 'Disetujui' || nextStatus === 'Sedang Digunakan') &&
            existing.statusPeminjaman === 'Menunggu Persetujuan'
          ) {
            nextAvail = Math.max(0, nextAvail - qty);
          } else if (
            nextStatus === 'Dikembalikan' &&
            (existing.statusPeminjaman === 'Disetujui' || existing.statusPeminjaman === 'Sedang Digunakan')
          ) {
            nextAvail = Math.min(Number(asset.jumlahTotal ?? nextAvail + qty), nextAvail + qty);
          }

          if (nextAvail !== asset.jumlahTersedia) {
            const updatedAsset = dbService.updateItem('aset', asset.id, { jumlahTersedia: nextAvail });
            if (updatedAsset) {
              realtimeBroker.broadcastDbChange({
                table: 'aset',
                action: 'UPDATE',
                record: updatedAsset,
                actorId: currentUser.id,
              });
            }
          }
        }
      }

      const updated = dbService.updateItem(tableName, id, patch);
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Data gagal diperbarui' });
      }

      realtimeBroker.broadcastDbChange({
        table: tableName,
        action: 'UPDATE',
        record: updated,
        actorId: currentUser.id,
        ownerUserId: getRecordOwnerId(updated),
      });

      const isVerification =
        (tableName === 'pengajuan_surat' || tableName === 'pembayaran_iuran' || tableName === 'peminjaman') &&
        patch.status !== existing.status;

      const actLog = dbService.addActivityLog({
        actorId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: isVerification ? 'VERIFY' : 'UPDATE',
        module: tableName,
        description: `Memperbarui data ${tableName} (${id}).`,
        targetId: id,
      });
      realtimeBroker.broadcastActivityLog(actLog);

      emitOperationalNotification(tableName, 'update', updated, currentUser);

      res.json({ success: true, data: updated });
    } catch (err: any) {
      console.error(`[API Update ${tableName} Error]:`, err);
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // DELETE single
  router.delete(`/${tableName}/:id`, (req: Request, res: Response) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser) return;

    try {
      const { id } = req.params;
      const existing = dbService.getById(tableName, id) as any;
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Data tidak ditemukan' });
      }

      const perm = checkEntityWritePermission(
        currentUser,
        tableName,
        getRecordRt(existing) || undefined,
        'delete',
        existing
      );
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ success: false, message: perm.message });
      }

      if (tableName === 'pembayaran_iuran' && existing.status === 'Lunas') {
        return res.status(400).json({
          success: false,
          message: 'Tagihan yang sudah berstatus Lunas tidak dapat dihapus.',
        });
      }

      const ok = dbService.deleteItem(tableName, id);
      if (ok) {
        realtimeBroker.broadcastDbChange({
          table: tableName,
          action: 'DELETE',
          id,
          actorId: currentUser.id,
          ownerUserId: getRecordOwnerId(existing),
          rt: getRecordRt(existing),
        });

        const actLog = dbService.addActivityLog({
          actorId: currentUser.id,
          actorName: currentUser.name,
          actorRole: currentUser.role,
          action: 'DELETE',
          module: tableName,
          description: `Menghapus data pada modul ${tableName} (${id}).`,
          targetId: id,
        });
        realtimeBroker.broadcastActivityLog(actLog);
      }

      res.json({
        success: ok,
        message: ok ? `Data ${tableName} berhasil dihapus dari database` : 'Data tidak ditemukan',
      });
    } catch (err: any) {
      console.error(`[API Delete ${tableName} Error]:`, err);
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // POST batch delete
  router.post(`/${tableName}/delete-batch`, (req: Request, res: Response) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser) return;

    try {
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ success: false, message: 'Daftar ID tidak valid' });
      }

      for (const id of ids) {
        const existing = dbService.getById(tableName, id) as any;
        if (existing) {
          const perm = checkEntityWritePermission(
            currentUser,
            tableName,
            getRecordRt(existing) || undefined,
            'delete',
            existing
          );
          if (!perm.allowed) {
            return res.status(perm.status || 403).json({ success: false, message: perm.message });
          }
          if (tableName === 'pembayaran_iuran' && existing.status === 'Lunas') {
            return res.status(400).json({
              success: false,
              message: 'Tagihan yang sudah berstatus Lunas tidak dapat dihapus.',
            });
          }
        }
      }

      const count = dbService.deleteBatch(tableName, ids);
      if (count > 0) {
        realtimeBroker.broadcastDbChange({
          table: tableName,
          action: 'BATCH_DELETE',
          ids,
          actorId: currentUser.id,
        });
      }

      res.json({
        success: true,
        message: `${count} data ${tableName} berhasil dihapus secara massal dari database`,
        deletedCount: count,
        deletedIds: ids,
      });
    } catch (err: any) {
      console.error(`[API Delete Batch ${tableName} Error]:`, err);
      res.status(500).json({ success: false, message: err.message });
    }
  });
});

// Admin-only Activity Audit Logs
router.get('/activity-logs', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  if (!isAdminRole(currentUser.role)) {
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak. Log aktivitas sistem hanya dapat dilihat oleh Administrator.',
    });
  }

  try {
    const data = dbService.getActivityLogs(200);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Admin-only System Settings
router.get('/system-settings', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  if (!isAdminRole(currentUser.role)) {
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak. Pengaturan inti sistem hanya dapat diakses oleh Administrator.',
    });
  }

  try {
    res.json({ success: true, data: dbService.getSystemSettings() });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/system-settings', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  if (!isAdminRole(currentUser.role)) {
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak. Pengurus RW dan Warga tidak diizinkan mengubah konfigurasi sistem utama.',
    });
  }

  try {
    const updated = dbService.updateSystemSettings(req.body, currentUser.name);
    const actLog = dbService.addActivityLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'SETTINGS_UPDATE',
      module: 'system_settings',
      description: 'Memperbarui konfigurasi utama sistem SIM-RW.',
    });
    realtimeBroker.broadcastActivityLog(actLog);
    realtimeBroker.broadcastSystemSettings(updated);

    res.json({
      success: true,
      message: 'Pengaturan sistem berhasil diperbarui.',
      data: updated,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Laporan Configuration Endpoints (Admin & Pengurus RW only)
router.get('/laporan-config', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  if (!isStaffRole(currentUser.role)) {
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak. Konfigurasi laporan resmi RW hanya tersedia untuk Pengurus RW & Admin.',
    });
  }

  try {
    const config = dbService.getLaporanConfig();
    res.json({ success: true, data: config });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/laporan-config', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  if (!isStaffRole(currentUser.role)) {
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak. Hanya pengurus resmi atau Admin yang dapat memperbarui konfigurasi laporan.',
    });
  }

  try {
    const updated = dbService.updateLaporanConfig(req.body);
    realtimeBroker.broadcastLaporanConfig(updated);
    res.json({
      success: true,
      message: 'Konfigurasi cetak laporan berhasil diperbarui dan disimpan ke database',
      data: updated,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Notifications Endpoints
router.get('/notifications', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  try {
    const data = dbService
      .getNotifications()
      .filter((n) => canReceiveNotification(n, currentUser));
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/notifications', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  try {
    const requestedRoles = Array.isArray(req.body?.targetRoles) ? req.body.targetRoles : undefined;
    const isBroadcastAll = requestedRoles?.includes('*');
    const canBroadcastAll = isStaffRole(currentUser.role);

    if (isBroadcastAll && !canBroadcastAll) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak. Hanya pengurus resmi atau Admin yang dapat mengirim pengumuman massal.',
      });
    }

    const item = dbService.addNotification({
      ...req.body,
      actorId: currentUser.id,
      targetRoles: requestedRoles || (canBroadcastAll ? ['*'] : undefined),
      targetUserId: req.body?.targetUserId || (isBroadcastAll || canBroadcastAll ? undefined : currentUser.id),
      eventKey: req.body?.eventKey || `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });
    realtimeBroker.broadcastNotification(item);
    res.status(201).json({ success: true, data: item });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/notifications/read-all', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  try {
    dbService.markAllNotificationsRead();
    realtimeBroker.broadcastNotificationRead();
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/notifications/:id/read', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  try {
    dbService.markNotificationRead(req.params.id);
    realtimeBroker.broadcastNotificationRead(req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Standalone HTML print template endpoint (Admin & Pengurus RW only)
router.get('/laporan/html-print', (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;

  if (!isStaffRole(currentUser.role)) {
    return res.status(403).send('Akses ditolak. Dokumen laporan RW hanya tersedia untuk Pengurus RW dan Admin.');
  }

  try {
    const cfg = dbService.getLaporanConfig();
    const isKetuaRT = isKetuaRtRole(currentUser.role);
    const viewerRt = normalizeRtCode(currentUser.rtNumber);
    const scopeRt = isKetuaRT && viewerRt && viewerRt !== 'SEMUA RT' ? viewerRt : null;

    const dasawisma = filterRecordsForViewer(currentUser, 'dasawisma', dbService.getAll('dasawisma'));
    const jumantik = filterRecordsForViewer(currentUser, 'jumantik', dbService.getAll('jumantik'));
    const pengurusRaw = dbService.getAll('pengurus');
    const pengurus = scopeRt
      ? pengurusRaw.filter((p: any) => normalizeRtCode(p?.rt) === scopeRt)
      : pengurusRaw;

    const totalKK = dasawisma.reduce((acc: number, d: any) => acc + (d.jumlahKK || 0), 0);
    const totalJiwa = dasawisma.reduce((acc: number, d: any) => acc + (d.jumlahJiwa || 0), 0);
    const totalDiperiksa = jumantik.length;
    const rumahBebas = jumantik.filter((j: any) => !j.temuanJentik).length;
    const abj = totalDiperiksa > 0 ? ((rumahBebas / totalDiperiksa) * 100).toFixed(1) : '0.0';

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Laporan Rekapitulasi RW ${escapeHtml(cfg.nomorRW)} - ${escapeHtml(cfg.periodeBulan)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: 'Times New Roman', Times, serif, sans-serif; color: #1E3F20; background: #FFFFFF; margin: 0; padding: 10px; }
    .kop { text-align: center; border-bottom: 3px double #2D5A27; padding-bottom: 12px; margin-bottom: 16px; }
    .kop h2 { margin: 0; font-size: 18px; text-transform: uppercase; font-weight: bold; color: #1E3F20; }
    .kop h3 { margin: 4px 0; font-size: 14px; text-transform: uppercase; color: #2D5A27; }
    .kop p { margin: 2px 0; font-size: 11px; color: #4A7C59; }
    .title { text-align: center; margin-bottom: 16px; }
    .title h1 { margin: 0; font-size: 15px; text-decoration: underline; text-transform: uppercase; color: #1E3F20; }
    .title p { margin: 4px 0 0; font-size: 11px; font-family: monospace; color: #4A7C59; }
    .section-title { font-size: 12px; font-weight: bold; background: #DDEBDD; color: #1E3F20; padding: 4px 8px; margin: 12px 0 6px; border-left: 4px solid #2D5A27; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11px; }
    th, td { border: 1px solid #BFD8C0; padding: 5px 8px; text-align: left; }
    th { background: #BFD8C0; color: #1E3F20; font-weight: bold; }
    .signatures { display: flex; justify-content: space-between; margin-top: 30px; text-align: center; font-size: 12px; }
    .signature-box { width: 45%; }
    .signature-space { height: 60px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="kop">
    <h2>PENGURUS RUKUN WARGA ${escapeHtml(cfg.nomorRW)}</h2>
    <h3>${escapeHtml(cfg.kelurahan)} - ${escapeHtml(cfg.kecamatan)}</h3>
    <p>${escapeHtml(cfg.kota)} • Sekretariat: ${escapeHtml(cfg.alamatSekretariat)} • Telp/WA: ${escapeHtml(cfg.kontakSekretariat)}</p>
  </div>
  <div class="title">
    <h1>LAPORAN REKAPITULASI DATA & KINERJA BULANAN</h1>
    <p>Nomor: ${escapeHtml(cfg.nomorSurat)} • Periode: ${escapeHtml(cfg.periodeBulan)}</p>
  </div>
  <div class="section-title">I. RINGKASAN DATA KEPENDUDUKAN & KESEHATAN</div>
  <table>
    <tr><th>Indikator</th><th>Jumlah / Capaian</th><th>Keterangan</th></tr>
    <tr><td>Total Kepala Keluarga (KK)</td><td><strong>${totalKK} KK</strong></td><td>Tercatat di data Dasawisma PKK</td></tr>
    <tr><td>Total Penduduk (Jiwa)</td><td><strong>${totalJiwa} Jiwa</strong></td><td>Data kependudukan aktif</td></tr>
    <tr><td>Angka Bebas Jentik (ABJ)</td><td><strong>${abj}%</strong></td><td>Target Kemenkes ≥ 95% (${totalDiperiksa} rumah sampel)</td></tr>
    <tr><td>Total Pengurus Aktif</td><td><strong>${pengurus.length} Orang</strong></td><td>Kepengurusan RW ${escapeHtml(cfg.nomorRW)}</td></tr>
  </table>
  <div class="signatures">
    <div class="signature-box">
      <p>Mengetahui & Menyetujui,<br><strong>Ketua RW ${escapeHtml(cfg.nomorRW)}</strong></p>
      <div class="signature-space"></div>
      <p><strong><u>${escapeHtml(cfg.namaKetuaRW)}</u></strong><br>Masa Bakti: 2024 - 2027</p>
    </div>
    <div class="signature-box">
      <p>${escapeHtml(String(cfg.kelurahan).replace('Kelurahan ', ''))}, ${escapeHtml(cfg.tanggalSurat)}<br><strong>Sekretaris RW ${escapeHtml(cfg.nomorRW)}</strong></p>
      <div class="signature-space"></div>
      <p><strong><u>${escapeHtml(cfg.namaSekretarisRW)}</u></strong><br>NIP: ${escapeHtml(cfg.nipSekretaris)}</p>
    </div>
  </div>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err: any) {
    res.status(500).send('Error generating report');
  }
});

// Live Dashboard Analytics (Admin & Pengurus RW only)
router.get('/dashboard/analytics', async (req: Request, res: Response) => {
  const currentUser = requireAuth(req, res);
  if (!currentUser) return;
  if (!isStaffRole(currentUser.role)) {
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak. Analitik operasional RW hanya tersedia untuk Pengurus RW dan Administrator.',
    });
  }
  try {
    const analytics = computeDashboardAnalytics(currentUser);
    if (supabaseMirror.isEnabled()) {
      const sbUsersRaw = await supabaseMirror.getAllProfiles();
      const scopeRt =
        isKetuaRtRole(currentUser.role) &&
        currentUser.rtNumber &&
        normalizeRtCode(currentUser.rtNumber) !== 'SEMUA RT'
          ? normalizeRtCode(currentUser.rtNumber)
          : null;
      const sbUsers = scopeRt
        ? sbUsersRaw.filter((u) => normalizeRtCode(u.rtNumber) === scopeRt)
        : sbUsersRaw;

      if (sbUsersRaw.length > 0) {
        analytics.usersByRole = sbUsers.reduce(
          (acc, u) => {
            const r = String(u.role || '').toLowerCase();
            if (r === 'admin') acc.admin += 1;
            else if (r === 'warga') acc.warga += 1;
            else acc.pengurus_rw += 1;
            return acc;
          },
          { admin: 0, pengurus_rw: 0, warga: 0 }
        );
      }
    }
    res.json({
      success: true,
      data: analytics,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
