/**
 * API Service for communicating with Express / Vercel Serverless + Supabase Backend
 */
import {
  DigitalPaymentMethod,
  PaymentGatewayStatus,
  PaymentMethodOption,
  PaymentReceiptData,
  PaymentTransactionRecord,
  PembayaranIuranRecord,
  PublicStats,
  RiwayatPembayaranRecord,
} from '../types';

const API_BASE = '/api';
const TOKEN_KEY = 'sim_rw_auth_token_v1';

export interface ApiMutationResult<T = any> {
  success: boolean;
  status: number;
  networkError?: boolean;
  nonJson?: boolean;
  data?: T;
  message?: string;
  code?: string;
  missingEnvVars?: string[];
  reused?: boolean;
  alreadySettled?: boolean;
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch (e) {
    console.error('Failed to set auth token', e);
  }
}

function getHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function stripHtmlAndCompact(raw: string, maxLen = 180): string {
  const text = raw
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen) + '...';
}

export async function parseApiResponse<T = any>(
  res: Response,
  fallbackErrorMessage = 'Permintaan ke server gagal diproses.'
): Promise<{
  success: boolean;
  status: number;
  nonJson?: boolean;
  message?: string;
  code?: string;
  missingEnvVars?: string[];
  data?: T;
  token?: string;
  user?: any;
  reused?: boolean;
  alreadySettled?: boolean;
  [key: string]: any;
}> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text().catch(() => '');
  const trimmed = rawText.trim();

  if (!trimmed) {
    if (res.ok) {
      return { success: true, status: res.status };
    }
    return {
      success: false,
      status: res.status,
      nonJson: true,
      message: `${fallbackErrorMessage} (HTTP ${res.status}, respons kosong dari server).`,
    };
  }

  const looksLikeJson =
    contentType.includes('application/json') ||
    contentType.includes('+json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (looksLikeJson) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const isOk = res.ok && parsed.success !== false;
        return {
          ...parsed,
          status: res.status,
          success: isOk,
          message:
            parsed.message ||
            parsed.error ||
            (!isOk ? `${fallbackErrorMessage} (HTTP ${res.status})` : undefined),
        };
      }
      return {
        success: res.ok,
        status: res.status,
        data: parsed as T,
      };
    } catch {
      // Fall through cleanly to non-JSON error handling if payload is malformed JSON
    }
  }

  // Handle plain text or HTML error pages cleanly (e.g., Vercel 404 "The page could not be found" or HTML 502)
  const snippet = stripHtmlAndCompact(trimmed);
  const lower = snippet.toLowerCase();
  let friendlyMessage: string;

  if (res.status === 404 || lower.includes('the page could not be found') || lower.includes('not_found')) {
    friendlyMessage =
      'Endpoint API backend tidak ditemukan (HTTP 404). Pastikan fungsi serverless /api/* dan vercel.json sudah ter-deploy.';
  } else if (res.status >= 500) {
    friendlyMessage = `Server backend mengalami kesalahan (HTTP ${res.status}): ${snippet || fallbackErrorMessage}`;
  } else {
    friendlyMessage = `Respons server bukan JSON (HTTP ${res.status}${contentType ? `, ${contentType}` : ''}): ${snippet || fallbackErrorMessage}`;
  }

  return {
    success: false,
    status: res.status,
    nonJson: true,
    message: friendlyMessage,
  };
}

