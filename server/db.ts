import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import {
  INITIAL_USERS,
  INITIAL_PENGURUS,
  INITIAL_JUMANTIK,
  INITIAL_DASAWISMA,
  INITIAL_KEAMANAN,
  INITIAL_KEBERSIHAN,
  INITIAL_ASET,
  INITIAL_PEMINJAMAN,
  INITIAL_EVALUASI,
  INITIAL_NOTIFICATIONS,
  INITIAL_RT_UNITS,
  INITIAL_KELUARGA,
  INITIAL_WARGA,
  INITIAL_PENGAJUAN_SURAT,
  INITIAL_PEMBAYARAN_IURAN,
  INITIAL_PENGADUAN,
  INITIAL_PENGUMUMAN,
  INITIAL_KEGIATAN,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_SYSTEM_SETTINGS,
  INITIAL_PAYMENT_METHODS,
} from '../src/data/mockData';
import { INITIAL_LAPORAN_CONFIG } from '../src/context/RWContext';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_FILE = path.join(DATA_DIR, 'simrw.db');
const db = new DatabaseSync(DB_FILE);

// Enable WAL mode for high-concurrency read/write
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Initialize Tables
function initSchema() {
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
  } catch {}
  try {
    db.exec(`ALTER TABLE users ADD COLUMN updated_at TEXT`);
  } catch {}
}

