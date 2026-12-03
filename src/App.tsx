import React, { useState, useEffect, useRef } from 'react';
import { RWProvider, useRW } from './context/RWContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { ThresholdAlertBanner } from './components/ThresholdAlertBanner';
import { WhatsAppModal } from './components/WhatsAppModal';
import { DashboardView } from './views/DashboardView';
import { PengurusView } from './views/PengurusView';
import { JumantikView } from './views/JumantikView';
import { DasawismaView } from './views/DasawismaView';
import { KeamananView } from './views/KeamananView';
import { KebersihanView } from './views/KebersihanView';
import { AsetView } from './views/AsetView';
import { EvaluasiView } from './views/EvaluasiView';
import { LaporanView } from './views/LaporanView';
import { WhatsAppCoordinationView } from './views/WhatsAppCoordinationView';
import { UserManagementView } from './views/UserManagementView';
import { ProfileView } from './views/ProfileView';
import { DataRWView } from './views/DataRWView';
import { WargaKeluargaView } from './views/WargaKeluargaView';
import { SuratServiceView } from './views/SuratServiceView';
import { PembayaranIuranView } from './views/PembayaranIuranView';
import { PengaduanAspirasiView } from './views/PengaduanAspirasiView';
import { PengumumanKegiatanView } from './views/PengumumanKegiatanView';
import { RoleManagementView, ActivityLogsView, SystemSettingsView } from './views/AdminSystemViews';
import { NotificationsView } from './views/NotificationsView';
import { LoginView } from './views/LoginView';
import { LandingPageView } from './views/LandingPageView';
import { ToastNotice } from './components/ToastNotice';
import { FirstLoginPasswordModal } from './components/FirstLoginPasswordModal';
import { exportToExcel } from './utils/exportUtils';
import { canAccessTab, getRoleGroupLabel, resolveLandingModuleTab } from './types';
import { WifiOff, RefreshCw, ShieldAlert, AlertTriangle } from 'lucide-react';

