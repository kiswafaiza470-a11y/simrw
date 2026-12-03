import React, { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import {
  User,
  UserRole,
  PrimaryUserRole,
  PengurusRW,
  JumantikRecord,
  DasawismaRecord,
  KeamananRecord,
  KebersihanRecord,
  AsetRW,
  PeminjamanAset,
  EvaluasiKinerja,
  PushNotificationItem,
  SyncQueueItem,
  LaporanConfig,
  RealtimeConnectionStatus,
  PublicStats,
  RTUnitRecord,
  KeluargaRecord,
  WargaRecord,
  PengajuanSuratRecord,
  PembayaranIuranRecord,
  PaymentTransactionRecord,
  PaymentMethodOption,
  PaymentGatewayStatus,
  DigitalPaymentMethod,
  PengaduanRecord,
  PengumumanRecord,
  KegiatanRecord,
  ActivityLogRecord,
  SystemSettings,
  canAccessUserManagement,
  isKetuaRtRole,
  isKetuaRwRole,
  resolveRoleGroup,
} from '../types';
import { INITIAL_SYSTEM_SETTINGS, INITIAL_PAYMENT_METHODS, INITIAL_LAPORAN_CONFIG } from '../data/mockData';
import { apiService, ApiMutationResult, getAuthToken, setAuthToken } from '../services/apiService';
import { realtimeClient, RealtimeServerEvent } from '../services/realtimeClient';

export { INITIAL_LAPORAN_CONFIG };

interface RWContextType {
  // Theme & Dark Mode (light | dark | system)
  theme: 'light' | 'dark' | 'system';
  resolvedTheme: 'light' | 'dark';
  isDark: boolean;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  toggleTheme: () => void;

  // Realtime & Public Landing Stats
  realtimeStatus: RealtimeConnectionStatus;
  publicStats: PublicStats | null;
  publicStatsLoading: boolean;
  publicStatsError: string | null;
  refreshPublicStats: () => Promise<void>;

  // User & RBAC
  currentUser: User | null;
  allUsers: User[];
  roleGroup: PrimaryUserRole;
  isAdmin: boolean;
  isKetuaRW: boolean;
  isPengurusRW: boolean;
  isKetuaRT: boolean;
  isWarga: boolean;
  canManageUsers: boolean;
  setCurrentUser: (user: User | null) => void;
  canManageModule: (module: 'pengurus' | 'jumantik' | 'dasawisma' | 'keamanan' | 'kebersihan' | 'aset' | 'evaluasi' | 'laporan' | 'users' | 'data-rw' | 'warga' | 'keluarga' | 'surat' | 'pembayaran' | 'pengaduan' | 'pengumuman' | 'kegiatan') => boolean;
  canApproveLoans: () => boolean;

  // Profile & Password Management
  updateUserProfile: (data: { name: string; phone?: string; rtNumber?: string; avatarUrl?: string }) => Promise<{ success: boolean; message?: string }>;
  changeUserPassword: (data: { currentPassword?: string; oldPassword?: string; newPassword: string }) => Promise<{ success: boolean; message?: string }>;

  // Admin User Management
  loadUsers: () => Promise<void>;
  createUserByAdmin: (data: any) => Promise<{ success: boolean; message?: string }>;
  updateUserByAdmin: (id: string, data: any) => Promise<{ success: boolean; message?: string }>;
  toggleUserStatus: (id: string, status: 'active' | 'inactive') => Promise<{ success: boolean; message?: string }>;
  deleteUserByAdmin: (id: string) => Promise<{ success: boolean; message?: string }>;

  // Feedback Toast
  toast: { message: string; type: 'success' | 'error' | 'info'; id: number } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  hideToast: () => void;

  // Authentication & Multi-user
  loginUser: (email: string, password: string) => Promise<{ success: boolean; message?: string; user?: User }>;
  registerUser: (payload: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    roleTitle?: string;
    phone?: string;
    rtNumber?: string;
  }) => Promise<{ success: boolean; message?: string; user?: User }>;
  logoutUser: () => Promise<void>;
  switchUser: (userId: string) => Promise<void>;
  refreshDatabaseState: () => Promise<void>;

  // Auth Modal Controls
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authModalMode: 'login' | 'register';
  setAuthModalMode: (mode: 'login' | 'register') => void;
  openLoginModal: () => void;
  openRegisterModal: () => void;

  // Data
  pengurusList: PengurusRW[];
  jumantikList: JumantikRecord[];
  dasawismaList: DasawismaRecord[];
  keamananList: KeamananRecord[];
  kebersihanList: KebersihanRecord[];
  asetList: AsetRW[];
  peminjamanList: PeminjamanAset[];
  evaluasiList: EvaluasiKinerja[];
  rtUnitsList: RTUnitRecord[];
  keluargaList: KeluargaRecord[];
  wargaList: WargaRecord[];
  pengajuanSuratList: PengajuanSuratRecord[];
  pembayaranIuranList: PembayaranIuranRecord[];
  paymentTransactionsList: PaymentTransactionRecord[];
  paymentMethods: PaymentMethodOption[];
  paymentGatewayStatus: PaymentGatewayStatus | null;
  pengaduanList: PengaduanRecord[];
  pengumumanList: PengumumanRecord[];
  kegiatanList: KegiatanRecord[];
  activityLogsList: ActivityLogRecord[];
  systemSettings: SystemSettings;
  notifications: PushNotificationItem[];
  unreadNotifCount: number;

  // Actions - Pengurus
  addPengurus: (data: Omit<PengurusRW, 'id'>) => void;
  updatePengurus: (id: string, data: Partial<PengurusRW>) => void;
  deletePengurus: (id: string) => void;
  deleteManyPengurus: (ids: string[]) => void;

  // Actions - Jumantik
  addJumantik: (data: Omit<JumantikRecord, 'id' | 'timestamp'>) => void;
  updateJumantik: (id: string, data: Partial<JumantikRecord>) => void;
  deleteJumantik: (id: string) => void;
  deleteManyJumantik: (ids: string[]) => void;

  // Actions - Dasawisma
  addDasawisma: (data: Omit<DasawismaRecord, 'id'>) => void;
  updateDasawisma: (id: string, data: Partial<DasawismaRecord>) => void;
  deleteDasawisma: (id: string) => void;
  deleteManyDasawisma: (ids: string[]) => void;

  // Actions - Keamanan
  addKeamanan: (data: Omit<KeamananRecord, 'id'>) => void;
  updateKeamanan: (id: string, data: Partial<KeamananRecord>) => void;
  deleteKeamanan: (id: string) => void;
  deleteManyKeamanan: (ids: string[]) => void;

  // Actions - Kebersihan
  addKebersihan: (data: Omit<KebersihanRecord, 'id'>) => void;
  updateKebersihan: (id: string, data: Partial<KebersihanRecord>) => void;
  deleteKebersihan: (id: string) => void;
  deleteManyKebersihan: (ids: string[]) => void;

  // Actions - Aset & Peminjaman
  addAset: (data: Omit<AsetRW, 'id' | 'kodeAset'>) => void;
  updateAset: (id: string, data: Partial<AsetRW>) => void;
  deleteAset: (id: string) => void;
  deleteManyAset: (ids: string[]) => void;
  ajukanPeminjaman: (data: Omit<PeminjamanAset, 'id' | 'createdAt' | 'statusPeminjaman'>) => void;
  updateStatusPeminjaman: (id: string, status: PeminjamanAset['statusPeminjaman'], catatan?: string) => void;
  deletePeminjaman: (id: string) => void;
  deleteManyPeminjaman: (ids: string[]) => void;

  // Actions - Evaluasi
  addEvaluasi: (data: Omit<EvaluasiKinerja, 'id' | 'skorAkhir' | 'predikat'>) => void;
  updateEvaluasi: (id: string, data: Partial<EvaluasiKinerja>) => void;
  deleteEvaluasi: (id: string) => void;
  deleteManyEvaluasi: (ids: string[]) => void;

  // Actions - RT Units & Kependudukan & Layanan Warga
  addRTUnit: (data: Omit<RTUnitRecord, 'id'>) => void;
  updateRTUnit: (id: string, data: Partial<RTUnitRecord>) => void;
  deleteRTUnit: (id: string) => void;

  addKeluarga: (data: Omit<KeluargaRecord, 'id'>) => void;
  updateKeluarga: (id: string, data: Partial<KeluargaRecord>) => void;
  deleteKeluarga: (id: string) => void;

  addWarga: (data: Omit<WargaRecord, 'id'>) => void;
  updateWarga: (id: string, data: Partial<WargaRecord>) => void;
  deleteWarga: (id: string) => void;

  addPengajuanSurat: (data: Omit<PengajuanSuratRecord, 'id' | 'status' | 'tanggalPengajuan'>) => void;
  updatePengajuanSurat: (id: string, data: Partial<PengajuanSuratRecord>) => void;
  deletePengajuanSurat: (id: string) => void;

  addPembayaranIuran: (data: Omit<PembayaranIuranRecord, 'id'>) => void;
  updatePembayaranIuran: (id: string, data: Partial<PembayaranIuranRecord>) => void;
  deletePembayaranIuran: (id: string) => void;
  createBatchBills: (payload: {
    judulTagihan: string;
    kategori: string;
    periode: string;
    nominal: number;
    tanggalJatuhTempo: string;
    catatanPembayaran?: string;
    targetMode: 'single' | 'users' | 'rt' | 'all_warga';
    userIds?: string[];
    rtTarget?: string;
  }) => Promise<ApiMutationResult<PembayaranIuranRecord[]>>;
  editDigitalBill: (id: string, patch: Partial<PembayaranIuranRecord>) => Promise<ApiMutationResult<PembayaranIuranRecord>>;
  cancelDigitalBill: (id: string, reason?: string) => Promise<ApiMutationResult<PembayaranIuranRecord>>;
  createDigitalPayment: (payload: {
    billId: string;
    paymentMethod: DigitalPaymentMethod;
    paymentChannel: string;
    preferredProvider?: 'simulasi';
  }) => Promise<ApiMutationResult<{ transaction: PaymentTransactionRecord; bill: PembayaranIuranRecord }>>;
  syncDigitalPayment: (
    transactionId: string
  ) => Promise<ApiMutationResult<{ transaction: PaymentTransactionRecord; bill: PembayaranIuranRecord }>>;
  confirmSimulationPayment: (
    transactionId: string
  ) => Promise<ApiMutationResult<{ transaction: PaymentTransactionRecord; bill: PembayaranIuranRecord }>>;
  refreshPaymentGatewayStatus: () => Promise<void>;

  addPengaduan: (data: Omit<PengaduanRecord, 'id' | 'status' | 'tanggal'>) => void;
  updatePengaduan: (id: string, data: Partial<PengaduanRecord>) => void;
  deletePengaduan: (id: string) => void;

  addPengumuman: (data: Omit<PengumumanRecord, 'id' | 'tanggal'>) => void;
  updatePengumuman: (id: string, data: Partial<PengumumanRecord>) => void;
  deletePengumuman: (id: string) => void;

  addKegiatan: (data: Omit<KegiatanRecord, 'id'>) => void;
  updateKegiatan: (id: string, data: Partial<KegiatanRecord>) => void;
  deleteKegiatan: (id: string) => void;

  refreshActivityLogs: () => Promise<void>;
  updateSystemSettings: (patch: Partial<SystemSettings>) => Promise<{ success: boolean; message?: string }>;

  // Laporan Configuration
  laporanConfig: LaporanConfig;
  updateLaporanConfig: (config: Partial<LaporanConfig>) => void;

  // Notifications
  markAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  triggerPushNotification: (notif: Omit<PushNotificationItem, 'id' | 'waktu' | 'dibaca'>) => void;

  // Offline & Sync
  isOnline: boolean;
  syncQueue: SyncQueueItem[];
  isSyncing: boolean;
  syncNow: () => void;

  // WhatsApp Helpers
  sendWhatsAppMessage: (phone: string, text: string) => void;
  broadcastWhatsApp: (text: string) => void;

  // Reset cache/resync
  resetAllData: () => void;
}

