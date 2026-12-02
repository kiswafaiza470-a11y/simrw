export const FIVE_ROLE_OPTIONS = [
    { value: 'warga', label: 'Warga (warga)', defaultTitle: 'Warga Terdaftar' },
    { value: 'ketua_rt', label: 'Ketua RT (ketua_rt)', defaultTitle: 'Ketua RT' },
    { value: 'pengurus_rw', label: 'Pengurus RW (pengurus_rw)', defaultTitle: 'Pengurus RW 08' },
    { value: 'ketua_rw', label: 'Ketua RW (ketua_rw)', defaultTitle: 'Ketua RW 08' },
    { value: 'admin', label: 'Administrator (admin)', defaultTitle: 'Administrator Sistem' },
];
/**
 * Resolves the canonical 3-tier RBAC permission group strictly from the persisted database role field.
 * NEVER infers roles from email, display name, or client-supplied roleTitle.
 */
export function resolveRoleGroup(role) {
    const normalized = String(role || '').toLowerCase().trim();
    if (normalized === 'admin')
        return 'admin';
    if (normalized === 'pengurus_rw' ||
        normalized === 'ketua_rw' ||
        normalized === 'ketua_rt' ||
        normalized === 'sekretaris' ||
        normalized === 'jumantik_lead' ||
        normalized === 'pkk_lead' ||
        normalized === 'keamanan_lead' ||
        normalized === 'kebersihan_lead') {
        return 'pengurus_rw';
    }
    return 'warga';
}
export function isKetuaRtRole(role) {
    return String(role || '').toLowerCase().trim() === 'ketua_rt';
}
export function isKetuaRwRole(role) {
    return String(role || '').toLowerCase().trim() === 'ketua_rw';
}
export function normalizeRtCode(rt) {
    const raw = String(rt || '').trim().toUpperCase().replace(/\s+/g, ' ');
    if (!raw || raw === 'SEMUA RT')
        return raw;
    const match = raw.match(/^(?:RT\s*)?0*(\d{1,2})$/);
    if (match) {
        return `RT ${String(Number(match[1])).padStart(2, '0')}`;
    }
    return raw;
}
export function getRoleDisplayLabel(role) {
    const normalized = String(role || '').toLowerCase().trim();
    if (normalized === 'admin')
        return 'Admin';
    if (normalized === 'ketua_rw')
        return 'Ketua RW';
    if (normalized === 'ketua_rt')
        return 'Ketua RT';
    if (normalized === 'pengurus_rw')
        return 'Pengurus RW';
    if (normalized === 'sekretaris')
        return 'Sekretaris RW';
    if (normalized === 'jumantik_lead')
        return 'Kader Jumantik';
    if (normalized === 'pkk_lead')
        return 'Pengurus PKK';
    if (normalized === 'keamanan_lead')
        return 'Seksi Keamanan';
    if (normalized === 'kebersihan_lead')
        return 'Seksi Kebersihan';
    return 'Warga';
}
export function getRoleGroupLabel(role) {
    const normalized = String(role || '').toLowerCase().trim();
    if (normalized === 'admin')
        return 'Administrator Sistem';
    if (normalized === 'ketua_rw')
        return 'Ketua RW';
    if (normalized === 'ketua_rt')
        return 'Ketua RT';
    const group = resolveRoleGroup(role);
    if (group === 'admin')
        return 'Administrator Sistem';
    if (group === 'pengurus_rw')
        return 'Pengurus RW';
    return 'Warga Terdaftar';
}
/**
 * Strict Admin-only check for User Management, Role Management, Audit Logs, and System Settings.
 */
export function canAccessUserManagement(user) {
    if (!user)
        return false;
    return resolveRoleGroup(user.role) === 'admin';
}
export function isStaffOrAdmin(user) {
    if (!user)
        return false;
    const group = resolveRoleGroup(user.role);
    return group === 'admin' || group === 'pengurus_rw';
}
export const ADMIN_ALLOWED_TABS = new Set([
    'dashboard',
    'users',
    'roles',
    'data-rw',
    'pengurus',
    'warga',
    'surat',
    'pembayaran',
    'pengaduan',
    'laporan',
    'activity-logs',
    'system-settings',
    'profile',
    // Operational detail tabs accessible from admin analytics/reports
    'keluarga',
    'jumantik',
    'dasawisma',
    'keamanan',
    'kebersihan',
    'aset',
    'evaluasi',
    'whatsapp',
    'pengumuman',
    'kegiatan',
    'aspirasi',
    'statistik',
    'notifikasi',
]);
export const PENGURUS_ALLOWED_TABS = new Set([
    'dashboard',
    'warga',
    'keluarga',
    'data-rw',
    'pengurus',
    'surat',
    'verifikasi-surat',
    'pembayaran',
    'pengaduan',
    'aspirasi',
    'pengumuman',
    'kegiatan',
    'aset',
    'laporan',
    'statistik',
    'profile',
    // Operational field modules accessible by Pengurus RW
    'jumantik',
    'dasawisma',
    'keamanan',
    'kebersihan',
    'evaluasi',
    'whatsapp',
    'notifikasi',
]);
export const WARGA_ALLOWED_TABS = new Set([
    'dashboard',
    'profile',
    'keluarga',
    'surat',
    'riwayat-surat',
    'pembayaran',
    'riwayat-pembayaran',
    'pengaduan',
    'aspirasi',
    'pengumuman',
    'kegiatan',
    'aset',
    'notifikasi',
    'pengaturan-akun',
]);
export function canAccessTab(user, tab) {
    if (!user)
        return false;
    const group = resolveRoleGroup(user.role);
    if (group === 'admin')
        return ADMIN_ALLOWED_TABS.has(tab);
    if (group === 'pengurus_rw')
        return PENGURUS_ALLOWED_TABS.has(tab);
    return WARGA_ALLOWED_TABS.has(tab);
}
export function resolveLandingModuleTab(user, requestedTab) {
    if (!user)
        return requestedTab;
    if (canAccessTab(user, requestedTab))
        return requestedTab;
    const group = resolveRoleGroup(user.role);
    if (group === 'warga') {
        if (requestedTab === 'warga')
            return 'keluarga';
        if (requestedTab === 'laporan')
            return 'riwayat-pembayaran';
        if (requestedTab === 'statistik')
            return 'dashboard';
    }
    return 'dashboard';
}
