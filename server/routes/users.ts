import { Router, Request, Response } from 'express';
import { dbService, SafeUser } from '../db';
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

function getDefaultRoleTitle(role: string): string {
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
export function requireAdminOnly(req: Request, res: Response, next: Function) {
  const user: SafeUser | undefined = (req as any).user;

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
usersRouter.get('/', requireAdminOnly, (req: Request, res: Response) => {
  try {
    const { search, role, status } = req.query;
    let users = dbService.getAllUsers();

    if (search && typeof search === 'string') {
      const q = search.toLowerCase().trim();
      users = users.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.phone.toLowerCase().includes(q) ||
          u.rtNumber.toLowerCase().includes(q)
      );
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
  } catch (err: any) {
    console.error('[API Get Users Error]:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/users/:id - Get detail user (Admin only)
usersRouter.get('/:id', requireAdminOnly, (req: Request, res: Response) => {
  try {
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
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/users - Admin adds new user (supports all 5 canonical roles + sub-roles)
usersRouter.post('/', requireAdminOnly, async (req: Request, res: Response) => {
  try {
    const actor: SafeUser = (req as any).user;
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
    const targetRt =
      rtNumber ||
      (targetRole === 'admin' || targetRole === 'pengurus_rw' || targetRole === 'ketua_rw'
        ? 'Semua RT'
        : 'RT 01');
    const resolvedTitle = String(roleTitle || '').trim() || getDefaultRoleTitle(targetRole);
    const resolvedStatus: 'active' | 'inactive' = status === 'inactive' ? 'inactive' : 'active';

    const existing = dbService.getUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Email tersebut sudah terdaftar untuk pengguna lain.',
      });
    }

    let explicitId: string | undefined;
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
      if (!sbRes.ok) {
        return res.status(sbRes.duplicateEmail ? 409 : 502).json({
          success: false,
          message: sbRes.error || 'Gagal membuat pengguna di Supabase Auth & Profil.',
        });
      }
      explicitId = sbRes.authUserId;
    }

    let newUser: SafeUser;
    try {
      newUser = dbService.createUser({
        id: explicitId,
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
    } catch (sqliteErr: any) {
      if (explicitId) {
        await supabaseMirror.deleteAuthUser(explicitId);
      }
      throw sqliteErr;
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
  } catch (err: any) {
    console.error('[API Create User Error]:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/users/:id - Admin updates user info/role/status
usersRouter.put('/:id', requireAdminOnly, async (req: Request, res: Response) => {
  try {
    const targetId = req.params.id;
    const currentUser: SafeUser = (req as any).user;

    const existing = dbService.getUserById(targetId);
    if (!existing) {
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
      const conflict = dbService.getUserByEmail(cleanEmail);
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
    }

    const updated = dbService.updateUserByAdmin(targetId, patch);
    if (!updated) {
      return res.status(400).json({ success: false, message: 'Gagal memperbarui pengguna' });
    }

    await supabaseMirror.syncProfile(updated);

    if (updated.status === 'inactive') {
      dbService.clearUserSessions(targetId);
    }

    const roleChanged = patch.role && patch.role !== existing.role;
    const log = dbService.addActivityLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: roleChanged ? 'ROLE_CHANGE' : 'UPDATE',
      module: 'users',
      description: roleChanged
        ? `Mengubah role ${updated.name} dari "${existing.role}" menjadi "${updated.role}".`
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
  } catch (err: any) {
    console.error('[API Update User Error]:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/users/:id/status - Toggle activate/deactivate (Admin only)
usersRouter.put('/:id/status', requireAdminOnly, async (req: Request, res: Response) => {
  try {
    const targetId = req.params.id;
    const { status } = req.body;
    const currentUser: SafeUser = (req as any).user;

    if (currentUser.id === targetId && status === 'inactive') {
      return res.status(400).json({
        success: false,
        message: 'Anda tidak dapat menonaktifkan akun sendiri.',
      });
    }

    const existing = dbService.getUserById(targetId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
    }

    if (status !== 'active' && status !== 'inactive') {
      return res.status(400).json({
        success: false,
        message: 'Status harus berupa "active" atau "inactive".',
      });
    }

    const updated = dbService.updateUserByAdmin(targetId, { status });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
    }

    await supabaseMirror.syncProfile(updated);

    if (status === 'inactive') {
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
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/users/:id - Admin deletes user
usersRouter.delete('/:id', requireAdminOnly, async (req: Request, res: Response) => {
  try {
    const targetId = req.params.id;
    const currentUser: SafeUser = (req as any).user;

    if (currentUser.id === targetId) {
      return res.status(400).json({
        success: false,
        message: 'Anda tidak dapat menghapus akun Anda sendiri.',
      });
    }

    const existing = dbService.getUserById(targetId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
    }

    if (supabaseMirror.isEnabled()) {
      await supabaseMirror.deleteAuthUser(targetId);
    }

    const ok = dbService.deleteUser(targetId);
    if (!ok) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
    }

    const log = dbService.addActivityLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'DELETE',
      module: 'users',
      description: `Menghapus akun pengguna ${existing.name} (${existing.email}).`,
      targetId,
    });
    realtimeBroker.broadcastActivityLog(log);
    realtimeBroker.broadcastUserChange('DELETE', { id: targetId });

    res.json({
      success: true,
      message: 'Akun pengguna berhasil dihapus dari sistem.',
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default usersRouter;