const RWContext = createContext<RWContextType | undefined>(undefined);

const LOCAL_STORAGE_PREFIX = 'sim_rw_terpadu_v2_';

function getStoredItem<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(LOCAL_STORAGE_PREFIX + key);
    return item ? JSON.parse(item) : fallback;
  } catch (e) {
    console.error('Error reading localStorage for key:', key, e);
    return fallback;
  }
}

function setStoredItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_PREFIX + key, JSON.stringify(value));
  } catch (e) {
    console.error('Error writing localStorage for key:', key, e);
  }
}

function upsertById<T extends { id: string }>(list: T[], item: T, prepend = true): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx >= 0) {
    const next = [...list];
    next[idx] = { ...next[idx], ...item };
    return next;
  }
  return prepend ? [item, ...list] : [...list, item];
}

export const RWProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() =>
    getStoredItem<User | null>('user', null)
  );
  const [allUsers, setAllUsers] = useState<User[]>(() => {
    const storedUser = getStoredItem<User | null>('user', null);
    if (!storedUser) return [];
    const storedUsers = getStoredItem<User[]>('all_users', []);
    return Array.isArray(storedUsers) ? storedUsers : [];
  });

  // Realtime & Public Stats State
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionStatus>('connecting');
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const [publicStatsLoading, setPublicStatsLoading] = useState<boolean>(true);
  const [publicStatsError, setPublicStatsError] = useState<string | null>(null);

  // Theme & Dark Mode State (light | dark | system)
  const [theme, setThemeState] = useState<'light' | 'dark' | 'system'>(() => {
    try {
      const saved = localStorage.getItem('sim_rw_theme');
      if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
      return 'system';
    } catch {
      return 'system';
    }
  });

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch {
      return false;
    }
  });

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : theme;
  const isDark = resolvedTheme === 'dark';

  const applyResolvedDomTheme = useCallback((darkMode: boolean) => {
    try {
      document.documentElement.classList.toggle('dark', darkMode);
      document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light';
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', darkMode ? '#0F172A' : '#1D4ED8');
      }
    } catch {}
  }, []);

  const setTheme = useCallback((newTheme: 'light' | 'dark' | 'system') => {
    setThemeState(newTheme);
    try {
      localStorage.setItem('sim_rw_theme', newTheme);
    } catch (e) {
      console.warn('Failed to save theme', e);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(
      theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
    );
  }, [theme, setTheme]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemPrefersDark(e.matches);
    };
    setSystemPrefersDark(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    applyResolvedDomTheme(isDark);
  }, [isDark, applyResolvedDomTheme]);

  // Toast State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info'; id: number } | null>(null);
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 100);
    setToast({ message, type, id });
    setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 4000);
  }, []);
  const hideToast = useCallback(() => setToast(null), []);

  // Strict 5-Role / 3-Tier RBAC Resolution
  const roleGroup: PrimaryUserRole = resolveRoleGroup(currentUser?.role);
  const isAdmin = Boolean(currentUser && roleGroup === 'admin');
  const isKetuaRW = Boolean(currentUser && isKetuaRwRole(currentUser.role));
  const isPengurusRW = Boolean(currentUser && roleGroup === 'pengurus_rw');
  const isKetuaRT = Boolean(currentUser && isKetuaRtRole(currentUser.role));
  const isWarga = Boolean(currentUser && roleGroup === 'warga');

  // User Management Access Check (Strictly Admin only)
  const canManageUsers = Boolean(currentUser && canAccessUserManagement(currentUser));

  // Auth Modal State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  const openLoginModal = () => {
    setAuthModalMode('login');
    setIsAuthModalOpen(true);
  };

  const openRegisterModal = () => {
    setAuthModalMode('register');
    setIsAuthModalOpen(true);
  };

  const [pengurusList, setPengurusList] = useState<PengurusRW[]>(() =>
    getStoredItem<PengurusRW[]>('pengurus', [])
  );
  const [jumantikList, setJumantikList] = useState<JumantikRecord[]>(() =>
    getStoredItem<JumantikRecord[]>('jumantik', [])
  );
  const [dasawismaList, setDasawismaList] = useState<DasawismaRecord[]>(() =>
    getStoredItem<DasawismaRecord[]>('dasawisma', [])
  );
  const [keamananList, setKeamananList] = useState<KeamananRecord[]>(() =>
    getStoredItem<KeamananRecord[]>('keamanan', [])
  );
  const [kebersihanList, setKebersihanList] = useState<KebersihanRecord[]>(() =>
    getStoredItem<KebersihanRecord[]>('kebersihan', [])
  );
  const [asetList, setAsetList] = useState<AsetRW[]>(() =>
    getStoredItem<AsetRW[]>('aset', [])
  );
  const [peminjamanList, setPeminjamanList] = useState<PeminjamanAset[]>(() =>
    getStoredItem<PeminjamanAset[]>('peminjaman', [])
  );
  const [evaluasiList, setEvaluasiList] = useState<EvaluasiKinerja[]>(() =>
    getStoredItem<EvaluasiKinerja[]>('evaluasi', [])
  );
  const [rtUnitsList, setRtUnitsList] = useState<RTUnitRecord[]>(() =>
    getStoredItem<RTUnitRecord[]>('rt_units', [])
  );
  const [keluargaList, setKeluargaList] = useState<KeluargaRecord[]>(() =>
    getStoredItem<KeluargaRecord[]>('keluarga', [])
  );
  const [wargaList, setWargaList] = useState<WargaRecord[]>(() =>
    getStoredItem<WargaRecord[]>('warga', [])
  );
  const [pengajuanSuratList, setPengajuanSuratList] = useState<PengajuanSuratRecord[]>(() =>
    getStoredItem<PengajuanSuratRecord[]>('pengajuan_surat', [])
  );
  const [pembayaranIuranList, setPembayaranIuranList] = useState<PembayaranIuranRecord[]>(() =>
    getStoredItem<PembayaranIuranRecord[]>('pembayaran_iuran', [])
  );
  const [paymentTransactionsList, setPaymentTransactionsList] = useState<PaymentTransactionRecord[]>(() =>
    getStoredItem<PaymentTransactionRecord[]>('payment_transactions', [])
  );
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>(INITIAL_PAYMENT_METHODS);
  const [paymentGatewayStatus, setPaymentGatewayStatus] = useState<PaymentGatewayStatus | null>(null);
  const [pengaduanList, setPengaduanList] = useState<PengaduanRecord[]>(() =>
    getStoredItem<PengaduanRecord[]>('pengaduan', [])
  );
  const [pengumumanList, setPengumumanList] = useState<PengumumanRecord[]>(() =>
    getStoredItem<PengumumanRecord[]>('pengumuman', [])
  );
  const [kegiatanList, setKegiatanList] = useState<KegiatanRecord[]>(() =>
    getStoredItem<KegiatanRecord[]>('kegiatan', [])
  );
  const [activityLogsList, setActivityLogsList] = useState<ActivityLogRecord[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings>(INITIAL_SYSTEM_SETTINGS);
  const [notifications, setNotifications] = useState<PushNotificationItem[]>(() =>
    getStoredItem<PushNotificationItem[]>('notifications', [])
  );
  const [laporanConfig, setLaporanConfig] = useState<LaporanConfig>(() => ({
    ...INITIAL_LAPORAN_CONFIG,
    ...getStoredItem<Partial<LaporanConfig>>('laporan_config', INITIAL_LAPORAN_CONFIG),
  }));

  // Online / Offline State
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>(() =>
    getStoredItem<SyncQueueItem[]>('sync_queue', [])
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Refs for stable WS callbacks without duplicate listeners
  const currentUserRef = useRef<User | null>(currentUser);
  currentUserRef.current = currentUser;
  const syncQueueRef = useRef<SyncQueueItem[]>(syncQueue);
  syncQueueRef.current = syncQueue;
  const seenNotifKeysRef = useRef<Set<string>>(new Set());
  const hasPublicStatsRef = useRef<boolean>(false);

  const playAlertSound = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {}
  }, []);

  const refreshPublicStats = useCallback(async () => {
    if (!hasPublicStatsRef.current) {
      setPublicStatsLoading(true);
    }
    setPublicStatsError(null);
    const res = await apiService.fetchPublicStats();
    if (res.success && res.data) {
      hasPublicStatsRef.current = true;
      setPublicStats(res.data);
      setPublicStatsError(null);
    } else {
      setPublicStatsError(res.message || 'Gagal memuat data statistik terbaru dari database.');
    }
    setPublicStatsLoading(false);
  }, []);

  // Hydrate authenticated state from SQLite
  const refreshDatabaseState = useCallback(async () => {
    try {
      const token = getAuthToken();
      if (!token) {
        if (currentUserRef.current) {
          setCurrentUser(null);
          setStoredItem('user', null);
        }
        setAllUsers([]);
        setStoredItem('all_users', []);
        return;
      }

      const meRes = await apiService.getMe();
      if (meRes.success && meRes.user) {
        setCurrentUser(meRes.user);
      } else if (meRes.status === 401) {
        // Invalid/revoked token
        setAuthToken(null);
        setCurrentUser(null);
        setStoredItem('user', null);
        setAllUsers([]);
        setStoredItem('all_users', []);
        return;
      }

      const state = await apiService.loadInitialState();
      if (state) {
        if (state.users) setAllUsers(state.users);
        setPengurusList(state.pengurus || []);
        setJumantikList(state.jumantik || []);
        setDasawismaList(state.dasawisma || []);
        setKeamananList(state.keamanan || []);
        setKebersihanList(state.kebersihan || []);
        setAsetList(state.aset || []);
        setPeminjamanList(state.peminjaman || []);
        setEvaluasiList(state.evaluasi || []);
        setRtUnitsList(state.rtUnits || []);
        setKeluargaList(state.keluarga || []);
        setWargaList(state.warga || []);
        setPengajuanSuratList(state.pengajuanSurat || []);
        setPembayaranIuranList(state.pembayaranIuran || []);
        setPaymentTransactionsList(state.paymentTransactions || []);
        if (Array.isArray(state.paymentMethods) && state.paymentMethods.length > 0) {
          setPaymentMethods(state.paymentMethods);
        }
        if (state.paymentGatewayStatus) {
          setPaymentGatewayStatus(state.paymentGatewayStatus);
        }
        setPengaduanList(state.pengaduan || []);
        setPengumumanList(state.pengumuman || []);
        setKegiatanList(state.kegiatan || []);
        setActivityLogsList(state.activityLogs || []);
        if (state.systemSettings) setSystemSettings({ ...INITIAL_SYSTEM_SETTINGS, ...state.systemSettings });
        if (state.laporanConfig) setLaporanConfig({ ...INITIAL_LAPORAN_CONFIG, ...state.laporanConfig });
        if (state.publicStats) {
          hasPublicStatsRef.current = true;
          setPublicStats(state.publicStats);
          setPublicStatsLoading(false);
          setPublicStatsError(null);
        }
        if (state.notifications) {
          state.notifications.forEach((n: PushNotificationItem) => {
            seenNotifKeysRef.current.add(n.id);
            if (n.eventKey) seenNotifKeysRef.current.add(n.eventKey);
          });
          setNotifications(state.notifications);
        }
      }
    } catch (err) {
      console.warn('Could not sync with SQLite server, using local fallback:', err);
    }
  }, []);

  // Real Sync Queue Drain
  const syncNow = useCallback(async () => {
    const queueSnapshot = [...syncQueueRef.current];
    if (queueSnapshot.length === 0) {
      await refreshDatabaseState();
      await refreshPublicStats();
      return;
    }

    setIsSyncing(true);
    const remaining: SyncQueueItem[] = [];
    let syncedCount = 0;

    // Replay oldest first
    const ordered = [...queueSnapshot].reverse();
    for (const item of ordered) {
      if (!item.endpoint) {
        continue;
      }
      let res: ApiMutationResult = { success: false, status: 0 };
      if (item.aksi === 'CREATE' && item.payload) {
        res = await apiService.createItem(item.endpoint, item.payload);
      } else if (item.aksi === 'UPDATE' && item.recordId && item.payload) {
        res = await apiService.updateItem(item.endpoint, item.recordId, item.payload);
      } else if (item.aksi === 'DELETE' && item.recordId) {
        res = await apiService.deleteItem(item.endpoint, item.recordId);
      } else if (item.aksi === 'DELETE' && Array.isArray(item.payload?.ids)) {
        res = await apiService.deleteBatch(item.endpoint, item.payload.ids);
      }

      if (res.success) {
        syncedCount++;
      } else if (res.networkError) {
        remaining.unshift(item);
      }
      // If rejected by server (401/403/400), drop invalid item cleanly
    }

    setSyncQueue(remaining);
    await refreshDatabaseState();
    await refreshPublicStats();
    setIsSyncing(false);

    if (syncedCount > 0) {
      showToast(`Berhasil menyinkronkan ${syncedCount} perubahan offline ke server.`, 'success');
    }
  }, [refreshDatabaseState, refreshPublicStats, showToast]);

  const syncNowRef = useRef(syncNow);
  syncNowRef.current = syncNow;

  const lastBackgroundSyncAtRef = useRef<number>(0);

  // Apply realtime DB changes idempotently
  const handleRealtimeEvent = useCallback((event: RealtimeServerEvent) => {
    if (event.type === 'connected') {
      if (event.stats) {
        hasPublicStatsRef.current = true;
        setPublicStats(event.stats);
        setPublicStatsLoading(false);
        setPublicStatsError(null);
      }
      return;
    }

    if (event.type === 'pong') {
      if (
        event.mode === 'serverless' &&
        currentUserRef.current &&
        (typeof document === 'undefined' || document.visibilityState === 'visible')
      ) {
        const now = Date.now();
        if (now - lastBackgroundSyncAtRef.current >= 24000) {
          lastBackgroundSyncAtRef.current = now;
          void refreshDatabaseStateRef.current();
        }
      }
      return;
    }

    if (event.type === 'stats:updated') {
      hasPublicStatsRef.current = true;
      setPublicStats(event.data);
      setPublicStatsLoading(false);
      setPublicStatsError(null);
      console.info('[SIM-RW Realtime] State statistik landing diperbarui:', event.data);
      return;
    }

    if (event.type === 'session:revoked') {
      setAuthToken(null);
      setCurrentUser(null);
      setStoredItem('user', null);
      realtimeClient.updateAuthToken(null);
      showToast(event.reason || 'Sesi akun Anda telah berakhir.', 'error');
      return;
    }

    if (event.type === 'laporan_config:updated') {
      setLaporanConfig(event.data);
      console.info('[SIM-RW Realtime] State laporanConfig diperbarui dari server');
      return;
    }

    if (event.type === 'system_settings:updated') {
      if (event.data) setSystemSettings((prev) => ({ ...prev, ...event.data }));
      return;
    }

    if (event.type === 'activity:new') {
      if (event.data?.id && resolveRoleGroup(currentUserRef.current?.role) === 'admin') {
        setActivityLogsList((prev) => upsertById(prev, event.data, true).slice(0, 150));
      }
      return;
    }

    if (event.type === 'users:changed') {
      if (event.action === 'DELETE' && event.id) {
        setAllUsers((prev) => prev.filter((u) => u.id !== event.id));
      } else if (event.user?.id) {
        setAllUsers((prev) => upsertById(prev, event.user, false));
        if (currentUserRef.current?.id === event.user.id) {
          setCurrentUser((prev) => (prev ? { ...prev, ...event.user } : prev));
        }
      }
      console.info(`[SIM-RW Realtime] State daftar pengguna diperbarui (${event.action})`);
      return;
    }

    if (event.type === 'notification:new') {
      const notif: PushNotificationItem = event.data;
      if (!notif?.id) return;

      if (seenNotifKeysRef.current.has(notif.id) || (notif.eventKey && seenNotifKeysRef.current.has(notif.eventKey))) {
        return;
      }
      seenNotifKeysRef.current.add(notif.id);
      if (notif.eventKey) seenNotifKeysRef.current.add(notif.eventKey);

      setNotifications((prev) => {
        if (prev.some((n) => n.id === notif.id)) return prev;
        return [notif, ...prev].slice(0, 80);
      });
      console.info(`[SIM-RW Realtime] State notifikasi diperbarui: "${notif.judul}"`);

      const isSelfActor = Boolean(notif.actorId && currentUserRef.current?.id === notif.actorId);
      if (!isSelfActor || notif.tingkat === 'critical') {
        playAlertSound();
        showToast(notif.judul, notif.tingkat === 'critical' ? 'error' : notif.tingkat === 'success' ? 'success' : 'info');
      }

      if (!isSelfActor && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(notif.judul, { body: notif.pesan, icon: '/icon.svg' });
        } catch {}
      }
      return;
    }

    if (event.type === 'notification:read') {
      setNotifications((prev) => prev.map((n) => (n.id === event.id ? { ...n, dibaca: true } : n)));
      return;
    }

    if (event.type === 'notification:read_all') {
      setNotifications((prev) => prev.map((n) => ({ ...n, dibaca: true })));
      return;
    }

    if (event.type === 'db:change') {
      const { table, action, record, id, ids } = event;
      const applyListChange = <T extends { id: string }>(
        setter: React.Dispatch<React.SetStateAction<T[]>>
      ) => {
        if ((action === 'INSERT' || action === 'UPDATE') && record) {
          setter((prev) => upsertById(prev, record, action === 'INSERT'));
        } else if (action === 'DELETE' && id) {
          setter((prev) => prev.filter((item) => item.id !== id));
        } else if (action === 'BATCH_DELETE' && Array.isArray(ids)) {
          setter((prev) => prev.filter((item) => !ids.includes(item.id)));
        }
      };

      switch (table) {
        case 'pengurus':
          applyListChange(setPengurusList);
          break;
        case 'jumantik':
          applyListChange(setJumantikList);
          break;
        case 'dasawisma':
          applyListChange(setDasawismaList);
          break;
        case 'keamanan':
          applyListChange(setKeamananList);
          break;
        case 'kebersihan':
          applyListChange(setKebersihanList);
          break;
        case 'aset':
          applyListChange(setAsetList);
          break;
        case 'peminjaman':
          applyListChange(setPeminjamanList);
          break;
        case 'evaluasi':
          applyListChange(setEvaluasiList);
          break;
        case 'rt_units':
          applyListChange(setRtUnitsList);
          break;
        case 'keluarga':
          applyListChange(setKeluargaList);
          break;
        case 'warga':
          applyListChange(setWargaList);
          break;
        case 'pengajuan_surat':
          applyListChange(setPengajuanSuratList);
          break;
        case 'pembayaran_iuran':
          applyListChange(setPembayaranIuranList);
          break;
        case 'payment_transactions':
          applyListChange(setPaymentTransactionsList);
          break;
        case 'pengaduan':
          applyListChange(setPengaduanList);
          break;
        case 'pengumuman':
          applyListChange(setPengumumanList);
          break;
        case 'kegiatan':
          applyListChange(setKegiatanList);
          break;
      }
      console.info(`[SIM-RW Realtime] State React modul "${table}" diperbarui (${action})`);
    }
  }, [playAlertSound, showToast]);

  const handleRealtimeEventRef = useRef(handleRealtimeEvent);
  handleRealtimeEventRef.current = handleRealtimeEvent;
  const refreshDatabaseStateRef = useRef(refreshDatabaseState);
  refreshDatabaseStateRef.current = refreshDatabaseState;
  const refreshPublicStatsRef = useRef(refreshPublicStats);
  refreshPublicStatsRef.current = refreshPublicStats;

  // Boot strictly once: initial hydration + single realtime subscription
  useEffect(() => {
    refreshPublicStatsRef.current();
    refreshDatabaseStateRef.current();

    const unsubStatus = realtimeClient.subscribeStatus((status, meta) => {
      setRealtimeStatus(status);
      if (status === 'connected') {
        setIsOnline(true);
        if (meta.reconnected) {
          console.info('[SIM-RW Realtime] Reconnect terdeteksi — menyinkronkan ulang data terbaru dari server...');
          syncNowRef.current();
        }
      }
    });

    const unsubEvents = realtimeClient.subscribeEvents((event) => {
      handleRealtimeEventRef.current(event);
    });
    realtimeClient.connect();

    return () => {
      unsubStatus();
      unsubEvents();
      realtimeClient.disconnect();
    };
  }, []);

  // Keep realtime authentication synchronized when active user changes
  useEffect(() => {
    realtimeClient.updateAuthToken(getAuthToken());
  }, [currentUser?.id]);

  // Sync to localStorage
  useEffect(() => { setStoredItem('user', currentUser); }, [currentUser]);
  useEffect(() => { setStoredItem('all_users', allUsers); }, [allUsers]);
  useEffect(() => { setStoredItem('pengurus', pengurusList); }, [pengurusList]);
  useEffect(() => { setStoredItem('jumantik', jumantikList); }, [jumantikList]);
  useEffect(() => { setStoredItem('dasawisma', dasawismaList); }, [dasawismaList]);
  useEffect(() => { setStoredItem('keamanan', keamananList); }, [keamananList]);
  useEffect(() => { setStoredItem('kebersihan', kebersihanList); }, [kebersihanList]);
  useEffect(() => { setStoredItem('aset', asetList); }, [asetList]);
  useEffect(() => { setStoredItem('peminjaman', peminjamanList); }, [peminjamanList]);
  useEffect(() => { setStoredItem('evaluasi', evaluasiList); }, [evaluasiList]);
  useEffect(() => { setStoredItem('rt_units', rtUnitsList); }, [rtUnitsList]);
  useEffect(() => { setStoredItem('keluarga', keluargaList); }, [keluargaList]);
  useEffect(() => { setStoredItem('warga', wargaList); }, [wargaList]);
  useEffect(() => { setStoredItem('pengajuan_surat', pengajuanSuratList); }, [pengajuanSuratList]);
  useEffect(() => { setStoredItem('pembayaran_iuran', pembayaranIuranList); }, [pembayaranIuranList]);
  useEffect(() => { setStoredItem('payment_transactions', paymentTransactionsList); }, [paymentTransactionsList]);
  useEffect(() => { setStoredItem('pengaduan', pengaduanList); }, [pengaduanList]);
  useEffect(() => { setStoredItem('pengumuman', pengumumanList); }, [pengumumanList]);
  useEffect(() => { setStoredItem('kegiatan', kegiatanList); }, [kegiatanList]);
  useEffect(() => { setStoredItem('notifications', notifications); }, [notifications]);
  useEffect(() => { setStoredItem('laporan_config', laporanConfig); }, [laporanConfig]);
  useEffect(() => { setStoredItem('sync_queue', syncQueue); }, [syncQueue]);

  // Browser online/offline listener
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      realtimeClient.forceReconnect();
      syncNowRef.current();
    };
    const handleOffline = () => {
      setIsOnline(false);
      realtimeClient.disconnect();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const queueOfflineAction = (
    aksi: SyncQueueItem['aksi'],
    entitas: string,
    deskripsi: string,
    extra?: { endpoint?: string; recordId?: string; payload?: any }
  ) => {
    const item: SyncQueueItem = {
      id: 'sync-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      aksi,
      entitas,
      deskripsi,
      waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      ...extra,
    };
    setSyncQueue((prev) => [item, ...prev]);
  };

  const triggerPushNotification = (notif: Omit<PushNotificationItem, 'id' | 'waktu' | 'dibaca'>) => {
    const id = 'notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const eventKey = notif.eventKey || id;
    const newNotif: PushNotificationItem = {
      ...notif,
      id,
      eventKey,
      waktu: 'Baru saja',
      dibaca: false,
      actorId: currentUserRef.current?.id,
    };
    seenNotifKeysRef.current.add(id);
    seenNotifKeysRef.current.add(eventKey);
    setNotifications((prev) => [newNotif, ...prev]);
    playAlertSound();

    if (getAuthToken()) {
      apiService.createNotification(newNotif).then((res) => {
        if (!res.success && !res.networkError) {
          console.error('[SIM-RW Realtime] Gagal menyiarkan pengumuman:', res.message);
          showToast(res.message || 'Gagal menyiarkan pengumuman live.', 'error');
        }
      });
    }

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(newNotif.judul, { body: newNotif.pesan, icon: '/icon.svg' });
      } catch {}
    }
  };

  const clearRoleScopedState = useCallback(() => {
    seenNotifKeysRef.current.clear();
    setPengurusList([]);
    setJumantikList([]);
    setDasawismaList([]);
    setKeamananList([]);
    setKebersihanList([]);
    setAsetList([]);
    setPeminjamanList([]);
    setEvaluasiList([]);
    setRtUnitsList([]);
    setKeluargaList([]);
    setWargaList([]);
    setPengajuanSuratList([]);
    setPembayaranIuranList([]);
    setPaymentTransactionsList([]);
    setPengaduanList([]);
    setPengumumanList([]);
    setKegiatanList([]);
    setActivityLogsList([]);
    setNotifications([]);
  }, []);

  // Auth Operations
  const loginUser = async (email: string, password: string) => {
    const res = await apiService.login(email, password);
    if (res.success && res.user) {
      clearRoleScopedState();
      setCurrentUser(res.user);
      realtimeClient.updateAuthToken(getAuthToken());
      await refreshDatabaseState();
      showToast(`Selamat datang kembali, ${res.user.name}!`, 'success');
    }
    return res;
  };

  const registerUser = async (payload: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    roleTitle?: string;
    phone?: string;
    rtNumber?: string;
  }) => {
    const res = await apiService.register({
      ...payload,
      role: 'warga',
      roleTitle: 'Warga Terdaftar',
    });
    if (res.success && res.user) {
      clearRoleScopedState();
      setCurrentUser(res.user);
      realtimeClient.updateAuthToken(getAuthToken());
      await refreshDatabaseState();
      showToast(`Akun ${res.user.name} berhasil didaftarkan sebagai Warga Terdaftar!`, 'success');
    }
    return res;
  };

  const switchUser = async (userId: string) => {
    const res = await apiService.quickSwitch(userId);
    if (res.success && res.user) {
      clearRoleScopedState();
      setCurrentUser(res.user);
      realtimeClient.updateAuthToken(getAuthToken());
      await refreshDatabaseState();
      showToast(`Beralih ke akun ${res.user.name}`, 'info');
    } else {
      showToast(res.message || 'Gagal mengganti akun', 'error');
    }
  };

  const logoutUser = async () => {
    await apiService.logout();
    setStoredItem('user', null);
    setStoredItem('all_users', []);
    setCurrentUser(null);
    clearRoleScopedState();
    setAllUsers([]);
    realtimeClient.updateAuthToken(null);
    await refreshPublicStats();
    showToast('Sesi akun Anda telah diakhiri dengan aman.', 'info');
  };

  const updateLaporanConfig = async (config: Partial<LaporanConfig>) => {
    const updated = { ...laporanConfig, ...config };
    setLaporanConfig(updated);
    const res = await apiService.updateLaporanConfig(updated);
    if (!res.success && !res.networkError) {
      showToast(res.message || 'Gagal memperbarui konfigurasi laporan', 'error');
      await refreshDatabaseState();
    } else if (res.success) {
      showToast('Konfigurasi laporan berhasil diperbarui.', 'success');
    }
  };

  // Role permissions
  const canManageModule = (
    module: 'pengurus' | 'jumantik' | 'dasawisma' | 'keamanan' | 'kebersihan' | 'aset' | 'evaluasi' | 'laporan' | 'users' | 'data-rw' | 'warga' | 'keluarga' | 'surat' | 'pembayaran' | 'pengaduan' | 'pengumuman' | 'kegiatan'
  ): boolean => {
    if (!currentUser) return false;
    if (module === 'users') return canManageUsers;
    if (module === 'aset' && isKetuaRT) return false;

    const group = resolveRoleGroup(currentUser.role);
    if (group === 'admin' || group === 'pengurus_rw') return true;
    return false;
  };

  const canApproveLoans = (): boolean => {
    if (!currentUser) return false;
    const group = resolveRoleGroup(currentUser.role);
    return group === 'admin' || group === 'pengurus_rw';
  };

  // Profile Handlers
  const updateUserProfile = async (data: { name: string; phone?: string; rtNumber?: string; avatarUrl?: string }) => {
    const res = await apiService.updateProfile(data);
    if (res.success && res.user) {
      setCurrentUser(res.user);
      setStoredItem('user', res.user);
      setAllUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
      showToast('Profil Anda berhasil diperbarui!', 'success');
      return { success: true, message: res.message };
    }
    showToast(res.message || 'Gagal memperbarui profil', 'error');
    return { success: false, message: res.message };
  };

  const changeUserPassword = async (data: { currentPassword?: string; oldPassword?: string; newPassword: string }) => {
    const res = await apiService.changePassword(data);
    if (res.success) {
      const nextUser = res.user || (currentUser ? { ...currentUser, mustChangePassword: false } : null);
      if (nextUser) {
        setCurrentUser(nextUser);
        setStoredItem('user', nextUser);
        setAllUsers((prev) => prev.map((u) => (u.id === nextUser.id ? nextUser : u)));
      }
      showToast('Kata sandi berhasil diperbarui!', 'success');
      return { success: true, message: res.message };
    }
    showToast(res.message || 'Gagal mengubah kata sandi', 'error');
    return { success: false, message: res.message };
  };

  // Admin / Ketua RT User Management Handlers
  const loadUsers = async () => {
    if (!canManageUsers) return;
    const users = await apiService.fetchUsers();
    if (users && users.length >= 0) {
      setAllUsers(users);
      setStoredItem('all_users', users);
    }
  };

  const createUserByAdmin = async (data: any) => {
    if (!canManageUsers) {
      showToast('Akses ditolak: Menu Manajemen Pengguna hanya dapat diakses oleh Admin atau Ketua RT', 'error');
      return { success: false, message: 'Akses ditolak' };
    }
    const res = await apiService.createUserByAdmin(data);
    if (res.success) {
      await loadUsers();
      showToast(res.message || 'Pengguna baru berhasil ditambahkan', 'success');
      return { success: true, message: res.message };
    }
    showToast(res.message || 'Gagal menambahkan pengguna', 'error');
    return { success: false, message: res.message };
  };

  const updateUserByAdmin = async (id: string, data: any) => {
    if (!canManageUsers) {
      showToast('Akses ditolak: Menu Manajemen Pengguna hanya dapat diakses oleh Admin atau Ketua RT', 'error');
      return { success: false, message: 'Akses ditolak' };
    }
    const res = await apiService.updateUserByAdmin(id, data);
    if (res.success) {
      await loadUsers();
      if (currentUser?.id === id && res.data) {
        setCurrentUser(res.data);
      }
      showToast(res.message || 'Pengguna berhasil diperbarui', 'success');
      return { success: true, message: res.message };
    }
    showToast(res.message || 'Gagal memperbarui pengguna', 'error');
    return { success: false, message: res.message };
  };

  const toggleUserStatus = async (id: string, status: 'active' | 'inactive') => {
    if (!canManageUsers) {
      showToast('Akses ditolak: Menu Manajemen Pengguna hanya dapat diakses oleh Admin atau Ketua RT', 'error');
      return { success: false, message: 'Akses ditolak' };
    }
    const res = await apiService.toggleUserStatus(id, status);
    if (res.success) {
      await loadUsers();
      showToast(res.message || `Status akun berhasil diubah menjadi ${status === 'active' ? 'Aktif' : 'Nonaktif'}`, 'success');
      return { success: true, message: res.message };
    }
    showToast(res.message || 'Gagal mengubah status akun', 'error');
    return { success: false, message: res.message };
  };

  const deleteUserByAdmin = async (id: string) => {
    if (!canManageUsers) {
      showToast('Akses ditolak: Menu Manajemen Pengguna hanya dapat diakses oleh Admin atau Ketua RT', 'error');
      return { success: false, message: 'Akses ditolak' };
    }
    const res = await apiService.deleteUserByAdmin(id);
    if (res.success) {
      await loadUsers();
      showToast(res.message || 'Akun pengguna berhasil dihapus', 'success');
      return { success: true, message: res.message };
    }
    showToast(res.message || 'Gagal menghapus pengguna', 'error');
    return { success: false, message: res.message };
  };

  // Generic optimistic + persisted mutation helper
  const executeMutation = async <T extends { id: string }>(params: {
    endpoint: string;
    label: string;
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'BATCH_DELETE';
    description: string;
    setter: React.Dispatch<React.SetStateAction<T[]>>;
    record?: T;
    id?: string;
    patch?: Partial<T>;
    ids?: string[];
  }) => {
    const { endpoint, label, action, description, setter, record, id, patch, ids } = params;

    if (action === 'CREATE' && record) {
      setter((prev) => upsertById(prev, record, true));
      const res = await apiService.createItem<T>(endpoint, record);
      if (res.success && res.data) {
        setter((prev) => upsertById(prev, res.data!, true));
        showToast(`${label} berhasil disimpan.`, 'success');
      } else if (res.networkError) {
        queueOfflineAction('CREATE', label, description, { endpoint, payload: record });
        showToast(`${label} disimpan lokal & akan tersinkron saat online.`, 'info');
      } else {
        setter((prev) => prev.filter((item) => item.id !== record.id));
        showToast(res.message || `Gagal menyimpan ${label}`, 'error');
      }
      return;
    }

    if (action === 'UPDATE' && id && patch) {
      setter((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
      const res = await apiService.updateItem<T>(endpoint, id, patch);
      if (res.success && res.data) {
        setter((prev) => upsertById(prev, res.data!, false));
        showToast(`${label} berhasil diperbarui.`, 'success');
      } else if (res.networkError) {
        queueOfflineAction('UPDATE', label, description, { endpoint, recordId: id, payload: patch });
        showToast(`Pembaruan ${label} masuk antrean sinkronisasi.`, 'info');
      } else {
        await refreshDatabaseState();
        showToast(res.message || `Gagal memperbarui ${label}`, 'error');
      }
      return;
    }

    if (action === 'DELETE' && id) {
      setter((prev) => prev.filter((item) => item.id !== id));
      const res = await apiService.deleteItem(endpoint, id);
      if (res.success) {
        showToast(`${label} berhasil dihapus.`, 'info');
      } else if (res.networkError) {
        queueOfflineAction('DELETE', label, description, { endpoint, recordId: id });
        showToast(`Penghapusan ${label} masuk antrean sinkronisasi.`, 'info');
      } else {
        await refreshDatabaseState();
        showToast(res.message || `Gagal menghapus ${label}`, 'error');
      }
      return;
    }

    if (action === 'BATCH_DELETE' && ids) {
      setter((prev) => prev.filter((item) => !ids.includes(item.id)));
      const res = await apiService.deleteBatch(endpoint, ids);
      if (res.success) {
        showToast(`Sebanyak ${ids.length} data ${label} berhasil dihapus.`, 'info');
      } else if (res.networkError) {
        queueOfflineAction('DELETE', label, description, { endpoint, payload: { ids } });
        showToast(`Penghapusan massal ${label} masuk antrean sinkronisasi.`, 'info');
      } else {
        await refreshDatabaseState();
        showToast(res.message || `Gagal menghapus data ${label}`, 'error');
      }
    }
  };

  // Pengurus Handlers
  const addPengurus = (data: Omit<PengurusRW, 'id'>) => {
    const newPengurus: PengurusRW = { ...data, id: 'p-' + Date.now() };
    executeMutation({
      endpoint: 'pengurus',
      label: 'Pengurus RW',
      action: 'CREATE',
      description: `Penambahan pengurus: ${data.nama}`,
      setter: setPengurusList,
      record: newPengurus,
    });
  };
  const updatePengurus = (id: string, data: Partial<PengurusRW>) => {
    executeMutation({
      endpoint: 'pengurus',
      label: 'Pengurus RW',
      action: 'UPDATE',
      description: `Pembaruan data pengurus id: ${id}`,
      setter: setPengurusList,
      id,
      patch: data,
    });
  };
  const deletePengurus = (id: string) => {
    executeMutation({
      endpoint: 'pengurus',
      label: 'Pengurus RW',
      action: 'DELETE',
      description: `Penghapusan pengurus id: ${id}`,
      setter: setPengurusList,
      id,
    });
  };
  const deleteManyPengurus = (ids: string[]) => {
    executeMutation({
      endpoint: 'pengurus',
      label: 'Pengurus RW',
      action: 'BATCH_DELETE',
      description: `Penghapusan massal ${ids.length} data pengurus`,
      setter: setPengurusList,
      ids,
    });
  };

  // Jumantik Handlers
  const addJumantik = (data: Omit<JumantikRecord, 'id' | 'timestamp'>) => {
    const newRecord: JumantikRecord = { ...data, id: 'jm-' + Date.now(), timestamp: Date.now() };
    executeMutation({
      endpoint: 'jumantik',
      label: 'Jumantik',
      action: 'CREATE',
      description: `Pemeriksaan jentik di ${data.alamat} (${data.rt})`,
      setter: setJumantikList,
      record: newRecord,
    });
  };
  const updateJumantik = (id: string, data: Partial<JumantikRecord>) => {
    executeMutation({
      endpoint: 'jumantik',
      label: 'Jumantik',
      action: 'UPDATE',
      description: `Pembaruan data jumantik id: ${id}`,
      setter: setJumantikList,
      id,
      patch: data,
    });
  };
  const deleteJumantik = (id: string) => {
    executeMutation({
      endpoint: 'jumantik',
      label: 'Jumantik',
      action: 'DELETE',
      description: `Penghapusan data jumantik id: ${id}`,
      setter: setJumantikList,
      id,
    });
  };
  const deleteManyJumantik = (ids: string[]) => {
    executeMutation({
      endpoint: 'jumantik',
      label: 'Jumantik',
      action: 'BATCH_DELETE',
      description: `Penghapusan massal ${ids.length} data jumantik`,
      setter: setJumantikList,
      ids,
    });
  };

  // Dasawisma Handlers
  const addDasawisma = (data: Omit<DasawismaRecord, 'id'>) => {
    const newRecord: DasawismaRecord = { ...data, id: 'dw-' + Date.now() };
    executeMutation({
      endpoint: 'dasawisma',
      label: 'Dasawisma',
      action: 'CREATE',
      description: `Pendataan kelompok ${data.namaKelompok} (${data.rt})`,
      setter: setDasawismaList,
      record: newRecord,
    });
  };
  const updateDasawisma = (id: string, data: Partial<DasawismaRecord>) => {
    executeMutation({
      endpoint: 'dasawisma',
      label: 'Dasawisma',
      action: 'UPDATE',
      description: `Pembaruan data dasawisma id: ${id}`,
      setter: setDasawismaList,
      id,
      patch: data,
    });
  };
  const deleteDasawisma = (id: string) => {
    executeMutation({
      endpoint: 'dasawisma',
      label: 'Dasawisma',
      action: 'DELETE',
      description: `Penghapusan data dasawisma id: ${id}`,
      setter: setDasawismaList,
      id,
    });
  };
  const deleteManyDasawisma = (ids: string[]) => {
    executeMutation({
      endpoint: 'dasawisma',
      label: 'Dasawisma',
      action: 'BATCH_DELETE',
      description: `Penghapusan massal ${ids.length} data dasawisma`,
      setter: setDasawismaList,
      ids,
    });
  };

  // Keamanan Handlers
  const addKeamanan = (data: Omit<KeamananRecord, 'id'>) => {
    const newRecord: KeamananRecord = { ...data, id: 'sec-' + Date.now() };
    executeMutation({
      endpoint: 'keamanan',
      label: 'Keamanan',
      action: 'CREATE',
      description: `Log jaga ${data.namaPetugas} (${data.regu})`,
      setter: setKeamananList,
      record: newRecord,
    });
  };
  const updateKeamanan = (id: string, data: Partial<KeamananRecord>) => {
    executeMutation({
      endpoint: 'keamanan',
      label: 'Keamanan',
      action: 'UPDATE',
      description: `Pembaruan data keamanan id: ${id}`,
      setter: setKeamananList,
      id,
      patch: data,
    });
  };
  const deleteKeamanan = (id: string) => {
    executeMutation({
      endpoint: 'keamanan',
      label: 'Keamanan',
      action: 'DELETE',
      description: `Penghapusan data keamanan id: ${id}`,
      setter: setKeamananList,
      id,
    });
  };
  const deleteManyKeamanan = (ids: string[]) => {
    executeMutation({
      endpoint: 'keamanan',
      label: 'Keamanan',
      action: 'BATCH_DELETE',
      description: `Penghapusan massal ${ids.length} data keamanan`,
      setter: setKeamananList,
      ids,
    });
  };

  // Kebersihan Handlers
  const addKebersihan = (data: Omit<KebersihanRecord, 'id'>) => {
    const newRecord: KebersihanRecord = { ...data, id: 'keb-' + Date.now() };
    executeMutation({
      endpoint: 'kebersihan',
      label: 'Kebersihan',
      action: 'CREATE',
      description: `Log armada sampah rute ${data.ruteJalur}`,
      setter: setKebersihanList,
      record: newRecord,
    });
  };
  const updateKebersihan = (id: string, data: Partial<KebersihanRecord>) => {
    executeMutation({
      endpoint: 'kebersihan',
      label: 'Kebersihan',
      action: 'UPDATE',
      description: `Pembaruan data kebersihan id: ${id}`,
      setter: setKebersihanList,
      id,
      patch: data,
    });
  };
  const deleteKebersihan = (id: string) => {
    executeMutation({
      endpoint: 'kebersihan',
      label: 'Kebersihan',
      action: 'DELETE',
      description: `Penghapusan data kebersihan id: ${id}`,
      setter: setKebersihanList,
      id,
    });
  };
  const deleteManyKebersihan = (ids: string[]) => {
    executeMutation({
      endpoint: 'kebersihan',
      label: 'Kebersihan',
      action: 'BATCH_DELETE',
      description: `Penghapusan massal ${ids.length} data kebersihan`,
      setter: setKebersihanList,
      ids,
    });
  };

  // Aset Handlers
  const addAset = (data: Omit<AsetRW, 'id' | 'kodeAset'>) => {
    const nextNum = asetList.length + 1;
    const kodeAset = `AST-RW-${String(nextNum).padStart(3, '0')}`;
    const newAset: AsetRW = { ...data, id: 'ast-' + Date.now(), kodeAset };
    executeMutation({
      endpoint: 'aset',
      label: 'Aset RW',
      action: 'CREATE',
      description: `Inventarisasi aset baru: ${data.namaBarang}`,
      setter: setAsetList,
      record: newAset,
    });
  };
  const updateAset = (id: string, data: Partial<AsetRW>) => {
    executeMutation({
      endpoint: 'aset',
      label: 'Aset RW',
      action: 'UPDATE',
      description: `Pembaruan aset id: ${id}`,
      setter: setAsetList,
      id,
      patch: data,
    });
  };
  const deleteAset = (id: string) => {
    executeMutation({
      endpoint: 'aset',
      label: 'Aset RW',
      action: 'DELETE',
      description: `Penghapusan aset id: ${id}`,
      setter: setAsetList,
      id,
    });
  };
  const deleteManyAset = (ids: string[]) => {
    executeMutation({
      endpoint: 'aset',
      label: 'Aset RW',
      action: 'BATCH_DELETE',
      description: `Penghapusan massal ${ids.length} data aset`,
      setter: setAsetList,
      ids,
    });
  };

  const ajukanPeminjaman = (data: Omit<PeminjamanAset, 'id' | 'createdAt' | 'statusPeminjaman'>) => {
    const newPinjam: PeminjamanAset = {
      ...data,
      id: 'pinjam-' + Date.now(),
      statusPeminjaman: 'Menunggu Persetujuan',
      createdAt: new Date().toISOString().split('T')[0],
    };
    executeMutation({
      endpoint: 'peminjaman',
      label: 'Peminjaman Aset',
      action: 'CREATE',
      description: `Pengajuan pinjam ${data.namaAset} oleh ${data.namaPeminjam}`,
      setter: setPeminjamanList,
      record: newPinjam,
    });
  };

  const updateStatusPeminjaman = (id: string, status: PeminjamanAset['statusPeminjaman'], catatan?: string) => {
    const loan = peminjamanList.find((p) => p.id === id);
    if (!loan) return;
    const updatedPatch: Partial<PeminjamanAset> = {
      statusPeminjaman: status,
      catatanPersetujuan: catatan || loan.catatanPersetujuan,
    };
    // Server atomically updates related asset quantity & broadcasts both over WS
    executeMutation({
      endpoint: 'peminjaman',
      label: 'Status Peminjaman',
      action: 'UPDATE',
      description: `Pembaruan status pinjam ${loan.namaAset} menjadi ${status}`,
      setter: setPeminjamanList,
      id,
      patch: updatedPatch,
    });
  };

  const deletePeminjaman = (id: string) => {
    executeMutation({
      endpoint: 'peminjaman',
      label: 'Peminjaman Aset',
      action: 'DELETE',
      description: `Penghapusan peminjaman id: ${id}`,
      setter: setPeminjamanList,
      id,
    });
  };

  const deleteManyPeminjaman = (ids: string[]) => {
    executeMutation({
      endpoint: 'peminjaman',
      label: 'Peminjaman Aset',
      action: 'BATCH_DELETE',
      description: `Penghapusan massal ${ids.length} data peminjaman`,
      setter: setPeminjamanList,
      ids,
    });
  };

  // Evaluasi Handlers
  const addEvaluasi = (data: Omit<EvaluasiKinerja, 'id' | 'skorAkhir' | 'predikat'>) => {
    const skorAkhir = Number(
      (
        data.nilaiKedisiplinan * 0.25 +
        data.nilaiKualitasKerja * 0.35 +
        data.nilaiInisiatifRespon * 0.2 +
        data.nilaiKepuasanWarga * 0.2
      ).toFixed(1)
    );

    let predikat: EvaluasiKinerja['predikat'] = 'Cukup (C)';
    if (skorAkhir >= 95) predikat = 'Teladan (A+)';
    else if (skorAkhir >= 85) predikat = 'Sangat Baik (A)';
    else if (skorAkhir >= 75) predikat = 'Baik (B)';
    else if (skorAkhir < 65) predikat = 'Perlu Pembinaan (D)';

    const newEval: EvaluasiKinerja = { ...data, id: 'ev-' + Date.now(), skorAkhir, predikat };
    executeMutation({
      endpoint: 'evaluasi',
      label: 'Evaluasi Kinerja',
      action: 'CREATE',
      description: `Penilaian kinerja untuk ${data.nama}`,
      setter: setEvaluasiList,
      record: newEval,
    });
  };

  const updateEvaluasi = (id: string, data: Partial<EvaluasiKinerja>) => {
    executeMutation({
      endpoint: 'evaluasi',
      label: 'Evaluasi Kinerja',
      action: 'UPDATE',
      description: `Pembaruan evaluasi id: ${id}`,
      setter: setEvaluasiList,
      id,
      patch: data,
    });
  };

  const deleteEvaluasi = (id: string) => {
    executeMutation({
      endpoint: 'evaluasi',
      label: 'Evaluasi Kinerja',
      action: 'DELETE',
      description: `Penghapusan evaluasi id: ${id}`,
      setter: setEvaluasiList,
      id,
    });
  };

  const deleteManyEvaluasi = (ids: string[]) => {
    executeMutation({
      endpoint: 'evaluasi',
      label: 'Evaluasi Kinerja',
      action: 'BATCH_DELETE',
      description: `Penghapusan massal ${ids.length} data evaluasi`,
      setter: setEvaluasiList,
      ids,
    });
  };

  // RT Units Handlers
  const addRTUnit = (data: Omit<RTUnitRecord, 'id'>) => {
    const newRecord: RTUnitRecord = { ...data, id: 'rt-' + Date.now() };
    executeMutation({ endpoint: 'rt_units', label: 'Data RT', action: 'CREATE', description: `Tambah ${data.nomorRT}`, setter: setRtUnitsList, record: newRecord });
  };
  const updateRTUnit = (id: string, data: Partial<RTUnitRecord>) => {
    executeMutation({ endpoint: 'rt_units', label: 'Data RT', action: 'UPDATE', description: `Update RT ${id}`, setter: setRtUnitsList, id, patch: data });
  };
  const deleteRTUnit = (id: string) => {
    executeMutation({ endpoint: 'rt_units', label: 'Data RT', action: 'DELETE', description: `Hapus RT ${id}`, setter: setRtUnitsList, id });
  };

  // Keluarga Handlers
  const addKeluarga = (data: Omit<KeluargaRecord, 'id'>) => {
    const newRecord: KeluargaRecord = { ...data, id: 'kk-' + Date.now() };
    executeMutation({ endpoint: 'keluarga', label: 'Kartu Keluarga', action: 'CREATE', description: `Tambah KK ${data.kepalaKeluarga}`, setter: setKeluargaList, record: newRecord });
  };
  const updateKeluarga = (id: string, data: Partial<KeluargaRecord>) => {
    executeMutation({ endpoint: 'keluarga', label: 'Kartu Keluarga', action: 'UPDATE', description: `Update KK ${id}`, setter: setKeluargaList, id, patch: data });
  };
  const deleteKeluarga = (id: string) => {
    executeMutation({ endpoint: 'keluarga', label: 'Kartu Keluarga', action: 'DELETE', description: `Hapus KK ${id}`, setter: setKeluargaList, id });
  };

  // Warga Handlers
  const addWarga = (data: Omit<WargaRecord, 'id'>) => {
    const newRecord: WargaRecord = { ...data, id: 'wrg-' + Date.now() };
    executeMutation({ endpoint: 'warga', label: 'Data Warga', action: 'CREATE', description: `Tambah warga ${data.namaLengkap}`, setter: setWargaList, record: newRecord });
  };
  const updateWarga = (id: string, data: Partial<WargaRecord>) => {
    executeMutation({ endpoint: 'warga', label: 'Data Warga', action: 'UPDATE', description: `Update warga ${id}`, setter: setWargaList, id, patch: data });
  };
  const deleteWarga = (id: string) => {
    executeMutation({ endpoint: 'warga', label: 'Data Warga', action: 'DELETE', description: `Hapus warga ${id}`, setter: setWargaList, id });
  };

  // Pengajuan Surat Handlers
  const addPengajuanSurat = (data: Omit<PengajuanSuratRecord, 'id' | 'status' | 'tanggalPengajuan'>) => {
    const newRecord: PengajuanSuratRecord = {
      ...data,
      id: 'srt-' + Date.now(),
      status: 'Menunggu Verifikasi',
      tanggalPengajuan: new Date().toISOString().split('T')[0],
    };
    executeMutation({ endpoint: 'pengajuan_surat', label: 'Pengajuan Surat', action: 'CREATE', description: `Pengajuan ${data.jenisSurat}`, setter: setPengajuanSuratList, record: newRecord });
  };
  const updatePengajuanSurat = (id: string, data: Partial<PengajuanSuratRecord>) => {
    executeMutation({ endpoint: 'pengajuan_surat', label: 'Pengajuan Surat', action: 'UPDATE', description: `Update surat ${id}`, setter: setPengajuanSuratList, id, patch: data });
  };
  const deletePengajuanSurat = (id: string) => {
    executeMutation({ endpoint: 'pengajuan_surat', label: 'Pengajuan Surat', action: 'DELETE', description: `Hapus surat ${id}`, setter: setPengajuanSuratList, id });
  };

  // Pembayaran Iuran & Digital Payment Gateway Handlers
  const addPembayaranIuran = (data: Omit<PembayaranIuranRecord, 'id'>) => {
    const newRecord: PembayaranIuranRecord = { ...data, id: 'byr-' + Date.now() };
    executeMutation({ endpoint: 'pembayaran_iuran', label: 'Tagihan & Iuran', action: 'CREATE', description: `Tagihan ${data.judulTagihan}`, setter: setPembayaranIuranList, record: newRecord });
  };
  const updatePembayaranIuran = (id: string, data: Partial<PembayaranIuranRecord>) => {
    executeMutation({ endpoint: 'pembayaran_iuran', label: 'Pembayaran Iuran', action: 'UPDATE', description: `Update iuran ${id}`, setter: setPembayaranIuranList, id, patch: data });
  };
  const deletePembayaranIuran = (id: string) => {
    executeMutation({ endpoint: 'pembayaran_iuran', label: 'Tagihan Iuran', action: 'DELETE', description: `Hapus tagihan ${id}`, setter: setPembayaranIuranList, id });
  };

  const createBatchBills = async (payload: {
    judulTagihan: string;
    kategori: string;
    periode: string;
    nominal: number;
    tanggalJatuhTempo: string;
    catatanPembayaran?: string;
    targetMode: 'single' | 'users' | 'rt' | 'all_warga';
    userIds?: string[];
    rtTarget?: string;
  }) => {
    const res = await apiService.createBatchBills(payload);
    if (res.success && Array.isArray(res.data)) {
      setPembayaranIuranList((prev) => {
        let next = prev;
        for (const item of res.data!) {
          next = upsertById(next, item, true);
        }
        return next;
      });
      showToast(res.message || `${res.data.length} tagihan berhasil diterbitkan.`, 'success');
    } else {
      showToast(res.message || 'Gagal menerbitkan tagihan.', 'error');
    }
    return res;
  };

  const editDigitalBill = async (id: string, patch: Partial<PembayaranIuranRecord>) => {
    const res = await apiService.updateBill(id, patch);
    if (res.success && res.data) {
      setPembayaranIuranList((prev) => upsertById(prev, res.data!, false));
      showToast(res.message || 'Tagihan berhasil diperbarui.', 'success');
    } else {
      showToast(res.message || 'Gagal memperbarui tagihan.', 'error');
    }
    return res;
  };

  const cancelDigitalBill = async (id: string, reason?: string) => {
    const res = await apiService.cancelBill(id, reason);
    if (res.success && res.data) {
      setPembayaranIuranList((prev) => upsertById(prev, res.data!, false));
      showToast(res.message || 'Tagihan berhasil dibatalkan.', 'info');
    } else {
      showToast(res.message || 'Gagal membatalkan tagihan.', 'error');
    }
    return res;
  };

  const createDigitalPayment = async (payload: {
    billId: string;
    paymentMethod: DigitalPaymentMethod;
    paymentChannel: string;
    preferredProvider?: 'simulasi';
  }) => {
    const res = await apiService.createDigitalTransaction(payload);
    if (res.success && res.data) {
      setPaymentTransactionsList((prev) => upsertById(prev, res.data!.transaction, true));
      setPembayaranIuranList((prev) => upsertById(prev, res.data!.bill, false));
      showToast(res.message || 'Instruksi pembayaran digital berhasil dibuat.', 'success');
    } else if (res.code !== 'GATEWAY_NOT_CONFIGURED') {
      showToast(res.message || 'Gagal membuat transaksi pembayaran digital.', 'error');
    }
    return res;
  };

  const syncDigitalPayment = async (transactionId: string) => {
    const res = await apiService.syncPaymentTransaction(transactionId);
    if (res.success && res.data) {
      setPaymentTransactionsList((prev) => upsertById(prev, res.data!.transaction, false));
      setPembayaranIuranList((prev) => upsertById(prev, res.data!.bill, false));
      showToast(
        res.data.bill.status === 'Lunas'
          ? 'Pembayaran telah terkonfirmasi Lunas!'
          : res.message || 'Status transaksi diperbarui.',
        res.data.bill.status === 'Lunas' ? 'success' : 'info'
      );
    } else {
      showToast(res.message || 'Gagal memeriksa status pembayaran.', 'error');
    }
    return res;
  };

  const confirmSimulationPayment = async (transactionId: string) => {
    const res = await apiService.confirmSimulationPayment(transactionId);
    if (res.success && res.data) {
      setPaymentTransactionsList((prev) => upsertById(prev, res.data!.transaction, false));
      setPembayaranIuranList((prev) => upsertById(prev, res.data!.bill, false));
      showToast(
        res.message || 'Pembayaran simulasi berhasil dikonfirmasi! Status tagihan kini Lunas.',
        'success'
      );
    } else {
      showToast(res.message || 'Gagal mengonfirmasi pembayaran simulasi.', 'error');
    }
    return res;
  };

  const refreshPaymentGatewayStatus = async () => {
    const res = await apiService.fetchPaymentGatewayStatus();
    if (res.success && res.data) {
      setPaymentGatewayStatus(res.data);
    }
  };

  // Pengaduan & Aspirasi Handlers
  const addPengaduan = (data: Omit<PengaduanRecord, 'id' | 'status' | 'tanggal'>) => {
    const newRecord: PengaduanRecord = {
      ...data,
      id: 'pgd-' + Date.now(),
      status: 'Baru',
      tanggal: new Date().toISOString().split('T')[0],
    };
    executeMutation({ endpoint: 'pengaduan', label: data.tipe || 'Pengaduan', action: 'CREATE', description: `${data.tipe}: ${data.judul}`, setter: setPengaduanList, record: newRecord });
  };
  const updatePengaduan = (id: string, data: Partial<PengaduanRecord>) => {
    executeMutation({ endpoint: 'pengaduan', label: 'Pengaduan/Aspirasi', action: 'UPDATE', description: `Update pengaduan ${id}`, setter: setPengaduanList, id, patch: data });
  };
  const deletePengaduan = (id: string) => {
    executeMutation({ endpoint: 'pengaduan', label: 'Pengaduan/Aspirasi', action: 'DELETE', description: `Hapus pengaduan ${id}`, setter: setPengaduanList, id });
  };

  // Pengumuman Handlers
  const addPengumuman = (data: Omit<PengumumanRecord, 'id' | 'tanggal'>) => {
    const newRecord: PengumumanRecord = { ...data, id: 'pgm-' + Date.now(), tanggal: new Date().toISOString().split('T')[0] };
    executeMutation({ endpoint: 'pengumuman', label: 'Pengumuman RW', action: 'CREATE', description: `Terbit pengumuman ${data.judul}`, setter: setPengumumanList, record: newRecord });
  };
  const updatePengumuman = (id: string, data: Partial<PengumumanRecord>) => {
    executeMutation({ endpoint: 'pengumuman', label: 'Pengumuman RW', action: 'UPDATE', description: `Update pengumuman ${id}`, setter: setPengumumanList, id, patch: data });
  };
  const deletePengumuman = (id: string) => {
    executeMutation({ endpoint: 'pengumuman', label: 'Pengumuman RW', action: 'DELETE', description: `Hapus pengumuman ${id}`, setter: setPengumumanList, id });
  };

  // Kegiatan Handlers
  const addKegiatan = (data: Omit<KegiatanRecord, 'id'>) => {
    const newRecord: KegiatanRecord = { ...data, id: 'kgt-' + Date.now() };
    executeMutation({ endpoint: 'kegiatan', label: 'Kegiatan RW', action: 'CREATE', description: `Jadwal ${data.judul}`, setter: setKegiatanList, record: newRecord });
  };
  const updateKegiatan = (id: string, data: Partial<KegiatanRecord>) => {
    executeMutation({ endpoint: 'kegiatan', label: 'Kegiatan RW', action: 'UPDATE', description: `Update kegiatan ${id}`, setter: setKegiatanList, id, patch: data });
  };
  const deleteKegiatan = (id: string) => {
    executeMutation({ endpoint: 'kegiatan', label: 'Kegiatan RW', action: 'DELETE', description: `Hapus kegiatan ${id}`, setter: setKegiatanList, id });
  };

  // Admin System Settings & Logs
  const refreshActivityLogs = async () => {
    if (!isAdmin) return;
    const res = await apiService.fetchActivityLogs();
    if (res.success && Array.isArray(res.data)) {
      setActivityLogsList(res.data);
    }
  };

  const updateSystemSettings = async (patch: Partial<SystemSettings>) => {
    if (!isAdmin) {
      showToast('Akses ditolak: Hanya Administrator yang dapat mengubah pengaturan sistem.', 'error');
      return { success: false, message: 'Akses ditolak' };
    }
    const res = await apiService.updateSystemSettings(patch);
    if (res.success && res.data) {
      setSystemSettings(res.data);
      showToast('Pengaturan sistem berhasil disimpan ke database.', 'success');
      return { success: true };
    }
    showToast(res.message || 'Gagal menyimpan pengaturan sistem', 'error');
    return { success: false, message: res.message };
  };

  // Notification helpers
  const markAsRead = (id: string) => {
    setNotifications((prev) => prev.map((item) => (item.id === id ? { ...item, dibaca: true } : item)));
    apiService.markNotificationRead(id);
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, dibaca: true })));
    apiService.markAllNotificationsRead();
  };

  const unreadNotifCount = notifications.filter((n) => !n.dibaca).length;

  // WhatsApp helpers
  const sendWhatsAppMessage = (phone: string, text: string) => {
    let cleanPhone = phone.replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '62' + cleanPhone.slice(1);
    }
    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const broadcastWhatsApp = (text: string) => {
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const resetAllData = () => {
    setSyncQueue([]);
    refreshDatabaseState();
    refreshPublicStats();
  };

  return (
    <RWContext.Provider
      value={{
        theme,
        resolvedTheme,
        isDark,
        setTheme,
        toggleTheme,

        realtimeStatus,
        publicStats,
        publicStatsLoading,
        publicStatsError,
        refreshPublicStats,

        currentUser,
        allUsers,
        roleGroup,
        isAdmin,
        isKetuaRW,
        isPengurusRW,
        isKetuaRT,
        isWarga,
        canManageUsers,
        setCurrentUser,
        canManageModule,
        canApproveLoans,

        updateUserProfile,
        changeUserPassword,

        loadUsers,
        createUserByAdmin,
        updateUserByAdmin,
        toggleUserStatus,
        deleteUserByAdmin,

        toast,
        showToast,
        hideToast,

        loginUser,
        registerUser,
        logoutUser,
        switchUser,
        refreshDatabaseState,

        isAuthModalOpen,
        setIsAuthModalOpen,
        authModalMode,
        setAuthModalMode,
        openLoginModal,
        openRegisterModal,

        pengurusList,
        jumantikList,
        dasawismaList,
        keamananList,
        kebersihanList,
        asetList,
        peminjamanList,
        evaluasiList,
        rtUnitsList,
        keluargaList,
        wargaList,
        pengajuanSuratList,
        pembayaranIuranList,
        paymentTransactionsList,
        paymentMethods,
        paymentGatewayStatus,
        pengaduanList,
        pengumumanList,
        kegiatanList,
        activityLogsList,
        systemSettings,
        notifications,
        unreadNotifCount,

        addPengurus,
        updatePengurus,
        deletePengurus,
        deleteManyPengurus,

        addJumantik,
        updateJumantik,
        deleteJumantik,
        deleteManyJumantik,

        addDasawisma,
        updateDasawisma,
        deleteDasawisma,
        deleteManyDasawisma,

        addKeamanan,
        updateKeamanan,
        deleteKeamanan,
        deleteManyKeamanan,

        addKebersihan,
        updateKebersihan,
        deleteKebersihan,
        deleteManyKebersihan,

        addAset,
        updateAset,
        deleteAset,
        deleteManyAset,
        ajukanPeminjaman,
        updateStatusPeminjaman,
        deletePeminjaman,
        deleteManyPeminjaman,

        addEvaluasi,
        updateEvaluasi,
        deleteEvaluasi,
        deleteManyEvaluasi,

        addRTUnit,
        updateRTUnit,
        deleteRTUnit,
        addKeluarga,
        updateKeluarga,
        deleteKeluarga,
        addWarga,
        updateWarga,
        deleteWarga,
        addPengajuanSurat,
        updatePengajuanSurat,
        deletePengajuanSurat,
        addPembayaranIuran,
        updatePembayaranIuran,
        deletePembayaranIuran,
        createBatchBills,
        editDigitalBill,
        cancelDigitalBill,
        createDigitalPayment,
        syncDigitalPayment,
        confirmSimulationPayment,
        refreshPaymentGatewayStatus,
        addPengaduan,
        updatePengaduan,
        deletePengaduan,
        addPengumuman,
        updatePengumuman,
        deletePengumuman,
        addKegiatan,
        updateKegiatan,
        deleteKegiatan,
        refreshActivityLogs,
        updateSystemSettings,

        laporanConfig,
        updateLaporanConfig,

        markAsRead,
        markAllNotificationsAsRead,
        triggerPushNotification,

        isOnline,
        syncQueue,
        isSyncing,
        syncNow,

        sendWhatsAppMessage,
        broadcastWhatsApp,

        resetAllData,
      }}
    >
      {children}
    </RWContext.Provider>
  );
};

export const useRW = () => {
  const context = useContext(RWContext);
  if (!context) {
    throw new Error('useRW must be used within a RWProvider');
  }
  return context;
};
