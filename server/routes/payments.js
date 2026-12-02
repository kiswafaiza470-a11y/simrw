import { Router } from 'express';
import { dbService } from '../db';
import { realtimeBroker } from '../realtime';
import { canKetuaRtAccessRt, filterRecordsForViewer, isKetuaRtRole, isStaffRole, normalizeRtCode } from '../rbac';
import { resolveRoleGroup } from '../../src/types';
import { createGatewayTransaction, GatewayApiError, GatewayConfigError, getGatewayStatus, } from '../services/paymentGateway';
import { supabaseMirror } from '../services/supabaseMirror';
export const webhooksRouter = Router();
export const paymentsRouter = Router();
function requireAuth(req, res) {
    const user = req.user;
    if (!user || user.status === 'inactive') {
        res.status(401).json({
            success: false,
            message: 'Tidak terotentikasi. Silakan masuk terlebih dahulu.',
        });
        return null;
    }
    return user;
}
function getBaseUrl(req) {
    const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (envUrl)
        return envUrl;
    const proto = req.headers['x-forwarded-proto']
        ? String(req.headers['x-forwarded-proto']).split(',')[0].trim()
        : req.protocol || 'http';
    const host = req.get('host') || 'localhost:3000';
    return `${proto}://${host}`;
}
function resolveCitizenNoKK(user, keluargaList, wargaList) {
    const kkByOwner = keluargaList.find((k) => k?.ownerUserId === user.id);
    if (kkByOwner?.noKK)
        return kkByOwner.noKK;
    const kkByName = keluargaList.find((k) => String(k?.kepalaKeluarga || '').trim().toLowerCase() === user.name.trim().toLowerCase() &&
        (!user.rtNumber || k?.rt === user.rtNumber));
    if (kkByName?.noKK)
        return kkByName.noKK;
    const wargaMatch = wargaList.find((w) => w?.ownerUserId === user.id ||
        String(w?.namaLengkap || '').trim().toLowerCase() === user.name.trim().toLowerCase());
    return wargaMatch?.noKK || undefined;
}
function notifyPaymentStatusTransition(bill, tx, sourceLabel) {
    if (!bill || !tx)
        return;
    if (bill.status === 'Lunas') {
        const notif = dbService.addNotification({
            judul: 'Pembayaran Iuran Berhasil',
            pesan: `${bill.judulTagihan} (${bill.namaWarga}) sebesar Rp ${Number(bill.nominal || 0).toLocaleString('id-ID')} telah Lunas via ${tx.paymentMethod} (${tx.paymentChannel.toUpperCase()}).`,
            kategori: 'Umum',
            tingkat: 'success',
            linkTab: 'riwayat-pembayaran',
            targetRoles: ['admin', 'pengurus_rw'],
            targetUserId: bill.userId,
            actorId: sourceLabel,
            eventKey: `pay-lunas-${tx.id}`,
        });
        realtimeBroker.broadcastNotification(notif);
        const log = dbService.addActivityLog({
            actorId: sourceLabel,
            actorName: sourceLabel.startsWith('sim-') ? 'Simulasi Pembayaran Digital' : 'Sistem Pembayaran SIM-RW',
            actorRole: 'system',
            action: 'PAYMENT_SETTLED',
            module: 'pembayaran_iuran',
            description: `Transaksi ${tx.transactionCode} Lunas (${bill.namaWarga} - Rp ${Number(bill.nominal).toLocaleString('id-ID')}). Kwitansi: ${bill.receiptNumber}.`,
            targetId: bill.id,
        });
        realtimeBroker.broadcastActivityLog(log);
    }
    else if (bill.status === 'Kedaluwarsa' || bill.status === 'Gagal') {
        const notif = dbService.addNotification({
            judul: `Pembayaran ${bill.status}`,
            pesan: `Transaksi ${tx.transactionCode} untuk ${bill.judulTagihan} berstatus ${bill.status}. Anda dapat membuat pembayaran baru.`,
            kategori: 'Umum',
            tingkat: 'warning',
            linkTab: 'pembayaran',
            targetRoles: ['admin', 'pengurus_rw'],
            targetUserId: bill.userId,
            actorId: sourceLabel,
            eventKey: `pay-${bill.status}-${tx.id}-${Date.now()}`,
        });
        realtimeBroker.broadcastNotification(notif);
    }
}
// ============================================================================
// LEGACY WEBHOOK ROUTES (DISABLED — SYSTEM USES STANDALONE QRIS SIMULASI MANDIRI)
// Preserves all historical transactions while removing external Midtrans/Gateway dependency.
// ============================================================================
webhooksRouter.post('/midtrans', (_req, res) => {
    return res.status(410).json({
        success: false,
        message: 'Integrasi Midtrans telah dinonaktifkan. Sistem pembayaran menggunakan QRIS Simulasi Mandiri.',
    });
});
webhooksRouter.post('/xendit', (_req, res) => {
    return res.status(410).json({
        success: false,
        message: 'Integrasi webhook eksternal telah dinonaktifkan. Sistem pembayaran menggunakan Simulasi Mandiri.',
    });
});
// ============================================================================
// AUTHENTICATED DIGITAL PAYMENT ENDPOINTS
// ============================================================================
paymentsRouter.get('/gateway-status', (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    return res.json({
        success: true,
        data: getGatewayStatus(getBaseUrl(req)),
    });
});
paymentsRouter.get('/methods', (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    return res.json({
        success: true,
        data: dbService.getPaymentMethods(),
    });
});
paymentsRouter.get('/transactions', (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    const allTx = dbService.getPaymentTransactions();
    const visible = filterRecordsForViewer(currentUser, 'payment_transactions', allTx);
    return res.json({
        success: true,
        data: visible,
    });
});
paymentsRouter.get('/history', (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    const rawHistory = isStaffRole(currentUser.role)
        ? dbService.getRiwayatPembayaran()
        : dbService.getRiwayatPembayaran(currentUser.id);
    const history = isStaffRole(currentUser.role)
        ? filterRecordsForViewer(currentUser, 'riwayat_pembayaran', rawHistory)
        : rawHistory;
    return res.json({
        success: true,
        data: history,
    });
});
// Pengurus RW / Admin: Create Targeted or Batch Digital Bills
paymentsRouter.post('/bills/create-batch', (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    if (!isStaffRole(currentUser.role)) {
        return res.status(403).json({
            success: false,
            message: 'Akses ditolak. Hanya Pengurus RW atau Administrator yang dapat menerbitkan tagihan iuran.',
        });
    }
    try {
        const { judulTagihan, kategori, periode, nominal, tanggalJatuhTempo, catatanPembayaran, targetMode, userIds, rtTarget, } = req.body || {};
        const cleanTitle = String(judulTagihan || '').trim();
        const cleanPeriode = String(periode || '').trim();
        const cleanKategori = String(kategori || 'Iuran Kas RW').trim();
        const cleanDueDate = String(tanggalJatuhTempo || '').trim();
        const cleanNominal = Math.round(Number(nominal));
        if (!cleanTitle || !cleanPeriode || !cleanDueDate) {
            return res.status(400).json({
                success: false,
                message: 'Nama tagihan, periode pembayaran, dan tanggal jatuh tempo wajib diisi.',
            });
        }
        if (!Number.isFinite(cleanNominal) || cleanNominal < 1000) {
            return res.status(400).json({
                success: false,
                message: 'Nominal iuran harus berupa angka minimal Rp 1.000.',
            });
        }
        const allUsers = dbService.getAllUsers();
        const activeWargaUsers = allUsers.filter((u) => resolveRoleGroup(u.role) === 'warga' && u.status !== 'inactive');
        let targets = [];
        const isKetuaRt = isKetuaRtRole(currentUser.role);
        const ketuaRtNorm = isKetuaRt ? normalizeRtCode(currentUser.rtNumber) : '';
        const hasScopedRt = Boolean(isKetuaRt && ketuaRtNorm && ketuaRtNorm !== 'SEMUA RT');
        if (targetMode === 'all_warga') {
            if (hasScopedRt) {
                return res.status(403).json({
                    success: false,
                    message: `Akses ditolak. Ketua ${currentUser.rtNumber} hanya dapat menerbitkan tagihan untuk warga di wilayah ${currentUser.rtNumber}.`,
                });
            }
            targets = activeWargaUsers;
        }
        else if (targetMode === 'rt') {
            const targetRtNorm = normalizeRtCode(rtTarget);
            if (hasScopedRt && (!targetRtNorm || targetRtNorm === 'SEMUA RT' || targetRtNorm !== ketuaRtNorm)) {
                return res.status(403).json({
                    success: false,
                    message: `Akses ditolak. Ketua ${currentUser.rtNumber} hanya dapat menerbitkan tagihan untuk ${currentUser.rtNumber}.`,
                });
            }
            if (!targetRtNorm || targetRtNorm === 'SEMUA RT') {
                targets = activeWargaUsers;
            }
            else {
                targets = activeWargaUsers.filter((u) => normalizeRtCode(u.rtNumber) === targetRtNorm);
            }
        }
        else {
            const requestedIds = Array.isArray(userIds) ? userIds.map(String) : [];
            const matched = activeWargaUsers.filter((u) => requestedIds.includes(u.id));
            if (hasScopedRt) {
                const outOfScope = matched.some((u) => normalizeRtCode(u.rtNumber) !== ketuaRtNorm);
                if (outOfScope) {
                    return res.status(403).json({
                        success: false,
                        message: `Akses ditolak. Ketua ${currentUser.rtNumber} hanya dapat memilih warga di wilayah ${currentUser.rtNumber}.`,
                    });
                }
            }
            targets = matched;
        }
        if (targets.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Tidak ada akun warga aktif yang cocok dengan target tagihan yang dipilih.',
            });
        }
        const keluargaList = dbService.getAll('keluarga');
        const wargaList = dbService.getAll('warga');
        const billGroupId = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const now = new Date().toISOString();
        const createdByLabel = `${currentUser.name} (${currentUser.roleTitle})`;
        const iuranMaster = dbService.saveIuranMaster({
            id: billGroupId,
            namaIuran: cleanTitle,
            kategori: cleanKategori,
            nominal: cleanNominal,
            periode: cleanPeriode,
            tanggalJatuhTempo: cleanDueDate,
            targetMode: targetMode || 'all_warga',
            rtTarget: targetMode === 'rt' ? rtTarget : undefined,
            totalTagihan: targets.length,
            createdByUserId: currentUser.id,
            createdByName: currentUser.name,
            createdAt: now,
        });
        void supabaseMirror.syncIuranMaster(iuranMaster);
        const createdBills = [];
        for (const target of targets) {
            const billId = `byr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            const noKK = resolveCitizenNoKK(target, keluargaList, wargaList);
            const displayTitle = cleanTitle.toLowerCase().includes(cleanPeriode.toLowerCase())
                ? cleanTitle
                : `${cleanTitle} - ${cleanPeriode}`;
            const record = {
                id: billId,
                billGroupId,
                judulTagihan: displayTitle,
                kategori: cleanKategori,
                periode: cleanPeriode,
                nominal: cleanNominal,
                userId: target.id,
                namaWarga: target.name,
                noKK,
                rt: target.rtNumber || 'RT 01',
                status: 'Belum Dibayar',
                catatanPembayaran: catatanPembayaran ? String(catatanPembayaran).trim() : undefined,
                tanggalJatuhTempo: cleanDueDate,
                createdByUserId: currentUser.id,
                createdByName: currentUser.name,
                createdAt: now,
                updatedAt: now,
            };
            const saved = dbService.insertItem('pembayaran_iuran', record, createdByLabel);
            createdBills.push(saved);
            void supabaseMirror.syncTagihanWarga(saved);
            realtimeBroker.broadcastDbChange({
                table: 'pembayaran_iuran',
                action: 'INSERT',
                record: saved,
                actorId: currentUser.id,
                ownerUserId: saved.userId,
            });
            const notif = dbService.addNotification({
                judul: 'Tagihan Iuran Baru Diterbitkan',
                pesan: `${saved.judulTagihan} sebesar Rp ${cleanNominal.toLocaleString('id-ID')} jatuh tempo ${cleanDueDate}. Silakan lakukan pembayaran simulasi melalui portal warga.`,
                kategori: 'Umum',
                tingkat: 'info',
                linkTab: 'pembayaran',
                targetRoles: ['admin', 'pengurus_rw'],
                targetUserId: target.id,
                actorId: currentUser.id,
                eventKey: `bill-new-${saved.id}`,
            });
            realtimeBroker.broadcastNotification(notif);
        }
        const actLog = dbService.addActivityLog({
            actorId: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'CREATE_BATCH_BILLS',
            module: 'pembayaran_iuran',
            description: `Menerbitkan ${createdBills.length} tagihan "${cleanTitle} (${cleanPeriode})" sebesar Rp ${cleanNominal.toLocaleString('id-ID')}.`,
            targetId: billGroupId,
        });
        realtimeBroker.broadcastActivityLog(actLog);
        return res.status(201).json({
            success: true,
            message: `${createdBills.length} tagihan iuran digital berhasil diterbitkan.`,
            data: createdBills,
        });
    }
    catch (err) {
        console.error('[API Create Batch Bills Error]:', err);
        return res.status(500).json({ success: false, message: err.message });
    }
});
// Pengurus RW / Admin: Edit Unpaid Bill Details (cannot override status to Lunas)
paymentsRouter.put('/bills/:id', (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    if (!isStaffRole(currentUser.role)) {
        return res.status(403).json({
            success: false,
            message: 'Akses ditolak. Hanya Pengurus RW atau Administrator yang dapat mengedit tagihan.',
        });
    }
    try {
        const existing = dbService.getById('pembayaran_iuran', req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Tagihan tidak ditemukan.' });
        }
        if (isKetuaRtRole(currentUser.role) && !canKetuaRtAccessRt(currentUser, existing.rt)) {
            return res.status(403).json({
                success: false,
                message: `Akses ditolak. Ketua ${currentUser.rtNumber} tidak dapat mengubah tagihan milik ${existing.rt}.`,
            });
        }
        if (existing.status === 'Lunas' || existing.status === 'Sedang Diproses' || existing.status === 'Dibatalkan') {
            return res.status(400).json({
                success: false,
                message: `Tagihan berstatus "${existing.status}" tidak dapat diubah.`,
            });
        }
        if (req.body?.status === 'Lunas') {
            return res.status(403).json({
                success: false,
                message: 'Status Lunas hanya ditetapkan secara otomatis setelah verifikasi Payment Gateway.',
            });
        }
        const patch = { updatedAt: new Date().toISOString() };
        if (req.body?.judulTagihan !== undefined)
            patch.judulTagihan = String(req.body.judulTagihan).trim();
        if (req.body?.kategori !== undefined)
            patch.kategori = String(req.body.kategori).trim();
        if (req.body?.periode !== undefined)
            patch.periode = String(req.body.periode).trim();
        if (req.body?.tanggalJatuhTempo !== undefined)
            patch.tanggalJatuhTempo = String(req.body.tanggalJatuhTempo).trim();
        if (req.body?.catatanPembayaran !== undefined)
            patch.catatanPembayaran = String(req.body.catatanPembayaran).trim();
        if (req.body?.nominal !== undefined) {
            if (existing.status === 'Menunggu Pembayaran') {
                return res.status(400).json({
                    success: false,
                    message: 'Nominal tagihan yang sudah memiliki transaksi gateway aktif tidak dapat diubah.',
                });
            }
            const nextNominal = Math.round(Number(req.body.nominal));
            if (!Number.isFinite(nextNominal) || nextNominal < 1000) {
                return res.status(400).json({ success: false, message: 'Nominal minimal Rp 1.000.' });
            }
            patch.nominal = nextNominal;
        }
        const updated = dbService.updateItem('pembayaran_iuran', existing.id, patch);
        void supabaseMirror.syncTagihanWarga(updated);
        realtimeBroker.broadcastDbChange({
            table: 'pembayaran_iuran',
            action: 'UPDATE',
            record: updated,
            actorId: currentUser.id,
            ownerUserId: updated.userId,
        });
        const actLog = dbService.addActivityLog({
            actorId: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'UPDATE_BILL',
            module: 'pembayaran_iuran',
            description: `Memperbarui rincian tagihan ${updated.judulTagihan} (${updated.namaWarga}).`,
            targetId: updated.id,
        });
        realtimeBroker.broadcastActivityLog(actLog);
        return res.json({ success: true, data: updated, message: 'Tagihan berhasil diperbarui.' });
    }
    catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});
// Pengurus RW / Admin: Cancel Bill
paymentsRouter.post('/bills/:id/cancel', (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    if (!isStaffRole(currentUser.role)) {
        return res.status(403).json({
            success: false,
            message: 'Akses ditolak. Hanya Pengurus RW atau Administrator yang dapat membatalkan tagihan.',
        });
    }
    try {
        const existing = dbService.getById('pembayaran_iuran', req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Tagihan tidak ditemukan.' });
        }
        if (isKetuaRtRole(currentUser.role) && !canKetuaRtAccessRt(currentUser, existing.rt)) {
            return res.status(403).json({
                success: false,
                message: `Akses ditolak. Ketua ${currentUser.rtNumber} tidak dapat membatalkan tagihan milik ${existing.rt}.`,
            });
        }
        if (existing.status === 'Lunas' || existing.status === 'Sedang Diproses') {
            return res.status(400).json({
                success: false,
                message: `Tagihan berstatus "${existing.status}" tidak dapat dibatalkan.`,
            });
        }
        const now = new Date().toISOString();
        const updated = dbService.updateItem('pembayaran_iuran', existing.id, {
            status: 'Dibatalkan',
            cancelledAt: now,
            cancelledBy: currentUser.name,
            cancelReason: String(req.body?.reason || 'Dibatalkan oleh pengurus RW').trim(),
            updatedAt: now,
        });
        void supabaseMirror.syncTagihanWarga(updated);
        realtimeBroker.broadcastDbChange({
            table: 'pembayaran_iuran',
            action: 'UPDATE',
            record: updated,
            actorId: currentUser.id,
            ownerUserId: updated.userId,
        });
        const notif = dbService.addNotification({
            judul: 'Tagihan Iuran Dibatalkan',
            pesan: `Tagihan ${updated.judulTagihan} untuk ${updated.namaWarga} telah dibatalkan oleh ${currentUser.name}.`,
            kategori: 'Umum',
            tingkat: 'info',
            linkTab: 'pembayaran',
            targetRoles: ['admin', 'pengurus_rw'],
            targetUserId: updated.userId,
            actorId: currentUser.id,
            eventKey: `bill-cancel-${updated.id}`,
        });
        realtimeBroker.broadcastNotification(notif);
        const actLog = dbService.addActivityLog({
            actorId: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'CANCEL_BILL',
            module: 'pembayaran_iuran',
            description: `Membatalkan tagihan ${updated.judulTagihan} (${updated.namaWarga}).`,
            targetId: updated.id,
        });
        realtimeBroker.broadcastActivityLog(actLog);
        return res.json({ success: true, data: updated, message: 'Tagihan berhasil dibatalkan.' });
    }
    catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});
// Citizen: Initiate Real Digital Payment Transaction via Gateway (Amount read strictly from DB)
paymentsRouter.post('/create-transaction', async (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    try {
        const { billId, paymentMethod, paymentChannel, preferredProvider } = req.body || {};
        if (!billId || !paymentMethod || !paymentChannel) {
            return res.status(400).json({
                success: false,
                message: 'Pilih tagihan, metode pembayaran, dan channel pembayaran digital.',
            });
        }
        const bill = dbService.getById('pembayaran_iuran', String(billId));
        if (!bill) {
            return res.status(404).json({ success: false, message: 'Tagihan tidak ditemukan.' });
        }
        if (bill.userId !== currentUser.id) {
            return res.status(403).json({
                success: false,
                message: 'Akses ditolak. Anda hanya dapat membayar tagihan milik akun Anda sendiri.',
            });
        }
        if (bill.status === 'Lunas') {
            return res.status(400).json({ success: false, message: 'Tagihan ini sudah berstatus Lunas.' });
        }
        if (bill.status === 'Dibatalkan') {
            return res.status(400).json({ success: false, message: 'Tagihan yang dibatalkan tidak dapat dibayar.' });
        }
        if (bill.status === 'Sedang Diproses') {
            return res.status(400).json({
                success: false,
                message: 'Pembayaran tagihan ini sedang diproses oleh Payment Gateway.',
            });
        }
        const activeMethods = dbService.getPaymentMethods();
        const matchedMethod = activeMethods.find((m) => m.method === paymentMethod &&
            String(m.channel).toLowerCase() === String(paymentChannel).toLowerCase());
        if (!matchedMethod) {
            return res.status(400).json({
                success: false,
                message: 'Metode atau channel pembayaran digital tidak tersedia.',
            });
        }
        // Check if an active, unexpired simulation transaction already exists for this exact bill & channel
        if (bill.activeTransactionId) {
            const existingTx = dbService.getPaymentTransactionById(bill.activeTransactionId);
            if (existingTx &&
                existingTx.gatewayProvider === 'simulasi' &&
                existingTx.status === 'Menunggu Pembayaran' &&
                existingTx.paymentMethod === matchedMethod.method &&
                existingTx.paymentChannel === matchedMethod.channel &&
                (!existingTx.expiresAt || new Date(existingTx.expiresAt).getTime() > Date.now() + 60_000)) {
                return res.json({
                    success: true,
                    reused: true,
                    data: { transaction: existingTx, bill },
                    message: 'Menampilkan instruksi pembayaran simulasi aktif untuk tagihan ini.',
                });
            }
        }
        const transactionCode = `SIMRW-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
        const gwResult = await createGatewayTransaction({
            transactionCode,
            bill,
            user: currentUser,
            method: matchedMethod.method,
            channel: matchedMethod.channel,
            preferredProvider: 'simulasi',
            baseUrl: getBaseUrl(req),
        });
        const now = new Date().toISOString();
        const txRecord = dbService.createPaymentTransaction({
            id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            transactionCode,
            billId: bill.id,
            userId: currentUser.id,
            namaWarga: bill.namaWarga,
            noKK: bill.noKK,
            rt: bill.rt,
            kategori: bill.kategori,
            judulTagihan: bill.judulTagihan,
            periode: bill.periode,
            nominal: Math.round(Number(bill.nominal)),
            paymentMethod: matchedMethod.method,
            paymentChannel: matchedMethod.channel,
            gatewayProvider: gwResult.gatewayProvider,
            gatewayTransactionId: gwResult.gatewayTransactionId,
            gatewayOrderId: gwResult.gatewayOrderId,
            isSimulation: Boolean(gwResult.isSimulation ?? gwResult.gatewayProvider === 'simulasi'),
            simulationNote: gwResult.simulationNote,
            paymentUrl: gwResult.paymentUrl,
            qrString: gwResult.qrString,
            qrImageUrl: gwResult.qrImageUrl,
            vaNumber: gwResult.vaNumber,
            vaBank: gwResult.vaBank,
            billerCode: gwResult.billerCode,
            billKey: gwResult.billKey,
            status: gwResult.status,
            expiresAt: gwResult.expiresAt,
            webhookVerified: false,
            createdAt: now,
            updatedAt: now,
        });
        const updatedBill = dbService.updateItem('pembayaran_iuran', bill.id, {
            status: 'Menunggu Pembayaran',
            metodePembayaran: matchedMethod.method,
            channelPembayaran: matchedMethod.channel,
            referensiBayar: transactionCode,
            gatewayProvider: gwResult.gatewayProvider,
            gatewayTransactionId: gwResult.gatewayTransactionId,
            activeTransactionId: txRecord.id,
            updatedAt: now,
        });
        void supabaseMirror.syncPembayaran(txRecord);
        void supabaseMirror.syncTagihanWarga(updatedBill);
        realtimeBroker.broadcastDbChange({
            table: 'payment_transactions',
            action: 'INSERT',
            record: txRecord,
            actorId: currentUser.id,
            ownerUserId: txRecord.userId,
        });
        realtimeBroker.broadcastDbChange({
            table: 'pembayaran_iuran',
            action: 'UPDATE',
            record: updatedBill,
            actorId: currentUser.id,
            ownerUserId: updatedBill.userId,
        });
        const actLog = dbService.addActivityLog({
            actorId: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'CREATE_PAYMENT_TX',
            module: 'payment_transactions',
            description: `Membuat transaksi simulasi ${transactionCode} (${matchedMethod.method} - ${matchedMethod.channel.toUpperCase()}) sebesar Rp ${Number(bill.nominal).toLocaleString('id-ID')}.`,
            targetId: txRecord.id,
        });
        realtimeBroker.broadcastActivityLog(actLog);
        return res.status(201).json({
            success: true,
            data: {
                transaction: txRecord,
                bill: updatedBill,
            },
            message: 'Instruksi pembayaran simulasi berhasil dibuat.',
        });
    }
    catch (err) {
        if (err instanceof GatewayConfigError) {
            return res.status(503).json({
                success: false,
                code: err.code,
                message: err.message,
                missingEnvVars: err.missingEnvVars,
            });
        }
        if (err instanceof GatewayApiError) {
            return res.status(err.httpStatus).json({
                success: false,
                code: err.code,
                message: err.message,
            });
        }
        console.error('[API Create Payment Transaction Error]:', err);
        return res.status(500).json({ success: false, message: err?.message || 'Gagal membuat transaksi pembayaran.' });
    }
});
// Read current transaction status locally (zero Midtrans API calls; preserves historical records)
paymentsRouter.post('/transactions/:id/sync', async (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    try {
        const tx = dbService.getPaymentTransactionById(req.params.id);
        if (!tx) {
            return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });
        }
        const canStaffView = isStaffRole(currentUser.role) &&
            (!isKetuaRtRole(currentUser.role) || canKetuaRtAccessRt(currentUser, tx.rt));
        if (tx.userId !== currentUser.id && !canStaffView) {
            return res.status(403).json({
                success: false,
                message: 'Akses ditolak. Anda tidak memiliki izin memeriksa transaksi ini.',
            });
        }
        const bill = dbService.getById('pembayaran_iuran', tx.billId);
        if (tx.status === 'Berhasil') {
            return res.json({
                success: true,
                alreadySettled: true,
                data: { transaction: tx, bill },
                message: 'Pembayaran sudah berstatus Berhasil / Lunas.',
            });
        }
        return res.json({
            success: true,
            data: { transaction: tx, bill },
            message: tx.gatewayProvider === 'simulasi'
                ? `Status transaksi simulasi saat ini: ${tx.status}. Klik "Konfirmasi Pembayaran Simulasi" untuk menyelesaikan pembayaran.`
                : 'Transaksi historis tersimpan sebagai arsip. Pilih metode QRIS Simulasi Mandiri untuk melanjutkan pembayaran tagihan aktif.',
        });
    }
    catch (err) {
        console.error('[API Sync Transaction Error]:', err);
        return res.status(500).json({ success: false, message: err?.message || 'Gagal memeriksa status transaksi.' });
    }
});
// Citizen: Confirm Simulation Payment (Validates ownership & prevents double payment atomically)
paymentsRouter.post('/transactions/:id/confirm-simulation', (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    try {
        const outcome = dbService.confirmSimulationPaymentAtomic({
            transactionId: req.params.id,
            actorUserId: currentUser.id,
        });
        if (outcome.status === 'not_found') {
            return res.status(404).json({
                success: false,
                message: 'Transaksi pembayaran simulasi tidak ditemukan.',
            });
        }
        if (outcome.status === 'forbidden') {
            return res.status(403).json({
                success: false,
                message: 'Akses ditolak. Anda hanya dapat mengonfirmasi pembayaran milik tagihan Anda sendiri.',
            });
        }
        if (outcome.status === 'cancelled') {
            return res.status(400).json({
                success: false,
                message: 'Tagihan ini sudah dibatalkan dan tidak dapat dibayar.',
            });
        }
        if (outcome.status === 'already_paid') {
            return res.status(409).json({
                success: false,
                code: 'ALREADY_PAID',
                message: 'Tagihan ini sudah berstatus Lunas. Pembayaran ganda dicegah oleh sistem.',
                data: { transaction: outcome.transaction, bill: outcome.bill },
            });
        }
        const { transaction, bill, historyRecord } = outcome;
        void supabaseMirror.syncPembayaran(transaction);
        void supabaseMirror.syncTagihanWarga(bill);
        if (historyRecord) {
            void supabaseMirror.syncRiwayatPembayaran(historyRecord);
        }
        realtimeBroker.broadcastDbChange({
            table: 'payment_transactions',
            action: 'UPDATE',
            record: transaction,
            actorId: currentUser.id,
            ownerUserId: transaction.userId,
        });
        realtimeBroker.broadcastDbChange({
            table: 'pembayaran_iuran',
            action: 'UPDATE',
            record: bill,
            actorId: currentUser.id,
            ownerUserId: bill.userId,
        });
        if (historyRecord) {
            realtimeBroker.broadcastDbChange({
                table: 'riwayat_pembayaran',
                action: 'INSERT',
                record: historyRecord,
                actorId: currentUser.id,
                ownerUserId: bill.userId,
            });
        }
        notifyPaymentStatusTransition(bill, transaction, `sim-${currentUser.id}`);
        return res.json({
            success: true,
            data: {
                transaction,
                bill,
                history: historyRecord,
            },
            message: 'Pembayaran simulasi berhasil dikonfirmasi! Status tagihan kini Lunas.',
        });
    }
    catch (err) {
        console.error('[API Confirm Simulation Error]:', err);
        return res.status(500).json({
            success: false,
            message: err?.message || 'Gagal mengonfirmasi pembayaran simulasi.',
        });
    }
});
// Digital Payment Receipt Payload (strictly for paid bills & authorized owner/staff/admin)
paymentsRouter.get('/receipt/:billId', (req, res) => {
    const currentUser = requireAuth(req, res);
    if (!currentUser)
        return;
    try {
        const bill = dbService.getById('pembayaran_iuran', req.params.billId);
        if (!bill) {
            return res.status(404).json({ success: false, message: 'Tagihan tidak ditemukan.' });
        }
        const canStaffView = isStaffRole(currentUser.role) &&
            (!isKetuaRtRole(currentUser.role) || canKetuaRtAccessRt(currentUser, bill.rt));
        if (bill.userId !== currentUser.id && !canStaffView) {
            return res.status(403).json({
                success: false,
                message: 'Akses ditolak. Anda tidak memiliki izin mengunduh bukti pembayaran warga lain.',
            });
        }
        if (bill.status !== 'Lunas') {
            return res.status(400).json({
                success: false,
                message: 'Bukti pembayaran resmi hanya tersedia untuk tagihan yang sudah Lunas.',
            });
        }
        const allTx = dbService.getPaymentTransactions();
        const matchedTx = allTx.find((t) => t.id === bill.activeTransactionId && t.status === 'Berhasil') ||
            allTx.find((t) => t.billId === bill.id && t.status === 'Berhasil') ||
            allTx.find((t) => t.billId === bill.id);
        const sys = dbService.getSystemSettings();
        const providerRaw = String(matchedTx?.gatewayProvider || bill.gatewayProvider || 'simulasi').toLowerCase();
        const isSimulation = providerRaw === 'simulasi' || Boolean(matchedTx?.isSimulation);
        const receipt = {
            receiptNumber: bill.receiptNumber ||
                matchedTx?.receiptNumber ||
                `KW-SIM-RW08-${String(bill.id).slice(-6).toUpperCase()}`,
            transactionCode: matchedTx?.transactionCode || bill.referensiBayar || bill.id,
            gatewayTransactionId: matchedTx?.gatewayTransactionId || bill.gatewayTransactionId || bill.referensiBayar || '-',
            gatewayProvider: isSimulation ? 'SIMULASI DIGITAL' : providerRaw.toUpperCase(),
            isSimulation,
            simulationNote: isSimulation
                ? 'PEMBAYARAN SIMULASI — Bukan transaksi uang sungguhan (Proyek Ujian SIM-RW Terpadu)'
                : undefined,
            namaWarga: bill.namaWarga,
            noKK: bill.noKK || matchedTx?.noKK,
            rt: bill.rt,
            jenisIuran: bill.kategori,
            judulTagihan: bill.judulTagihan,
            periode: bill.periode,
            nominal: Math.round(Number(bill.nominal || 0)),
            metodePembayaran: matchedTx?.paymentMethod || bill.metodePembayaran || 'Digital Simulasi',
            channelPembayaran: (matchedTx?.paymentChannel || bill.channelPembayaran || '').toUpperCase() || undefined,
            paidAt: matchedTx?.paidAt || bill.waktuBayar || bill.tanggalBayar || new Date().toISOString(),
            statusLabel: isSimulation ? 'BERHASIL / LUNAS (PEMBAYARAN SIMULASI)' : 'LUNAS (TERVERIFIKASI OTOMATIS)',
            systemIdentity: {
                appName: sys?.appName || 'SIM-RW 08 Terpadu',
                rwCode: sys?.rwCode || '08',
                kelurahan: sys?.kelurahan || 'Kelurahan Sukamaju',
                kecamatan: sys?.kecamatan || 'Kecamatan Cilodong',
                kota: sys?.kota || 'Kota Depok',
            },
        };
        return res.json({ success: true, data: receipt });
    }
    catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});
