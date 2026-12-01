import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { dbService, SafeUser } from '../db';
import { realtimeBroker, sanitizeUserForViewer } from '../realtime';
import { isAdminRole, normalizeRtCode } from '../rbac';
import { supabaseMirror } from '../services/supabaseMirror';

const authRouter = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Middleware to extract authenticated active user from Bearer token
export function authMiddleware(req: Request, res: Response, next: Function) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const user = dbService.getUserByToken(token);
    if (user) {
      if (user.status === 'inactive') {
        dbService.deleteSession(token);
      } else {
        (req as any).user = user;
        (req as any).token = token;
      }
    }
  }
  next();
}

// POST /api/auth/register
authRouter.post('/register', async (req: Request, res: Response) => {
  try {
    const settings = dbService.getSystemSettings();
    if (settings && settings.allowPublicRegistration === false) {
      return res.status(403).json({
        success: false,
        message: 'Pendaftaran mandiri sedang ditutup oleh Administrator Sistem.',
      });
    }

    const { name, email, password, phone, rtNumber, avatarUrl } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');
    const cleanPhone = String(phone || '').trim();
    const cleanRt = normalizeRtCode(String(rtNumber || 'RT 01'));

    if (!cleanName || !cleanEmail || !rawPassword) {
      return res.status(400).json({
        success: false,
        message: 'Nama lengkap, alamat email, dan kata sandi wajib diisi.',
      });
    }

    if (cleanName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Nama lengkap minimal 2 karakter.',
      });
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Format alamat email tidak valid. Contoh: nama@email.com',
      });
    }

    if (rawPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi minimal 6 karakter demi keamanan akun.',
      });
    }

    const existing = dbService.getUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Alamat email ini sudah terdaftar. Silakan gunakan email lain atau masuk.',
      });
    }

    // SECURITY: Public self-registration MUST ALWAYS create a regular 'warga' account.
    // Client-supplied role or roleTitle is strictly ignored.
    const assignedRole = 'warga';
    const assignedRoleTitle = 'Warga Terdaftar';
    const resolvedRt = /^RT (?:0[1-9]|1[0-7])$/.test(cleanRt) ? cleanRt : 'RT 01';

    // 1. If Supabase Auth & public.profiles are configured, register atomically in Supabase first
    let explicitId: string | undefined;
    if (supabaseMirror.isEnabled()) {
      const sbResult = await supabaseMirror.createAuthUserAndProfile({
        name: cleanName,
        email: cleanEmail,
        password: rawPassword,
        role: assignedRole,
        roleTitle: assignedRoleTitle,
        phone: cleanPhone,
        rtNumber: resolvedRt,
        avatarUrl,
      });

      if (!sbResult.ok) {
        if (sbResult.duplicateEmail) {
          return res.status(409).json({
            success: false,
            message: 'Alamat email ini sudah terdaftar pada sistem autentikasi.',
          });
        }
        return res.status(502).json({
          success: false,
          message: sbResult.error || 'Pendaftaran gagal disimpan ke Supabase Auth & Profil.',
        });
      }
      explicitId = sbResult.authUserId;
    }

    // 2. Persist into local relational SQLite database (with rollback on Supabase Auth if SQLite fails)
    let newUser: SafeUser;
    try {
      newUser = dbService.createUser({
        id: explicitId,
        name: cleanName,
        email: cleanEmail,
        password: rawPassword,
        role: assignedRole,
        roleTitle: assignedRoleTitle,
        phone: cleanPhone,
        rtNumber: resolvedRt,
        avatarUrl,
      });
    } catch (sqliteErr: any) {
      if (explicitId) {
        await supabaseMirror.deleteAuthUser(explicitId);
      }
      throw sqliteErr;
    }

    const token = dbService.createSession(newUser.id);

    // Broadcast user addition & stats update to authorized connected clients
    realtimeBroker.broadcastUserChange('INSERT', newUser);

    const logEntry = dbService.addActivityLog({
      actorId: newUser.id,
      actorName: newUser.name,
      actorRole: newUser.role,
      action: 'REGISTER',
      module: 'auth',
      description: `Registrasi akun warga baru (${newUser.rtNumber}).`,
      targetId: newUser.id,
    });
    realtimeBroker.broadcastActivityLog(logEntry);

    const regNotif = dbService.addNotification({
      judul: 'Akun Warga Baru Terdaftar',
      pesan: `${newUser.name} (${newUser.roleTitle} • ${newUser.rtNumber}) baru saja mendaftar ke sistem.`,
      kategori: 'Umum',
      tingkat: 'info',
      linkTab: 'users',
      targetRoles: ['admin', 'pengurus_rw'],
      actorId: newUser.id,
      eventKey: `user-register-${newUser.id}`,
    });
    realtimeBroker.broadcastNotification(regNotif);

    return res.status(201).json({
      success: true,
      message: 'Pendaftaran akun warga berhasil! Data tersimpan permanen di database.',
      token,
      user: newUser,
    });
  } catch (error: any) {
    console.error('[Auth Register Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan sistem saat pendaftaran: ' + error.message,
    });
  }
});