const MainLayout: React.FC<{ onBackToLanding?: () => void }> = ({ onBackToLanding }) => {
  const {
    isOnline,
    syncQueue,
    isSyncing,
    syncNow,
    pengurusList,
    jumantikList,
    dasawismaList,
    keamananList,
    kebersihanList,
    asetList,
    peminjamanList,
    evaluasiList,
    currentUser,
    roleGroup,
    isAdmin,
    canManageUsers,
    systemSettings,
    toast,
    showToast,
    hideToast,
  } = useRW();

  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      const intended = sessionStorage.getItem('sim_rw_intended_tab');
      if (intended) {
        sessionStorage.removeItem('sim_rw_intended_tab');
        return resolveLandingModuleTab(currentUser, intended);
      }
    } catch {}
    return 'dashboard';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState<boolean>(false);
  const [waModalPhone, setWaModalPhone] = useState<string>('');
  const [waModalMessage, setWaModalMessage] = useState<string>('');
  const [dismissedFirstLoginForId, setDismissedFirstLoginForId] = useState<string | null>(null);

  const prevIdentityRef = useRef<string>(`${currentUser?.id || ''}:${roleGroup}`);

  const handleOpenWhatsAppModal = (phone: string = '', message: string = '') => {
    setWaModalPhone(phone);
    setWaModalMessage(message);
    setIsWhatsAppModalOpen(true);
  };

  // Reset active tab cleanly whenever the authenticated user or role changes
  useEffect(() => {
    const nextIdentity = `${currentUser?.id || ''}:${roleGroup}`;
    if (prevIdentityRef.current !== nextIdentity) {
      prevIdentityRef.current = nextIdentity;
      let nextTab = 'dashboard';
      try {
        const intended = sessionStorage.getItem('sim_rw_intended_tab');
        if (intended) {
          sessionStorage.removeItem('sim_rw_intended_tab');
          nextTab = resolveLandingModuleTab(currentUser, intended);
        }
      } catch {}
      setActiveTab(nextTab);
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('tab') || url.hash) {
          url.searchParams.delete('tab');
          url.hash = '';
          window.history.replaceState({}, '', url.toString());
        }
      } catch {}
    }
  }, [currentUser, roleGroup]);

  // URL security listener: detects ?tab=... or #... via direct navigation and enforces RBAC
  useEffect(() => {
    const checkUrlAccess = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const queryTab = params.get('tab');
        const hashTab = window.location.hash.replace('#', '');
        const targetTab = queryTab || hashTab;

        if (!targetTab) return;

        if (!canAccessTab(currentUser, targetTab)) {
          setActiveTab('dashboard');
          showToast(
            `Akses ditolak: Halaman "${targetTab}" tidak tersedia untuk peran ${getRoleGroupLabel(currentUser?.role)}.`,
            'error'
          );
          const url = new URL(window.location.href);
          url.searchParams.delete('tab');
          if (url.hash) url.hash = '';
          window.history.replaceState({}, '', url.toString());
        } else {
          setActiveTab(targetTab);
        }
      } catch {}
    };

    checkUrlAccess();
    window.addEventListener('hashchange', checkUrlAccess);
    window.addEventListener('popstate', checkUrlAccess);
    return () => {
      window.removeEventListener('hashchange', checkUrlAccess);
      window.removeEventListener('popstate', checkUrlAccess);
    };
  }, [currentUser, roleGroup, showToast]);

  // Guard activeTab whenever user tries to open an unauthorized route
  useEffect(() => {
    if (activeTab !== 'dashboard' && !canAccessTab(currentUser, activeTab)) {
      setActiveTab('dashboard');
      showToast(
        `Akses ditolak: Anda tidak memiliki izin membuka menu tersebut sebagai ${getRoleGroupLabel(currentUser?.role)}.`,
        'error'
      );
    }
  }, [activeTab, currentUser, showToast]);

  const handleSelectTab = (tab: string) => {
    if (!canAccessTab(currentUser, tab)) {
      showToast(
        `Akses ditolak: Halaman tidak tersedia untuk peran ${getRoleGroupLabel(currentUser?.role)}.`,
        'error'
      );
      return;
    }
    setActiveTab(tab);
  };

  const handleExportExcel = () => {
    if (roleGroup === 'warga') {
      showToast('Ekspor rekap Excel RW hanya tersedia untuk Admin & Pengurus RW.', 'error');
      return;
    }
    exportToExcel({
      pengurus: pengurusList,
      jumantik: jumantikList,
      dasawisma: dasawismaList,
      keamanan: keamananList,
      kebersihan: kebersihanList,
      aset: asetList,
      peminjaman: peminjamanList,
      evaluasi: evaluasiList,
    });
  };

  const isAuthorizedForActiveTab = activeTab === 'dashboard' || canAccessTab(currentUser, activeTab);

  return (
    <div className="h-screen h-[100dvh] bg-[#EFF6FF] dark:bg-slate-950 flex flex-col font-sans antialiased text-slate-900 dark:text-slate-100 overflow-hidden print:h-auto print:overflow-visible transition-colors relative isolate">
      {/* Top Header - stationary at top */}
      <Header
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onOpenWhatsAppModal={() => handleOpenWhatsAppModal()}
        onNavigateTab={handleSelectTab}
        onOpenExcelExport={handleExportExcel}
        onBackToLanding={onBackToLanding}
      />

      <div className="flex-1 flex w-full overflow-hidden print:overflow-visible print:h-auto relative">
        {/* Sidebar Navigation - stationary on desktop */}
        <Sidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          onBackToLanding={onBackToLanding}
          onOpenWhatsAppModal={() => handleOpenWhatsAppModal()}
          onOpenExcelExport={handleExportExcel}
        />

        {/* Main Content Area - scrolls independently with smooth glass layering */}
        <main className="flex-1 h-full overflow-y-auto min-w-0 p-3.5 sm:p-6 lg:p-8 pb-[max(4.5rem,calc(1.5rem+env(safe-area-inset-bottom)))] lg:pb-8 print:p-0 print:overflow-visible print:h-auto focus:outline-none relative">
          {/* Maintenance Mode Notice */}
          {systemSettings.maintenanceMode && (
            <div className="mb-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Mode Pemeliharaan Sistem sedang diaktifkan oleh Administrator.</span>
            </div>
          )}

          {/* Threshold Alert Banner (only shown to staff/admin) */}
          {roleGroup !== 'warga' && (
            <ThresholdAlertBanner
              onNavigateTab={handleSelectTab}
              onSendWhatsAppAlert={(phone, text) => handleOpenWhatsAppModal(phone, text)}
            />
          )}

          {/* Strict 403 Forbidden Guard */}
          {!isAuthorizedForActiveTab ? (
            <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-rose-200 dark:border-rose-900 shadow-sm max-w-lg mx-auto mt-12 animate-in fade-in">
              <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Akses Ditolak (403 Forbidden)</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                Halaman ini tidak tersedia untuk akun dengan peran{' '}
                <strong>{currentUser?.roleTitle || getRoleGroupLabel(currentUser?.role)}</strong>.
              </p>
              <button
                onClick={() => setActiveTab('dashboard')}
                className="mt-5 px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-bold shadow-xs hover:bg-[#1E3A8A] transition-colors cursor-pointer"
              >
                Kembali ke Dashboard
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  onNavigateTab={handleSelectTab}
                  onOpenWhatsApp={() => handleOpenWhatsAppModal()}
                />
              )}

              {/* Admin-Only Views */}
              {activeTab === 'users' && (canManageUsers ? <UserManagementView /> : null)}
              {activeTab === 'roles' && (isAdmin ? <RoleManagementView /> : null)}
              {activeTab === 'activity-logs' && (isAdmin ? <ActivityLogsView /> : null)}
              {activeTab === 'system-settings' && (isAdmin ? <SystemSettingsView /> : null)}

              {/* RW & Kependudukan */}
              {activeTab === 'data-rw' && <DataRWView />}
              {activeTab === 'warga' && <WargaKeluargaView mode="warga" />}
              {activeTab === 'keluarga' && <WargaKeluargaView mode="keluarga" />}

              {/* Layanan Surat & Pembayaran Iuran */}
              {activeTab === 'surat' && <SuratServiceView mode="surat" />}
              {activeTab === 'verifikasi-surat' && <SuratServiceView mode="verifikasi-surat" />}
              {activeTab === 'riwayat-surat' && <SuratServiceView mode="riwayat-surat" />}
              {activeTab === 'pembayaran' && <PembayaranIuranView mode="pembayaran" />}
              {activeTab === 'riwayat-pembayaran' && <PembayaranIuranView mode="riwayat-pembayaran" />}

              {/* Pengaduan, Aspirasi, Pengumuman & Kegiatan */}
              {activeTab === 'pengaduan' && <PengaduanAspirasiView mode="pengaduan" />}
              {activeTab === 'aspirasi' && <PengaduanAspirasiView mode="aspirasi" />}
              {activeTab === 'pengumuman' && <PengumumanKegiatanView mode="pengumuman" />}
              {activeTab === 'kegiatan' && <PengumumanKegiatanView mode="kegiatan" />}

              {/* Notifikasi & Profil */}
              {activeTab === 'notifikasi' && <NotificationsView onNavigateTab={handleSelectTab} />}
              {activeTab === 'pengaturan-akun' && <ProfileView mode="account-settings" />}
              {activeTab === 'profile' && <ProfileView mode="profile" />}

              {/* Operasional RW & Laporan */}
              {activeTab === 'pengurus' && <PengurusView />}
              {activeTab === 'jumantik' && <JumantikView />}
              {activeTab === 'dasawisma' && <DasawismaView />}
              {activeTab === 'keamanan' && <KeamananView />}
              {activeTab === 'kebersihan' && <KebersihanView />}
              {activeTab === 'aset' && <AsetView />}
              {activeTab === 'evaluasi' && <EvaluasiView />}
              {activeTab === 'laporan' && <LaporanView initialMode="laporan" />}
              {activeTab === 'statistik' && <LaporanView initialMode="statistik" />}
              {activeTab === 'whatsapp' && <WhatsAppCoordinationView />}
            </>
          )}
        </main>
      </div>

      {/* Floating Toast Notice */}
      <ToastNotice toast={toast} onClose={hideToast} />

      {/* Floating Offline Status Toast if Offline */}
      {!isOnline && (
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] inset-x-3 sm:inset-x-auto sm:left-4 max-w-[calc(100vw-1.5rem)] sm:max-w-md z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#1D4ED8] text-white shadow-xl text-xs font-semibold no-print animate-in slide-in-from-bottom-5">
          <WifiOff className="w-4 h-4 shrink-0 text-sky-200 animate-pulse" />
          <span>Mode Offline Aktif — Perubahan disimpan di penyimpanan lokal perangkat</span>
        </div>
      )}

      {/* Cloud Sync Floating Action if Online with Queued Items */}
      {isOnline && syncQueue.length > 0 && (
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] inset-x-3 sm:inset-x-auto sm:right-4 max-w-[calc(100vw-1.5rem)] sm:max-w-md z-50 flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3 px-4 py-2.5 rounded-2xl bg-[#1D4ED8] text-white shadow-xl text-xs font-semibold no-print animate-in slide-in-from-bottom-5 border border-blue-200 dark:border-blue-500/40">
          <span>{syncQueue.length} data pembaruan belum disinkronkan ke server</span>
          <button
            onClick={syncNow}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white text-[#1D4ED8] text-xs font-bold hover:bg-blue-50 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
          </button>
        </div>
      )}

      {/* WhatsApp Modal */}
      <WhatsAppModal
        isOpen={isWhatsAppModalOpen}
        onClose={() => setIsWhatsAppModalOpen(false)}
        initialPhone={waModalPhone}
        initialMessage={waModalMessage}
      />

      {/* First Login Password Change Modal */}
      <FirstLoginPasswordModal
        isOpen={Boolean(currentUser?.mustChangePassword) && dismissedFirstLoginForId !== currentUser?.id}
        onDismiss={() => setDismissedFirstLoginForId(currentUser?.id || null)}
      />
    </div>
  );
};

