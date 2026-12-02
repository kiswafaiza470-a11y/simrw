import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import { INITIAL_USERS, INITIAL_PENGURUS, INITIAL_JUMANTIK, INITIAL_DASAWISMA, INITIAL_KEAMANAN, INITIAL_KEBERSIHAN, INITIAL_ASET, INITIAL_PEMINJAMAN, INITIAL_EVALUASI, INITIAL_NOTIFICATIONS, INITIAL_RT_UNITS, INITIAL_KELUARGA, INITIAL_WARGA, INITIAL_PENGAJUAN_SURAT, INITIAL_PEMBAYARAN_IURAN, INITIAL_PENGADUAN, INITIAL_PENGUMUMAN, INITIAL_KEGIATAN, INITIAL_ACTIVITY_LOGS, INITIAL_SYSTEM_SETTINGS, INITIAL_PAYMENT_METHODS, INITIAL_LAPORAN_CONFIG, } from '../src/data/mockData';
const IS_SERVERLESS = Boolean(process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NETLIFY);
let db = null;
let sqliteErrorReason = null;
if (!IS_SERVERLESS) {
    try {
        const safeRequire = typeof require === 'function'
            ? require
            : createRequire(pathToFileURL(path.join(process.cwd(), 'package.json')).href);
        const sqliteModule = safeRequire('node:sqlite');
        const DatabaseSync = sqliteModule?.DatabaseSync;
        if (!DatabaseSync) {
            throw new Error('DatabaseSync tidak tersedia di runtime Node.js ini');
        }
        const DATA_DIR = path.resolve(process.cwd(), 'data');
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        const DB_FILE = path.join(DATA_DIR, 'simrw.db');
        db = new DatabaseSync(DB_FILE);
        // Enable WAL mode for high-concurrency read/write
        db.exec('PRAGMA journal_mode = WAL;');
        db.exec('PRAGMA foreign_keys = ON;');
    }
    catch (err) {
        sqliteErrorReason = err?.message || 'SQLite unavailable';
        console.warn(`[SIM-RW DB] SQLite lokal dinonaktifkan (${sqliteErrorReason}); beralih ke mode memory-fallback.`);
        db = null;
    }
}
else {
    sqliteErrorReason = 'Serverless read-only runtime detected (Vercel/Lambda)';
}
function createMemoryFallbackStore() {
    const now = new Date().toISOString();
    const defaultPasswordHash = bcrypt.hashSync('admin123', 8);
    const users = INITIAL_USERS.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email.toLowerCase(),
        password_hash: defaultPasswordHash,
        role: u.id === 'user-1' ? 'ketua_rw' : u.role,
        role_title: u.id === 'user-1' ? 'Ketua RW 08' : u.roleTitle,
        phone: u.phone || '',
        rt_number: u.rtNumber || 'RT 01',
        avatar_url: u.avatarUrl || '',
        status: 'active',
        created_at: now,
        updated_at: now,
    }));
    const normalizedBills = INITIAL_PEMBAYARAN_IURAN.map((b) => {
        const clone = { ...b };
        if (clone.status === 'Belum Lunas')
            clone.status = 'Belum Dibayar';
        else if (clone.status === 'Menunggu Konfirmasi')
            clone.status = 'Menunggu Pembayaran';
        else if (clone.status === 'Ditolak')
            clone.status = 'Gagal';
        if (clone.metodePembayaran === 'Tunai ke Bendahara')
            delete clone.metodePembayaran;
        if (clone.status === 'Lunas' && !clone.receiptNumber) {
            clone.receiptNumber = `KW-RW08-${now.slice(0, 7).replace('-', '')}-${String(clone.id || '0000').slice(-4).toUpperCase()}`;
        }
        return clone;
    });
    const initialHistory = [];
    const samplePaid = normalizedBills.find((b) => b.id === 'iur-1' && b.status === 'Lunas');
    if (samplePaid) {
        const paidAt = samplePaid.waktuBayar || '2026-09-10T09:15:00.000Z';
        initialHistory.push({
            id: 'rwy-init-iur-1',
            billId: samplePaid.id,
            transactionId: 'tx-init-iur-1',
            transactionCode: samplePaid.referensiBayar || 'SIMRW-20260910-001',
            receiptNumber: samplePaid.receiptNumber || 'KW-SIM-RW08-202609-001',
            userId: samplePaid.userId,
            namaWarga: samplePaid.namaWarga,
            noKK: samplePaid.noKK,
            rt: samplePaid.rt,
            kategori: samplePaid.kategori,
            judulTagihan: samplePaid.judulTagihan,
            periode: samplePaid.periode,
            nominal: Math.round(Number(samplePaid.nominal || 0)),
            metodePembayaran: samplePaid.metodePembayaran || 'QRIS',
            channelPembayaran: samplePaid.channelPembayaran || 'qris',
            status: 'Berhasil',
            keterangan: 'PEMBAYARAN SIMULASI',
            paidAt,
            createdAt: paidAt,
        });
    }
    return {
        users,
        sessions: new Map(),
        entities: {
            pengurus: INITIAL_PENGURUS.map((x) => ({ ...x })),
            jumantik: INITIAL_JUMANTIK.map((x) => ({ ...x })),
            dasawisma: INITIAL_DASAWISMA.map((x) => ({ ...x })),
            keamanan: INITIAL_KEAMANAN.map((x) => ({ ...x })),
            kebersihan: INITIAL_KEBERSIHAN.map((x) => ({ ...x })),
            aset: INITIAL_ASET.map((x) => ({ ...x })),
            peminjaman: INITIAL_PEMINJAMAN.map((x) => ({ ...x })),
            evaluasi: INITIAL_EVALUASI.map((x) => ({ ...x })),
            rt_units: INITIAL_RT_UNITS.map((x) => ({ ...x })),
            keluarga: INITIAL_KELUARGA.map((x) => ({ ...x })),
            warga: INITIAL_WARGA.map((x) => ({ ...x })),
            pengajuan_surat: INITIAL_PENGAJUAN_SURAT.map((x) => ({ ...x })),
            pembayaran_iuran: normalizedBills,
            pengaduan: INITIAL_PENGADUAN.map((x) => ({ ...x })),
            pengumuman: INITIAL_PENGUMUMAN.map((x) => ({ ...x })),
            kegiatan: INITIAL_KEGIATAN.map((x) => ({ ...x })),
        },
        laporanConfig: { ...INITIAL_LAPORAN_CONFIG },
        notifications: INITIAL_NOTIFICATIONS.map((n) => ({ ...n })),
        systemSettings: { ...INITIAL_SYSTEM_SETTINGS },
        activityLogs: INITIAL_ACTIVITY_LOGS.map((l) => ({ ...l })),
        paymentMethods: INITIAL_PAYMENT_METHODS.filter((pm) => pm.isActive).map((pm) => ({ ...pm })),
        paymentTransactions: [],
        webhookEvents: new Set(),
        iuran: [],
        riwayatPembayaran: initialHistory,
    };
}
const memStore = db ? null : createMemoryFallbackStore();
// Initialize Tables when local SQLite is active
function initSchema() {
    if (!db)
        return;
    db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      role_title TEXT NOT NULL,
      phone TEXT,
      rt_number TEXT NOT NULL,
      avatar_url TEXT,
      status TEXT DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS pengurus (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jumantik (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dasawisma (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS keamanan (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kebersihan (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aset (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS peminjaman (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS evaluasi (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS laporan_config (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rt_units (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS keluarga (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS warga (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pengajuan_surat (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pembayaran_iuran (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pengaduan (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pengumuman (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kegiatan (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_methods (
      id TEXT PRIMARY KEY,
      method TEXT NOT NULL,
      channel TEXT NOT NULL,
      data_json TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      transaction_code TEXT UNIQUE NOT NULL,
      gateway_transaction_id TEXT,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_payment_tx_bill_id ON payment_transactions (bill_id);
    CREATE INDEX IF NOT EXISTS idx_payment_tx_user_id ON payment_transactions (user_id);

    CREATE TABLE IF NOT EXISTS webhook_events (
      event_key TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      transaction_code TEXT NOT NULL,
      status TEXT NOT NULL,
      processed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS iuran (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS riwayat_pembayaran (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL,
      transaction_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      transaction_code TEXT UNIQUE NOT NULL,
      receipt_number TEXT NOT NULL,
      data_json TEXT NOT NULL,
      paid_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_riwayat_bill_id ON riwayat_pembayaran (bill_id);
    CREATE INDEX IF NOT EXISTS idx_riwayat_user_id ON riwayat_pembayaran (user_id);
  `);
    // Safe migrations for existing databases
    try {
        db.exec(`ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'`);
    }
    catch { }
    try {
        db.exec(`ALTER TABLE users ADD COLUMN updated_at TEXT`);
    }
    catch { }
}
// Seed initial database data when local SQLite is active
function seedInitialData() {
    if (!db)
        return;
    const defaultPasswordHash = bcrypt.hashSync('admin123', 8);
    const findUserStmt = db.prepare('SELECT id FROM users WHERE email = ?');
    const insertUserStmt = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, role_title, phone, rt_number, avatar_url, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
    for (const u of INITIAL_USERS) {
        const existing = findUserStmt.get(u.email.toLowerCase());
        if (!existing) {
            insertUserStmt.run(u.id, u.name, u.email.toLowerCase(), defaultPasswordHash, u.role, u.roleTitle, u.phone, u.rtNumber, u.avatarUrl || '', 'active', new Date().toISOString(), new Date().toISOString());
        }
    }
    db.exec(`CREATE TABLE IF NOT EXISTS _migrations (key TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`);
    const migApplied = db.prepare('SELECT key FROM _migrations WHERE key = ?').get('rbac_3tier_v1');
    if (!migApplied) {
        db.prepare(`UPDATE users SET role = 'pengurus_rw', updated_at = ? WHERE id = 'user-1' AND role = 'admin'`).run(new Date().toISOString());
        db.prepare('INSERT INTO _migrations (key, applied_at) VALUES (?, ?)').run('rbac_3tier_v1', new Date().toISOString());
    }
    const seedEntity = (tableName, items) => {
        const row = db.prepare(`SELECT COUNT(*) as count FROM ${tableName}`).get();
        if (row.count === 0) {
            const now = new Date().toISOString();
            const stmt = db.prepare(`
        INSERT INTO ${tableName} (id, data_json, created_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `);
            for (const item of items) {
                stmt.run(item.id, JSON.stringify(item), 'system-seed', now, now);
            }
        }
    };
    const mig5RoleApplied = db.prepare('SELECT key FROM _migrations WHERE key = ?').get('rbac_5role_v1');
    if (!mig5RoleApplied) {
        db.prepare(`UPDATE users SET role = 'ketua_rw', role_title = 'Ketua RW 08', updated_at = ? WHERE id = 'user-1' AND role IN ('admin', 'pengurus_rw')`).run(new Date().toISOString());
        db.prepare('INSERT INTO _migrations (key, applied_at) VALUES (?, ?)').run('rbac_5role_v1', new Date().toISOString());
    }
    seedEntity('pengurus', INITIAL_PENGURUS);
    seedEntity('jumantik', INITIAL_JUMANTIK);
    seedEntity('dasawisma', INITIAL_DASAWISMA);
    seedEntity('keamanan', INITIAL_KEAMANAN);
    seedEntity('kebersihan', INITIAL_KEBERSIHAN);
    seedEntity('aset', INITIAL_ASET);
    seedEntity('peminjaman', INITIAL_PEMINJAMAN);
    seedEntity('evaluasi', INITIAL_EVALUASI);
    seedEntity('rt_units', INITIAL_RT_UNITS);
    seedEntity('keluarga', INITIAL_KELUARGA);
    seedEntity('warga', INITIAL_WARGA);
    seedEntity('pengajuan_surat', INITIAL_PENGAJUAN_SURAT);
    seedEntity('pembayaran_iuran', INITIAL_PEMBAYARAN_IURAN);
    seedEntity('pengaduan', INITIAL_PENGADUAN);
    seedEntity('pengumuman', INITIAL_PENGUMUMAN);
    seedEntity('kegiatan', INITIAL_KEGIATAN);
    const lapRow = db.prepare('SELECT COUNT(*) as count FROM laporan_config').get();
    if (lapRow.count === 0) {
        db.prepare('INSERT INTO laporan_config (id, data_json, updated_at) VALUES (?, ?, ?)')
            .run('default', JSON.stringify(INITIAL_LAPORAN_CONFIG), new Date().toISOString());
    }
    const sysRow = db.prepare('SELECT COUNT(*) as count FROM system_settings').get();
    if (sysRow.count === 0) {
        db.prepare('INSERT INTO system_settings (id, data_json, updated_at) VALUES (?, ?, ?)')
            .run('default', JSON.stringify(INITIAL_SYSTEM_SETTINGS), new Date().toISOString());
    }
    const logRow = db.prepare('SELECT COUNT(*) as count FROM activity_logs').get();
    if (logRow.count === 0) {
        const logStmt = db.prepare('INSERT INTO activity_logs (id, data_json, created_at) VALUES (?, ?, ?)');
        for (const l of INITIAL_ACTIVITY_LOGS) {
            logStmt.run(l.id, JSON.stringify(l), l.timestamp);
        }
    }
    const notifRow = db.prepare('SELECT COUNT(*) as count FROM notifications').get();
    if (notifRow.count === 0) {
        const notifStmt = db.prepare('INSERT INTO notifications (id, user_id, data_json, created_at) VALUES (?, ?, ?, ?)');
        for (const n of INITIAL_NOTIFICATIONS) {
            notifStmt.run(n.id, null, JSON.stringify(n), new Date().toISOString());
        }
    }
    const pmRow = db.prepare('SELECT COUNT(*) as count FROM payment_methods').get();
    if (pmRow.count === 0) {
        const now = new Date().toISOString();
        const pmStmt = db.prepare(`
      INSERT INTO payment_methods (id, method, channel, data_json, is_active, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
        for (const pm of INITIAL_PAYMENT_METHODS) {
            pmStmt.run(pm.id, pm.method, pm.channel, JSON.stringify(pm), pm.isActive ? 1 : 0, now);
        }
    }
    const payMigApplied = db.prepare('SELECT key FROM _migrations WHERE key = ?').get('payment_digital_v1');
    if (!payMigApplied) {
        const existingBills = db.prepare('SELECT id, data_json FROM pembayaran_iuran').all();
        const updateBillStmt = db.prepare('UPDATE pembayaran_iuran SET data_json = ?, updated_at = ? WHERE id = ?');
        const now = new Date().toISOString();
        for (const row of existingBills) {
            try {
                const parsed = JSON.parse(row.data_json);
                let changed = false;
                if (parsed.status === 'Belum Lunas') {
                    parsed.status = 'Belum Dibayar';
                    changed = true;
                }
                else if (parsed.status === 'Menunggu Konfirmasi') {
                    parsed.status = 'Menunggu Pembayaran';
                    changed = true;
                }
                else if (parsed.status === 'Ditolak') {
                    parsed.status = 'Gagal';
                    changed = true;
                }
                if (parsed.metodePembayaran === 'Tunai ke Bendahara') {
                    delete parsed.metodePembayaran;
                    changed = true;
                }
                if (parsed.status === 'Lunas' && !parsed.receiptNumber) {
                    parsed.receiptNumber = `KW-RW08-${now.slice(0, 7).replace('-', '')}-${String(parsed.id || '0000').slice(-4).toUpperCase()}`;
                    changed = true;
                }
                if (changed) {
                    updateBillStmt.run(JSON.stringify(parsed), now, row.id);
                }
            }
            catch { }
        }
        db.prepare('INSERT INTO _migrations (key, applied_at) VALUES (?, ?)').run('payment_digital_v1', now);
    }
    const simMigApplied = db.prepare('SELECT key FROM _migrations WHERE key = ?').get('payment_simulation_v1');
    if (!simMigApplied) {
        const now = new Date().toISOString();
        const upsertPm = db.prepare(`
      INSERT OR REPLACE INTO payment_methods (id, method, channel, data_json, is_active, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
        for (const pm of INITIAL_PAYMENT_METHODS) {
            upsertPm.run(pm.id, pm.method, pm.channel, JSON.stringify(pm), pm.isActive ? 1 : 0, now);
        }
        const iur1Row = db.prepare('SELECT data_json FROM pembayaran_iuran WHERE id = ?').get('iur-1');
        if (iur1Row) {
            try {
                const b = JSON.parse(iur1Row.data_json);
                if (b.status === 'Lunas') {
                    const histId = 'rwy-init-iur-1';
                    const paidAt = b.waktuBayar || '2026-09-10T09:15:00.000Z';
                    const receiptNo = b.receiptNumber || 'KW-SIM-RW08-202609-001';
                    const txCode = b.referensiBayar || 'SIMRW-20260910-001';
                    const histRecord = {
                        id: histId,
                        billId: b.id,
                        transactionId: 'tx-init-iur-1',
                        transactionCode: txCode,
                        receiptNumber: receiptNo,
                        userId: b.userId,
                        namaWarga: b.namaWarga,
                        noKK: b.noKK,
                        rt: b.rt,
                        kategori: b.kategori,
                        judulTagihan: b.judulTagihan,
                        periode: b.periode,
                        nominal: Math.round(Number(b.nominal || 0)),
                        metodePembayaran: b.metodePembayaran || 'QRIS',
                        channelPembayaran: b.channelPembayaran || 'qris',
                        status: 'Berhasil',
                        keterangan: 'PEMBAYARAN SIMULASI',
                        paidAt,
                        createdAt: paidAt,
                    };
                    db.prepare(`
            INSERT OR IGNORE INTO riwayat_pembayaran (
              id, bill_id, transaction_id, user_id, transaction_code, receipt_number, data_json, paid_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(histId, b.id, 'tx-init-iur-1', b.userId, txCode, receiptNo, JSON.stringify(histRecord), paidAt, paidAt);
                }
            }
            catch { }
        }
        db.prepare('INSERT INTO _migrations (key, applied_at) VALUES (?, ?)').run('payment_simulation_v1', now);
    }
    const qrisMandiriMigApplied = db.prepare('SELECT key FROM _migrations WHERE key = ?').get('qris_simulasi_mandiri_v1');
    if (!qrisMandiriMigApplied) {
        const now = new Date().toISOString();
        const upsertPm = db.prepare(`
      INSERT OR REPLACE INTO payment_methods (id, method, channel, data_json, is_active, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
        for (const pm of INITIAL_PAYMENT_METHODS) {
            upsertPm.run(pm.id, pm.method, pm.channel, JSON.stringify(pm), pm.isActive ? 1 : 0, now);
        }
        db.prepare('INSERT INTO _migrations (key, applied_at) VALUES (?, ?)').run('qris_simulasi_mandiri_v1', now);
    }
}
if (db) {
    initSchema();
    seedInitialData();
}
export function formatSafeUser(row) {
    return {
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
    };
}
const ALLOWED_ENTITY_TABLES = new Set([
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
]);
export const dbService = {
    isPersistentLocalSqlite() {
        return Boolean(db);
    },
    getSqliteStatus() {
        return {
            connected: Boolean(db),
            serverless: IS_SERVERLESS,
            reason: sqliteErrorReason,
        };
    },
    // Users
    getUserByEmail(email) {
        if (!db) {
            const clean = email.toLowerCase();
            return memStore.users.find((u) => u.email.toLowerCase() === clean) || null;
        }
        return db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email);
    },
    getUserById(id) {
        if (!db) {
            return memStore.users.find((u) => u.id === id) || null;
        }
        return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    },
    getAllUsers() {
        if (!db) {
            return memStore.users.map(formatSafeUser);
        }
        const rows = db.prepare('SELECT * FROM users ORDER BY created_at ASC').all();
        return rows.map(formatSafeUser);
    },
    createUser(params) {
        const id = params.id && String(params.id).trim()
            ? String(params.id).trim()
            : `user-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const passwordHash = bcrypt.hashSync(params.password, 8);
        const createdAt = new Date().toISOString();
        const status = params.status || 'active';
        if (!db) {
            const row = {
                id,
                name: params.name,
                email: params.email.toLowerCase(),
                password_hash: passwordHash,
                role: params.role,
                role_title: params.roleTitle,
                phone: params.phone || '',
                rt_number: params.rtNumber || 'RT 01',
                avatar_url: params.avatarUrl || '',
                status,
                created_at: createdAt,
                updated_at: createdAt,
            };
            memStore.users.push(row);
            return formatSafeUser(row);
        }
        db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, role_title, phone, rt_number, avatar_url, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, params.name, params.email.toLowerCase(), passwordHash, params.role, params.roleTitle, params.phone || '', params.rtNumber || 'RT 01', params.avatarUrl || '', status, createdAt, createdAt);
        const newUser = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
        return formatSafeUser(newUser);
    },
    upsertMirroredUser(user, rawPassword) {
        const existingById = this.getUserById(user.id);
        const existingByEmail = this.getUserByEmail(user.email);
        const existing = existingById || existingByEmail;
        if (!db) {
            if (existing) {
                existing.id = user.id;
                existing.name = user.name;
                existing.email = user.email.toLowerCase();
                existing.role = user.role;
                existing.role_title = user.roleTitle;
                existing.phone = user.phone || '';
                existing.rt_number = user.rtNumber || 'RT 01';
                existing.avatar_url = user.avatarUrl || '';
                existing.status = user.status || 'active';
                existing.updated_at = user.updatedAt || new Date().toISOString();
                if (rawPassword)
                    existing.password_hash = bcrypt.hashSync(rawPassword, 8);
                return formatSafeUser(existing);
            }
            const row = {
                id: user.id,
                name: user.name,
                email: user.email.toLowerCase(),
                password_hash: rawPassword ? bcrypt.hashSync(rawPassword, 8) : bcrypt.hashSync(Math.random().toString(36), 8),
                role: user.role,
                role_title: user.roleTitle,
                phone: user.phone || '',
                rt_number: user.rtNumber || 'RT 01',
                avatar_url: user.avatarUrl || '',
                status: user.status || 'active',
                created_at: user.createdAt || new Date().toISOString(),
                updated_at: user.updatedAt || new Date().toISOString(),
            };
            memStore.users.push(row);
            return formatSafeUser(row);
        }
        const now = user.updatedAt || new Date().toISOString();
        if (existing) {
            const passwordHash = rawPassword ? bcrypt.hashSync(rawPassword, 8) : existing.password_hash;
            db.prepare(`
        UPDATE users
        SET name = ?, email = ?, password_hash = ?, role = ?, role_title = ?, phone = ?, rt_number = ?, avatar_url = ?, status = ?, updated_at = ?
        WHERE id = ?
      `).run(user.name, user.email.toLowerCase(), passwordHash, user.role, user.roleTitle, user.phone || '', user.rtNumber || 'RT 01', user.avatarUrl || '', user.status || 'active', now, existing.id);
            return formatSafeUser(this.getUserById(existing.id));
        }
        const passwordHash = rawPassword
            ? bcrypt.hashSync(rawPassword, 8)
            : bcrypt.hashSync(`${user.id}-${Date.now()}`, 8);
        db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, role_title, phone, rt_number, avatar_url, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(user.id, user.name, user.email.toLowerCase(), passwordHash, user.role, user.roleTitle, user.phone || '', user.rtNumber || 'RT 01', user.avatarUrl || '', user.status || 'active', user.createdAt || now, now);
        return formatSafeUser(this.getUserById(user.id));
    },
    updateUserProfile(userId, data) {
        const user = this.getUserById(userId);
        if (!user)
            return null;
        const name = data.name !== undefined ? data.name : user.name;
        const phone = data.phone !== undefined ? data.phone : user.phone;
        const rtNumber = data.rtNumber !== undefined ? data.rtNumber : user.rt_number;
        const avatarUrl = data.avatarUrl !== undefined ? data.avatarUrl : user.avatar_url;
        const updatedAt = new Date().toISOString();
        if (!db) {
            user.name = name;
            user.phone = phone;
            user.rt_number = rtNumber;
            user.avatar_url = avatarUrl;
            user.updated_at = updatedAt;
            return formatSafeUser(user);
        }
        db.prepare(`
      UPDATE users
      SET name = ?, phone = ?, rt_number = ?, avatar_url = ?, updated_at = ?
      WHERE id = ?
    `).run(name, phone, rtNumber, avatarUrl, updatedAt, userId);
        const updated = this.getUserById(userId);
        return formatSafeUser(updated);
    },
    updateUserPassword(userId, newPasswordHash) {
        const user = this.getUserById(userId);
        if (!user)
            return false;
        const updatedAt = new Date().toISOString();
        if (!db) {
            user.password_hash = newPasswordHash;
            user.updated_at = updatedAt;
            return true;
        }
        db.prepare(`
      UPDATE users
      SET password_hash = ?, updated_at = ?
      WHERE id = ?
    `).run(newPasswordHash, updatedAt, userId);
        return true;
    },
    updateUserByAdmin(userId, data) {
        const user = this.getUserById(userId);
        if (!user)
            return null;
        const name = data.name !== undefined ? data.name : user.name;
        const email = data.email !== undefined ? data.email.toLowerCase() : user.email;
        const role = data.role !== undefined ? data.role : user.role;
        const roleTitle = data.roleTitle !== undefined ? data.roleTitle : user.role_title;
        const phone = data.phone !== undefined ? data.phone : user.phone;
        const rtNumber = data.rtNumber !== undefined ? data.rtNumber : user.rt_number;
        const status = data.status !== undefined ? data.status : (user.status || 'active');
        const avatarUrl = data.avatarUrl !== undefined ? data.avatarUrl : user.avatar_url;
        const passwordHash = data.password ? bcrypt.hashSync(data.password, 8) : user.password_hash;
        const updatedAt = new Date().toISOString();
        if (!db) {
            Object.assign(user, {
                name,
                email,
                password_hash: passwordHash,
                role,
                role_title: roleTitle,
                phone,
                rt_number: rtNumber,
                status,
                avatar_url: avatarUrl,
                updated_at: updatedAt,
            });
            return formatSafeUser(user);
        }
        db.prepare(`
      UPDATE users
      SET name = ?, email = ?, password_hash = ?, role = ?, role_title = ?, phone = ?, rt_number = ?, avatar_url = ?, status = ?, updated_at = ?
      WHERE id = ?
    `).run(name, email, passwordHash, role, roleTitle, phone, rtNumber, avatarUrl, status, updatedAt, userId);
        const updated = this.getUserById(userId);
        return formatSafeUser(updated);
    },
    deleteUser(userId) {
        if (!db) {
            const idx = memStore.users.findIndex((u) => u.id === userId);
            if (idx === -1)
                return false;
            memStore.users.splice(idx, 1);
            for (const [tok, s] of memStore.sessions.entries()) {
                if (s.user_id === userId)
                    memStore.sessions.delete(tok);
            }
            return true;
        }
        const user = this.getUserById(userId);
        if (!user)
            return false;
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM users WHERE id = ?').run(userId);
        return true;
    },
    // Sessions
    createSession(userId) {
        const token = `tok_${Date.now()}_${Math.random().toString(36).substring(2, 12)}_${Math.random().toString(36).substring(2, 12)}`;
        const createdAt = new Date().toISOString();
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        if (!db) {
            memStore.sessions.set(token, { token, user_id: userId, created_at: createdAt, expires_at: expiresAt });
            return token;
        }
        db.prepare(`
      INSERT INTO sessions (token, user_id, created_at, expires_at)
      VALUES (?, ?, ?, ?)
    `).run(token, userId, createdAt, expiresAt);
        return token;
    },
    getUserByToken(token) {
        if (!token)
            return null;
        if (!db) {
            const session = memStore.sessions.get(token);
            if (!session)
                return null;
            if (new Date(session.expires_at) < new Date()) {
                memStore.sessions.delete(token);
                return null;
            }
            const user = this.getUserById(session.user_id);
            return user ? formatSafeUser(user) : null;
        }
        const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
        if (!session)
            return null;
        if (new Date(session.expires_at) < new Date()) {
            db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
            return null;
        }
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id);
        return user ? formatSafeUser(user) : null;
    },
    clearUserSessions(userId) {
        if (!db) {
            for (const [tok, s] of memStore.sessions.entries()) {
                if (s.user_id === userId)
                    memStore.sessions.delete(tok);
            }
            return;
        }
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    },
    deleteSession(token) {
        if (!db) {
            memStore.sessions.delete(token);
            return;
        }
        db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    },
    getUserCount() {
        if (!db) {
            return memStore.users.length;
        }
        const row = db.prepare('SELECT COUNT(*) as count FROM users').get();
        return Number(row?.count ?? 0);
    },
    // Entities CRUD (table names validated against allowlist)
    _assertTable(tableName) {
        if (!ALLOWED_ENTITY_TABLES.has(tableName)) {
            throw new Error(`Invalid table name: ${tableName}`);
        }
    },
    getAll(tableName) {
        this._assertTable(tableName);
        if (!db) {
            return (memStore.entities[tableName] || []).map((x) => ({ ...x }));
        }
        const rows = db.prepare(`SELECT data_json FROM ${tableName} ORDER BY updated_at DESC`).all();
        return rows.map((r) => JSON.parse(r.data_json));
    },
    getById(tableName, id) {
        this._assertTable(tableName);
        if (!db) {
            const found = (memStore.entities[tableName] || []).find((x) => x.id === id);
            return found ? { ...found } : null;
        }
        const row = db.prepare(`SELECT data_json FROM ${tableName} WHERE id = ?`).get(id);
        return row ? JSON.parse(row.data_json) : null;
    },
    insertItem(tableName, item, createdBy = 'system') {
        this._assertTable(tableName);
        const id = item.id || `${tableName.slice(0, 3)}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const itemWithId = { ...item, id };
        const now = new Date().toISOString();
        if (!db) {
            const list = memStore.entities[tableName] || [];
            const idx = list.findIndex((x) => x.id === id);
            if (idx >= 0)
                list[idx] = itemWithId;
            else
                list.unshift(itemWithId);
            memStore.entities[tableName] = list;
            return itemWithId;
        }
        db.prepare(`
      INSERT OR REPLACE INTO ${tableName} (id, data_json, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, JSON.stringify(itemWithId), createdBy, now, now);
        return itemWithId;
    },
    updateItem(tableName, id, patch) {
        this._assertTable(tableName);
        const existing = this.getById(tableName, id);
        if (!existing)
            return null;
        const merged = { ...existing, ...patch, id };
        const now = new Date().toISOString();
        if (!db) {
            const list = memStore.entities[tableName] || [];
            const idx = list.findIndex((x) => x.id === id);
            if (idx >= 0)
                list[idx] = merged;
            return merged;
        }
        db.prepare(`
      UPDATE ${tableName}
      SET data_json = ?, updated_at = ?
      WHERE id = ?
    `).run(JSON.stringify(merged), now, id);
        return merged;
    },
    deleteItem(tableName, id) {
        this._assertTable(tableName);
        if (!db) {
            const list = memStore.entities[tableName] || [];
            const before = list.length;
            memStore.entities[tableName] = list.filter((x) => x.id !== id);
            return memStore.entities[tableName].length < before;
        }
        const res = db.prepare(`DELETE FROM ${tableName} WHERE id = ?`).run(id);
        return (res.changes ?? 0) > 0;
    },
    deleteBatch(tableName, ids) {
        this._assertTable(tableName);
        if (!ids || ids.length === 0)
            return 0;
        if (!db) {
            const idSet = new Set(ids);
            const list = memStore.entities[tableName] || [];
            const before = list.length;
            memStore.entities[tableName] = list.filter((x) => !idSet.has(x.id));
            return before - memStore.entities[tableName].length;
        }
        const placeholders = ids.map(() => '?').join(',');
        const stmt = db.prepare(`DELETE FROM ${tableName} WHERE id IN (${placeholders})`);
        const res = stmt.run(...ids);
        return Number(res.changes ?? 0);
    },
    // Laporan Config
    getLaporanConfig() {
        if (!db)
            return memStore.laporanConfig;
        const row = db.prepare('SELECT data_json FROM laporan_config WHERE id = ?').get('default');
        return row ? JSON.parse(row.data_json) : INITIAL_LAPORAN_CONFIG;
    },
    updateLaporanConfig(config) {
        const existing = this.getLaporanConfig();
        const updated = { ...existing, ...config };
        const now = new Date().toISOString();
        if (!db) {
            memStore.laporanConfig = updated;
            return updated;
        }
        db.prepare(`
      INSERT OR REPLACE INTO laporan_config (id, data_json, updated_at)
      VALUES (?, ?, ?)
    `).run('default', JSON.stringify(updated), now);
        return updated;
    },
    // Notifications
    getNotifications() {
        if (!db)
            return memStore.notifications.slice(0, 80);
        const rows = db.prepare('SELECT data_json FROM notifications ORDER BY created_at DESC LIMIT 80').all();
        return rows.map((r) => JSON.parse(r.data_json));
    },
    addNotification(notif, userId) {
        const id = notif.id || `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const now = new Date().toISOString();
        const item = {
            ...notif,
            id,
            dibaca: Boolean(notif.dibaca),
            waktu: notif.waktu || 'Baru saja',
            createdAt: notif.createdAt || now,
        };
        if (!db) {
            memStore.notifications.unshift(item);
            if (memStore.notifications.length > 80)
                memStore.notifications.length = 80;
            return item;
        }
        db.prepare('INSERT OR REPLACE INTO notifications (id, user_id, data_json, created_at) VALUES (?, ?, ?, ?)')
            .run(id, userId || item.targetUserId || null, JSON.stringify(item), now);
        return item;
    },
    markNotificationRead(id) {
        if (!db) {
            const target = memStore.notifications.find((n) => n.id === id);
            if (target) {
                target.dibaca = true;
                return true;
            }
            return false;
        }
        const row = db.prepare('SELECT data_json FROM notifications WHERE id = ?').get(id);
        if (row) {
            const data = JSON.parse(row.data_json);
            data.dibaca = true;
            db.prepare('UPDATE notifications SET data_json = ? WHERE id = ?').run(JSON.stringify(data), id);
            return true;
        }
        return false;
    },
    markAllNotificationsRead() {
        if (!db) {
            for (const n of memStore.notifications)
                n.dibaca = true;
            return;
        }
        const rows = db.prepare('SELECT id, data_json FROM notifications').all();
        const updateStmt = db.prepare('UPDATE notifications SET data_json = ? WHERE id = ?');
        for (const r of rows) {
            const data = JSON.parse(r.data_json);
            data.dibaca = true;
            updateStmt.run(JSON.stringify(data), r.id);
        }
    },
    // System Settings (Admin Only)
    getSystemSettings() {
        if (!db)
            return memStore.systemSettings;
        const row = db.prepare('SELECT data_json FROM system_settings WHERE id = ?').get('default');
        return row ? JSON.parse(row.data_json) : INITIAL_SYSTEM_SETTINGS;
    },
    updateSystemSettings(patch, actorName) {
        const existing = this.getSystemSettings();
        const updated = {
            ...existing,
            ...patch,
            updatedAt: new Date().toISOString(),
            updatedBy: actorName || existing.updatedBy || 'Administrator',
        };
        if (!db) {
            memStore.systemSettings = updated;
            return updated;
        }
        db.prepare('INSERT OR REPLACE INTO system_settings (id, data_json, updated_at) VALUES (?, ?, ?)')
            .run('default', JSON.stringify(updated), updated.updatedAt);
        return updated;
    },
    // Activity Audit Logs (Admin Only)
    getActivityLogs(limit = 150) {
        if (!db)
            return memStore.activityLogs.slice(0, limit);
        const rows = db.prepare('SELECT data_json FROM activity_logs ORDER BY created_at DESC LIMIT ?').all(limit);
        return rows.map((r) => JSON.parse(r.data_json));
    },
    addActivityLog(entry) {
        const id = `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const timestamp = new Date().toISOString();
        const record = { id, timestamp, ...entry };
        if (!db) {
            memStore.activityLogs.unshift(record);
            if (memStore.activityLogs.length > 200)
                memStore.activityLogs.length = 200;
            return record;
        }
        db.prepare('INSERT INTO activity_logs (id, data_json, created_at) VALUES (?, ?, ?)')
            .run(id, JSON.stringify(record), timestamp);
        return record;
    },
    // Digital Payment Methods & Transactions
    getPaymentMethods() {
        if (!db)
            return memStore.paymentMethods;
        const rows = db.prepare('SELECT data_json FROM payment_methods WHERE is_active = 1 ORDER BY id ASC').all();
        return rows.map((r) => JSON.parse(r.data_json));
    },
    getPaymentTransactions() {
        if (!db)
            return memStore.paymentTransactions;
        const rows = db.prepare('SELECT data_json FROM payment_transactions ORDER BY created_at DESC').all();
        return rows.map((r) => JSON.parse(r.data_json));
    },
    getPaymentTransactionById(id) {
        if (!db)
            return memStore.paymentTransactions.find((t) => t.id === id) || null;
        const row = db.prepare('SELECT data_json FROM payment_transactions WHERE id = ?').get(id);
        return row ? JSON.parse(row.data_json) : null;
    },
    getPaymentTransactionByCode(transactionCode) {
        if (!db)
            return memStore.paymentTransactions.find((t) => t.transactionCode === transactionCode) || null;
        const row = db
            .prepare('SELECT data_json FROM payment_transactions WHERE transaction_code = ?')
            .get(transactionCode);
        return row ? JSON.parse(row.data_json) : null;
    },
    createPaymentTransaction(tx) {
        if (!db) {
            memStore.paymentTransactions.unshift(tx);
            return tx;
        }
        const now = tx.createdAt || new Date().toISOString();
        db.prepare(`
      INSERT INTO payment_transactions (
        id, bill_id, user_id, transaction_code, gateway_transaction_id, status, data_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(tx.id, tx.billId, tx.userId, tx.transactionCode, tx.gatewayTransactionId || null, tx.status, JSON.stringify(tx), now, tx.updatedAt || now);
        return tx;
    },
    updatePaymentTransactionAndBillAtomic(params) {
        if (!db) {
            if (params.webhookEventKey && memStore.webhookEvents.has(params.webhookEventKey)) {
                const existingTx = this.getPaymentTransactionByCode(params.transactionCode);
                const existingBill = existingTx ? this.getById('pembayaran_iuran', existingTx.billId) : null;
                return { found: Boolean(existingTx), alreadyProcessed: true, amountMismatch: false, transaction: existingTx, bill: existingBill };
            }
            const txIdx = memStore.paymentTransactions.findIndex((t) => t.transactionCode === params.transactionCode);
            if (txIdx < 0)
                return { found: false, alreadyProcessed: false, amountMismatch: false };
            const tx = memStore.paymentTransactions[txIdx];
            const bill = this.getById('pembayaran_iuran', tx.billId);
            if (!bill)
                return { found: false, alreadyProcessed: false, amountMismatch: false };
            if (params.verifyAmount !== undefined && Number.isFinite(params.verifyAmount)) {
                if (Math.round(Number(bill.nominal)) !== Math.round(Number(params.verifyAmount))) {
                    return { found: true, alreadyProcessed: false, amountMismatch: true, transaction: tx, bill };
                }
            }
            if (tx.status === 'Berhasil' && bill.status === 'Lunas') {
                if (params.webhookEventKey)
                    memStore.webhookEvents.add(params.webhookEventKey);
                return { found: true, alreadyProcessed: true, amountMismatch: false, transaction: tx, bill };
            }
            const now = new Date().toISOString();
            const paidIso = params.gatewayStatus === 'Berhasil' ? params.paidAt || now : tx.paidAt;
            const receiptNumber = params.gatewayStatus === 'Berhasil'
                ? tx.receiptNumber || bill.receiptNumber || `KW-RW08-${now.slice(0, 7).replace('-', '')}-${String(Math.floor(1000 + Math.random() * 9000))}`
                : tx.receiptNumber;
            const updatedTx = {
                ...tx,
                status: params.gatewayStatus,
                gatewayTransactionId: params.gatewayTransactionId || tx.gatewayTransactionId,
                webhookVerified: Boolean(params.webhookVerified || tx.webhookVerified),
                paidAt: paidIso,
                receiptNumber,
                updatedAt: now,
            };
            memStore.paymentTransactions[txIdx] = updatedTx;
            let updatedBill = bill;
            if (bill.status !== 'Lunas' && bill.status !== 'Dibatalkan' && (bill.activeTransactionId === updatedTx.id || params.billStatus === 'Lunas')) {
                updatedBill = this.updateItem('pembayaran_iuran', bill.id, {
                    status: params.billStatus,
                    metodePembayaran: updatedTx.paymentMethod,
                    channelPembayaran: updatedTx.paymentChannel,
                    referensiBayar: updatedTx.transactionCode,
                    gatewayProvider: updatedTx.gatewayProvider,
                    gatewayTransactionId: updatedTx.gatewayTransactionId,
                    activeTransactionId: updatedTx.id,
                    updatedAt: now,
                    ...(params.billStatus === 'Lunas'
                        ? {
                            tanggalBayar: (paidIso || now).slice(0, 10),
                            waktuBayar: paidIso || now,
                            receiptNumber,
                            diverifikasiOleh: `Otomatis via ${String(updatedTx.gatewayProvider || 'Payment Gateway').toUpperCase()}`,
                        }
                        : {}),
                });
            }
            if (params.webhookEventKey)
                memStore.webhookEvents.add(params.webhookEventKey);
            return { found: true, alreadyProcessed: false, amountMismatch: false, transaction: updatedTx, bill: updatedBill };
        }
        db.exec('BEGIN IMMEDIATE');
        try {
            if (params.webhookEventKey) {
                const seenWebhook = db
                    .prepare('SELECT event_key FROM webhook_events WHERE event_key = ?')
                    .get(params.webhookEventKey);
                if (seenWebhook) {
                    const existingTx = this.getPaymentTransactionByCode(params.transactionCode);
                    const existingBill = existingTx ? this.getById('pembayaran_iuran', existingTx.billId) : null;
                    db.exec('COMMIT');
                    return {
                        found: Boolean(existingTx),
                        alreadyProcessed: true,
                        amountMismatch: false,
                        transaction: existingTx,
                        bill: existingBill,
                    };
                }
            }
            const txRow = db
                .prepare('SELECT data_json FROM payment_transactions WHERE transaction_code = ?')
                .get(params.transactionCode);
            if (!txRow) {
                db.exec('COMMIT');
                return { found: false, alreadyProcessed: false, amountMismatch: false };
            }
            const tx = JSON.parse(txRow.data_json);
            const billRow = db
                .prepare('SELECT data_json FROM pembayaran_iuran WHERE id = ?')
                .get(tx.billId);
            if (!billRow) {
                db.exec('COMMIT');
                return { found: false, alreadyProcessed: false, amountMismatch: false };
            }
            const bill = JSON.parse(billRow.data_json);
            if (params.verifyAmount !== undefined && Number.isFinite(params.verifyAmount)) {
                const expectedNominal = Math.round(Number(bill.nominal));
                const receivedNominal = Math.round(Number(params.verifyAmount));
                if (expectedNominal !== receivedNominal) {
                    db.exec('COMMIT');
                    return {
                        found: true,
                        alreadyProcessed: false,
                        amountMismatch: true,
                        transaction: tx,
                        bill,
                    };
                }
            }
            if (tx.status === 'Berhasil' && bill.status === 'Lunas') {
                if (params.webhookEventKey) {
                    db.prepare('INSERT OR IGNORE INTO webhook_events (event_key, provider, transaction_code, status, processed_at) VALUES (?, ?, ?, ?, ?)').run(params.webhookEventKey, params.gatewayProvider || tx.gatewayProvider || 'gateway', params.transactionCode, params.gatewayStatus, new Date().toISOString());
                }
                db.exec('COMMIT');
                return {
                    found: true,
                    alreadyProcessed: true,
                    amountMismatch: false,
                    transaction: tx,
                    bill,
                };
            }
            const now = new Date().toISOString();
            const paidIso = params.gatewayStatus === 'Berhasil' ? params.paidAt || now : tx.paidAt;
            const receiptNumber = params.gatewayStatus === 'Berhasil'
                ? tx.receiptNumber ||
                    bill.receiptNumber ||
                    `KW-RW08-${now.slice(0, 7).replace('-', '')}-${String(Math.floor(1000 + Math.random() * 9000))}`
                : tx.receiptNumber;
            const updatedTx = {
                ...tx,
                status: params.gatewayStatus,
                gatewayTransactionId: params.gatewayTransactionId || tx.gatewayTransactionId,
                webhookVerified: Boolean(params.webhookVerified || tx.webhookVerified),
                paidAt: paidIso,
                receiptNumber,
                updatedAt: now,
            };
            db.prepare(`
        UPDATE payment_transactions
        SET status = ?, gateway_transaction_id = ?, data_json = ?, updated_at = ?
        WHERE id = ?
      `).run(updatedTx.status, updatedTx.gatewayTransactionId || null, JSON.stringify(updatedTx), now, updatedTx.id);
            let updatedBill = bill;
            const shouldUpdateBill = bill.status !== 'Lunas' &&
                bill.status !== 'Dibatalkan' &&
                (bill.activeTransactionId === updatedTx.id || params.billStatus === 'Lunas');
            if (shouldUpdateBill) {
                const paidDateOnly = paidIso ? String(paidIso).slice(0, 10) : now.slice(0, 10);
                updatedBill = {
                    ...bill,
                    status: params.billStatus,
                    metodePembayaran: updatedTx.paymentMethod,
                    channelPembayaran: updatedTx.paymentChannel,
                    referensiBayar: updatedTx.transactionCode,
                    gatewayProvider: updatedTx.gatewayProvider,
                    gatewayTransactionId: updatedTx.gatewayTransactionId,
                    activeTransactionId: updatedTx.id,
                    updatedAt: now,
                    ...(params.billStatus === 'Lunas'
                        ? {
                            tanggalBayar: paidDateOnly,
                            waktuBayar: paidIso || now,
                            receiptNumber,
                            diverifikasiOleh: `Otomatis via ${String(updatedTx.gatewayProvider || 'Payment Gateway').toUpperCase()}`,
                        }
                        : {}),
                };
                db.prepare(`
          UPDATE pembayaran_iuran
          SET data_json = ?, updated_at = ?
          WHERE id = ?
        `).run(JSON.stringify(updatedBill), now, updatedBill.id);
            }
            if (params.webhookEventKey) {
                db.prepare('INSERT OR IGNORE INTO webhook_events (event_key, provider, transaction_code, status, processed_at) VALUES (?, ?, ?, ?, ?)').run(params.webhookEventKey, params.gatewayProvider || updatedTx.gatewayProvider || 'gateway', params.transactionCode, params.gatewayStatus, now);
            }
            db.exec('COMMIT');
            return {
                found: true,
                alreadyProcessed: false,
                amountMismatch: false,
                transaction: updatedTx,
                bill: updatedBill,
            };
        }
        catch (err) {
            try {
                db.exec('ROLLBACK');
            }
            catch { }
            throw err;
        }
    },
    // Master Iuran Definitions & Simulation History
    saveIuranMaster(record) {
        if (!db) {
            const idx = memStore.iuran.findIndex((i) => i.id === record.id);
            if (idx >= 0)
                memStore.iuran[idx] = record;
            else
                memStore.iuran.unshift(record);
            return record;
        }
        const now = record.createdAt || new Date().toISOString();
        db.prepare(`
      INSERT OR REPLACE INTO iuran (id, data_json, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(record.id, JSON.stringify(record), record.createdByUserId || null, now, now);
        return record;
    },
    getIuranMasterList() {
        if (!db)
            return memStore.iuran;
        const rows = db.prepare('SELECT data_json FROM iuran ORDER BY created_at DESC').all();
        return rows.map((r) => JSON.parse(r.data_json));
    },
    getRiwayatPembayaran(userId) {
        if (!db) {
            return userId
                ? memStore.riwayatPembayaran.filter((r) => r.userId === userId)
                : memStore.riwayatPembayaran;
        }
        const rows = userId
            ? db.prepare('SELECT data_json FROM riwayat_pembayaran WHERE user_id = ? ORDER BY paid_at DESC').all(userId)
            : db.prepare('SELECT data_json FROM riwayat_pembayaran ORDER BY paid_at DESC').all();
        return rows.map((r) => JSON.parse(r.data_json));
    },
    confirmSimulationPaymentAtomic(params) {
        if (!db) {
            const txIdx = memStore.paymentTransactions.findIndex((t) => t.id === params.transactionId);
            if (txIdx < 0)
                return { status: 'not_found' };
            const tx = memStore.paymentTransactions[txIdx];
            if (tx.userId !== params.actorUserId)
                return { status: 'forbidden' };
            const bill = this.getById('pembayaran_iuran', tx.billId);
            if (!bill)
                return { status: 'not_found' };
            if (bill.userId !== params.actorUserId)
                return { status: 'forbidden' };
            if (bill.status === 'Dibatalkan')
                return { status: 'cancelled', transaction: tx, bill };
            const hasHistory = memStore.riwayatPembayaran.some((h) => h.billId === bill.id);
            const hasSettledTx = memStore.paymentTransactions.some((t) => t.billId === bill.id && t.status === 'Berhasil');
            if (tx.status === 'Berhasil' || bill.status === 'Lunas' || hasHistory || hasSettledTx) {
                return { status: 'already_paid', transaction: tx, bill };
            }
            const now = new Date().toISOString();
            const paidDateOnly = now.slice(0, 10);
            const lockedNominal = Math.round(Number(bill.nominal));
            const receiptNumber = tx.receiptNumber ||
                bill.receiptNumber ||
                `KW-SIM-RW08-${now.slice(0, 7).replace('-', '')}-${String(Math.floor(1000 + Math.random() * 9000))}`;
            const updatedTx = {
                ...tx,
                nominal: lockedNominal,
                gatewayProvider: 'simulasi',
                status: 'Berhasil',
                isSimulation: true,
                simulationNote: tx.paymentMethod === 'QRIS'
                    ? 'QRIS SIMULASI — TIDAK DAPAT DIGUNAKAN UNTUK TRANSAKSI UANG SUNGGUHAN.'
                    : 'PEMBAYARAN SIMULASI — Bukan transaksi uang sungguhan.',
                webhookVerified: true,
                paidAt: now,
                receiptNumber,
                updatedAt: now,
            };
            memStore.paymentTransactions[txIdx] = updatedTx;
            const updatedBill = this.updateItem('pembayaran_iuran', bill.id, {
                status: 'Lunas',
                metodePembayaran: updatedTx.paymentMethod,
                channelPembayaran: updatedTx.paymentChannel,
                referensiBayar: updatedTx.transactionCode,
                gatewayProvider: 'simulasi',
                gatewayTransactionId: updatedTx.gatewayTransactionId,
                activeTransactionId: updatedTx.id,
                tanggalBayar: paidDateOnly,
                waktuBayar: now,
                receiptNumber,
                diverifikasiOleh: 'Simulasi Pembayaran Digital (Terverifikasi Backend)',
                updatedAt: now,
            });
            const historyId = `rwy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const historyRecord = {
                id: historyId,
                billId: updatedBill.id,
                transactionId: updatedTx.id,
                transactionCode: updatedTx.transactionCode,
                receiptNumber,
                userId: updatedBill.userId,
                namaWarga: updatedBill.namaWarga,
                noKK: updatedBill.noKK,
                rt: updatedBill.rt,
                kategori: updatedBill.kategori,
                judulTagihan: updatedBill.judulTagihan,
                periode: updatedBill.periode,
                nominal: Math.round(Number(updatedBill.nominal)),
                metodePembayaran: updatedTx.paymentMethod,
                channelPembayaran: updatedTx.paymentChannel,
                isSimulation: true,
                status: 'Berhasil',
                keterangan: 'PEMBAYARAN SIMULASI',
                paidAt: now,
                createdAt: now,
            };
            memStore.riwayatPembayaran.unshift(historyRecord);
            return { status: 'confirmed', transaction: updatedTx, bill: updatedBill, historyRecord };
        }
        db.exec('BEGIN IMMEDIATE');
        try {
            const txRow = db
                .prepare('SELECT data_json FROM payment_transactions WHERE id = ?')
                .get(params.transactionId);
            if (!txRow) {
                db.exec('COMMIT');
                return { status: 'not_found' };
            }
            const tx = JSON.parse(txRow.data_json);
            if (tx.userId !== params.actorUserId) {
                db.exec('COMMIT');
                return { status: 'forbidden' };
            }
            const billRow = db
                .prepare('SELECT data_json FROM pembayaran_iuran WHERE id = ?')
                .get(tx.billId);
            if (!billRow) {
                db.exec('COMMIT');
                return { status: 'not_found' };
            }
            const bill = JSON.parse(billRow.data_json);
            if (bill.userId !== params.actorUserId) {
                db.exec('COMMIT');
                return { status: 'forbidden' };
            }
            if (bill.status === 'Dibatalkan') {
                db.exec('COMMIT');
                return { status: 'cancelled', transaction: tx, bill };
            }
            const existingHistory = db
                .prepare('SELECT id FROM riwayat_pembayaran WHERE bill_id = ? LIMIT 1')
                .get(bill.id);
            const existingSettledTx = db
                .prepare("SELECT id FROM payment_transactions WHERE bill_id = ? AND status = 'Berhasil' LIMIT 1")
                .get(bill.id);
            if (tx.status === 'Berhasil' || bill.status === 'Lunas' || existingHistory || existingSettledTx) {
                db.exec('COMMIT');
                return { status: 'already_paid', transaction: tx, bill };
            }
            const now = new Date().toISOString();
            const paidDateOnly = now.slice(0, 10);
            const lockedNominal = Math.round(Number(bill.nominal));
            const receiptNumber = tx.receiptNumber ||
                bill.receiptNumber ||
                `KW-SIM-RW08-${now.slice(0, 7).replace('-', '')}-${String(Math.floor(1000 + Math.random() * 9000))}`;
            const updatedTx = {
                ...tx,
                nominal: lockedNominal,
                gatewayProvider: 'simulasi',
                status: 'Berhasil',
                isSimulation: true,
                simulationNote: tx.paymentMethod === 'QRIS'
                    ? 'QRIS SIMULASI — TIDAK DAPAT DIGUNAKAN UNTUK TRANSAKSI UANG SUNGGUHAN.'
                    : 'PEMBAYARAN SIMULASI — Bukan transaksi uang sungguhan.',
                webhookVerified: true,
                paidAt: now,
                receiptNumber,
                updatedAt: now,
            };
            db.prepare(`
        UPDATE payment_transactions
        SET status = ?, data_json = ?, updated_at = ?
        WHERE id = ?
      `).run('Berhasil', JSON.stringify(updatedTx), now, updatedTx.id);
            const updatedBill = {
                ...bill,
                status: 'Lunas',
                metodePembayaran: updatedTx.paymentMethod,
                channelPembayaran: updatedTx.paymentChannel,
                referensiBayar: updatedTx.transactionCode,
                gatewayProvider: 'simulasi',
                gatewayTransactionId: updatedTx.gatewayTransactionId,
                activeTransactionId: updatedTx.id,
                tanggalBayar: paidDateOnly,
                waktuBayar: now,
                receiptNumber,
                diverifikasiOleh: 'Simulasi Pembayaran Digital (Terverifikasi Backend)',
                updatedAt: now,
            };
            db.prepare(`
        UPDATE pembayaran_iuran
        SET data_json = ?, updated_at = ?
        WHERE id = ?
      `).run(JSON.stringify(updatedBill), now, updatedBill.id);
            const historyId = `rwy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const historyRecord = {
                id: historyId,
                billId: updatedBill.id,
                transactionId: updatedTx.id,
                transactionCode: updatedTx.transactionCode,
                receiptNumber,
                userId: updatedBill.userId,
                namaWarga: updatedBill.namaWarga,
                noKK: updatedBill.noKK,
                rt: updatedBill.rt,
                kategori: updatedBill.kategori,
                judulTagihan: updatedBill.judulTagihan,
                periode: updatedBill.periode,
                nominal: Math.round(Number(updatedBill.nominal)),
                metodePembayaran: updatedTx.paymentMethod,
                channelPembayaran: updatedTx.paymentChannel,
                isSimulation: true,
                status: 'Berhasil',
                keterangan: 'PEMBAYARAN SIMULASI',
                paidAt: now,
                createdAt: now,
            };
            db.prepare(`
        INSERT INTO riwayat_pembayaran (
          id, bill_id, transaction_id, user_id, transaction_code, receipt_number, data_json, paid_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(historyId, updatedBill.id, updatedTx.id, updatedBill.userId, updatedTx.transactionCode, receiptNumber, JSON.stringify(historyRecord), now, now);
            db.exec('COMMIT');
            return {
                status: 'confirmed',
                transaction: updatedTx,
                bill: updatedBill,
                historyRecord,
            };
        }
        catch (err) {
            try {
                db.exec('ROLLBACK');
            }
            catch { }
            throw err;
        }
    },
};