// Seed initial database data
function seedInitialData() {
  const defaultPasswordHash = bcrypt.hashSync('admin123', 8);
  const findUserStmt = db.prepare('SELECT id FROM users WHERE email = ?');
  const insertUserStmt = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, role_title, phone, rt_number, avatar_url, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const u of INITIAL_USERS) {
    const existing = findUserStmt.get(u.email.toLowerCase());
    if (!existing) {
      insertUserStmt.run(
        u.id,
        u.name,
        u.email.toLowerCase(),
        defaultPasswordHash,
        u.role,
        u.roleTitle,
        u.phone,
        u.rtNumber,
        u.avatarUrl || '',
        'active',
        new Date().toISOString(),
        new Date().toISOString()
      );
    }
  }

  // One-time migration: ensure legacy user-1 (Ketua RW) becomes pengurus_rw while user-admin is the sole initial admin
  db.exec(`CREATE TABLE IF NOT EXISTS _migrations (key TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`);
  const migApplied = db.prepare('SELECT key FROM _migrations WHERE key = ?').get('rbac_3tier_v1');
  if (!migApplied) {
    db.prepare(`UPDATE users SET role = 'pengurus_rw', updated_at = ? WHERE id = 'user-1' AND role = 'admin'`).run(
      new Date().toISOString()
    );
    db.prepare('INSERT INTO _migrations (key, applied_at) VALUES (?, ?)').run(
      'rbac_3tier_v1',
      new Date().toISOString()
    );
  }

  // Seed Entities
  const seedEntity = (tableName: string, items: any[]) => {
    const row = db.prepare(`SELECT COUNT(*) as count FROM ${tableName}`).get() as { count: number };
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

  // One-time migration: ensure Ketua RW (user-1) has canonical role 'ketua_rw' without touching real user accounts
  const mig5RoleApplied = db.prepare('SELECT key FROM _migrations WHERE key = ?').get('rbac_5role_v1');
  if (!mig5RoleApplied) {
    db.prepare(`UPDATE users SET role = 'ketua_rw', role_title = 'Ketua RW 08', updated_at = ? WHERE id = 'user-1' AND role IN ('admin', 'pengurus_rw')`).run(
      new Date().toISOString()
    );
    db.prepare('INSERT INTO _migrations (key, applied_at) VALUES (?, ?)').run(
      'rbac_5role_v1',
      new Date().toISOString()
    );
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

  // Seed Laporan Config
  const lapRow = db.prepare('SELECT COUNT(*) as count FROM laporan_config').get() as { count: number };
  if (lapRow.count === 0) {
    db.prepare('INSERT INTO laporan_config (id, data_json, updated_at) VALUES (?, ?, ?)')
      .run('default', JSON.stringify(INITIAL_LAPORAN_CONFIG), new Date().toISOString());
  }

  // Seed System Settings
  const sysRow = db.prepare('SELECT COUNT(*) as count FROM system_settings').get() as { count: number };
  if (sysRow.count === 0) {
    db.prepare('INSERT INTO system_settings (id, data_json, updated_at) VALUES (?, ?, ?)')
      .run('default', JSON.stringify(INITIAL_SYSTEM_SETTINGS), new Date().toISOString());
  }

  // Seed Activity Logs
  const logRow = db.prepare('SELECT COUNT(*) as count FROM activity_logs').get() as { count: number };
  if (logRow.count === 0) {
    const logStmt = db.prepare('INSERT INTO activity_logs (id, data_json, created_at) VALUES (?, ?, ?)');
    for (const l of INITIAL_ACTIVITY_LOGS) {
      logStmt.run(l.id, JSON.stringify(l), l.timestamp);
    }
  }

  // Seed Notifications
  const notifRow = db.prepare('SELECT COUNT(*) as count FROM notifications').get() as { count: number };
  if (notifRow.count === 0) {
    const notifStmt = db.prepare('INSERT INTO notifications (id, user_id, data_json, created_at) VALUES (?, ?, ?, ?)');
    for (const n of INITIAL_NOTIFICATIONS) {
      notifStmt.run(n.id, null, JSON.stringify(n), new Date().toISOString());
    }
  }

  // Seed Digital Payment Methods
  const pmRow = db.prepare('SELECT COUNT(*) as count FROM payment_methods').get() as { count: number };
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

  // One-time migration: normalize legacy cash/manual payment statuses into digital payment statuses
  const payMigApplied = db.prepare('SELECT key FROM _migrations WHERE key = ?').get('payment_digital_v1');
  if (!payMigApplied) {
    const existingBills = db.prepare('SELECT id, data_json FROM pembayaran_iuran').all() as any[];
    const updateBillStmt = db.prepare('UPDATE pembayaran_iuran SET data_json = ?, updated_at = ? WHERE id = ?');
    const now = new Date().toISOString();

    for (const row of existingBills) {
      try {
        const parsed = JSON.parse(row.data_json);
        let changed = false;

        if (parsed.status === 'Belum Lunas') {
          parsed.status = 'Belum Dibayar';
          changed = true;
        } else if (parsed.status === 'Menunggu Konfirmasi') {
          parsed.status = 'Menunggu Pembayaran';
          changed = true;
        } else if (parsed.status === 'Ditolak') {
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
      } catch {}
    }

    db.prepare('INSERT INTO _migrations (key, applied_at) VALUES (?, ?)').run('payment_digital_v1', now);
  }

  // One-time migration: refresh payment_methods to explicit Simulasi labels & descriptions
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
    // Seed initial riwayat_pembayaran row for settled sample bill iur-1 if missing
    const iur1Row = db.prepare('SELECT data_json FROM pembayaran_iuran WHERE id = ?').get('iur-1') as any;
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
      } catch {}
    }
    db.prepare('INSERT INTO _migrations (key, applied_at) VALUES (?, ?)').run('payment_simulation_v1', now);
  }

  // One-time migration: refresh payment_methods for standalone QRIS Simulasi Mandiri (preserves all historical bills/transactions)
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

// Run schema & initial seed
initSchema();
seedInitialData();

// --- Database Operations ---

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: string;
  roleTitle: string;
  phone: string;
  rtNumber: string;
  avatarUrl?: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt?: string;
}

