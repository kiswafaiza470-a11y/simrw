import React from 'react';
import {
  LayoutDashboard,
  Users,
  Package,
  FileText,
  MessageCircle,
  X,
  LogOut,
  User as UserIcon,
  UserCog,
  Home,
  Wifi,
  WifiOff,
  RefreshCw,
  FileSpreadsheet,
  ShieldCheck,
  Building2,
  CreditCard,
  MessageSquareWarning,
  BarChart3,
  History,
  Settings,
  CheckSquare,
  Megaphone,
  CalendarDays,
  Bell,
  FolderHeart,
  Lightbulb,
  Receipt,
  ClipboardList,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { PWAInstallButton } from './PWAInstallButton';
import { AvatarBadge } from './AvatarBadge';
import { ThemeSwitcher } from './ThemeSwitcher';
import { resolveRoleGroup } from '../types';

interface SidebarProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
  onBackToLanding?: () => void;
  onOpenWhatsAppModal?: () => void;
  onOpenExcelExport?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  isOpen,
  onClose,
  onBackToLanding,
  onOpenWhatsAppModal,
  onOpenExcelExport,
}) => {
  const {
    currentUser,
    peminjamanList,
    pengajuanSuratList,
    pembayaranIuranList,
    pengaduanList,
    unreadNotifCount,
    logoutUser,
    isOnline,
    realtimeStatus,
    syncQueue,
    isSyncing,
    syncNow,
  } = useRW();

  const roleGroup = resolveRoleGroup(currentUser?.role);
  const isStaffOrAdmin = roleGroup === 'admin' || roleGroup === 'pengurus_rw';

  // Live indicator counts from role-scoped datasets
  const pendingSuratCount = pengajuanSuratList.filter(
    (s) => s.status === 'Menunggu Verifikasi' || s.status === 'Diproses'
  ).length;
  const pendingIuranConfirmCount = pembayaranIuranList.filter(
    (b) => b.status === 'Menunggu Pembayaran' || b.status === 'Sedang Diproses' || b.status === 'Menunggu Konfirmasi'
  ).length;
  const unpaidIuranCount = pembayaranIuranList.filter(
    (b) =>
      b.status === 'Belum Dibayar' ||
      b.status === 'Belum Lunas' ||
      b.status === 'Menunggu Pembayaran' ||
      b.status === 'Kedaluwarsa' ||
      b.status === 'Gagal'
  ).length;
  const openPengaduanCount = pengaduanList.filter(
    (p) => p.status === 'Baru' || p.status === 'Ditindaklanjuti'
  ).length;
  const pendingLoansCount = peminjamanList.filter(
    (p) => p.statusPeminjaman === 'Menunggu Persetujuan'
  ).length;

  type NavItem = {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    desc: string;
    badge?: string;
    badgeColor?: string;
  };

  let navItems: NavItem[] = [];

  if (roleGroup === 'admin') {
    navItems = [
      { id: 'dashboard', label: 'Dashboard Admin', icon: LayoutDashboard, desc: 'Ringkasan Sistem & Statistik Global' },
      { id: 'users', label: 'Manajemen Pengguna', icon: UserCog, desc: 'Kelola Akun Pengguna Terdaftar', badge: 'Admin', badgeColor: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300' },
      { id: 'roles', label: 'Manajemen Role dan Hak Akses', icon: ShieldCheck, desc: 'Matriks Izin & Penetapan Role' },
      { id: 'data-rw', label: 'Manajemen Data RW', icon: Building2, desc: 'Struktur RT 01–17 & Wilayah RW 08' },
      { id: 'pengurus', label: 'Manajemen Data Pengurus', icon: Users, desc: 'Struktur Pengurus & Masa Bakti' },
      { id: 'warga', label: 'Monitoring Data Warga', icon: ClipboardList, desc: 'Pantau Kependudukan & KK' },
      {
        id: 'surat',
        label: 'Monitoring Layanan Surat',
        icon: FileText,
        desc: 'Audit Pengajuan Surat Warga',
        badge: pendingSuratCount > 0 ? `${pendingSuratCount} Proses` : undefined,
        badgeColor: 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300',
      },
      {
        id: 'pembayaran',
        label: 'Monitoring Pembayaran',
        icon: CreditCard,
        desc: 'Pantau Kas & Transaksi Gateway',
        badge: pendingIuranConfirmCount > 0 ? `${pendingIuranConfirmCount} Pending` : undefined,
        badgeColor: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300',
      },
      {
        id: 'pengaduan',
        label: 'Monitoring Pengaduan',
        icon: MessageSquareWarning,
        desc: 'Pantau Laporan & Tindak Lanjut',
        badge: openPengaduanCount > 0 ? `${openPengaduanCount} Aktif` : undefined,
        badgeColor: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300',
      },
      { id: 'laporan', label: 'Statistik dan Laporan', icon: BarChart3, desc: 'Dokumen Resmi, PDF & Excel' },
      { id: 'activity-logs', label: 'Log Aktivitas', icon: History, desc: 'Jejak Audit Perubahan Sistem' },
      { id: 'system-settings', label: 'Pengaturan Sistem', icon: Settings, desc: 'Konfigurasi Utama Aplikasi' },
      { id: 'profile', label: 'Profil Admin', icon: UserIcon, desc: 'Informasi Akun & Kata Sandi' },
    ];
  } else if (roleGroup === 'pengurus_rw') {
    navItems = [
      { id: 'dashboard', label: 'Dashboard Pengurus RW', icon: LayoutDashboard, desc: 'Operasional Harian & Radar 17 RT' },
      { id: 'warga', label: 'Data Warga', icon: Users, desc: 'Kelola Penduduk & Status Tinggal' },
      { id: 'keluarga', label: 'Data Kartu Keluarga', icon: FolderHeart, desc: 'Kelola KK & Anggota Keluarga' },
      { id: 'data-rw', label: 'Manajemen RT', icon: Building2, desc: 'Koordinasi Ketua RT 01 s/d RT 17' },
      { id: 'pengurus', label: 'Manajemen Pengurus', icon: ShieldCheck, desc: 'Struktur Pengurus & Kader RW' },
      { id: 'surat', label: 'Pelayanan Surat', icon: FileText, desc: 'Layanan & Arsip Surat Warga' },
      {
        id: 'verifikasi-surat',
        label: 'Verifikasi Pengajuan Surat',
        icon: CheckSquare,
        desc: 'Setujui / Tolak & Terbitkan Nomor',
        badge: pendingSuratCount > 0 ? `${pendingSuratCount} Baru` : undefined,
        badgeColor: 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300',
      },
      {
        id: 'pembayaran',
        label: 'Pembayaran dan Iuran',
        icon: CreditCard,
        desc: 'Tagihan Digital & Kas RW',
        badge: pendingIuranConfirmCount > 0 ? `${pendingIuranConfirmCount} Pending` : undefined,
        badgeColor: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300',
      },
      {
        id: 'pengaduan',
        label: 'Pengaduan Warga',
        icon: MessageSquareWarning,
        desc: 'Tangani Laporan & Keluhan',
        badge: openPengaduanCount > 0 ? `${openPengaduanCount} Aktif` : undefined,
        badgeColor: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300',
      },
      { id: 'aspirasi', label: 'Aspirasi Warga', icon: Lightbulb, desc: 'Usulan & Saran Pembangunan RW' },
      { id: 'pengumuman', label: 'Pengumuman', icon: Megaphone, desc: 'Siarkan Informasi Resmi RW' },
      { id: 'kegiatan', label: 'Kegiatan RW', icon: CalendarDays, desc: 'Agenda Kerja Bakti & Posyandu' },
      {
        id: 'aset',
        label: 'Inventaris dan Aset',
        icon: Package,
        desc: 'Sarpras & Persetujuan Pinjam',
        badge: pendingLoansCount > 0 ? `${pendingLoansCount} Ajuan` : undefined,
        badgeColor: 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300',
      },
      { id: 'laporan', label: 'Laporan', icon: FileSpreadsheet, desc: 'Rekap Bulanan, PDF & Excel' },
      { id: 'statistik', label: 'Statistik Wilayah', icon: BarChart3, desc: 'Analitik Demografi & Sektor' },
      { id: 'profile', label: 'Profil Pengurus', icon: UserIcon, desc: 'Informasi Akun & Kata Sandi' },
    ];
  } else {
    navItems = [
      { id: 'dashboard', label: 'Dashboard Warga', icon: LayoutDashboard, desc: 'Ringkasan Layanan & Status Anda' },
      { id: 'profile', label: 'Profil Saya', icon: UserIcon, desc: 'Identitas Diri & Kontak Warga' },
      { id: 'keluarga', label: 'Data Keluarga Saya', icon: FolderHeart, desc: 'Informasi Kartu Keluarga Pribadi' },
      { id: 'surat', label: 'Pengajuan Surat', icon: FileText, desc: 'Buat Permohonan Surat Pengantar' },
      {
        id: 'riwayat-surat',
        label: 'Riwayat Pengajuan Surat',
        icon: History,
        desc: 'Pantau Status & Nomor Surat',
        badge: pendingSuratCount > 0 ? `${pendingSuratCount} Proses` : undefined,
        badgeColor: 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300',
      },
      {
        id: 'pembayaran',
        label: 'Tagihan dan Pembayaran',
        icon: CreditCard,
        desc: 'Bayar Digital QRIS, VA & E-Wallet',
        badge: unpaidIuranCount > 0 ? `${unpaidIuranCount} Tagihan` : undefined,
        badgeColor: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300',
      },
      { id: 'riwayat-pembayaran', label: 'Riwayat Pembayaran', icon: Receipt, desc: 'Transaksi & Unduh Bukti PDF' },
      { id: 'pengaduan', label: 'Pengaduan Warga', icon: MessageSquareWarning, desc: 'Kirim Laporan & Pantau Tanggapan' },
      { id: 'aspirasi', label: 'Aspirasi Warga', icon: Lightbulb, desc: 'Sampaikan Usulan untuk RW 08' },
      { id: 'pengumuman', label: 'Pengumuman RW', icon: Megaphone, desc: 'Informasi Resmi Pengurus RW' },
      { id: 'kegiatan', label: 'Kegiatan RW', icon: CalendarDays, desc: 'Jadwal Kerja Bakti & Acara' },
      {
        id: 'notifikasi',
        label: 'Notifikasi',
        icon: Bell,
        desc: 'Pemberitahuan Layanan & Acara',
        badge: unreadNotifCount > 0 ? `${unreadNotifCount} Baru` : undefined,
        badgeColor: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300',
      },
      { id: 'pengaturan-akun', label: 'Pengaturan Akun', icon: Settings, desc: 'Kata Sandi & Keamanan Akun' },
    ];
  }

  const [hoveredTab, setHoveredTab] = React.useState<string | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const itemRefs = React.useRef<{ [key: string]: HTMLButtonElement | null }>({});

  const [indicatorStyle, setIndicatorStyle] = React.useState<{ top: number; height: number; opacity: number }>({
    top: 0,
    height: 0,
    opacity: 0,
  });

  const [hoverStyle, setHoverStyle] = React.useState<{ top: number; height: number; opacity: number }>({
    top: 0,
    height: 0,
    opacity: 0,
  });

  // Calculate sliding active bubble pill position
  const updateIndicator = React.useCallback(() => {
    const container = containerRef.current;
    const activeEl = itemRefs.current[activeTab];
    if (container && activeEl) {
      const containerRect = container.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();
      setIndicatorStyle({
        top: activeRect.top - containerRect.top + container.scrollTop,
        height: activeRect.height,
        opacity: 1,
      });
    }
  }, [activeTab]);

  React.useEffect(() => {
    updateIndicator();
    const timer = setTimeout(updateIndicator, 50);
    return () => clearTimeout(timer);
  }, [updateIndicator, isOpen, roleGroup, currentUser?.id]);

  // Update hover halo position
  React.useEffect(() => {
    const container = containerRef.current;
    if (!hoveredTab) {
      setHoverStyle((prev) => ({ ...prev, opacity: 0 }));
      return;
    }
    const hoveredEl = itemRefs.current[hoveredTab];
    if (container && hoveredEl) {
      const containerRect = container.getBoundingClientRect();
      const elRect = hoveredEl.getBoundingClientRect();
      setHoverStyle({
        top: elRect.top - containerRect.top + container.scrollTop,
        height: elRect.height,
        opacity: 1,
      });
    }
  }, [hoveredTab]);

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden no-print"
        />
      )}

      {/* Sidebar Container - Fixed Off-Canvas Drawer on Mobile, Stationary Static Column on Desktop */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[85vw] max-w-72 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-r border-[#DBEAFE] dark:border-slate-800 flex flex-col transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 lg:h-full lg:w-72 lg:shrink-0 no-print select-none overflow-hidden ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Mobile Sidebar Header */}
        <div className="relative z-10 h-16 px-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between lg:hidden shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="sim-logo-badge w-8 h-8 rounded-xl bg-[#1D4ED8] flex items-center justify-center text-white font-bold text-sm shadow-sm ring-2 ring-[#DBEAFE]/60 dark:ring-slate-700 shrink-0">
              08
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm text-slate-900 dark:text-slate-100 leading-tight truncate">RW 08 Sukamaju</p>
              <p className="text-[10px] text-[#1D4ED8] dark:text-cyan-400 font-semibold uppercase tracking-wider truncate">Kecamatan Cilodong</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            aria-label="Tutup Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mobile Quick Actions Strip (replaces overflowed topbar controls on small screens) */}
        <div className="relative z-10 px-3.5 py-3 border-b border-slate-100 dark:border-slate-800 bg-[#EFF6FF]/60 dark:bg-slate-800/40 lg:hidden shrink-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {onBackToLanding && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBackToLanding();
                }}
                className="flex items-center gap-2 px-3 py-2 min-h-[36px] rounded-xl bg-white dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-cyan-400 text-[11px] font-bold shadow-2xs cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span>Beranda</span>
              </button>
            )}
            {isStaffOrAdmin && onOpenWhatsAppModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWhatsAppModal();
                }}
                className="flex items-center gap-2 px-3 py-2 min-h-[36px] rounded-xl bg-white dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-cyan-300 text-[11px] font-bold shadow-2xs cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>WhatsApp</span>
              </button>
            )}
            {isStaffOrAdmin && onOpenExcelExport && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenExcelExport();
                }}
                className="flex items-center gap-2 px-3 py-2 min-h-[36px] rounded-xl bg-white dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold shadow-2xs cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-cyan-400 shrink-0" />
                <span>Excel</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {isOnline && realtimeStatus !== 'disconnected' ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-cyan-400 text-[11px] font-semibold">
                <Wifi className="w-3 h-3 shrink-0" />
                <span>
                  {realtimeStatus === 'connected'
                    ? 'Terhubung'
                    : realtimeStatus === 'reconnecting'
                    ? 'Menghubungkan ulang...'
                    : 'Menghubungkan...'}
                </span>
                {syncQueue.length > 0 && (
                  <button
                    type="button"
                    onClick={syncNow}
                    disabled={isSyncing}
                    className="flex items-center gap-1 ml-1 pl-1.5 border-l border-[#3B82F6]/40 font-bold underline cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>Sync ({syncQueue.length})</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
                <WifiOff className="w-3 h-3 shrink-0" />
                <span>Terputus ({syncQueue.length})</span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <PWAInstallButton />
              <ThemeSwitcher variant="segmented" />
            </div>
          </div>
        </div>

        {/* Desktop Sidebar Subheader */}
        <div className="relative z-10 px-4 py-3 border-b border-slate-100 dark:border-slate-800 hidden lg:flex items-center justify-between shrink-0">
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] dark:bg-sky-400 animate-pulse" />
            {roleGroup === 'admin' ? 'Portal Admin' : roleGroup === 'pengurus_rw' ? 'Portal Pengurus RW' : 'Portal Warga'}
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs">
            RW 08
          </span>
        </div>

        {/* Navigation List with Dynamic Sliding Bubble Pill */}
        <div
          ref={containerRef}
          onScroll={updateIndicator}
          onMouseLeave={() => setHoveredTab(null)}
          className="relative z-10 flex-1 overflow-y-auto px-3 py-3 pb-4 space-y-1"
        >
          <div className="px-3 pb-2 text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
            {roleGroup === 'admin' ? 'Menu Administrasi' : roleGroup === 'pengurus_rw' ? 'Menu Pengurus RW' : 'Menu Layanan Warga'}
          </div>

          {/* Smooth Hover Halo Bubble */}
          <div
            className="absolute left-3 right-3 rounded-2xl bg-[#3B82F6]/10 dark:bg-sky-500/10 pointer-events-none transition-all duration-200 ease-out"
            style={{
              top: `${hoverStyle.top}px`,
              height: `${hoverStyle.height}px`,
              opacity: hoverStyle.opacity,
            }}
          />

          {/* Active Bubble Pill Indicator with Specular Glow & Smooth Transition */}
          <div
            className="sim-btn-primary absolute left-3 right-3 rounded-2xl bg-[#1D4ED8] shadow-md shadow-[#1D4ED8]/25 pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] overflow-hidden"
            style={{
              top: `${indicatorStyle.top}px`,
              height: `${indicatorStyle.height}px`,
              opacity: indicatorStyle.opacity,
            }}
          >
            {/* Top Glossy Shimmer for 3D Bubble effect */}
            <div className="absolute top-0 inset-x-2 h-[40%] rounded-t-xl bg-white/10 bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />
            {/* Tiny luminous bubble dot */}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/70 shadow-xs shadow-white animate-pulse" />
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                onMouseEnter={() => setHoveredTab(item.id)}
                onClick={(e) => {
                  // Trigger ripple
                  import('../utils/bubbleEffect').then(({ spawnBubbleRipple }) => {
                    spawnBubbleRipple(e);
                  });
                  onSelectTab(item.id);
                  onClose();
                }}
                className={`relative z-10 w-full flex items-start gap-3 px-3 py-2.5 rounded-2xl text-left transition-all cursor-pointer group ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-[#1D4ED8] dark:hover:text-cyan-300'
                }`}
              >
                <div className={`p-1.5 rounded-xl transition-transform duration-200 group-hover:scale-110 ${
                  isActive ? 'bg-white/15 text-white' : 'bg-slate-100 dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400'
                }`}>
                  <Icon className="w-4 h-4 shrink-0" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-xs font-bold truncate transition-colors ${
                      isActive ? 'text-white font-extrabold' : 'text-slate-800 dark:text-slate-100'
                    }`}>
                      {item.label}
                    </span>
                    {item.badge && (
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 shadow-2xs ${
                          isActive ? 'bg-white/25 text-white' : item.badgeColor
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <p className={`text-[10px] truncate ${isActive ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}`}>
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active User Card at Bottom with Glassmorphism & Bubble details */}
        <div className="relative z-10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#DBEAFE] dark:border-slate-800 bg-[#EFF6FF]/60 dark:bg-slate-950/40 shrink-0">
          <div className="p-2.5 rounded-2xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-xs border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-between gap-2 shadow-xs transition-transform hover:-translate-y-0.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <AvatarBadge
                  src={currentUser?.avatarUrl}
                  name={currentUser?.name || 'Pengguna'}
                  sizeClass="w-8 h-8"
                  textClass="text-xs"
                  roundedClass="rounded-xl"
                  ringClass="ring-2 ring-[#3B82F6]/40 dark:ring-slate-700"
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-800" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate leading-snug">{currentUser?.name || 'Pengguna'}</p>
                <p className="text-[10px] text-[#1D4ED8] dark:text-cyan-400 font-semibold truncate">{currentUser?.roleTitle || 'Warga'}</p>
              </div>
            </div>
            <button
              onClick={(e) => {
                import('../utils/bubbleEffect').then(({ spawnBubbleRipple }) => {
                  spawnBubbleRipple(e);
                });
                logoutUser();
              }}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0 cursor-pointer bubble-interactive-btn"
              title="Keluar dari akun"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-2 text-center text-[10px] text-slate-600 dark:text-slate-400 font-medium">
            SIM-RW v2.4 • Desain Bubble & PWA Aktif
          </div>
        </div>
      </aside>
    </>
  );
};
