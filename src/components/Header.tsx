import React, { useState } from 'react';
import {
  Bell,
  Wifi,
  WifiOff,
  RefreshCw,
  MessageCircle,
  Menu,
  ChevronDown,
  User as UserIcon,
  AlertTriangle,
  CheckCircle,
  Info,
  Shield,
  FileSpreadsheet,
  UserPlus,
  LogIn,
  LogOut,
  Database,
  Users as UsersIcon,
  Home,
} from 'lucide-react';
import { ThemeSwitcher } from './ThemeSwitcher';
import { useRW } from '../context/RWContext';
import { PWAInstallButton } from './PWAInstallButton';
import { AuthModal } from './AuthModal';
import { AvatarBadge } from './AvatarBadge';

interface HeaderProps {
  onToggleSidebar: () => void;
  onOpenWhatsAppModal: () => void;
  onNavigateTab: (tab: string) => void;
  onOpenExcelExport: () => void;
  onBackToLanding?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  onOpenWhatsAppModal,
  onNavigateTab,
  onOpenExcelExport,
  onBackToLanding,
}) => {
  const {
    currentUser,
    logoutUser,
    isAuthModalOpen,
    setIsAuthModalOpen,
    authModalMode,
    openLoginModal,
    openRegisterModal,
    isOnline,
    realtimeStatus,
    syncQueue,
    isSyncing,
    syncNow,
    notifications,
    unreadNotifCount,
    markAsRead,
    markAllNotificationsAsRead,
    isAdmin,
    isPengurusRW,
    canManageUsers,
  } = useRW();

  const isStaffOrAdmin = isAdmin || isPengurusRW;

  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);

  return (
    <>
      <header
        className={`sticky top-0 ${
          showUserDropdown || showNotifDropdown ? 'z-[60]' : 'z-40'
        } shrink-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-[#DBEAFE]/80 dark:border-slate-800 shadow-xs no-print transition-colors`}
      >
        <div className="w-full px-3.5 sm:px-6 lg:px-8 py-2.5 sm:py-0 min-h-16 sm:h-16 flex flex-wrap min-[480px]:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5">
          {/* Left: Mobile Menu Toggle & Brand */}
          <div className="flex items-center justify-between min-[480px]:justify-start gap-2.5 sm:gap-3 min-w-0 max-[479px]:w-full flex-1 lg:flex-initial">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                onClick={(e) => {
                  import('../utils/bubbleEffect').then(({ spawnBubbleRipple }) => spawnBubbleRipple(e));
                  onToggleSidebar();
                }}
                className="lg:hidden p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-[#EFF6FF] dark:hover:bg-slate-800 border border-blue-100 dark:border-slate-800 sm:border-transparent transition-colors cursor-pointer shrink-0"
                aria-label="Buka Menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div
                className="flex items-center gap-2.5 cursor-pointer group min-w-0"
                onClick={(e) => {
                  import('../utils/bubbleEffect').then(({ spawnBubbleRipple }) => spawnBubbleRipple(e));
                  onNavigateTab('dashboard');
                }}
              >
                <div className="sim-logo-badge relative w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-[#1D4ED8] flex items-center justify-center text-white shadow-sm ring-2 ring-blue-200 dark:ring-slate-700 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3 overflow-hidden shrink-0">
                  <Shield className="w-4 h-4 sm:w-5 sm:h-5 relative z-10" />
                  {/* Specular Bubble Highlight inside badge */}
                  <span className="absolute top-1 left-1.5 w-3 h-3 rounded-full bg-white/40 blur-[0.5px] pointer-events-none" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-900 dark:text-slate-100 tracking-tight text-sm sm:text-lg whitespace-nowrap">
                      SIM-RW <span className="text-[#1D4ED8] dark:text-cyan-400">08</span>
                    </span>
                    <span className="hidden min-[360px]:inline-flex sm:hidden lg:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs shrink-0">
                      SUKAMAJU
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden xl:block truncate">Sistem Manajemen Terpadu & Layanan Warga</p>
                </div>
              </div>
            </div>

            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                title="Kembali ke Halaman Beranda (Tetap Login)"
                className="min-[480px]:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-cyan-400 text-[11px] font-bold shadow-2xs transition-colors cursor-pointer shrink-0"
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span>Beranda</span>
              </button>
            )}
          </div>

          {/* Center: Beranda, Online / Offline Sync Indicator & Database Connection */}
          <div className="hidden sm:flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onBackToLanding && (
              <button
                onClick={onBackToLanding}
                title="Kembali ke Halaman Beranda (Tetap Login)"
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-cyan-400 text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Beranda</span>
              </button>
            )}
            <div
              className={`hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-slate-800/80 backdrop-blur-xs border text-xs font-semibold shadow-2xs ${
                realtimeStatus === 'connected'
                  ? 'border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-cyan-400'
                  : realtimeStatus === 'connecting' || realtimeStatus === 'reconnecting'
                  ? 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                  : 'border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              }`}
              title={`Status Realtime: ${
                realtimeStatus === 'connected'
                  ? 'Terhubung'
                  : realtimeStatus === 'connecting'
                  ? 'Menghubungkan...'
                  : realtimeStatus === 'reconnecting'
                  ? 'Menghubungkan ulang...'
                  : 'Terputus'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  realtimeStatus === 'connected'
                    ? 'bg-emerald-500 shadow-xs shadow-emerald-400'
                    : realtimeStatus === 'connecting' || realtimeStatus === 'reconnecting'
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
              />
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>
                {realtimeStatus === 'connected'
                  ? 'Terhubung'
                  : realtimeStatus === 'connecting'
                  ? 'Menghubungkan...'
                  : realtimeStatus === 'reconnecting'
                  ? 'Menghubungkan ulang...'
                  : 'Terputus'}
              </span>
            </div>

            {isOnline && realtimeStatus !== 'disconnected' ? (
              <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#EFF6FF]/80 dark:bg-slate-800/60 border border-[#3B82F6]/30 text-[#1D4ED8] dark:text-cyan-400 text-xs font-medium shadow-2xs">
                <Wifi className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-cyan-400 shrink-0" />
                <span className="hidden lg:inline">
                  {realtimeStatus === 'connected'
                    ? 'Terhubung'
                    : realtimeStatus === 'reconnecting'
                    ? 'Menghubungkan ulang...'
                    : 'Menghubungkan...'}
                </span>
                {syncQueue.length > 0 && (
                  <button
                    onClick={(e) => {
                      import('../utils/bubbleEffect').then(({ spawnBubbleRipple }) => spawnBubbleRipple(e));
                      syncNow();
                    }}
                    disabled={isSyncing}
                    className="flex items-center gap-1 ml-1 pl-1.5 border-l border-[#3B82F6]/40 text-[#1D4ED8] dark:text-cyan-400 hover:underline font-semibold cursor-pointer"
                    title="Ada data offline belum tersinkron"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>Sync ({syncQueue.length})</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium shadow-2xs">
                <WifiOff className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>Terputus</span>
                {syncQueue.length > 0 && (
                  <span className="hidden lg:inline">({syncQueue.length} antrean)</span>
                )}
              </div>
            )}
          </div>

          {/* Right Actions: Export, WhatsApp, Notif, PWA, User Profile / Auth */}
          <div className="flex items-center justify-between min-[480px]:justify-end gap-2 sm:gap-2 shrink-0 max-[479px]:w-full max-[479px]:pt-2 max-[479px]:border-t max-[479px]:border-[#DBEAFE]/70 dark:max-[479px]:border-slate-800">
            {/* Compact Status Pill shown on mobile Row 2 (<480px) */}
            <div className="min-[480px]:hidden flex items-center">
              {isOnline && realtimeStatus !== 'disconnected' ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-cyan-400 text-[11px] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{realtimeStatus === 'connected' ? 'Terhubung' : 'Sinkron...'}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
                  <WifiOff className="w-3 h-3 shrink-0" />
                  <span>Offline</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 sm:gap-2 shrink-0">
              {/* Quick Export Excel (Admin & Pengurus RW only) */}
              {isStaffOrAdmin && (
                <button
                  onClick={(e) => {
                    import('../utils/bubbleEffect').then(({ spawnBubbleRipple }) => spawnBubbleRipple(e));
                    onOpenExcelExport();
                  }}
                  className="hidden md:flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-all cursor-pointer bubble-interactive-btn"
                  title="Download Laporan Excel (.xlsx)"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8] dark:text-cyan-400 shrink-0" />
                  <span className="hidden xl:inline">Export Excel</span>
                </button>
              )}

              {/* Quick WhatsApp Broadcast (Admin & Pengurus RW only) */}
              {isStaffOrAdmin && (
                <button
                  onClick={(e) => {
                    import('../utils/bubbleEffect').then(({ spawnBubbleRipple }) => spawnBubbleRipple(e));
                    onOpenWhatsAppModal();
                  }}
                  className="hidden sm:flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-full bg-[#EFF6FF] dark:bg-slate-800 bg-gradient-to-r from-[#EFF6FF] to-[#DBEAFE] dark:from-slate-800 dark:to-slate-700 hover:from-[#DBEAFE] hover:to-blue-200/70 text-[#1D4ED8] dark:text-cyan-300 border border-blue-200 dark:border-slate-600 text-xs font-semibold transition-all cursor-pointer shadow-2xs bubble-interactive-btn"
                  title="Kirim Pesan & Koordinasi WhatsApp"
                >
                  <MessageCircle className="w-4 h-4 fill-[#1D4ED8] dark:fill-cyan-400 text-[#1D4ED8] dark:text-cyan-400 shrink-0" />
                  <span className="hidden lg:inline">WhatsApp</span>
                </button>
              )}

              {/* PWA Install Button */}
              <div className="hidden sm:flex items-center">
                <PWAInstallButton />
              </div>

              {/* Theme Switcher (Light / Dark / System) */}
              <ThemeSwitcher align="right" mobileTopClass="top-[4.5rem] max-[479px]:top-[7.25rem]" />

              {/* Notification Bell */}
              <div className="relative">
                <button
                  onClick={(e) => {
                    import('../utils/bubbleEffect').then(({ spawnBubbleRipple }) => spawnBubbleRipple(e));
                    setShowNotifDropdown(!showNotifDropdown);
                    setShowUserDropdown(false);
                  }}
                  className="relative p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl border border-blue-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-[#1D4ED8] dark:hover:text-white hover:bg-[#EFF6FF] dark:hover:bg-slate-700 transition-all cursor-pointer bubble-interactive-btn"
                  aria-label="Notifikasi"
                >
                  <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex items-center justify-center w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold ring-2 ring-white dark:ring-slate-900 animate-pulse">
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </span>
                  )}
                </button>

                {/* Notification Dropdown */}
                {showNotifDropdown && (
                  <div className="fixed inset-x-3 top-[4.5rem] max-[479px]:top-[7.25rem] sm:inset-x-auto sm:top-full sm:absolute sm:right-0 sm:mt-2 sm:w-96 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-8.5rem)] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 shadow-2xl shadow-slate-900/15 dark:shadow-black/50 border border-slate-200 dark:border-slate-700 py-3 z-[60]">
                  <div className="flex items-center justify-between px-4 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">Notifikasi & Peringatan</h4>
                      {unreadNotifCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400">
                          {unreadNotifCount} baru
                        </span>
                      )}
                    </div>
                    {unreadNotifCount > 0 && (
                      <button
                        onClick={markAllNotificationsAsRead}
                        className="text-xs text-[#1D4ED8] dark:text-cyan-400 hover:underline font-medium cursor-pointer"
                      >
                        Tandai Dibaca
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="text-center py-6 text-xs text-slate-500 dark:text-slate-400">Belum ada notifikasi.</p>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          onClick={() => {
                            markAsRead(notif.id);
                            if (notif.linkTab) onNavigateTab(notif.linkTab);
                            setShowNotifDropdown(false);
                          }}
                          className={`p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors flex items-start gap-3 ${
                            !notif.dibaca ? 'bg-[#DBEAFE]/30 dark:bg-slate-800/40' : ''
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {notif.tingkat === 'critical' && <AlertTriangle className="w-4 h-4 text-rose-600" />}
                            {notif.tingkat === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                            {notif.tingkat === 'success' && <CheckCircle className="w-4 h-4 text-emerald-600" />}
                            {notif.tingkat === 'info' && <Info className="w-4 h-4 text-[#1D4ED8] dark:text-cyan-400" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">{notif.judul}</p>
                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">{notif.pesan}</p>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">{notif.waktu}</span>
                          </div>
                          {!notif.dibaca && (
                            <span className="w-2 h-2 rounded-full bg-[#1D4ED8] dark:bg-cyan-400 mt-1 shrink-0" />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Multi-Account Dropdown & Auth Controls */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={showUserDropdown}
                aria-haspopup="menu"
                onClick={() => {
                  setShowUserDropdown(!showUserDropdown);
                  setShowNotifDropdown(false);
                }}
                className="flex items-center gap-2 p-1.5 sm:px-2.5 sm:py-1.5 min-h-[38px] rounded-xl border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
              >
                <AvatarBadge
                  src={currentUser?.avatarUrl}
                  name={currentUser?.name || 'Pengguna'}
                  sizeClass="w-7 h-7"
                  textClass="text-[11px]"
                  roundedClass="rounded-lg"
                  ringClass="ring-1 ring-slate-300 dark:ring-slate-600"
                />
                <div className="text-left hidden md:block">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight truncate max-w-[100px]">
                    {currentUser?.name?.split(',')[0] || 'Pengguna'}
                  </p>
                  <p className="text-[10px] font-semibold text-[#1D4ED8] dark:text-cyan-400 leading-tight truncate max-w-[100px]">
                    {currentUser?.roleTitle || 'Warga'}
                  </p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
              </button>

              {/* Enhanced Multi-User Dropdown */}
              {showUserDropdown && (
                <div
                  role="menu"
                  aria-label="Menu Profil Pengguna"
                  className="fixed inset-x-3 top-[4.5rem] max-[479px]:top-[7.25rem] sm:inset-x-auto sm:top-full sm:absolute sm:right-0 sm:mt-2 sm:w-80 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-8.5rem)] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 shadow-2xl shadow-slate-900/15 dark:shadow-black/50 border border-[#DBEAFE] dark:border-slate-700 z-[60]"
                >
                  {/* Current Active User Profile Card */}
                  <div className="px-4 py-3.5 border-b border-[#DBEAFE]/80 dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800">
                    <div className="flex items-center gap-3">
                      <AvatarBadge
                        src={currentUser?.avatarUrl}
                        name={currentUser?.name || 'Pengguna'}
                        sizeClass="w-10 h-10"
                        textClass="text-xs"
                        roundedClass="rounded-xl"
                        ringClass="ring-2 ring-[#1D4ED8] dark:ring-cyan-500"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug truncate">
                          {currentUser?.name}
                        </p>
                        <p className="text-xs font-semibold text-[#1D4ED8] dark:text-cyan-400 leading-snug truncate">
                          {currentUser?.roleTitle}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug truncate">
                          {currentUser?.email || '-'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Navigation Links: Profil Saya & Manajemen Pengguna (Admin) */}
                  <div className="p-2 border-b border-slate-100 dark:border-slate-800 space-y-1 bg-white dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserDropdown(false);
                        onNavigateTab('profile');
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 text-[#1D4ED8] dark:text-cyan-400 shrink-0" />
                      <span className="truncate">Profil Saya & Pengaturan</span>
                    </button>

                    {canManageUsers && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserDropdown(false);
                          onNavigateTab('users');
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UsersIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="truncate">Manajemen Pengguna</span>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                          Admin
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Quick Action: Register & Login Buttons */}
                  <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 bg-white dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserDropdown(false);
                        openRegisterModal();
                      }}
                      className="sim-btn-primary py-2.5 px-3.5 min-h-[42px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>Daftar Akun</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserDropdown(false);
                        openLoginModal();
                      }}
                      className="py-2.5 px-3.5 min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-cyan-400 shrink-0" />
                      <span>Masuk Akun</span>
                    </button>
                  </div>

                  {/* Logout Action */}
                  <div className="p-2 bg-white dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={async () => {
                        await logoutUser();
                        setShowUserDropdown(false);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Keluar (Logout)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
            </div>
          </div>
        </div>
      </header>

      {(showNotifDropdown || showUserDropdown) && (
        <div
          className="fixed inset-0 z-[55]"
          onClick={() => {
            setShowNotifDropdown(false);
            setShowUserDropdown(false);
          }}
        />
      )}

      {/* Auth Modal for Login & Registration */}
      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalMode}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </>
  );
};
