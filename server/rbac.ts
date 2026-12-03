import {
  PrimaryUserRole,
  resolveRoleGroup,
  isKetuaRtRole,
  isKetuaRwRole,
  normalizeRtCode,
} from '../src/types/index.js';

export { resolveRoleGroup, isKetuaRtRole, isKetuaRwRole, normalizeRtCode };
export type { PrimaryUserRole };

export const STAFF_OPERATIONAL_TABLES = new Set([
  'pengurus',
  'jumantik',
  'dasawisma',
  'keamanan',
  'kebersihan',
  'aset',
  'evaluasi',
  'rt_units',
  'pengumuman',
  'kegiatan',
]);

export const CITIZEN_SCOPED_TABLES = new Set([
  'keluarga',
  'pengajuan_surat',
  'pembayaran_iuran',
  'payment_transactions',
  'riwayat_pembayaran',
  'pengaduan',
  'peminjaman',
]);

// Tables that are strictly scoped to the Ketua RT's assigned RT
export const RT_SCOPED_TABLES = new Set([
  'warga',
  'keluarga',
  'pengajuan_surat',
  'pembayaran_iuran',
  'payment_transactions',
  'riwayat_pembayaran',
  'pengaduan',
  'peminjaman',
  'rt_units',
  'jumantik',
  'dasawisma',
]);

export function isAdminRole(role?: string | null): boolean {
  return resolveRoleGroup(role) === 'admin';
}

export function isPengurusRole(role?: string | null): boolean {
  return resolveRoleGroup(role) === 'pengurus_rw';
}

export function isStaffRole(role?: string | null): boolean {
  const g = resolveRoleGroup(role);
  return g === 'admin' || g === 'pengurus_rw';
}

export function getRecordOwnerId(record: any): string | null {
  if (!record || typeof record !== 'object') return null;
  return record.userId || record.ownerUserId || record.createdByUserId || null;
}

export function getRecordRt(record: any): string | null {
  if (!record || typeof record !== 'object') return null;
  const raw =
    record.rt ??
    record.rtNumber ??
    record.rtPeminjam ??
    record.nomorRT ??
    record.rtTerkait ??
    null;
  if (!raw || typeof raw !== 'string') return null;
  return normalizeRtCode(raw);
}

export function isRwWideRtTag(rawRt?: string | null): boolean {
  if (!rawRt) return true;
  const upper = normalizeRtCode(rawRt);
  return !upper || upper === 'SEMUA RT' || upper === 'SELURUH RT' || upper === 'SEMUA' || upper === 'RW 08';
}

export function canKetuaRtAccessRt(
  user: { id: string; role?: string | null; rtNumber?: string | null } | null | undefined,
  targetRt?: string | null
): boolean {
  if (!user) return false;
  if (!isKetuaRtRole(user.role)) return true;
  const userRt = normalizeRtCode(user.rtNumber);
  if (!userRt || userRt === 'SEMUA RT') return true;
  if (!targetRt) return false;
  const normalizedTarget = normalizeRtCode(targetRt);
  return normalizedTarget === userRt;
}

/**
 * Checks whether a given user can READ a single row of a given table.
 */
export function canReadRecord(
  user: { id: string; role?: string | null; rtNumber?: string | null } | null | undefined,
  tableName: string,
  record: any
): boolean {
  if (!user) return false;
  const group = resolveRoleGroup(user.role);

  if (tableName === 'activity_logs' || tableName === 'system_settings') {
    return group === 'admin';
  }

  if (group === 'admin') {
    return true;
  }

  if (group === 'pengurus_rw') {
    if (isKetuaRtRole(user.role)) {
      if (RT_SCOPED_TABLES.has(tableName)) {
        const ownerId = getRecordOwnerId(record);
        if (ownerId && ownerId === user.id) return true;
        const recRt = getRecordRt(record);
        return canKetuaRtAccessRt(user, recRt);
      }
      if (tableName === 'pengumuman' || tableName === 'kegiatan') {
        const ownerId = getRecordOwnerId(record);
        if (ownerId && ownerId === user.id) return true;
        const recRt = getRecordRt(record);
        if (isRwWideRtTag(recRt)) return true;
        return canKetuaRtAccessRt(user, recRt);
      }
    }
    return true;
  }

  // Warga permissions
  if (tableName === 'pengumuman' || tableName === 'kegiatan') {
    const recRt = getRecordRt(record);
    if (isRwWideRtTag(recRt)) return true;
    return normalizeRtCode(user.rtNumber) === recRt;
  }

  if (tableName === 'aset') {
    return true;
  }

  if (CITIZEN_SCOPED_TABLES.has(tableName)) {
    const ownerId = getRecordOwnerId(record);
    return Boolean(ownerId && ownerId === user.id);
  }

  // Operational internal RW/RT tables & staff rosters are restricted from regular Warga
  return false;
}

/**
 * Filters a list of table records according to the viewer's database role, RT scope, and ownership.
 */
export function filterRecordsForViewer(
  user: { id: string; role?: string | null; rtNumber?: string | null } | null | undefined,
  tableName: string,
  records: any[]
): any[] {
  if (!user) return [];
  const group = resolveRoleGroup(user.role);

  if (tableName === 'activity_logs' || tableName === 'system_settings') {
    return group === 'admin' ? records : [];
  }

  if (group === 'admin') {
    return records;
  }

  if (group === 'pengurus_rw') {
    if (isKetuaRtRole(user.role) && (RT_SCOPED_TABLES.has(tableName) || tableName === 'pengumuman' || tableName === 'kegiatan')) {
      return records.filter((rec) => canReadRecord(user, tableName, rec));
    }
    return records;
  }

  // Warga
  if (tableName === 'pengumuman' || tableName === 'kegiatan') {
    return records.filter((rec) => canReadRecord(user, tableName, rec));
  }

  if (tableName === 'aset') {
    return records;
  }

  if (CITIZEN_SCOPED_TABLES.has(tableName)) {
    return records.filter((rec) => {
      const ownerId = getRecordOwnerId(rec);
      return Boolean(ownerId && ownerId === user.id);
    });
  }

  return [];
}
