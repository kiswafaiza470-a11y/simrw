import React, { useState, useEffect, useRef, useCallback } from 'react';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import {
  Shield,
  LogIn,
  UserPlus,
  ArrowRight,
  Bug,
  HeartHandshake,
  Trash2,
  Package,
  Activity,
  CheckCircle2,
  MessageCircle,
  Sparkles,
  Lock,
  ChevronRight,
  Building2,
  Award,
  Menu,
  X,
  LayoutDashboard,
  RefreshCw,
  AlertCircle,
  Users,
  CreditCard,
  Wallet,
  FileText,
  MessageSquareWarning,
  BarChart3,
  Megaphone,
  Compass,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { ThemeSwitcher } from '../components/ThemeSwitcher';

interface LandingPageViewProps {
  onNavigateLogin: () => void;
  onNavigateRegister: () => void;
  onSelectModule?: (moduleId: string) => void;
  isLoggedIn?: boolean;
  onNavigateDashboard?: () => void;
}

interface NavItem {
  id: string;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'fitur', label: 'Fitur Unggulan' },
  { id: 'layanan', label: 'Jelajahi Layanan' },
  { id: 'modul', label: 'Modul Layanan' },
  { id: 'statistik', label: 'Statistik Wilayah' },
  { id: 'peran', label: 'Hak Akses' },
];

interface ExploreServiceItem {
  id: string;
  routeId: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  badge: string;
  iconBg: string;
  iconColor: string;
}

const EXPLORE_SERVICES: ExploreServiceItem[] = [
  {
    id: 'sim-rw',
    routeId: 'dashboard',
    title: 'Aplikasi SIM-RW',
    description: 'Sistem informasi dan manajemen lingkungan RW secara terpadu.',
    icon: LayoutDashboard,
    badge: 'Portal Utama',
    iconBg: 'bg-blue-50 dark:bg-blue-950/60 border-blue-100 dark:border-blue-800/60',
    iconColor: 'text-[#1D4ED8] dark:text-sky-400',
  },
  {
    id: 'data-warga',
    routeId: 'warga',
    title: 'Data Warga',
    description: 'Kelola informasi penduduk, keluarga, RT, dan alamat warga.',
    icon: Users,
    badge: 'Kependudukan',
    iconBg: 'bg-sky-50 dark:bg-sky-950/60 border-sky-100 dark:border-sky-800/60',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'iuran-warga',
    routeId: 'pembayaran',
    title: 'Iuran Warga',
    description: 'Kelola tagihan, pembayaran, dan riwayat iuran warga.',
    icon: CreditCard,
    badge: 'Pembayaran Digital',
    iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-100 dark:border-indigo-800/60',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'keuangan-rw',
    routeId: 'laporan',
    title: 'Keuangan RW',
    description: 'Pantau pemasukan, pengeluaran, saldo, dan laporan keuangan.',
    icon: Wallet,
    badge: 'Transparansi Kas',
    iconBg: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-100 dark:border-emerald-800/60',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'layanan-surat',
    routeId: 'surat',
    title: 'Layanan Surat',
    description: 'Ajukan dan pantau proses pembuatan surat administrasi warga.',
    icon: FileText,
    badge: 'Administrasi',
    iconBg: 'bg-cyan-50 dark:bg-cyan-950/60 border-cyan-100 dark:border-cyan-800/60',
    iconColor: 'text-cyan-600 dark:text-cyan-400',
  },
  {
    id: 'pengaduan-warga',
    routeId: 'pengaduan',
    title: 'Pengaduan Warga',
    description: 'Sampaikan keluhan, laporan masalah, dan pantau tindak lanjut.',
    icon: MessageSquareWarning,
    badge: 'Aspirasi & Aduan',
    iconBg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-100 dark:border-amber-800/60',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'fasilitas-rw',
    routeId: 'aset',
    title: 'Fasilitas RW',
    description: 'Lihat informasi dan lakukan peminjaman fasilitas atau inventaris RW.',
    icon: Building2,
    badge: 'Inventaris Warga',
    iconBg: 'bg-violet-50 dark:bg-violet-950/60 border-violet-100 dark:border-violet-800/60',
    iconColor: 'text-violet-600 dark:text-violet-400',
  },
  {
    id: 'statistik-wilayah',
    routeId: 'statistik',
    title: 'Statistik Wilayah',
    description: 'Pantau ringkasan data warga, kegiatan, dan capaian lingkungan RW.',
    icon: BarChart3,
    badge: 'Analitik RW',
    iconBg: 'bg-blue-50 dark:bg-blue-950/60 border-blue-100 dark:border-blue-800/60',
    iconColor: 'text-[#1D4ED8] dark:text-sky-400',
  },
  {
    id: 'pengumuman-kegiatan',
    routeId: 'pengumuman',
    title: 'Pengumuman & Kegiatan',
    description: 'Ikuti informasi terbaru, pengumuman resmi, dan agenda kegiatan warga.',
    icon: Megaphone,
    badge: 'Info & Agenda',
    iconBg: 'bg-rose-50 dark:bg-rose-950/60 border-rose-100 dark:border-rose-800/60',
    iconColor: 'text-rose-600 dark:text-rose-400',
  },
];