// POST /api/auth/login
authRouter.post('/login', (req: Request, res: Response) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email dan kata sandi wajib diisi.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const userRow = dbService.getUserByEmail(cleanEmail);

    if (!userRow) {
      return res.status(401).json({
        success: false,
        message: 'Email atau kata sandi tidak sesuai.',
      });
    }

    if (userRow.status === 'inactive') {
      return res.status(403).json({
        success: false,
        message: 'Akun Anda dinonaktifkan oleh Administrator. Silakan hubungi pengurus RW.',
      });
    }

    const isMatch = bcrypt.compareSync(String(password), userRow.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Email atau kata sandi tidak sesuai.',
      });
    }

    const token = dbService.createSession(userRow.id);
    const { password_hash, ...safeUser } = userRow;

    const loginLog = dbService.addActivityLog({
      actorId: safeUser.id,
      actorName: safeUser.name,
      actorRole: safeUser.role,
      action: 'LOGIN',
      module: 'auth',
      description: `Pengguna masuk ke sistem (${safeUser.role_title}).`,
    });
    realtimeBroker.broadcastActivityLog(loginLog);

    return res.json({
      success: true,
      message: `Selamat datang kembali, ${safeUser.name}!`,
      token,
      user: {
        id: safeUser.id,
        name: safeUser.name,
        email: safeUser.email,
        role: safeUser.role,
        roleTitle: safeUser.role_title,
        phone: safeUser.phone,
        rtNumber: safeUser.rt_number,
        avatarUrl: safeUser.avatar_url,
        status: safeUser.status || 'active',
        createdAt: safeUser.created_at,
      },
    });
  } catch (error: any) {
    console.error('[Auth Login Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan server saat login: ' + error.message,
    });
  }
});

