/**
 * API Service for communicating with Express + SQLite Backend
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

export const apiService = {
  // --- Public Landing Page Stats (Zero PII) ---
  async fetchPublicStats(): Promise<{ success: boolean; data?: PublicStats; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/public-stats`);
      const json = await res.json();
      return json;
    } catch (err: any) {
      return {
        success: false,
        message: 'Gagal terhubung ke server statistik: ' + (err?.message || 'Network error'),
      };
    }
  },

  // --- Auth APIs ---
  async login(email: string, password: string): Promise<{ success: boolean; message?: string; token?: string; user?: any }> {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (data.success && data.token) {
        setAuthToken(data.token);
      }
      return data;
    } catch (err: any) {
      return { success: false, message: 'Gagal terhubung ke server: ' + err.message };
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
  }): Promise<{ success: boolean; message?: string; token?: string; user?: any }> {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success && data.token) {
        setAuthToken(data.token);
      }
      return data;
    } catch (err: any) {
      return { success: false, message: 'Gagal mendaftar: ' + err.message };
    }
  },

  async quickSwitch(userId: string): Promise<{ success: boolean; token?: string; user?: any; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/quick-switch`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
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

  async getMe(): Promise<{ success: boolean; user?: any; status?: number }> {
    try {
      const token = getAuthToken();
      if (!token) return { success: false, status: 401 };
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: getHeaders(),
      });
      const data = await res.json();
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
      const json = await res.json();
      return json.success ? json.data : [];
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
      return await res.json();
    } catch (err: any) {
      return { success: false, message: 'Gagal memperbarui profil: ' + err.message };
    }
  },

  async changePassword(data: {
    currentPassword?: string;
    oldPassword?: string;
    newPassword: string;
  }): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({
          currentPassword: data.currentPassword || data.oldPassword,
          newPassword: data.newPassword,
        }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: 'Gagal mengubah kata sandi: ' + err.message };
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
      const json = await res.json();
      return json.success ? json.data : [];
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
      return await res.json();
    } catch (err: any) {
      return { success: false, message: 'Gagal menambahkan pengguna: ' + err.message };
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
      return await res.json();
    } catch (err: any) {
      return { success: false, message: 'Gagal memperbarui pengguna: ' + err.message };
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
      return await res.json();
    } catch (err: any) {
      return { success: false, message: 'Gagal mengubah status akun: ' + err.message };
    }
  },

  async deleteUserByAdmin(userId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/users/${userId}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: 'Gagal menghapus pengguna: ' + err.message };
    }
  },

  // --- Initial Synchronized State from SQLite (Authenticated) ---
  async loadInitialState(): Promise<any | null> {
    try {
      const token = getAuthToken();
      if (!token) return null;
      const res = await fetch(`${API_BASE}/initial-state`, {
        headers: getHeaders(),
      });
      if (!res.ok) return null;
      const json = await res.json();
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      return await res.json();
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memuat log aktivitas' };
    }
  },

  async fetchSystemSettings(): Promise<{ success: boolean; data?: any; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/system-settings`, {
        headers: getHeaders(),
      });
      return await res.json();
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      return await res.json();
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memeriksa status Payment Gateway' };
    }
  },

  async fetchPaymentMethods(): Promise<{ success: boolean; data?: PaymentMethodOption[]; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/payments/methods`, {
        headers: getHeaders(),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memuat metode pembayaran' };
    }
  },

  async fetchPaymentTransactions(): Promise<{ success: boolean; data?: PaymentTransactionRecord[]; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}/payments/transactions`, {
        headers: getHeaders(),
      });
      return await res.json();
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
      return await res.json();
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal memuat riwayat pembayaran' };
    }
  },

  async fetchPaymentReceipt(billId: string): Promise<ApiMutationResult<PaymentReceiptData>> {
    try {
      const res = await fetch(`${API_BASE}/payments/receipt/${billId}`, {
        headers: getHeaders(),
      });
      const json = await res.json();
      return {
        success: Boolean(res.ok && json.success),
        status: res.status,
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