const AppContent: React.FC = () => {
  const { currentUser } = useRW();
  const [authView, setAuthView] = useState<'landing' | 'login' | 'register'>('landing');
  const [showLandingWhenLoggedIn, setShowLandingWhenLoggedIn] = useState<boolean>(false);

  // Reset landing toggle when user logs out
  useEffect(() => {
    if (!currentUser) {
      setShowLandingWhenLoggedIn(false);
    }
  }, [currentUser]);

  // If user is already authenticated
  if (currentUser) {
    if (showLandingWhenLoggedIn) {
      return (
        <LandingPageView
          isLoggedIn={true}
          onNavigateLogin={() => setShowLandingWhenLoggedIn(false)}
          onNavigateRegister={() => setShowLandingWhenLoggedIn(false)}
          onNavigateDashboard={() => setShowLandingWhenLoggedIn(false)}
          onSelectModule={(moduleId) => {
            const targetTab = resolveLandingModuleTab(currentUser, moduleId);
            try {
              sessionStorage.setItem('sim_rw_intended_tab', targetTab);
            } catch {}
            setShowLandingWhenLoggedIn(false);
          }}
        />
      );
    }
    return <MainLayout onBackToLanding={() => setShowLandingWhenLoggedIn(true)} />;
  }

  // If unauthenticated, show Landing Page by default
  if (authView === 'landing') {
    return (
      <LandingPageView
        onNavigateLogin={() => setAuthView('login')}
        onNavigateRegister={() => setAuthView('register')}
        onSelectModule={(moduleId) => {
          try {
            sessionStorage.setItem('sim_rw_intended_tab', moduleId);
          } catch {}
          setAuthView('login');
        }}
      />
    );
  }

  // If user chooses Login or Register, show the corresponding view with back to landing
  return (
    <LoginView
      initialTab={authView === 'register' ? 'register' : 'login'}
      onBackToLanding={() => setAuthView('landing')}
    />
  );
};

export default function App() {
  return (
    <RWProvider>
      <AppContent />
    </RWProvider>
  );
}