export function formatSafeUser(row: any): SafeUser {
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

export const dbService = {
  // Users
  getUserByEmail(email: string) {
    return db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email) as any;
  },

  getUserById(id: string) {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  },

  getAllUsers(): SafeUser[] {
    const rows = db.prepare('SELECT * FROM users ORDER BY created_at ASC').all() as any[];
    return rows.map(formatSafeUser);
  },

  createUser(params: {
    id?: string;
    name: string;
    email: string;
    password: string;
    role: string;
    roleTitle: string;
    phone: string;
    rtNumber: string;
    status?: 'active' | 'inactive';
    avatarUrl?: string;
  }): SafeUser {
    const id = params.id && String(params.id).trim()
      ? String(params.id).trim()
      : `user-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const passwordHash = bcrypt.hashSync(params.password, 8);
    const createdAt = new Date().toISOString();
    const status = params.status || 'active';

    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, role_title, phone, rt_number, avatar_url, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      params.name,
      params.email.toLowerCase(),
      passwordHash,
      params.role,
      params.roleTitle,
      params.phone || '',
      params.rtNumber || 'RT 01',
      params.avatarUrl || '',
      status,
      createdAt,
      createdAt
    );

    const newUser = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
    return formatSafeUser(newUser);
  },

  updateUserProfile(userId: string, data: { name?: string; phone?: string; rtNumber?: string; avatarUrl?: string }): SafeUser | null {
    const user = this.getUserById(userId);
    if (!user) return null;

    const name = data.name !== undefined ? data.name : user.name;
    const phone = data.phone !== undefined ? data.phone : user.phone;
    const rtNumber = data.rtNumber !== undefined ? data.rtNumber : user.rt_number;
    const avatarUrl = data.avatarUrl !== undefined ? data.avatarUrl : user.avatar_url;
    const updatedAt = new Date().toISOString();

    db.prepare(`
      UPDATE users
      SET name = ?, phone = ?, rt_number = ?, avatar_url = ?, updated_at = ?
      WHERE id = ?
    `).run(name, phone, rtNumber, avatarUrl, updatedAt, userId);

    const updated = this.getUserById(userId);
    return formatSafeUser(updated);
  },

  updateUserPassword(userId: string, newPasswordHash: string): boolean {
    const user = this.getUserById(userId);
    if (!user) return false;
    const updatedAt = new Date().toISOString();

    db.prepare(`
      UPDATE users
      SET password_hash = ?, updated_at = ?
      WHERE id = ?
    `).run(newPasswordHash, updatedAt, userId);

    return true;
  },

  updateUserByAdmin(userId: string, data: {
    name?: string;
    email?: string;
    role?: string;
    roleTitle?: string;
    phone?: string;
    rtNumber?: string;
    status?: 'active' | 'inactive';
    avatarUrl?: string;
    password?: string;
  }): SafeUser | null {
    const user = this.getUserById(userId);
    if (!user) return null;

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

    db.prepare(`
      UPDATE users
      SET name = ?, email = ?, password_hash = ?, role = ?, role_title = ?, phone = ?, rt_number = ?, avatar_url = ?, status = ?, updated_at = ?
      WHERE id = ?
    `).run(name, email, passwordHash, role, roleTitle, phone, rtNumber, avatarUrl, status, updatedAt, userId);

    const updated = this.getUserById(userId);
    return formatSafeUser(updated);
  },

  deleteUser(userId: string): boolean {
    const user = this.getUserById(userId);
    if (!user) return false;

    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    return true;
  },

  // Sessions
  createSession(userId: string): string {
    const token = `tok_${Date.now()}_${Math.random().toString(36).substring(2, 12)}_${Math.random().toString(36).substring(2, 12)}`;
    const createdAt = new Date().toISOString();
    // 30 days expiration
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    db.prepare(`
      INSERT INTO sessions (token, user_id, created_at, expires_at)
      VALUES (?, ?, ?, ?)
    `).run(token, userId, createdAt, expiresAt);

    return token;
  },

  getUserByToken(token: string): SafeUser | null {
    if (!token) return null;
    const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token) as any;
    if (!session) return null;

    if (new Date(session.expires_at) < new Date()) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      return null;
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id) as any;
    return user ? formatSafeUser(user) : null;
  },

  clearUserSessions(userId: string) {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  },

  deleteSession(token: string) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  },

  getUserCount(): number {
    const row = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
    return Number(row?.count ?? 0);
  },

  // Entities CRUD (table names validated against allowlist)
  _assertTable(tableName: string) {
    const ALLOWED = new Set([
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
    if (!ALLOWED.has(tableName)) {
      throw new Error(`Invalid table name: ${tableName}`);
    }
  },

  getAll(tableName: string): any[] {
    this._assertTable(tableName);
    const rows = db.prepare(`SELECT data_json FROM ${tableName} ORDER BY updated_at DESC`).all() as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  },

  getById(tableName: string, id: string): any | null {
    this._assertTable(tableName);
    const row = db.prepare(`SELECT data_json FROM ${tableName} WHERE id = ?`).get(id) as any;
    return row ? JSON.parse(row.data_json) : null;
  },

  insertItem(tableName: string, item: any, createdBy: string = 'system') {
    this._assertTable(tableName);
    const id = item.id || `${tableName.slice(0, 3)}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const itemWithId = { ...item, id };
    const now = new Date().toISOString();

    db.prepare(`
      INSERT OR REPLACE INTO ${tableName} (id, data_json, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, JSON.stringify(itemWithId), createdBy, now, now);

    return itemWithId;
  },

  updateItem(tableName: string, id: string, patch: any) {
    this._assertTable(tableName);
    const existing = this.getById(tableName, id);
    if (!existing) return null;

    const merged = { ...existing, ...patch, id };
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE ${tableName}
      SET data_json = ?, updated_at = ?
      WHERE id = ?
    `).run(JSON.stringify(merged), now, id);

    return merged;
  },

  deleteItem(tableName: string, id: string): boolean {
    this._assertTable(tableName);
    const res = db.prepare(`DELETE FROM ${tableName} WHERE id = ?`).run(id);
    return (res.changes ?? 0) > 0;
  },

  deleteBatch(tableName: string, ids: string[]): number {
    this._assertTable(tableName);
    if (!ids || ids.length === 0) return 0;
    const placeholders = ids.map(() => '?').join(',');
    const stmt = db.prepare(`DELETE FROM ${tableName} WHERE id IN (${placeholders})`);
    const res = stmt.run(...ids);
    return Number(res.changes ?? 0);
  },

  // Laporan Config
  getLaporanConfig() {
    const row = db.prepare('SELECT data_json FROM laporan_config WHERE id = ?').get('default') as any;
    return row ? JSON.parse(row.data_json) : INITIAL_LAPORAN_CONFIG;
  },

  updateLaporanConfig(config: any) {
    const existing = this.getLaporanConfig();
    const updated = { ...existing, ...config };
    const now = new Date().toISOString();

    db.prepare(`
      INSERT OR REPLACE INTO laporan_config (id, data_json, updated_at)
      VALUES (?, ?, ?)
    `).run('default', JSON.stringify(updated), now);

    return updated;
  },

  // Notifications
  getNotifications(): any[] {
    const rows = db.prepare('SELECT data_json FROM notifications ORDER BY created_at DESC LIMIT 80').all() as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  },

  addNotification(notif: any, userId?: string) {
    const id = notif.id || `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const item = {
      ...notif,
      id,
      dibaca: Boolean(notif.dibaca),
      waktu: notif.waktu || 'Baru saja',
      createdAt: notif.createdAt || now,
    };

    db.prepare('INSERT OR REPLACE INTO notifications (id, user_id, data_json, created_at) VALUES (?, ?, ?, ?)')
      .run(id, userId || item.targetUserId || null, JSON.stringify(item), now);

    return item;
  },

  markNotificationRead(id: string) {
    const row = db.prepare('SELECT data_json FROM notifications WHERE id = ?').get(id) as any;
    if (row) {
      const data = JSON.parse(row.data_json);
      data.dibaca = true;
      db.prepare('UPDATE notifications SET data_json = ? WHERE id = ?').run(JSON.stringify(data), id);
      return true;
    }
    return false;
  },

  markAllNotificationsRead() {
    const rows = db.prepare('SELECT id, data_json FROM notifications').all() as any[];
    const updateStmt = db.prepare('UPDATE notifications SET data_json = ? WHERE id = ?');
    for (const r of rows) {
      const data = JSON.parse(r.data_json);
      data.dibaca = true;
      updateStmt.run(JSON.stringify(data), r.id);
    }
  },

  // System Settings (Admin Only)
  getSystemSettings() {
    const row = db.prepare('SELECT data_json FROM system_settings WHERE id = ?').get('default') as any;
    return row ? JSON.parse(row.data_json) : INITIAL_SYSTEM_SETTINGS;
  },

  updateSystemSettings(patch: any, actorName?: string) {
    const existing = this.getSystemSettings();
    const updated = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
      updatedBy: actorName || existing.updatedBy || 'Administrator',
    };
    db.prepare('INSERT OR REPLACE INTO system_settings (id, data_json, updated_at) VALUES (?, ?, ?)')
      .run('default', JSON.stringify(updated), updated.updatedAt);
    return updated;
  },

  // Activity Audit Logs (Admin Only)
  getActivityLogs(limit = 150): any[] {
    const rows = db.prepare('SELECT data_json FROM activity_logs ORDER BY created_at DESC LIMIT ?').all(limit) as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  },

  addActivityLog(entry: {
    actorId: string;
    actorName: string;
    actorRole: string;
    action: string;
    module: string;
    description: string;
    targetId?: string;
  }) {
    const id = `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const timestamp = new Date().toISOString();
    const record = { id, timestamp, ...entry };
    db.prepare('INSERT INTO activity_logs (id, data_json, created_at) VALUES (?, ?, ?)')
      .run(id, JSON.stringify(record), timestamp);
    return record;
  },

  // Digital Payment Methods & Transactions
  getPaymentMethods(): any[] {
    const rows = db.prepare('SELECT data_json FROM payment_methods WHERE is_active = 1 ORDER BY id ASC').all() as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  },

  getPaymentTransactions(): any[] {
    const rows = db.prepare('SELECT data_json FROM payment_transactions ORDER BY created_at DESC').all() as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  },

  getPaymentTransactionById(id: string): any | null {
    const row = db.prepare('SELECT data_json FROM payment_transactions WHERE id = ?').get(id) as any;
    return row ? JSON.parse(row.data_json) : null;
  },

  getPaymentTransactionByCode(transactionCode: string): any | null {
    const row = db
      .prepare('SELECT data_json FROM payment_transactions WHERE transaction_code = ?')
      .get(transactionCode) as any;
    return row ? JSON.parse(row.data_json) : null;
  },

  createPaymentTransaction(tx: any) {
    const now = tx.createdAt || new Date().toISOString();
    db.prepare(`
      INSERT INTO payment_transactions (
        id, bill_id, user_id, transaction_code, gateway_transaction_id, status, data_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      tx.id,
      tx.billId,
      tx.userId,
      tx.transactionCode,
      tx.gatewayTransactionId || null,
      tx.status,
      JSON.stringify(tx),
      now,
      tx.updatedAt || now
    );
    return tx;
  },

  updatePaymentTransactionAndBillAtomic(params: {
    transactionCode: string;
    gatewayStatus: 'Menunggu Pembayaran' | 'Sedang Diproses' | 'Berhasil' | 'Kedaluwarsa' | 'Gagal';
    billStatus: 'Menunggu Pembayaran' | 'Sedang Diproses' | 'Lunas' | 'Kedaluwarsa' | 'Gagal';
    paidAt?: string;
    gatewayTransactionId?: string;
    verifyAmount?: number;
    webhookVerified?: boolean;
    webhookEventKey?: string;
    gatewayProvider?: 'midtrans' | 'xendit';
  }): {
    found: boolean;
    alreadyProcessed: boolean;
    amountMismatch: boolean;
    transaction?: any;
    bill?: any;
  } {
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
        .get(params.transactionCode) as any;

      if (!txRow) {
        db.exec('COMMIT');
        return { found: false, alreadyProcessed: false, amountMismatch: false };
      }

      const tx = JSON.parse(txRow.data_json);
      const billRow = db
        .prepare('SELECT data_json FROM pembayaran_iuran WHERE id = ?')
        .get(tx.billId) as any;

      if (!billRow) {
        db.exec('COMMIT');
        return { found: false, alreadyProcessed: false, amountMismatch: false };
      }

      const bill = JSON.parse(billRow.data_json);

      // Verify gross amount against database record (prevent amount tampering)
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

      // Strict idempotency: if already settled as Berhasil & Lunas, never double-process
      if (tx.status === 'Berhasil' && bill.status === 'Lunas') {
        if (params.webhookEventKey) {
          db.prepare(
            'INSERT OR IGNORE INTO webhook_events (event_key, provider, transaction_code, status, processed_at) VALUES (?, ?, ?, ?, ?)'
          ).run(
            params.webhookEventKey,
            params.gatewayProvider || tx.gatewayProvider || 'gateway',
            params.transactionCode,
            params.gatewayStatus,
            new Date().toISOString()
          );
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
      const receiptNumber =
        params.gatewayStatus === 'Berhasil'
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
      `).run(
        updatedTx.status,
        updatedTx.gatewayTransactionId || null,
        JSON.stringify(updatedTx),
        now,
        updatedTx.id
      );

      // Do not regress an already-paid or cancelled bill if a stale non-success transaction callback arrives
      let updatedBill = bill;
      const shouldUpdateBill =
        bill.status !== 'Lunas' &&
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
        db.prepare(
          'INSERT OR IGNORE INTO webhook_events (event_key, provider, transaction_code, status, processed_at) VALUES (?, ?, ?, ?, ?)'
        ).run(
          params.webhookEventKey,
          params.gatewayProvider || updatedTx.gatewayProvider || 'gateway',
          params.transactionCode,
          params.gatewayStatus,
          now
        );
      }

      db.exec('COMMIT');
      return {
        found: true,
        alreadyProcessed: false,
        amountMismatch: false,
        transaction: updatedTx,
        bill: updatedBill,
      };
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {}
      throw err;
    }
  },

  // Master Iuran Definitions & Simulation History
  saveIuranMaster(record: any) {
    const now = record.createdAt || new Date().toISOString();
    db.prepare(`
      INSERT OR REPLACE INTO iuran (id, data_json, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(record.id, JSON.stringify(record), record.createdByUserId || null, now, now);
    return record;
  },

  getIuranMasterList(): any[] {
    const rows = db.prepare('SELECT data_json FROM iuran ORDER BY created_at DESC').all() as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  },

  getRiwayatPembayaran(userId?: string): any[] {
    const rows = userId
      ? (db.prepare('SELECT data_json FROM riwayat_pembayaran WHERE user_id = ? ORDER BY paid_at DESC').all(userId) as any[])
      : (db.prepare('SELECT data_json FROM riwayat_pembayaran ORDER BY paid_at DESC').all() as any[]);
    return rows.map((r) => JSON.parse(r.data_json));
  },

  confirmSimulationPaymentAtomic(params: {
    transactionId: string;
    actorUserId: string;
  }): {
    status: 'confirmed' | 'not_found' | 'forbidden' | 'already_paid' | 'cancelled';
    transaction?: any;
    bill?: any;
    historyRecord?: any;
  } {
    db.exec('BEGIN IMMEDIATE');
    try {
      const txRow = db
        .prepare('SELECT data_json FROM payment_transactions WHERE id = ?')
        .get(params.transactionId) as any;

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
        .get(tx.billId) as any;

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

      // Strict anti-double-payment check against transaction, bill, other settled tx for bill, & riwayat_pembayaran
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
      const receiptNumber =
        tx.receiptNumber ||
        bill.receiptNumber ||
        `KW-SIM-RW08-${now.slice(0, 7).replace('-', '')}-${String(Math.floor(1000 + Math.random() * 9000))}`;

      const updatedTx = {
        ...tx,
        nominal: lockedNominal,
        gatewayProvider: 'simulasi',
        status: 'Berhasil',
        isSimulation: true,
        simulationNote:
          tx.paymentMethod === 'QRIS'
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
        status: 'Berhasil' as const,
        keterangan: 'PEMBAYARAN SIMULASI',
        paidAt: now,
        createdAt: now,
      };

      db.prepare(`
        INSERT INTO riwayat_pembayaran (
          id, bill_id, transaction_id, user_id, transaction_code, receipt_number, data_json, paid_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        historyId,
        updatedBill.id,
        updatedTx.id,
        updatedBill.userId,
        updatedTx.transactionCode,
        receiptNumber,
        JSON.stringify(historyRecord),
        now,
        now
      );

      db.exec('COMMIT');
      return {
        status: 'confirmed',
        transaction: updatedTx,
        bill: updatedBill,
        historyRecord,
      };
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {}
      throw err;
    }
  },
};
