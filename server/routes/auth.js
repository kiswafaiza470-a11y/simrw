import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { dbService } from '../db';
import { realtimeBroker, sanitizeUserForViewer } from '../realtime';
import { isAdminRole, normalizeRtCode } from '../rbac';
import { supabaseMirror } from '../services/supabaseMirror';
const authRouter = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function looksLikeJwt(token) {
    return token.split('.').length === 3;
}
// Middleware to extract authenticated active user from Bearer token (Supabase JWT primary, SQLite local fallback)
export async function authMiddleware(req, _res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7).trim();
            if (token) {
                if (supabaseMirror.isEnabled() && looksLikeJwt(token)) {
                    const verified = await supabaseMirror.verifyAccessToken(token);
                    if (verified.ok && verified.authUser?.id) {
                        const profile = await supabaseMirror.ensureProfileForAuthUser(verified.authUser);
                        if (profile && profile.status !== 'inactive') {
                            req.user = profile;
                            req.token = token;
                            req.authProvider = 'supabase';
                            if (dbService.isPersistentLocalSqlite()) {
                                try {
                                    dbService.upsertMirroredUser(profile);
                                }
                                catch { }
                            }
                        }
                    }
                }
                else if (dbService.isPersistentLocalSqlite() || !supabaseMirror.isEnabled()) {
                    const user = dbService.getUserByToken(token);
                    if (user) {
                        if (user.status === 'inactive') {
                            dbService.deleteSession(token);
                        }
                        else {
                            req.user = user;
                            req.token = token;
                            req.authProvider = 'local';
                        }
                    }
                }
            }
        }
    }
    catch (err) {
        console.warn('[authMiddleware Error]:', err);
    }
    finally {
        next();
    }
}
// POST /api/auth/register
authRouter.post('/register', async (req, res) => {
    try {
        if (supabaseMirror.isServerlessRuntime() && !supabaseMirror.isEnabled()) {
            const missingEnvVars = supabaseMirror.getMissingConfigVars();
            return res.status(503).json({
                success: false,
                code: 'SUPABASE_NOT_CONFIGURED',
                missingEnvVars,
                message: `Server Vercel belum terhubung ke Supabase (${missingEnvVars.join(', ')} belum diatur di Environment Variables Vercel).`,
            });
        }
        if (supabaseMirror.isEnabled()) {
            const allowed = await supabaseMirror.getPublicRegistrationAllowed();
            if (!allowed) {
                return res.status(403).json({
                    success: false,
                    message: 'Pendaftaran mandiri sedang ditutup oleh Administrator Sistem.',
                });
            }
        }
        else {
            const settings = dbService.getSystemSettings();
            if (settings && settings.allowPublicRegistration === false) {
                return res.status(403).json({
                    success: false,
                    message: 'Pendaftaran mandiri sedang ditutup oleh Administrator Sistem.',
                });
            }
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
        // SECURITY: Public self-registration MUST ALWAYS create a regular 'warga' account.
        // Client-supplied role or roleTitle is strictly ignored.
        const assignedRole = 'warga';
        const assignedRoleTitle = 'Warga Terdaftar';
        const resolvedRt = /^RT (?:0[1-9]|1[0-7])$/.test(cleanRt) ? cleanRt : 'RT 01';
        let newUser;
        let token;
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
            if (!sbResult.ok || !sbResult.authUserId || !sbResult.profile) {
                if (sbResult.duplicateEmail) {
                    return res.status(409).json({
                        success: false,
                        message: 'Alamat email ini sudah terdaftar. Silakan gunakan email lain atau masuk.',
                    });
                }
                return res.status(sbResult.status && sbResult.status >= 400 ? sbResult.status : 502).json({
                    success: false,
                    message: sbResult.error || 'Pendaftaran gagal disimpan ke Supabase Auth & Profil.',
                });
            }
            // Sign in immediately to issue a valid stateless Supabase JWT session token
            const signInRes = await supabaseMirror.signInWithPassword(cleanEmail, rawPassword);
            if (!signInRes.ok || !signInRes.accessToken) {
                await supabaseMirror.deleteProfileById(sbResult.authUserId);
                await supabaseMirror.deleteAuthUser(sbResult.authUserId);
                return res.status(502).json({
                    success: false,
                    message: signInRes.error ||
                        'Akun dibuat tetapi gagal memulai sesi login di Supabase Auth. Pendaftaran dibatalkan agar tidak meninggalkan akun setengah jadi.',
                });
            }
            newUser = sbResult.profile;
            token = signInRes.accessToken;
            // Mirror cleanly to local SQLite only if local SQLite is active (never required on Vercel)
            if (dbService.isPersistentLocalSqlite()) {
                try {
                    dbService.upsertMirroredUser(newUser, rawPassword);
                }
                catch (mirrorErr) {
                    console.warn('[Auth Register] Local SQLite mirror skipped:', mirrorErr);
                }
            }
        }
        else {
            // Local SQLite-only mode (non-Vercel development)
            const existing = dbService.getUserByEmail(cleanEmail);
            if (existing) {
                return res.status(409).json({
                    success: false,
                    message: 'Alamat email ini sudah terdaftar. Silakan gunakan email lain atau masuk.',
                });
            }
            newUser = dbService.createUser({
                name: cleanName,
                email: cleanEmail,
                password: rawPassword,
                role: assignedRole,
                roleTitle: assignedRoleTitle,
                phone: cleanPhone,
                rtNumber: resolvedRt,
                avatarUrl,
            });
            token = dbService.createSession(newUser.id);
        }
        try {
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
        }
        catch (notifyErr) {
            console.warn('[Auth Register] Notification/broadcast warning:', notifyErr);
        }
        return res.status(201).json({
            success: true,
            message: supabaseMirror.isEnabled()
                ? 'Pendaftaran akun warga berhasil! Data tersimpan permanen di Supabase.'
                : 'Pendaftaran akun warga berhasil! Data tersimpan permanen di database.',
            token,
            user: newUser,
        });
    }
    catch (error) {
        console.error('[Auth Register Error]:', error);
        return res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan sistem saat pendaftaran: ' + (error?.message || 'Unknown error'),
        });
    }
});
// POST /api/auth/login
authRouter.post('/login', async (req, res) => {
    try {
        if (supabaseMirror.isServerlessRuntime() && !supabaseMirror.isEnabled()) {
            const missingEnvVars = supabaseMirror.getMissingConfigVars();
            return res.status(503).json({
                success: false,
                code: 'SUPABASE_NOT_CONFIGURED',
                missingEnvVars,
                message: `Server Vercel belum terhubung ke Supabase (${missingEnvVars.join(', ')} belum diatur di Environment Variables Vercel).`,
            });
        }
        const { email, password } = req.body || {};
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email dan kata sandi wajib diisi.',
            });
        }
        const cleanEmail = String(email).trim().toLowerCase();
        const rawPassword = String(password);
        if (supabaseMirror.isEnabled()) {
            const signInRes = await supabaseMirror.signInWithPassword(cleanEmail, rawPassword);
            if (!signInRes.ok || !signInRes.accessToken || !signInRes.authUser) {
                if (signInRes.networkError) {
                    return res.status(502).json({
                        success: false,
                        message: signInRes.error || 'Gagal menghubungi layanan autentikasi Supabase.',
                    });
                }
                if (signInRes.emailNotConfirmed) {
                    return res.status(403).json({
                        success: false,
                        message: 'Email akun Anda belum dikonfirmasi. Hubungi administrator RW untuk aktivasi.',
                    });
                }
                return res.status(401).json({
                    success: false,
                    message: 'Email atau kata sandi tidak sesuai.',
                });
            }
            const profile = await supabaseMirror.ensureProfileForAuthUser(signInRes.authUser);
            if (!profile) {
                return res.status(500).json({
                    success: false,
                    message: 'Profil akun tidak ditemukan pada database public.profiles.',
                });
            }
            if (profile.status === 'inactive') {
                return res.status(403).json({
                    success: false,
                    message: 'Akun Anda dinonaktifkan oleh Administrator. Silakan hubungi pengurus RW.',
                });
            }
            if (dbService.isPersistentLocalSqlite()) {
                try {
                    dbService.upsertMirroredUser(profile, rawPassword);
                }
                catch { }
            }
            try {
                const loginLog = dbService.addActivityLog({
                    actorId: profile.id,
                    actorName: profile.name,
                    actorRole: profile.role,
                    action: 'LOGIN',
                    module: 'auth',
                    description: `Pengguna masuk ke sistem (${profile.roleTitle}).`,
                });
                realtimeBroker.broadcastActivityLog(loginLog);
            }
            catch { }
            return res.json({
                success: true,
                message: `Selamat datang kembali, ${profile.name}!`,
                token: signInRes.accessToken,
                user: profile,
            });
        }
        // Local SQLite mode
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
        const isMatch = bcrypt.compareSync(rawPassword, userRow.password_hash);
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
    }
    catch (error) {
        console.error('[Auth Login Error]:', error);
        return res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan server saat login: ' + (error?.message || 'Unknown error'),
        });
    }
});
// POST /api/auth/quick-switch - Strictly Admin-only session impersonation for local administrative support
authRouter.post('/quick-switch', async (req, res) => {
    try {
        const currentUser = req.user;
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
        if (supabaseMirror.isEnabled() && supabaseMirror.isServerlessRuntime()) {
            return res.status(400).json({
                success: false,
                message: 'Peralihan akun cepat dinonaktifkan pada mode Supabase serverless; silakan login menggunakan email & sandi akun target.',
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
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
});
// PUT /api/auth/profile - Logged-in user updates their own profile (never role/status)
authRouter.put('/profile', async (req, res) => {
    try {
        const currentUser = req.user;
        if (!currentUser) {
            return res.status(401).json({ success: false, message: 'Tidak terotentikasi' });
        }
        const { name, phone, rtNumber, avatarUrl } = req.body || {};
        const cleanName = String(name || '').trim();
        if (!cleanName || cleanName.length < 2) {
            return res.status(400).json({ success: false, message: 'Nama lengkap minimal 2 karakter.' });
        }
        const nextRt = rtNumber !== undefined ? normalizeRtCode(String(rtNumber)) : currentUser.rtNumber;
        const nextPhone = phone !== undefined ? String(phone).trim() : currentUser.phone;
        const nextAvatar = avatarUrl !== undefined ? avatarUrl : currentUser.avatarUrl;
        if (supabaseMirror.isEnabled()) {
            const updatedUser = {
                ...currentUser,
                name: cleanName,
                phone: nextPhone,
                rtNumber: nextRt,
                avatarUrl: nextAvatar,
                updatedAt: new Date().toISOString(),
            };
            const sbSync = await supabaseMirror.syncProfile(updatedUser);
            if (!sbSync.mirrored) {
                return res.status(502).json({
                    success: false,
                    message: sbSync.error || 'Gagal menyimpan pembaruan profil ke Supabase.',
                });
            }
            await supabaseMirror.updateAuthUser(currentUser.id, { name: cleanName });
            if (dbService.isPersistentLocalSqlite()) {
                try {
                    dbService.upsertMirroredUser(updatedUser);
                }
                catch { }
            }
            realtimeBroker.broadcastUserChange('UPDATE', updatedUser);
            return res.json({
                success: true,
                message: 'Profil Anda berhasil diperbarui!',
                user: updatedUser,
            });
        }
        const updated = dbService.updateUserProfile(currentUser.id, {
            name: cleanName,
            phone: nextPhone,
            rtNumber: nextRt,
            avatarUrl: nextAvatar,
        });
        if (!updated) {
            return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
        }
        realtimeBroker.broadcastUserChange('UPDATE', updated);
        return res.json({
            success: true,
            message: 'Profil Anda berhasil diperbarui!',
            user: updated,
        });
    }
    catch (error) {
        console.error('[Auth Update Profile Error]:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
});
// PUT /api/auth/change-password - Logged-in user updates password securely
authRouter.put('/change-password', async (req, res) => {
    try {
        const currentUser = req.user;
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
        if (supabaseMirror.isEnabled()) {
            const verifyCurrent = await supabaseMirror.signInWithPassword(currentUser.email, String(currentPassword));
            if (!verifyCurrent.ok) {
                return res.status(verifyCurrent.networkError ? 502 : 400).json({
                    success: false,
                    message: verifyCurrent.networkError
                        ? verifyCurrent.error || 'Gagal memverifikasi kata sandi saat ini.'
                        : 'Kata sandi saat ini tidak sesuai. Silakan periksa kembali.',
                });
            }
            const sbPwd = await supabaseMirror.updateAuthUser(currentUser.id, { password: String(newPassword) });
            if (!sbPwd.ok) {
                return res.status(502).json({
                    success: false,
                    message: 'Gagal menyinkronkan perubahan kata sandi ke Supabase Auth: ' + sbPwd.error,
                });
            }
            if (dbService.isPersistentLocalSqlite()) {
                try {
                    const newHash = bcrypt.hashSync(String(newPassword), 8);
                    dbService.updateUserPassword(currentUser.id, newHash);
                }
                catch { }
            }
            return res.json({
                success: true,
                message: 'Kata sandi Anda berhasil diperbarui! Silakan gunakan kata sandi baru untuk login berikutnya.',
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
        const newHash = bcrypt.hashSync(String(newPassword), 8);
        dbService.updateUserPassword(currentUser.id, newHash);
        return res.json({
            success: true,
            message: 'Kata sandi Anda berhasil diperbarui! Silakan gunakan kata sandi baru untuk login berikutnya.',
        });
    }
    catch (error) {
        console.error('[Auth Change Password Error]:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
});
// POST /api/auth/logout
authRouter.post('/logout', (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7).trim();
            if (token && !looksLikeJwt(token)) {
                dbService.deleteSession(token);
            }
        }
        return res.json({ success: true, message: 'Berhasil keluar' });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
});
// GET /api/auth/me
authRouter.get('/me', (req, res) => {
    try {
        const user = req.user;
        if (!user || user.status === 'inactive') {
            return res.status(401).json({ success: false, message: 'Sesi kedaluwarsa atau akun nonaktif' });
        }
        return res.json({ success: true, user });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
});
// GET /api/auth/users (Authenticated directory; PII filtered strictly per role & RT)
authRouter.get('/users', async (req, res) => {
    try {
        const currentUser = req.user;
        if (!currentUser) {
            return res.status(401).json({ success: false, message: 'Tidak terotentikasi' });
        }
        const allUsers = supabaseMirror.isEnabled()
            ? await supabaseMirror.getAllProfiles()
            : dbService.getAllUsers();
        const users = allUsers
            .map((u) => sanitizeUserForViewer(u, currentUser))
            .filter((u) => Boolean(u));
        return res.json({ success: true, data: users });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
});
export default authRouter;
