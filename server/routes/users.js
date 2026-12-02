import { Router } from 'express';
import { dbService } from '../db';
import { realtimeBroker } from '../realtime';
import { resolveRoleGroup } from '../../src/types';
import { supabaseMirror } from '../services/supabaseMirror';
const usersRouter = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_MANAGED_ROLES = new Set([
    'admin',
    'ketua_rw',
    'pengurus_rw',
    'ketua_rt',
    'warga',
    'sekretaris',
    'jumantik_lead',
    'pkk_lead',
    'keamanan_lead',
    'kebersihan_lead',
]);
function getDefaultRoleTitle(role) {
    switch (role) {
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
// Strict middleware: ONLY Admin role from validated session token can manage users & roles
export function requireAdminOnly(req, res, next) {
    const user = req.user;
    if (!user) {
        return res.status(401).json({
            success: false,
            message: 'Tidak terotentikasi. Silakan masuk terlebih dahulu.',
        });
    }
    if (user.status === 'inactive') {
        return res.status(403).json({
            success: false,
            message: 'Akun Anda berstatus nonaktif.',
        });
    }
    if (resolveRoleGroup(user.role) !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Akses ditolak. Pengelolaan akun pengguna dan role hanya dapat diakses oleh Administrator Sistem.',
        });
    }
    next();
}
// GET /api/users - List all users with optional filtering (Admin only)
usersRouter.get('/', requireAdminOnly, async (req, res) => {
    try {
        const { search, role, status } = req.query;
        let users = supabaseMirror.isEnabled()
            ? await supabaseMirror.getAllProfiles()
            : dbService.getAllUsers();
        if (search && typeof search === 'string') {
            const q = search.toLowerCase().trim();
            users = users.filter((u) => u.name.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.phone.toLowerCase().includes(q) ||
                u.rtNumber.toLowerCase().includes(q));
        }
        if (role && typeof role === 'string' && role !== 'all') {
            users = users.filter((u) => u.role === role || resolveRoleGroup(u.role) === role);
        }
        if (status && typeof status === 'string' && status !== 'all') {
            users = users.filter((u) => u.status === status);
        }
        res.json({
            success: true,
            data: users,
            total: users.length,
        });
    }
    catch (err) {
        console.error('[API Get Users Error]:', err);
        res.status(500).json({ success: false, message: err.message });
    }
});
// GET /api/users/:id - Get detail user (Admin only)
usersRouter.get('/:id', requireAdminOnly, async (req, res) => {
    try {
        if (supabaseMirror.isEnabled()) {
            const profile = await supabaseMirror.getProfileById(req.params.id);
            if (!profile) {
                return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
            }
            return res.json({ success: true, data: profile });
        }
        const user = dbService.getUserById(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
        }
        const { password_hash, ...safe } = user;
        res.json({
            success: true,
            data: {
                id: safe.id,
                name: safe.name,
                email: safe.email,
                role: safe.role,
                roleTitle: safe.role_title,
                phone: safe.phone || '',
                rtNumber: safe.rt_number || 'RT 01',
                avatarUrl: safe.avatar_url,
                status: safe.status === 'inactive' ? 'inactive' : 'active',
                createdAt: safe.created_at,
                updatedAt: safe.updated_at,
            },
        });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
// POST /api/users - Admin adds new user (supports all 5 canonical roles + sub-roles)
usersRouter.post('/', requireAdminOnly, async (req, res) => {
    try {
        const actor = req.user;
        const { name, email, password, role, roleTitle, phone, rtNumber, status, avatarUrl } = req.body || {};
        const cleanName = String(name || '').trim();
        const cleanEmail = String(email || '').trim().toLowerCase();
        const rawPassword = String(password || '');
        if (!cleanName || !cleanEmail || !rawPassword) {
            return res.status(400).json({
                success: false,
                message: 'Nama, Email, dan Kata Sandi wajib diisi.',
            });
        }
        if (!EMAIL_REGEX.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: 'Format alamat email tidak valid.',
            });
        }
        if (rawPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Kata sandi minimal 6 karakter.',
            });
        }
        const requestedRole = String(role || 'warga').toLowerCase().trim();
        if (!ALLOWED_MANAGED_ROLES.has(requestedRole)) {
            return res.status(400).json({
                success: false,
                message: `Role "${requestedRole}" tidak dikenali oleh sistem.`,
            });
        }
        const targetRole = requestedRole;
        const targetRt = rtNumber ||
            (targetRole === 'admin' || targetRole === 'pengurus_rw' || targetRole === 'ketua_rw'
                ? 'Semua RT'
                : 'RT 01');
        const resolvedTitle = String(roleTitle || '').trim() || getDefaultRoleTitle(targetRole);
        const resolvedStatus = status === 'inactive' ? 'inactive' : 'active';
        let newUser;
        if (supabaseMirror.isEnabled()) {
            const sbRes = await supabaseMirror.createAuthUserAndProfile({
                name: cleanName,
                email: cleanEmail,
                password: rawPassword,
                role: targetRole,
                roleTitle: resolvedTitle,
                phone: String(phone || '').trim(),
                rtNumber: targetRt,
                status: resolvedStatus,
                avatarUrl,
            });
            if (!sbRes.ok || !sbRes.profile) {
                return res.status(sbRes.duplicateEmail ? 409 : 502).json({
                    success: false,
                    message: sbRes.error || 'Gagal membuat pengguna di Supabase Auth & Profil.',
                });
            }
            newUser = sbRes.profile;
            if (dbService.isPersistentLocalSqlite()) {
                try {
                    dbService.upsertMirroredUser(newUser, rawPassword);
                }
                catch { }
            }
        }
        else {
            const existing = dbService.getUserByEmail(cleanEmail);
            if (existing) {
                return res.status(409).json({
                    success: false,
                    message: 'Email tersebut sudah terdaftar untuk pengguna lain.',
                });
            }
            newUser = dbService.createUser({
                name: cleanName,
                email: cleanEmail,
                password: rawPassword,
                role: targetRole,
                roleTitle: resolvedTitle,
                phone: String(phone || '').trim(),
                rtNumber: targetRt,
                status: resolvedStatus,
                avatarUrl,
            });
        }
        realtimeBroker.broadcastUserChange('INSERT', newUser);
        const log = dbService.addActivityLog({
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.role,
            action: 'CREATE',
            module: 'users',
            description: `Menambahkan akun ${newUser.name} dengan role ${newUser.role}.`,
            targetId: newUser.id,
        });
        realtimeBroker.broadcastActivityLog(log);
        const notif = dbService.addNotification({
            judul: 'Pengguna Baru Ditambahkan',
            pesan: `${actor.name} menambahkan akun ${newUser.name} (${newUser.roleTitle}).`,
            kategori: 'Umum',
            tingkat: 'info',
            linkTab: 'users',
            targetRoles: ['admin'],
            actorId: actor.id,
            eventKey: `user-create-${newUser.id}`,
        });
        realtimeBroker.broadcastNotification(notif);
        res.status(201).json({
            success: true,
            message: `Pengguna ${newUser.name} berhasil ditambahkan!`,
            data: newUser,
        });
    }
    catch (err) {
        console.error('[API Create User Error]:', err);
        res.status(500).json({ success: false, message: err.message });
    }
});
// PUT /api/users/:id - Admin updates user info/role/status
usersRouter.put('/:id', requireAdminOnly, async (req, res) => {
    try {
        const targetId = req.params.id;
        const currentUser = req.user;
        const existingSafe = supabaseMirror.isEnabled()
            ? await supabaseMirror.getProfileById(targetId)
            : (() => {
                const row = dbService.getUserById(targetId);
                return row
                    ? {
                        id: row.id,
                        name: row.name,
                        email: row.email,
                        role: row.role,
                        roleTitle: row.role_title,
                        phone: row.phone || '',
                        rtNumber: row.rt_number || 'RT 01',
                        avatarUrl: row.avatar_url,
                        status: row.status === 'inactive' ? 'inactive' : 'active',
                        createdAt: row.created_at,
                        updatedAt: row.updated_at,
                    }
                    : null;
            })();
        if (!existingSafe) {
            return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
        }
        if (currentUser.id === targetId && req.body.status === 'inactive') {
            return res.status(400).json({
                success: false,
                message: 'Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang aktif.',
            });
        }
        if (currentUser.id === targetId && req.body.role && resolveRoleGroup(req.body.role) !== 'admin') {
            return res.status(400).json({
                success: false,
                message: 'Admin tidak dapat menurunkan role miliknya sendiri untuk mencegah penguncian sistem.',
            });
        }
        const patch = { ...req.body };
        if (patch.password && String(patch.password).length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Kata sandi baru minimal 6 karakter.',
            });
        }
        if (patch.email) {
            const cleanEmail = String(patch.email).trim().toLowerCase();
            if (!EMAIL_REGEX.test(cleanEmail)) {
                return res.status(400).json({ success: false, message: 'Format alamat email tidak valid.' });
            }
            const conflict = supabaseMirror.isEnabled()
                ? await supabaseMirror.getProfileByEmail(cleanEmail)
                : dbService.getUserByEmail(cleanEmail);
            if (conflict && conflict.id !== targetId) {
                return res.status(409).json({ success: false, message: 'Email tersebut sudah digunakan pengguna lain.' });
            }
            patch.email = cleanEmail;
        }
        if (patch.role) {
            const cleanedRole = String(patch.role).toLowerCase().trim();
            if (!ALLOWED_MANAGED_ROLES.has(cleanedRole)) {
                return res.status(400).json({ success: false, message: `Role "${cleanedRole}" tidak valid.` });
            }
            patch.role = cleanedRole;
        }
        let updated;
        if (supabaseMirror.isEnabled()) {
            const authSync = await supabaseMirror.updateAuthUser(targetId, {
                email: patch.email,
                password: patch.password,
                role: patch.role,
                name: patch.name,
            });
            if (!authSync.ok) {
                return res.status(502).json({
                    success: false,
                    message: 'Gagal menyinkronkan pembaruan ke Supabase Auth: ' + authSync.error,
                });
            }
            updated = {
                ...existingSafe,
                name: patch.name !== undefined ? String(patch.name).trim() : existingSafe.name,
                email: patch.email !== undefined ? patch.email : existingSafe.email,
                role: patch.role !== undefined ? patch.role : existingSafe.role,
                roleTitle: patch.roleTitle !== undefined ? String(patch.roleTitle).trim() : existingSafe.roleTitle,
                phone: patch.phone !== undefined ? String(patch.phone).trim() : existingSafe.phone,
                rtNumber: patch.rtNumber !== undefined ? String(patch.rtNumber).trim() : existingSafe.rtNumber,
                avatarUrl: patch.avatarUrl !== undefined ? patch.avatarUrl : existingSafe.avatarUrl,
                status: patch.status === 'inactive' ? 'inactive' : patch.status === 'active' ? 'active' : existingSafe.status,
                updatedAt: new Date().toISOString(),
            };
            const profSync = await supabaseMirror.syncProfile(updated);
            if (!profSync.mirrored) {
                return res.status(502).json({
                    success: false,
                    message: profSync.error || 'Gagal memperbarui profil di Supabase.',
                });
            }
            if (dbService.isPersistentLocalSqlite()) {
                try {
                    dbService.upsertMirroredUser(updated, patch.password);
                }
                catch { }
            }
        }
        else {
            updated = dbService.updateUserByAdmin(targetId, patch);
            if (!updated) {
                return res.status(400).json({ success: false, message: 'Gagal memperbarui pengguna' });
            }
        }
        if (updated.status === 'inactive' && dbService.isPersistentLocalSqlite()) {
            dbService.clearUserSessions(targetId);
        }
        const roleChanged = patch.role && patch.role !== existingSafe.role;
        const log = dbService.addActivityLog({
            actorId: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: roleChanged ? 'ROLE_CHANGE' : 'UPDATE',
            module: 'users',
            description: roleChanged
                ? `Mengubah role ${updated.name} dari "${existingSafe.role}" menjadi "${updated.role}".`
                : `Memperbarui profil akun ${updated.name}.`,
            targetId: updated.id,
        });
        realtimeBroker.broadcastActivityLog(log);
        realtimeBroker.broadcastUserChange('UPDATE', updated);
        res.json({
            success: true,
            message: `Data pengguna ${updated.name} berhasil diperbarui!`,
            data: updated,
        });
    }
    catch (err) {
        console.error('[API Update User Error]:', err);
        res.status(500).json({ success: false, message: err.message });
    }
});
// PUT /api/users/:id/status - Toggle activate/deactivate (Admin only)
usersRouter.put('/:id/status', requireAdminOnly, async (req, res) => {
    try {
        const targetId = req.params.id;
        const { status } = req.body;
        const currentUser = req.user;
        if (currentUser.id === targetId && status === 'inactive') {
            return res.status(400).json({
                success: false,
                message: 'Anda tidak dapat menonaktifkan akun sendiri.',
            });
        }
        if (status !== 'active' && status !== 'inactive') {
            return res.status(400).json({
                success: false,
                message: 'Status harus berupa "active" atau "inactive".',
            });
        }
        let updated;
        if (supabaseMirror.isEnabled()) {
            const existing = await supabaseMirror.getProfileById(targetId);
            if (!existing) {
                return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
            }
            updated = { ...existing, status, updatedAt: new Date().toISOString() };
            const syncRes = await supabaseMirror.syncProfile(updated);
            if (!syncRes.mirrored) {
                return res.status(502).json({
                    success: false,
                    message: syncRes.error || 'Gagal memperbarui status akun di Supabase.',
                });
            }
            if (dbService.isPersistentLocalSqlite()) {
                try {
                    dbService.upsertMirroredUser(updated);
                }
                catch { }
            }
        }
        else {
            const existing = dbService.getUserById(targetId);
            if (!existing) {
                return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
            }
            updated = dbService.updateUserByAdmin(targetId, { status });
            if (!updated) {
                return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
            }
        }
        if (status === 'inactive' && dbService.isPersistentLocalSqlite()) {
            dbService.clearUserSessions(targetId);
        }
        const log = dbService.addActivityLog({
            actorId: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'STATUS_CHANGE',
            module: 'users',
            description: `Mengubah status akun ${updated.name} menjadi ${status}.`,
            targetId: updated.id,
        });
        realtimeBroker.broadcastActivityLog(log);
        realtimeBroker.broadcastUserChange('UPDATE', updated);
        res.json({
            success: true,
            message: `Akun ${updated.name} kini berstatus: ${status === 'active' ? 'Aktif' : 'Nonaktif'}`,
            data: updated,
        });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
// DELETE /api/users/:id - Admin deletes user
usersRouter.delete('/:id', requireAdminOnly, async (req, res) => {
    try {
        const targetId = req.params.id;
        const currentUser = req.user;
        if (currentUser.id === targetId) {
            return res.status(400).json({
                success: false,
                message: 'Anda tidak dapat menghapus akun Anda sendiri.',
            });
        }
        let deletedInfo = null;
        if (supabaseMirror.isEnabled()) {
            const existing = await supabaseMirror.getProfileById(targetId);
            if (!existing) {
                return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
            }
            deletedInfo = { name: existing.name, email: existing.email };
            await supabaseMirror.deleteProfileById(targetId);
            await supabaseMirror.deleteAuthUser(targetId);
            if (dbService.isPersistentLocalSqlite()) {
                try {
                    dbService.deleteUser(targetId);
                }
                catch { }
            }
        }
        else {
            const existing = dbService.getUserById(targetId);
            if (!existing) {
                return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
            }
            deletedInfo = { name: existing.name, email: existing.email };
            const ok = dbService.deleteUser(targetId);
            if (!ok) {
                return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
            }
        }
        const log = dbService.addActivityLog({
            actorId: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'DELETE',
            module: 'users',
            description: `Menghapus akun pengguna ${deletedInfo.name} (${deletedInfo.email}).`,
            targetId,
        });
        realtimeBroker.broadcastActivityLog(log);
        realtimeBroker.broadcastUserChange('DELETE', { id: targetId });
        res.json({
            success: true,
            message: 'Akun pengguna berhasil dihapus dari sistem.',
        });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
export default usersRouter;