export const apiService = {
  // --- Public Landing Page Stats (Zero PII) ---
  async fetchPublicStats(): Promise<{ success: boolean; data?: PublicStats; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/public-stats`);
      const parsed = await parseApiResponse<PublicStats>(res, 'Gagal memuat statistik server');
      return {
        success: parsed.success,
        data: parsed.data,
        message: parsed.message,
      };
    } catch (err: any) {
      return {
        success: false,
        message: 'Gagal terhubung ke server statistik: ' + (err?.message || 'Network error'),
      };
    }
  },

  // --- Auth APIs ---
  async login(
    email: string,
    password: string
  ): Promise<{ success: boolean; message?: string; token?: string; user?: any; status?: number }> {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await parseApiResponse(res, 'Gagal masuk ke sistem');
      if (data.success && data.token) {
        setAuthToken(data.token);
      }
      return data;
    } catch (err: any) {
      return { success: false, status: 0, message: 'Gagal terhubung ke server: ' + (err?.message || 'Network error') };
    }
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    role: string;
    roleTitle?: string;
    phone?: string;
    rtNumber?: string;
  }): Promise<{ success: boolean; message?: string; token?: string; user?: any; status?: number; code?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await parseApiResponse(res, 'Pendaftaran akun gagal diproses oleh server');
      if (data.success && data.token) {
        setAuthToken(data.token);
      }
      return data;
    } catch (err: any) {
      return { success: false, status: 0, message: 'Gagal mendaftar (kendala jaringan): ' + (err?.message || 'Network error') };
    }
  },

  async quickSwitch(userId: string): Promise<{ success: boolean; token?: string; user?: any; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/quick-switch`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ userId }),
      });
      const data = await parseApiResponse(res, 'Gagal beralih akun');
      if (data.success && data.token) {
        setAuthToken(data.token);
      }
      return data;
    } catch (err: any) {
      return { success: false, message: err?.message };
    }
  },

  async logout(): Promise<void> {
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: getHeaders(),
      });
    } catch (err) {
      console.warn('Logout request failed', err);
    } finally {
      setAuthToken(null);
    }
  },

  async getMe(): Promise<{ success: boolean; user?: any; status?: number; message?: string }> {
    try {
      const token = getAuthToken();
      if (!token) return { success: false, status: 401 };
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: getHeaders(),
      });
      const data = await parseApiResponse(res, 'Gagal memverifikasi sesi');
      return { ...data, status: res.status };
    } catch {
      return { success: false, status: 0 };
    }
  },

  async getAllUsers(): Promise<any[]> {
    try {
      const token = getAuthToken();
      if (!token) return [];
      const res = await fetch(`${API_BASE}/auth/users`, {
        headers: getHeaders(),
      });
      const json = await parseApiResponse<any[]>(res, 'Gagal memuat daftar pengguna');
      return json.success && Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      console.warn('Failed to load users from DB', err);
      return [];
    }
  },

  async updateProfile(data: {
    name: string;
    phone?: string;
    rtNumber?: string;
    avatarUrl?: string;
  }): Promise<{ success: boolean; message?: string; user?: any }> {
    try {
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return await parseApiResponse(res, 'Gagal memperbarui profil');
    } catch (err: any) {
      return { success: false, message: 'Gagal memperbarui profil: ' + (err?.message || 'Network error') };
    }
  },

  async changePassword(data: {
    currentPassword?: string;
    oldPassword?: string;
    newPassword: string;
  }): Promise<{ success: boolean; message?: string; user?: any }> {
    try {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({
          currentPassword: data.currentPassword || data.oldPassword,
          newPassword: data.newPassword,
        }),
      });
      return await parseApiResponse(res, 'Gagal mengubah kata sandi');
    } catch (err: any) {
      return { success: false, message: 'Gagal mengubah kata sandi: ' + (err?.message || 'Network error') };
    }
  },

  async fetchUsers(params?: { search?: string; role?: string; status?: string }): Promise<any[]> {
    try {
      const query = new URLSearchParams();
      if (params?.search) query.append('search', params.search);
      if (params?.role) query.append('role', params.role);
      if (params?.status) query.append('status', params.status);

      const res = await fetch(`${API_BASE}/users?${query.toString()}`, {
        headers: getHeaders(),
      });
      const json = await parseApiResponse<any[]>(res, 'Gagal memuat data pengguna');
      return json.success && Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      console.warn('Failed to fetch users', err);
      return [];
    }
  },

  async createUserByAdmin(data: {
    name: string;
    email: string;
    password: string;
    role: string;
    roleTitle?: string;
    phone?: string;
    rtNumber?: string;
    status?: 'active' | 'inactive';
    avatarUrl?: string;
  }): Promise<{ success: boolean; message?: string; data?: any }> {
    try {
      const res = await fetch(`${API_BASE}/users`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return await parseApiResponse(res, 'Gagal menambahkan pengguna');
    } catch (err: any) {
      return { success: false, message: 'Gagal menambahkan pengguna: ' + (err?.message || 'Network error') };
    }
  },

  async updateUserByAdmin(
    userId: string,
    data: {
      name?: string;
      email?: string;
      role?: string;
      roleTitle?: string;
      phone?: string;
      rtNumber?: string;
      status?: 'active' | 'inactive';
      avatarUrl?: string;
      password?: string;
    }
  ): Promise<{ success: boolean; message?: string; data?: any }> {
    try {
      const res = await fetch(`${API_BASE}/users/${userId}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return await parseApiResponse(res, 'Gagal memperbarui pengguna');
    } catch (err: any) {
      return { success: false, message: 'Gagal memperbarui pengguna: ' + (err?.message || 'Network error') };
    }
  },

  async toggleUserStatus(
    userId: string,
    status: 'active' | 'inactive'
  ): Promise<{ success: boolean; message?: string; data?: any }> {
    try {
      const res = await fetch(`${API_BASE}/users/${userId}/status`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      return await parseApiResponse(res, 'Gagal mengubah status akun');
    } catch (err: any) {
      return { success: false, message: 'Gagal mengubah status akun: ' + (err?.message || 'Network error') };
    }
  },

  async deleteUserByAdmin(userId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/users/${userId}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      return await parseApiResponse(res, 'Gagal menghapus pengguna');
    } catch (err: any) {
      return { success: false, message: 'Gagal menghapus pengguna: ' + (err?.message || 'Network error') };
    }
  },

  // --- Initial Synchronized State from Backend (Authenticated) ---
  async loadInitialState(): Promise<any | null> {
    try {
      const token = getAuthToken();
      if (!token) return null;
      const res = await fetch(`${API_BASE}/initial-state`, {
        headers: getHeaders(),
      });
      const json = await parseApiResponse(res, 'Gagal memuat state awal');
      return json.success ? json.data : null;
    } catch (err) {
      console.warn('Failed to load initial state from DB, using cache', err);
      return null;
    }
  },

  // --- Entity CRUD Operations ---
  async createItem<T = any>(endpoint: string, item: any): Promise<ApiMutationResult<T>> {
    try {
      const res = await fetch(`${API_BASE}/${endpoint}`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(item),
      });
      const json = await parseApiResponse<T>(res, 'Gagal menyimpan data');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async updateItem<T = any>(endpoint: string, id: string, patch: any): Promise<ApiMutationResult<T>> {
    try {
      const res = await fetch(`${API_BASE}/${endpoint}/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(patch),
      });
      const json = await parseApiResponse<T>(res, 'Gagal memperbarui data');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async deleteItem(endpoint: string, id: string): Promise<ApiMutationResult<void>> {
    try {
      const res = await fetch(`${API_BASE}/${endpoint}/${id}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      const json = await parseApiResponse<void>(res, 'Gagal menghapus data');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async deleteBatch(endpoint: string, ids: string[]): Promise<ApiMutationResult<void>> {
    try {
      const res = await fetch(`${API_BASE}/${endpoint}/delete-batch`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ ids }),
      });
      const json = await parseApiResponse<void>(res, 'Gagal menghapus data massal');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async updateLaporanConfig(config: any): Promise<ApiMutationResult<any>> {
    try {
      const res = await fetch(`${API_BASE}/laporan-config`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(config),
      });
      const json = await parseApiResponse(res, 'Gagal memperbarui konfigurasi laporan');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async createNotification(notif: any): Promise<ApiMutationResult<any>> {
    try {
      const res = await fetch(`${API_BASE}/notifications`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(notif),
      });
      const json = await parseApiResponse(res, 'Gagal membuat notifikasi');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message,
      };
    }
  },

  async markNotificationRead(id: string): Promise<void> {
    try {
      await fetch(`${API_BASE}/notifications/${id}/read`, {
        method: 'PUT',
        headers: getHeaders(),
      });
    } catch (e) {
      console.warn('Failed to mark notification read in DB', e);
    }
  },

  async markAllNotificationsRead(): Promise<void> {
    try {
      await fetch(`${API_BASE}/notifications/read-all`, {
        method: 'PUT',
        headers: getHeaders(),
      });
    } catch (e) {
      console.warn('Failed to mark all notifications read in DB', e);
    }
  },

  async fetchActivityLogs(): Promise<{ success: boolean; data?: any[]; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/activity-logs`, {
        headers: getHeaders(),
      });
      return await parseApiResponse(res, 'Gagal memuat log aktivitas');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memuat log aktivitas' };
    }
  },

  async fetchSystemSettings(): Promise<{ success: boolean; data?: any; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/system-settings`, {
        headers: getHeaders(),
      });
      return await parseApiResponse(res, 'Gagal memuat pengaturan sistem');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memuat pengaturan sistem' };
    }
  },

  async updateSystemSettings(patch: Record<string, any>): Promise<ApiMutationResult<any>> {
    try {
      const res = await fetch(`${API_BASE}/system-settings`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(patch),
      });
      const json = await parseApiResponse(res, 'Gagal memperbarui pengaturan sistem');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  // --- Digital Payments & Gateway Billing APIs ---
  async fetchPaymentGatewayStatus(): Promise<{ success: boolean; data?: PaymentGatewayStatus; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/payments/gateway-status`, {
        headers: getHeaders(),
      });
      return await parseApiResponse(res, 'Gagal memeriksa status Payment Gateway');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memeriksa status Payment Gateway' };
    }
  },

  async fetchPaymentMethods(): Promise<{ success: boolean; data?: PaymentMethodOption[]; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/payments/methods`, {
        headers: getHeaders(),
      });
      return await parseApiResponse(res, 'Gagal memuat metode pembayaran');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memuat metode pembayaran' };
    }
  },

  async fetchPaymentTransactions(): Promise<{ success: boolean; data?: PaymentTransactionRecord[]; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/payments/transactions`, {
        headers: getHeaders(),
      });
      return await parseApiResponse(res, 'Gagal memuat riwayat transaksi pembayaran');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memuat riwayat transaksi pembayaran' };
    }
  },

  async createBatchBills(payload: {
    judulTagihan: string;
    kategori: string;
    periode: string;
    nominal: number;
    tanggalJatuhTempo: string;
    catatanPembayaran?: string;
    targetMode: 'single' | 'users' | 'rt' | 'all_warga';
    userIds?: string[];
    rtTarget?: string;
  }): Promise<ApiMutationResult<PembayaranIuranRecord[]>> {
    try {
      const res = await fetch(`${API_BASE}/payments/bills/create-batch`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await parseApiResponse<PembayaranIuranRecord[]>(res, 'Gagal membuat tagihan massal');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async updateBill(
    id: string,
    payload: Partial<PembayaranIuranRecord>
  ): Promise<ApiMutationResult<PembayaranIuranRecord>> {
    try {
      const res = await fetch(`${API_BASE}/payments/bills/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await parseApiResponse<PembayaranIuranRecord>(res, 'Gagal memperbarui tagihan');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async cancelBill(id: string, reason?: string): Promise<ApiMutationResult<PembayaranIuranRecord>> {
    try {
      const res = await fetch(`${API_BASE}/payments/bills/${id}/cancel`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ reason }),
      });
      const json = await parseApiResponse<PembayaranIuranRecord>(res, 'Gagal membatalkan tagihan');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async createDigitalTransaction(payload: {
    billId: string;
    paymentMethod: DigitalPaymentMethod;
    paymentChannel: string;
    preferredProvider?: 'simulasi';
  }): Promise<ApiMutationResult<{ transaction: PaymentTransactionRecord; bill: PembayaranIuranRecord }>> {
    try {
      const res = await fetch(`${API_BASE}/payments/create-transaction`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await parseApiResponse<{ transaction: PaymentTransactionRecord; bill: PembayaranIuranRecord }>(
        res,
        'Gagal membuat transaksi pembayaran'
      );
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
        code: json.code,
        missingEnvVars: json.missingEnvVars,
        reused: json.reused,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async syncPaymentTransaction(
    transactionId: string
  ): Promise<ApiMutationResult<{ transaction: PaymentTransactionRecord; bill: PembayaranIuranRecord }>> {
    try {
      const res = await fetch(`${API_BASE}/payments/transactions/${transactionId}/sync`, {
        method: 'POST',
        headers: getHeaders(),
      });
      const json = await parseApiResponse<{ transaction: PaymentTransactionRecord; bill: PembayaranIuranRecord }>(
        res,
        'Gagal sinkronisasi transaksi'
      );
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
        code: json.code,
        missingEnvVars: json.missingEnvVars,
        alreadySettled: json.alreadySettled,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async confirmSimulationPayment(
    transactionId: string
  ): Promise<
    ApiMutationResult<{
      transaction: PaymentTransactionRecord;
      bill: PembayaranIuranRecord;
      history?: RiwayatPembayaranRecord;
    }>
  > {
    try {
      const res = await fetch(`${API_BASE}/payments/transactions/${transactionId}/confirm-simulation`, {
        method: 'POST',
        headers: getHeaders(),
      });
      const json = await parseApiResponse<{
        transaction: PaymentTransactionRecord;
        bill: PembayaranIuranRecord;
        history?: RiwayatPembayaranRecord;
      }>(res, 'Gagal mengonfirmasi simulasi pembayaran');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
        code: json.code,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },

  async fetchPaymentHistory(): Promise<{ success: boolean; data?: RiwayatPembayaranRecord[]; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/payments/history`, {
        headers: getHeaders(),
      });
      return await parseApiResponse(res, 'Gagal memuat riwayat pembayaran');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memuat riwayat pembayaran' };
    }
  },

  async fetchPaymentReceipt(billId: string): Promise<ApiMutationResult<PaymentReceiptData>> {
    try {
      const res = await fetch(`${API_BASE}/payments/receipt/${billId}`, {
        headers: getHeaders(),
      });
      const json = await parseApiResponse<PaymentReceiptData>(res, 'Gagal memuat kwitansi');
      return {
        success: json.success,
        status: json.status,
        nonJson: json.nonJson,
        data: json.data,
        message: json.message,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 0,
        networkError: true,
        message: err?.message || 'Koneksi terputus',
      };
    }
  },
};