export const LandingPageView: React.FC<LandingPageViewProps> = ({
  onNavigateLogin,
  onNavigateRegister,
  onSelectModule,
  isLoggedIn = false,
  onNavigateDashboard,
}) => {
  const {
    publicStats,
    publicStatsLoading,
    publicStatsError,
    refreshPublicStats,
    realtimeStatus,
  } = useRW();

  useEffect(() => {
    refreshPublicStats();
  }, [refreshPublicStats]);

  const totalRTCount = publicStats?.totalRTCount ?? 0;
  const totalKKCount = publicStats?.totalKKCount ?? 0;
  const totalJiwaCount = publicStats?.totalJiwaCount ?? 0;
  const totalJumantik = publicStats?.totalJumantik ?? 0;
  const bebasJentikCount = publicStats?.bebasJentikCount ?? 0;
  const abjPercent = publicStats?.abjPercent ?? '0.0';
  const registeredUsersCount = publicStats?.registeredUsersCount ?? 0;
  const totalActiveAssets = publicStats?.totalActiveAssets ?? 0;
  const totalUnitAset = publicStats?.totalUnitAset ?? 0;
  const securityReadiness = publicStats?.securityReadiness ?? 0;
  const activePosRondaCount = publicStats?.activePosRondaCount ?? 0;

  const handleModuleClick = (moduleId: string) => {
    if (onSelectModule) {
      onSelectModule(moduleId);
    } else {
      onNavigateLogin();
    }
  };

  const handleRoleCardClick = (targetTab: string = 'dashboard') => {
    if (isLoggedIn) {
      if (targetTab !== 'dashboard' && onSelectModule) {
        onSelectModule(targetTab);
      } else {
        onNavigateDashboard?.();
      }
    } else {
      onNavigateLogin();
    }
  };

  const [activeId, setActiveId] = useState<string>('fitur');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [servicesRevealed, setServicesRevealed] = useState<boolean>(false);

  const layananSectionRef = useRef<HTMLElement | null>(null);
  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<{ [key: string]: HTMLAnchorElement | null }>({});
  const mobileNavContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileItemRefs = useRef<{ [key: string]: HTMLAnchorElement | null }>({});

  const [indicatorStyle, setIndicatorStyle] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const [hoverStyle, setHoverStyle] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const [mobileIndicatorStyle, setMobileIndicatorStyle] = useState<{ top: number; height: number; opacity: number }>({
    top: 0,
    height: 0,
    opacity: 0,
  });

  const isManualScrollRef = useRef<boolean>(false);

  // Reveal Jelajahi Layanan cards smoothly on viewport entry (with guaranteed fallback)
  useEffect(() => {
    const el = layananSectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setServicesRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setServicesRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    const fallbackTimer = setTimeout(() => setServicesRevealed(true), 700);
    return () => {
      observer.disconnect();
      clearTimeout(fallbackTimer);
    };
  }, []);

  // Update desktop active bubble indicator position
  const updateDesktopIndicator = useCallback(() => {
    const container = navContainerRef.current;
    const activeEl = itemRefs.current[activeId];
    if (container && activeEl) {
      const containerRect = container.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();
      setIndicatorStyle({
        left: activeRect.left - containerRect.left,
        width: activeRect.width,
        opacity: 1,
      });
    }
  }, [activeId]);

  useEffect(() => {
    updateDesktopIndicator();
    const handleResize = () => {
      updateDesktopIndicator();
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [updateDesktopIndicator]);

  // Update hover bubble indicator position
  useEffect(() => {
    const container = navContainerRef.current;
    if (!hoveredId) {
      setHoverStyle((prev) => ({ ...prev, opacity: 0 }));
      return;
    }
    const hoverEl = itemRefs.current[hoveredId];
    if (container && hoverEl) {
      const containerRect = container.getBoundingClientRect();
      const hoverRect = hoverEl.getBoundingClientRect();
      setHoverStyle({
        left: hoverRect.left - containerRect.left,
        width: hoverRect.width,
        opacity: 1,
      });
    }
  }, [hoveredId]);

  // Update mobile active bubble indicator position
  const updateMobileIndicator = useCallback(() => {
    const container = mobileNavContainerRef.current;
    const activeEl = mobileItemRefs.current[activeId];
    if (container && activeEl) {
      const containerRect = container.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();
      setMobileIndicatorStyle({
        top: activeRect.top - containerRect.top,
        height: activeRect.height,
        opacity: 1,
      });
    }
  }, [activeId]);

  useEffect(() => {
    if (isMobileMenuOpen) {
      const timer = setTimeout(updateMobileIndicator, 60);
      return () => clearTimeout(timer);
    }
  }, [isMobileMenuOpen, updateMobileIndicator]);

  // Handle smooth navigation click
  const handleScrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setActiveId(id);
    setIsMobileMenuOpen(false);
    isManualScrollRef.current = true;

    const element = document.getElementById(id);
    if (element) {
      const navbarOffset = 76;
      const elementPosition = element.getBoundingClientRect().top + window.pageYOffset;
      const offsetPosition = elementPosition - navbarOffset;
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      });
    }

    setTimeout(() => {
      isManualScrollRef.current = false;
    }, 850);
  };

  // Scroll spy: automatically update active bubble as user scrolls through sections
  useEffect(() => {
    const handleScroll = () => {
      if (isManualScrollRef.current) return;
      const scrollY = window.scrollY;

      if (scrollY < 200) {
        setActiveId('fitur');
        return;
      }

      const headerOffset = 160;
      for (let i = NAV_ITEMS.length - 1; i >= 0; i--) {
        const item = NAV_ITEMS[i];
        const el = document.getElementById(item.id);
        if (el) {
          const top = el.offsetTop - headerOffset;
          if (scrollY >= top) {
            setActiveId(item.id);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#EFF6FF] dark:bg-slate-950 flex flex-col font-sans antialiased text-slate-800 dark:text-slate-100 selection:bg-[#DBEAFE] selection:text-[#1D4ED8] dark:selection:bg-blue-900 dark:selection:text-sky-200 transition-colors">
      {/* 1. TOP NAVBAR */}
      <header className="sticky top-0 z-50 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-[#DBEAFE] dark:border-slate-800 shadow-xs transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-2">
          {/* Logo & Brand */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-2 ring-[#DBEAFE] dark:ring-slate-700 shrink-0">
              <Shield className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-extrabold text-slate-900 dark:text-white tracking-tight text-base sm:text-lg whitespace-nowrap truncate">
                  SIM-RW <span className="text-[#1D4ED8] dark:text-sky-400">08</span>
                </span>
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 shrink-0">
                  SUKAMAJU
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden xl:block truncate">
                Sistem Informasi Manajemen Terpadu & Layanan Warga
              </p>
            </div>
          </div>

          {/* Desktop Navigation Links with Animated Pill / Bubble */}
          <nav
            ref={navContainerRef}
            onMouseLeave={() => setHoveredId(null)}
            className="hidden lg:flex relative items-center p-1 rounded-full bg-slate-100/90 dark:bg-slate-800/90 border border-[#DBEAFE] dark:border-slate-700 shadow-inner shrink-0"
          >
            {/* Subtle Hover Bubble Pill */}
            <div
              className="absolute top-1 bottom-1 rounded-full bg-[#1D4ED8]/10 dark:bg-sky-400/15 transition-all duration-200 ease-out pointer-events-none"
              style={{
                left: `${hoverStyle.left}px`,
                width: `${hoverStyle.width}px`,
                opacity: hoverStyle.opacity,
              }}
            />

            {/* Active Capsule Bubble Pill with Smooth Sliding Motion */}
            <div
              className="absolute top-1 bottom-1 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] shadow-md shadow-[#1D4ED8]/25 transition-all duration-300 cubic-bezier(0.4, 0, 0.2, 1) pointer-events-none"
              style={{
                left: `${indicatorStyle.left}px`,
                width: `${indicatorStyle.width}px`,
                opacity: indicatorStyle.opacity,
              }}
            />

            {/* Nav Menu Items */}
            {NAV_ITEMS.map((item) => {
              const isActive = activeId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  ref={(el) => {
                    itemRefs.current[item.id] = el;
                  }}
                  onClick={(e) => handleScrollToSection(e, item.id)}
                  onMouseEnter={() => setHoveredId(item.id)}
                  className={`relative z-10 px-3 xl:px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors duration-200 select-none cursor-pointer flex items-center justify-center whitespace-nowrap ${
                    isActive
                      ? 'text-white'
                      : 'text-[#1D4ED8] dark:text-sky-300 hover:text-[#1E3A8A] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Action Buttons: Theme Switcher, Login & Daftar or Dashboard + Mobile Hamburger */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeSwitcher showLabel align="right" />

            {isLoggedIn ? (
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  onNavigateDashboard?.();
                }}
                className="px-3 py-1.5 sm:px-5 sm:py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-[#1D4ED8]/25 cursor-pointer bubble-interactive-btn"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span><span className="hidden sm:inline">Masuk ke </span>Dashboard</span>
              </button>
            ) : (
              <>
                <button
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    onNavigateLogin();
                  }}
                  className="px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer bubble-interactive-btn"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                  <span>Login</span>
                </button>

                <button
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    onNavigateRegister();
                  }}
                  className="hidden sm:flex px-3 py-1.5 sm:px-5 sm:py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold items-center gap-1.5 transition-all shadow-md shadow-[#1D4ED8]/25 cursor-pointer bubble-interactive-btn"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Daftar</span>
                </button>
              </>
            )}

            {/* Mobile Menu Toggle Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              aria-label="Toggle Navigation Menu"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5 text-slate-800 dark:text-slate-100" />
              ) : (
                <Menu className="w-5 h-5 text-slate-800 dark:text-slate-100" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown with Animated Bubble Pill */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-[#DBEAFE] dark:border-slate-800 bg-white/98 dark:bg-slate-900/98 backdrop-blur-md px-4 py-3 shadow-lg transition-all space-y-3">
            <div
              ref={mobileNavContainerRef}
              className="relative p-1 rounded-2xl bg-slate-100/90 dark:bg-slate-800/90 border border-[#3B82F6]/40 dark:border-slate-700 flex flex-col gap-1"
            >
              {/* Mobile Active Sliding Bubble Pill */}
              <div
                className="absolute left-1 right-1 rounded-xl bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] shadow-sm shadow-[#1D4ED8]/25 transition-all duration-300 cubic-bezier(0.4, 0, 0.2, 1) pointer-events-none"
                style={{
                  top: `${mobileIndicatorStyle.top}px`,
                  height: `${mobileIndicatorStyle.height}px`,
                  opacity: mobileIndicatorStyle.opacity,
                }}
              />

              {NAV_ITEMS.map((item) => {
                const isActive = activeId === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    ref={(el) => {
                      mobileItemRefs.current[item.id] = el;
                    }}
                    onClick={(e) => handleScrollToSection(e, item.id)}
                    className={`relative z-10 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors duration-200 select-none cursor-pointer flex items-center justify-between ${
                      isActive ? 'text-white' : 'text-slate-700 dark:text-slate-200 hover:text-[#1D4ED8] dark:hover:text-sky-400'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="w-2 h-2 rounded-full bg-[#EFF6FF] shadow-xs" />
                    )}
                  </a>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Tema Tampilan</span>
              <ThemeSwitcher variant="segmented" showLabel />
            </div>

            {!isLoggedIn ? (
              <div className="grid grid-cols-2 gap-2 sm:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onNavigateLogin();
                  }}
                  className="py-2.5 px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                  <span>Masuk Akun</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onNavigateRegister();
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Daftar Akun</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onNavigateDashboard?.();
                }}
                className="w-full sm:hidden py-2.5 px-4 rounded-xl bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Masuk ke Dashboard</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* 2. HERO SECTION WITH TRANSPARENT COMMUNITY BACKGROUND IMAGE */}
      <section id="fitur" className="relative overflow-hidden pt-8 pb-12 sm:pt-12 sm:pb-16 lg:pt-20 lg:pb-24 border-b border-[#DBEAFE] dark:border-slate-800 isolate">
        {/* Background Image Layer: Transparent atmospheric texture blending seamlessly */}
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <img
            src="/images/rw_hero_banner_1792419273413.jpg"
            alt="Latar Belakang Lingkungan RW 08 Sukamaju"
            className="w-full h-full object-cover object-center opacity-30 dark:opacity-15 filter saturate-90"
            referrerPolicy="no-referrer"
          />

          {/* Harmonious theme gradient overlay fading seamlessly into the page background */}
          <div className="absolute inset-0 bg-[#1D4ED8]/10 dark:bg-blue-950/40 mix-blend-multiply" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#EFF6FF]/40 via-[#EFF6FF]/60 to-[#EFF6FF] dark:from-slate-950/60 dark:via-slate-950/80 dark:to-slate-950" />
        </div>

        {/* Foreground Content (Without enclosing card/box) */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-12">
          {/* Main Hero Content directly over transparent background */}
          <div className="max-w-3xl mx-auto text-center space-y-5 sm:space-y-6">
            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-sky-400 text-[11px] sm:text-xs font-bold shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#1D4ED8] dark:bg-sky-400 animate-pulse shrink-0" />
              <span>Portal Terpadu Pengurus & Warga Rukun Warga 08 Sukamaju</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-2xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.15]">
              Transformasi Digital Pelayanan & Tata Kelola Lingkungan{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#1D4ED8] to-[#3B82F6] dark:from-sky-400 dark:to-blue-400">
                RW 08 Sukamaju
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto font-medium">
              Satu portal terintegrasi untuk koordinasi pengurus RT/RW, pemantauan jentik DBD Jumantik,
              pendataan keluarga Dasawisma PKK, kesiapsiagaan pos ronda Linmas, armada kebersihan,
              peminjaman aset warga, dan komando broadcast darurat via WhatsApp.
            </p>

            {/* Main Navigation CTAs: Mulai Sekarang, Login, Daftar with Bubble Interactive Effects */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-2 sm:pt-3">
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  if (isLoggedIn) {
                    onNavigateDashboard?.();
                  } else {
                    onNavigateLogin();
                  }
                }}
                className="w-full sm:w-auto px-6 py-3 sm:px-7 sm:py-3.5 rounded-2xl bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1e3c5d] text-white text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#1D4ED8]/30 hover:scale-[1.02] cursor-pointer bubble-interactive-btn"
              >
                <span>{isLoggedIn ? 'Buka Dashboard' : 'Mulai Sekarang'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {!isLoggedIn && (
                <>
                  <button
                    onClick={(e) => {
                      spawnBubbleRipple(e);
                      onNavigateLogin();
                    }}
                    className="w-full sm:w-auto px-5 py-3 sm:py-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-xs hover:border-[#3B82F6] cursor-pointer bubble-interactive-btn"
                  >
                    <LogIn className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                    <span>Masuk ke Akun</span>
                  </button>

                  <button
                    onClick={(e) => {
                      spawnBubbleRipple(e);
                      onNavigateRegister();
                    }}
                    className="w-full sm:w-auto px-5 py-3 sm:py-3.5 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-sky-300 text-sm font-bold flex items-center justify-center gap-2 transition-all border border-[#3B82F6]/40 dark:border-slate-600 cursor-pointer shadow-xs bubble-interactive-btn"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Daftar Akun Baru</span>
                  </button>
                </>
              )}
            </div>

            {/* Key Trust & Technology Badges */}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs">
                <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                <span>Database SQLite Permanen</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs">
                <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                <span>Autentikasi Aman bcrypt</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs">
                <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                <span>Akses Multi-Pengguna (Multi-User)</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs">
                <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                <span>Offline-Ready & PWA</span>
              </div>
            </div>
          </div>

          {/* Interactive Live Dashboard Mockup Preview */}
          <div className="max-w-5xl mx-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-[#DBEAFE] dark:border-slate-800 shadow-2xl overflow-hidden">
            {/* Mock Window Top Bar */}
            <div className="px-4 py-3 bg-[#EFF6FF]/90 dark:bg-slate-800/90 border-b border-[#DBEAFE] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-rose-400 shrink-0" />
                <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-amber-400 shrink-0" />
                <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-emerald-400 shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 ml-1 sm:ml-2 truncate">SIM-RW 08 Sukamaju • Live Operational View</span>
              </div>
              <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-sky-400 bg-[#EFF6FF] dark:bg-slate-900 px-2 py-0.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 shrink-0">
                Sistem Terverifikasi
              </span>
            </div>

            {/* Mock Dashboard Content Grid */}
            <div className="p-4 sm:p-8 bg-slate-50/50 dark:bg-slate-950/50 space-y-5 sm:space-y-6">
              {/* Row 1: KPI Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-[#1D4ED8] dark:text-sky-300 bg-[#EFF6FF] dark:bg-blue-950/60 px-2 py-0.5 rounded-md">
                      Target ABJ Aman
                    </span>
                    <Bug className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Bebas Jentik (ABJ)</p>
                  <p className="text-2xl font-extrabold text-[#1D4ED8] dark:text-sky-400 mt-0.5">
                    {publicStatsLoading ? '...' : publicStatsError ? '-' : `${abjPercent}%`}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{totalRTCount} RT terpantau</p>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                      Data Warga
                    </span>
                    <HeartHandshake className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Jiwa Terdata</p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {publicStatsLoading ? '...' : publicStatsError ? '-' : totalJiwaCount.toLocaleString('id-ID')}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{totalKKCount.toLocaleString('id-ID')} KK • Dasawisma PKK</p>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-[#1D4ED8] dark:text-sky-300 bg-[#EFF6FF] dark:bg-blue-950/60 px-2 py-0.5 rounded-md">
                      Linmas Aktif
                    </span>
                    <Shield className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Kesiagaan Ronda</p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {publicStatsLoading ? '...' : publicStatsError ? '-' : `${securityReadiness}%`}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{activePosRondaCount} Pos Ronda terdata</p>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                      Aset Fasilitas
                    </span>
                    <Package className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Unit Aset RW</p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {publicStatsLoading ? '...' : publicStatsError ? '-' : `${totalUnitAset} Unit`}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{totalActiveAssets} jenis aset tersedia</p>
                </div>
              </div>

              {/* Row 2: Banner CTA inside mockup */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#1D4ED8] text-white flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold">Siap Menjelajahi Sistem Informasi Terpadu?</h4>
                    <p className="text-xs text-white/90">
                      Masuk sekarang untuk melihat data real-time atau daftarkan akun baru Anda.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
                  <button
                    onClick={isLoggedIn ? onNavigateDashboard : onNavigateLogin}
                    className="px-4 py-2 rounded-xl bg-white text-[#1D4ED8] hover:bg-[#EFF6FF] text-xs font-bold transition-all shadow-sm cursor-pointer"
                  >
                    {isLoggedIn ? 'Buka Dashboard' : 'Masuk Sekarang'}
                  </button>
                  {!isLoggedIn && (
                    <button
                      onClick={onNavigateRegister}
                      className="px-4 py-2 rounded-xl bg-[#3B82F6] text-white hover:bg-[#1E3A8A] text-xs font-bold transition-all cursor-pointer"
                    >
                      Daftar Akun
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. JELAJAHI LAYANAN SECTION */}
      <section
        id="layanan"
        ref={layananSectionRef}
        className="py-12 sm:py-16 lg:py-22 bg-white dark:bg-slate-900/70 border-b border-[#DBEAFE] dark:border-slate-800 transition-colors"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 border border-[#DBEAFE] dark:border-blue-800/60 text-[#1D4ED8] dark:text-sky-400 text-[11px] font-extrabold uppercase tracking-widest">
              <Compass className="w-3.5 h-3.5" />
              <span>JELAJAHI LAYANAN</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Temukan Layanan Sesuai Kebutuhan Anda
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Jelajahi berbagai layanan dan fitur SIM-RW Terpadu untuk memudahkan pengelolaan lingkungan dan kebutuhan administrasi warga.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {EXPLORE_SERVICES.map((service, index) => {
              const Icon = service.icon;
              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    handleModuleClick(service.routeId);
                  }}
                  style={{ transitionDelay: servicesRevealed ? `${index * 45}ms` : '0ms' }}
                  className={`group text-left p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500/80 hover:shadow-lg hover:shadow-[#1D4ED8]/10 dark:hover:shadow-sky-500/10 hover:-translate-y-1 active:scale-[0.985] transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4 relative overflow-hidden ${
                    servicesRevealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
                  }`}
                >
                  {/* Top subtle shimmer accent */}
                  <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#3B82F6]/0 group-hover:via-[#3B82F6] to-transparent transition-all duration-300" />

                  <div className="flex items-start gap-4">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 ${service.iconBg} ${service.iconColor}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-sky-400">
                          {service.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-sky-300 transition-colors leading-snug">
                        {service.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-1.5">
                        {service.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs font-bold text-[#1D4ED8] dark:text-sky-400">
                    <span>{isLoggedIn ? 'Buka Layanan' : 'Masuk & Akses Layanan'}</span>
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#EFF6FF] dark:bg-slate-800 group-hover:bg-[#1D4ED8] group-hover:text-white transition-all duration-200">
                      <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. CORE MODULES SHOWCASE (MODUL LAYANAN) */}
      <section id="modul" className="py-12 sm:py-16 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 border border-[#DBEAFE] dark:border-blue-800/60 text-[#1D4ED8] dark:text-sky-400 text-xs font-bold">
            <Activity className="w-3.5 h-3.5" />
            <span>Ekosistem Layanan Lengkap</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Modul Terintegrasi untuk Seluruh Kebutuhan RW
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Dirancang khusus untuk mendukung operasional 6 divisi kerja dan kebutuhan pelayanan masyarakat sehari-hari.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Card 1 */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleModuleClick('jumantik')}
            onKeyDown={(e) => e.key === 'Enter' && handleModuleClick('jumantik')}
            className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/40 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Bug className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-2">Radar Jumantik & DBD</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                Monitoring pemeriksaan jentik per RT, kalkulasi otomatis Angka Bebas Jentik (ABJ), pemetaan titik rawan, dan deteksi dini penyebaran demam berdarah.
              </p>
            </div>
            <div className="flex items-center text-xs font-bold text-[#1D4ED8] dark:text-sky-400 group-hover:translate-x-1 transition-transform pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>Pemantauan 17 RT</span>
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </div>
          </div>

          {/* Card 2 */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleModuleClick('dasawisma')}
            onKeyDown={(e) => e.key === 'Enter' && handleModuleClick('dasawisma')}
            className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/40 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-2">Dasawisma & PKK</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                Pendataan profil keluarga, pencatatan warga rentan (balita, ibu hamil, lansia), serta pemantauan risiko stunting secara presisi di setiap RT.
              </p>
            </div>
            <div className="flex items-center text-xs font-bold text-[#1D4ED8] dark:text-sky-400 group-hover:translate-x-1 transition-transform pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>Kesehatan Keluarga</span>
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </div>
          </div>

          {/* Card 3 */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleModuleClick('keamanan')}
            onKeyDown={(e) => e.key === 'Enter' && handleModuleClick('keamanan')}
            className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/40 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Shield className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-2">Keamanan & Siskamling</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                Pengelolaan jadwal piket pos ronda, absensi patroli malam Linmas, pencatatan log insiden darurat, dan koordinasi cepat keamanan lingkungan.
              </p>
            </div>
            <div className="flex items-center text-xs font-bold text-[#1D4ED8] dark:text-sky-400 group-hover:translate-x-1 transition-transform pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>Siaga 24 Jam</span>
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </div>
          </div>

          {/* Card 4 */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleModuleClick('kebersihan')}
            onKeyDown={(e) => e.key === 'Enter' && handleModuleClick('kebersihan')}
            className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/40 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-2">Kebersihan & TPS</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                Pencatatan estimasi timbulan sampah harian, jadwal ritase armada pengangkut, status kapasitas TPS, dan koordinasi kerja bakti warga.
              </p>
            </div>
            <div className="flex items-center text-xs font-bold text-[#1D4ED8] dark:text-sky-400 group-hover:translate-x-1 transition-transform pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>Lingkungan Asri</span>
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </div>
          </div>

          {/* Card 5 */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleModuleClick('aset')}
            onKeyDown={(e) => e.key === 'Enter' && handleModuleClick('aset')}
            className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/40 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Package className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-2">Peminjaman Aset Fasilitas</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                Katalog inventaris RW (tenda, kursi, genset, sound system), pengajuan pinjam oleh warga, dan persetujuan digital oleh Ketua atau Sekretaris RW.
              </p>
            </div>
            <div className="flex items-center text-xs font-bold text-[#1D4ED8] dark:text-sky-400 group-hover:translate-x-1 transition-transform pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>Fasilitas Terawat</span>
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </div>
          </div>

          {/* Card 6 */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleModuleClick('whatsapp')}
            onKeyDown={(e) => e.key === 'Enter' && handleModuleClick('whatsapp')}
            className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/40 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <MessageCircle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-2">Broadcast Komando WhatsApp</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                Kirim pengumuman resmi, peringatan waspada cuaca/DBD, dan pesan koordinasi berformat otomatis langsung ke WhatsApp pengurus atau grup warga.
              </p>
            </div>
            <div className="flex items-center text-xs font-bold text-[#1D4ED8] dark:text-sky-400 group-hover:translate-x-1 transition-transform pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>Respon Cepat</span>
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </div>
          </div>
        </div>
      </section>

      {/* 5. STATISTIK WILAYAH SECTION */}
      <section id="statistik" className="py-12 sm:py-16 bg-white dark:bg-slate-900 border-y border-[#DBEAFE] dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 border border-[#DBEAFE] dark:border-blue-800/60 text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400">
              <span
                className={`w-2 h-2 rounded-full ${
                  realtimeStatus === 'connected'
                    ? 'bg-emerald-500'
                    : realtimeStatus === 'connecting' || realtimeStatus === 'reconnecting'
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
              />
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
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Statistik & Capaian Lingkungan RW 08
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Data operasional langsung dari database sistem dan diperbarui otomatis saat ada perubahan data.
            </p>
          </div>

          {publicStatsError ? (
            <div className="max-w-xl mx-auto p-6 rounded-3xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-rose-600 dark:text-rose-400 mx-auto" />
              <p className="text-sm font-bold text-rose-800 dark:text-rose-200">{publicStatsError}</p>
              <button
                type="button"
                onClick={refreshPublicStats}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Muat Ulang Statistik</span>
              </button>
            </div>
          ) : publicStatsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="text-center p-4 sm:p-6 rounded-3xl bg-[#EFF6FF]/60 dark:bg-slate-800/60 border border-[#DBEAFE] dark:border-slate-700 animate-pulse space-y-3">
                  <div className="h-9 w-20 bg-[#DBEAFE] dark:bg-slate-700 rounded-xl mx-auto" />
                  <div className="h-3.5 w-28 bg-slate-200 dark:bg-slate-700 rounded mx-auto" />
                  <div className="h-3 w-36 bg-slate-200/70 dark:bg-slate-700/70 rounded mx-auto" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <div className="text-center p-4 sm:p-6 rounded-3xl bg-[#EFF6FF]/60 dark:bg-slate-800/60 border border-[#DBEAFE] dark:border-slate-700/80">
                <p className="text-3xl sm:text-4xl font-black text-[#1D4ED8] dark:text-sky-400">{totalRTCount}</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-2">Rukun Tetangga (RT)</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Terdata aktif di sistem</p>
              </div>

              <div className="text-center p-4 sm:p-6 rounded-3xl bg-[#EFF6FF]/60 dark:bg-slate-800/60 border border-[#DBEAFE] dark:border-slate-700/80">
                <p className="text-3xl sm:text-4xl font-black text-[#1D4ED8] dark:text-sky-400">{totalKKCount.toLocaleString('id-ID')}</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-2">Kepala Keluarga</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Terdata di Dasawisma PKK</p>
              </div>

              <div className="text-center p-4 sm:p-6 rounded-3xl bg-[#EFF6FF]/60 dark:bg-slate-800/60 border border-[#DBEAFE] dark:border-slate-700/80">
                <p className="text-3xl sm:text-4xl font-black text-[#1D4ED8] dark:text-sky-400">{abjPercent}%</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-2">Angka Bebas Jentik</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{bebasJentikCount} dari {totalJumantik} rumah bebas jentik</p>
              </div>

              <div className="text-center p-4 sm:p-6 rounded-3xl bg-[#EFF6FF]/60 dark:bg-slate-800/60 border border-[#DBEAFE] dark:border-slate-700/80">
                <p className="text-3xl sm:text-4xl font-black text-[#1D4ED8] dark:text-sky-400">{registeredUsersCount}</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-2">Akun Terdaftar</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{totalActiveAssets} aset fasilitas siap pinjam</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. MULTI-USER ROLE OVERVIEW (HAK AKSES PENGGUNA) */}
      <section id="peran" className="py-12 sm:py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 border border-[#DBEAFE] dark:border-blue-800/60 text-[#1D4ED8] dark:text-sky-400 text-xs font-bold">
            <Lock className="w-3.5 h-3.5" />
            <span>Sistem Multi-Pengguna Berbasis Peran (RBAC)</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Akses Sesuai Penugasan & Kebutuhan
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Aplikasi dapat digunakan oleh berbagai elemen masyarakat dengan hak akses yang terisolasi dan aman.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleRoleCardClick('dashboard')}
            onKeyDown={(e) => e.key === 'Enter' && handleRoleCardClick('dashboard')}
            className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500 hover:shadow-md transition-all space-y-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center font-bold group-hover:scale-105 transition-transform">
              <Award className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Admin, Ketua RW & Ketua RT</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Otoritas penuh mengawasi modul wilayah, mengelola pengguna (Admin & Ketua RT), menyetujui peminjaman aset, serta mencetak laporan resmi.
            </p>
            <div className="pt-2 text-[11px] font-semibold text-[#1D4ED8] dark:text-sky-400 flex items-center justify-between">
              <span>✓ Akses Penuh & Laporan Resmi</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => handleRoleCardClick('jumantik')}
            onKeyDown={(e) => e.key === 'Enter' && handleRoleCardClick('jumantik')}
            className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500 hover:shadow-md transition-all space-y-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#3B82F6] text-white flex items-center justify-center font-bold group-hover:scale-105 transition-transform">
              <Activity className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Kader Lapangan (Jumantik, PKK, Linmas)</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Menginput hasil pemeriksaan jentik mingguan, mendata profil warga dan balita stunting, serta mengisi presensi patroli keamanan pos ronda.
            </p>
            <div className="pt-2 text-[11px] font-semibold text-[#1D4ED8] dark:text-sky-400 flex items-center justify-between">
              <span>✓ Entri Cepat & Terhubung Offline</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => handleRoleCardClick('aset')}
            onKeyDown={(e) => e.key === 'Enter' && handleRoleCardClick('aset')}
            className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:border-[#3B82F6] dark:hover:border-sky-500 hover:shadow-md transition-all space-y-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/70 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center font-bold group-hover:scale-105 transition-transform">
              <Building2 className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Warga Terdaftar</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Mengajukan peminjaman tenda, kursi, atau alat fasilitas RW, memantau jadwal armada sampah dan status keamanan lingkungan secara mandiri.
            </p>
            <div className="pt-2 text-[11px] font-semibold text-[#1D4ED8] dark:text-sky-400 flex items-center justify-between">
              <span>✓ Layanan Mandiri & Peminjaman Online</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>
      </section>

      {/* 7. CALL TO ACTION SECTION */}
      <section className="py-12 sm:py-16 bg-[#1D4ED8] text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-[#1E3A8A] to-[#1D4ED8] opacity-90 -z-10" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5 sm:space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 text-white text-xs font-bold border border-white/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Mulai Bergabung Bersama Kami</span>
          </div>

          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Tingkatkan Pelayanan Lingkungan RW 08 Menjadi Lebih Cepat, Rapi, & Modern
          </h2>

          <p className="text-xs sm:text-sm text-white max-w-xl mx-auto leading-relaxed">
            Daftarkan akun baru atau masuk menggunakan kredensial Anda untuk mengakses seluruh fitur operasional SIM-RW 08 Sukamaju.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={isLoggedIn ? onNavigateDashboard : onNavigateLogin}
              className="w-full sm:w-auto px-6 py-3 sm:py-3.5 rounded-2xl bg-white hover:bg-[#EFF6FF] text-[#1D4ED8] text-sm font-bold flex items-center justify-center gap-2 shadow-lg transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <span>{isLoggedIn ? 'Buka Dashboard' : 'Mulai Sekarang'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {!isLoggedIn && (
              <button
                onClick={onNavigateRegister}
                className="w-full sm:w-auto px-6 py-3 sm:py-3.5 rounded-2xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Daftar Akun Baru</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 8. FOOTER */}
      <footer className="w-full py-8 bg-white dark:bg-slate-900 border-t border-[#DBEAFE] dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
              <Shield className="w-3.5 h-3.5" />
            </div>
            <span className="font-bold text-slate-800 dark:text-slate-100">SIM-RW 08 Sukamaju</span>
            <span className="hidden sm:inline">•</span>
            <span>Sistem Informasi Manajemen Terpadu</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 text-[11px]">
            <span>Sekretariat: Jl. Flamboyan Raya No. 08, Sukamaju</span>
            <span className="hidden sm:inline">•</span>
            <span>© 2026 Pengurus RW 08</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