// POST /api/auth/quick-switch - Strictly Admin-only session impersonation for administrative support
authRouter.post('/quick-switch', (req: Request, res: Response) => {
  try {
    const currentUser: SafeUser | undefined = (req as any).user;
    if (!currentUser || currentUser.status === 'inactive') {
      return res.status(401).json({
        success: false,
        message: 'Tidak terotentikasi. Silakan masuk terlebih dahulu.',
      });
    }

    if (!isAdminRole(currentUser.role)) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak. Peralihan akun langsung hanya diizinkan untuk Administrator Sistem.',
      });
    }

    const { userId } = req.body || {};
    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID diperlukan' });
    }

    const userRow = dbService.getUserById(String(userId));
    if (!userRow) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
    }

    if (userRow.status === 'inactive') {
      return res.status(403).json({
        success: false,
        message: 'Akun ini sedang dinonaktifkan oleh Administrator.',
      });
    }

    const token = dbService.createSession(userRow.id);

    return res.json({
      success: true,
      token,
      user: {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        role: userRow.role,
        roleTitle: userRow.role_title,
        phone: userRow.phone,
        rtNumber: userRow.rt_number,
        avatarUrl: userRow.avatar_url,
        status: userRow.status || 'active',
        createdAt: userRow.created_at,
      },
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/auth/profile - Logged-in user updates their own profile (never role/status)
authRouter.put('/profile', async (req: Request, res: Response) => {
  try {
    const currentUser = (req as any).user;
    if (!currentUser) {
      return res.status(401).json({ success: false, message: 'Tidak terotentikasi' });
    }

    const { name, phone, rtNumber, avatarUrl } = req.body || {};
    const cleanName = String(name || '').trim();
    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ success: false, message: 'Nama lengkap minimal 2 karakter.' });
    }

    const nextRt = rtNumber !== undefined ? normalizeRtCode(String(rtNumber)) : currentUser.rtNumber;

    const updated = dbService.updateUserProfile(currentUser.id, {
      name: cleanName,
      phone: phone !== undefined ? String(phone).trim() : currentUser.phone,
      rtNumber: nextRt,
      avatarUrl: avatarUrl !== undefined ? avatarUrl : currentUser.avatarUrl,
    });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
    }

    await supabaseMirror.syncProfile(updated);
    realtimeBroker.broadcastUserChange('UPDATE', updated);

    return res.json({
      success: true,
      message: 'Profil Anda berhasil diperbarui!',
      user: updated,
    });
  } catch (error: any) {
    console.error('[Auth Update Profile Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/auth/change-password - Logged-in user updates password securely
authRouter.put('/change-password', async (req: Request, res: Response) => {
  try {
    const currentUser = (req as any).user;
    if (!currentUser) {
      return res.status(401).json({ success: false, message: 'Tidak terotentikasi' });
    }

    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi saat ini dan kata sandi baru wajib diisi.',
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi baru minimal 6 karakter.',
      });
    }

    const userRow = dbService.getUserById(currentUser.id);
    if (!userRow) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
    }

    const isMatch = bcrypt.compareSync(String(currentPassword), userRow.password_hash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi saat ini tidak sesuai. Silakan periksa kembali.',
      });
    }

    const sbPwd = await supabaseMirror.updateAuthUser(currentUser.id, { password: String(newPassword) });
    if (!sbPwd.ok) {
      return res.status(502).json({
        success: false,
        message: 'Gagal menyinkronkan perubahan kata sandi ke Supabase Auth: ' + sbPwd.error,
      });
    }

    const newHash = bcrypt.hashSync(String(newPassword), 8);
    dbService.updateUserPassword(currentUser.id, newHash);

    return res.json({
      success: true,
      message: 'Kata sandi Anda berhasil diperbarui! Silakan gunakan kata sandi baru untuk login berikutnya.',
    });
  } catch (error: any) {
    console.error('[Auth Change Password Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/auth/logout
authRouter.post('/logout', (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      dbService.deleteSession(token);
    }
    return res.json({ success: true, message: 'Berhasil keluar' });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/auth/me
authRouter.get('/me', (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Tidak terotentikasi' });
    }
    const token = authHeader.substring(7);
    const user = dbService.getUserByToken(token);
    if (!user || user.status === 'inactive') {
      if (user?.status === 'inactive') {
        dbService.deleteSession(token);
      }
      return res.status(401).json({ success: false, message: 'Sesi kedaluwarsa atau akun nonaktif' });
    }
    return res.json({ success: true, user });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/auth/users (Authenticated directory; PII filtered strictly per role & RT)
authRouter.get('/users', (req: Request, res: Response) => {
  try {
    const currentUser = (req as any).user;
    if (!currentUser) {
      return res.status(401).json({ success: false, message: 'Tidak terotentikasi' });
    }
    const users = dbService
      .getAllUsers()
      .map((u) => sanitizeUserForViewer(u, currentUser))
      .filter((u): u is NonNullable<typeof u> => Boolean(u));
    return res.json({ success: true, data: users });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default authRouter;
