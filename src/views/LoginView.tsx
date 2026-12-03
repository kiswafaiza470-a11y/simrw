import React, { useState } from 'react';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import {
  Shield,
  LogIn,
  UserPlus,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Lock,
  Mail,
  User as UserIcon,
  Phone,
  MapPin,
  Check,
  Building2,
  HeartHandshake,
  Activity,
  ArrowLeft,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { ModernSelectDropdown } from '../components/FilterControls';

interface LoginViewProps {
  initialTab?: 'login' | 'register';
  onBackToLanding?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  initialTab = 'login',
  onBackToLanding,
}) => {
  const { loginUser, registerUser } = useRW();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(initialTab);

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state (public self-registration strictly creates Warga accounts)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRt, setRegRt] = useState('RT 01');
  const [regPhone, setRegPhone] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Status & Feedback
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!loginEmail.trim() || !loginPassword.trim()) {
      setErrorMessage('Alamat email dan kata sandi wajib diisi.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await loginUser(loginEmail.trim(), loginPassword);
      if (res.success) {
        setSuccessMessage(`Login berhasil! Mengalihkan ke sistem...`);
      } else {
        setErrorMessage(res.message || 'Email atau kata sandi tidak sesuai.');
      }
    } catch (err: any) {
      setErrorMessage('Terjadi kendala koneksi ke database: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!regName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setErrorMessage('Nama lengkap, email, dan kata sandi wajib diisi.');
      return;
    }

    if (regName.trim().length < 2) {
      setErrorMessage('Nama lengkap minimal 2 karakter.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setErrorMessage('Format alamat email tidak valid.');
      return;
    }

    if (regPassword.length < 6) {
      setErrorMessage('Kata sandi minimal 6 karakter.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await registerUser({
        name: regName.trim(),
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        role: 'warga',
        roleTitle: 'Warga Terdaftar',
        phone: regPhone.trim(),
        rtNumber: regRt,
      });

      if (res.success) {
        setSuccessMessage('Akun baru berhasil didaftarkan ke database! Mengalihkan...');
      } else {
        setErrorMessage(res.message || 'Pendaftaran akun gagal. Silakan coba kembali.');
      }
    } catch (err: any) {
      setErrorMessage('Terjadi kendala saat registrasi: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EFF6FF] dark:bg-slate-950 flex flex-col justify-between font-sans antialiased text-slate-900 dark:text-slate-100 relative isolate overflow-x-clip">
      {/* Top Simple Navigation Bar */}
      <header className="relative z-20 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-blue-200 dark:border-slate-800 px-3.5 sm:px-8 py-3 sm:py-3.5 shadow-xs transition-colors">
        <div className="max-w-6xl mx-auto flex flex-wrap min-[480px]:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 max-[479px]:w-full max-[479px]:justify-between">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="sim-logo-badge relative w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#1D4ED8] flex items-center justify-center text-white shadow-sm ring-2 ring-blue-200 dark:ring-slate-700 overflow-hidden shrink-0">
                <Shield className="w-4 h-4 sm:w-5 sm:h-5 relative z-10" />
                <span className="absolute top-1 left-1.5 w-3 h-3 rounded-full bg-white/40 blur-[0.5px] pointer-events-none" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-slate-900 dark:text-slate-100 tracking-tight text-sm sm:text-lg whitespace-nowrap">
                    SIM-RW <span className="text-[#1D4ED8] dark:text-sky-400">08</span>
                  </span>
                  <span className="hidden min-[360px]:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs shrink-0">
                    SUKAMAJU
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">Sistem Manajemen Terpadu & Layanan Warga</p>
              </div>
            </div>

            <span className="min-[480px]:hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800/90 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 text-[11px] font-semibold shadow-2xs shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-xs shadow-emerald-400" />
              <span>Online</span>
            </span>
          </div>

          <div className="flex items-center justify-between min-[480px]:justify-end gap-2.5 sm:gap-2.5 shrink-0 max-[479px]:w-full max-[479px]:pt-2.5 max-[479px]:border-t max-[479px]:border-blue-100 dark:max-[479px]:border-slate-800">
            <ThemeSwitcher align="right" mobileTopClass="top-[4.5rem] max-[479px]:top-[7.25rem]" />
            {onBackToLanding && (
              <button
                type="button"
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  onBackToLanding();
                }}
                className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 sm:py-1.5 min-h-[38px] rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all shadow-2xs cursor-pointer bubble-interactive-btn"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                <span className="sm:hidden">Beranda</span>
                <span className="hidden sm:inline">Kembali ke Beranda</span>
              </button>
            )}
            <span className="hidden min-[480px]:inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-800/90 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-xs shadow-emerald-400" />
              <span className="hidden sm:inline">Database Supabase Aktif</span>
              <span className="sm:hidden">Online</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Login / Register Area */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-3.5 py-5 sm:p-6 lg:p-10 my-1 sm:my-8">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          
          {/* Left Column: Brand & Info (Desktop) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-sky-400 text-xs font-bold shadow-2xs">
              <Activity className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
              <span>Akses Multi-Pengguna Terpadu</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-white leading-tight">
                Selamat Datang di Portal <span className="sim-gradient-text">SIM-RW 08</span>
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Platform terpusat untuk warga, pengurus RT/RW, tim Jumantik, kader Dasawisma PKK, dan petugas keamanan & kebersihan lingkungan Sukamaju.
              </p>
            </div>

            {/* Value Highlights with Bubble Card Hover */}
            <div className="space-y-3 pt-2">
              <div className="bubble-card flex items-start gap-3 p-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xs border border-[#DBEAFE] dark:border-slate-800 shadow-xs">
                <div className="p-2 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/70 text-[#1D4ED8] dark:text-sky-400 mt-0.5 shrink-0 ring-1 ring-[#DBEAFE] dark:ring-slate-700">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Autentikasi Terenkripsi</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Autentikasi terenkripsi melalui Supabase Authentication dengan sesi token JWT yang aman.</p>
                </div>
              </div>

              <div className="bubble-card flex items-start gap-3 p-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xs border border-[#DBEAFE] dark:border-slate-800 shadow-xs">
                <div className="p-2 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/70 text-[#1D4ED8] dark:text-sky-400 mt-0.5 shrink-0 ring-1 ring-[#DBEAFE] dark:ring-slate-700">
                  <HeartHandshake className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Akses Berbasis Peran (RBAC)</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Setiap pengguna memiliki hak akses sesuai penugasan di struktur RW 08.</p>
                </div>
              </div>

              <div className="bubble-card flex items-start gap-3 p-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xs border border-[#DBEAFE] dark:border-slate-800 shadow-xs">
                <div className="p-2 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/70 text-[#1D4ED8] dark:text-sky-400 mt-0.5 shrink-0 ring-1 ring-[#DBEAFE] dark:ring-slate-700">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Penyimpanan Database Permanen</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Seluruh data akun dan profil tersimpan permanen di database cloud Supabase.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Authentication Card with Soft Glassmorphism */}
          <div className="lg:col-span-7">
            <div className="bubble-glass rounded-3xl shadow-2xl border border-blue-200 dark:border-slate-800 overflow-hidden backdrop-blur-xl">
              
              {/* Tab Selector: Masuk vs Daftar with Animated Bubble Pill */}
              <div className="grid grid-cols-1 min-[400px]:grid-cols-2 p-2 sm:p-2 bg-[#EFF6FF]/90 dark:bg-slate-950/70 backdrop-blur-xs border-b border-blue-200 dark:border-slate-800 gap-2 sm:gap-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    setActiveTab('login');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`w-full py-3 px-4 sm:py-3 sm:px-4 min-h-[46px] rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all duration-300 cursor-pointer bubble-interactive-btn ${
                    activeTab === 'login'
                      ? 'sim-btn-primary bg-[#1D4ED8] text-white shadow-md shadow-[#1D4ED8]/25'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>Masuk Akun</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    setActiveTab('register');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`w-full py-3 px-4 sm:py-3 sm:px-4 min-h-[46px] rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all duration-300 cursor-pointer bubble-interactive-btn ${
                    activeTab === 'register'
                      ? 'sim-btn-primary bg-[#1D4ED8] text-white shadow-md shadow-[#1D4ED8]/25'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Daftar Akun Baru</span>
                </button>
              </div>

              <div className="p-4 sm:p-8">
                {/* Feedback Alerts */}
                {errorMessage && (
                  <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs sm:text-sm flex items-center gap-2.5 animate-in fade-in duration-200">
                    <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {successMessage && (
                  <div className="mb-5 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm flex items-center gap-2.5 animate-in fade-in duration-200">
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{successMessage}</span>
                  </div>
                )}

                {/* Form: LOGIN */}
                {activeTab === 'login' && (
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                        Alamat Email Terdaftar
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                          <Mail className="w-4 h-4" />
                        </div>
                        <input
                          type="email"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          placeholder="contoh: bambang@rw08.desa.id"
                          required
                          className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 dark:focus:ring-sky-500/30 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                          Kata Sandi
                        </label>
                      </div>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                          <Lock className="w-4 h-4" />
                        </div>
                        <input
                          type={showLoginPassword ? 'text' : 'password'}
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Masukkan kata sandi akun"
                          required
                          className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 dark:focus:ring-sky-500/30 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword(!showLoginPassword)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="pt-3">
                      <button
                        type="submit"
                        disabled={isLoading}
                        onClick={(e) => spawnBubbleRipple(e)}
                        className="sim-btn-primary w-full py-3.5 px-4 min-h-[48px] rounded-2xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold text-sm shadow-md shadow-[#1D4ED8]/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 bubble-interactive-btn"
                      >
                        {isLoading ? (
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Memverifikasi Akun...</span>
                          </div>
                        ) : (
                          <>
                            <LogIn className="w-4 h-4" />
                            <span>Masuk ke Sistem SIM-RW</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}

                {/* Form: REGISTRASI AKUN BARU */}
                {activeTab === 'register' && (
                  <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Nama Lengkap *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                          <UserIcon className="w-4 h-4" />
                        </div>
                        <input
                          type="text"
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="contoh: Muhammad Rizky, S.Kom"
                          required
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Alamat Email *
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <Mail className="w-4 h-4" />
                          </div>
                          <input
                            type="email"
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="nama@email.com"
                            required
                            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Kata Sandi *
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <Lock className="w-4 h-4" />
                          </div>
                          <input
                            type={showRegPassword ? 'text' : 'password'}
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="Min. 6 karakter"
                            required
                            className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPassword(!showRegPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                          >
                            {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Jenis Akun Otomatis
                        </label>
                        <div className="w-full px-3 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF]/70 dark:bg-slate-800/80 text-[#1D4ED8] dark:text-sky-400 text-xs font-bold flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 shrink-0" />
                          <span>Warga Terdaftar</span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                          Hak akses Pengurus RW / Admin hanya dapat diberikan oleh Administrator sistem.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Wilayah RT
                        </label>
                        <ModernSelectDropdown
                          value={regRt}
                          onChange={setRegRt}
                          ariaLabel="Pilih Wilayah RT"
                          icon={<MapPin className="w-3.5 h-3.5" />}
                          options={Array.from({ length: 17 }, (_, i) => {
                            const rt = `RT ${String(i + 1).padStart(2, '0')}`;
                            return { value: rt, label: rt };
                          })}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Nomor WhatsApp / HP
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                          <Phone className="w-4 h-4" />
                        </div>
                        <input
                          type="tel"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="contoh: 081234567890"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div className="pt-3">
                      <button
                        type="submit"
                        disabled={isLoading}
                        onClick={(e) => spawnBubbleRipple(e)}
                        className="sim-btn-primary w-full py-3.5 px-4 min-h-[48px] rounded-2xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold text-sm shadow-md shadow-[#1D4ED8]/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 bubble-interactive-btn"
                      >
                        {isLoading ? (
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Mendaftarkan ke Database...</span>
                          </div>
                        ) : (
                          <>
                            <UserPlus className="w-4 h-4 shrink-0" />
                            <span>Daftarkan Akun ke Database</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Card Footer */}
              <div className="px-4 sm:px-6 py-4 bg-[#EFF6FF] dark:bg-slate-900/90 border-t border-[#DBEAFE] dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                Data akun tersimpan aman di Database Supabase & autentikasi dilindungi Supabase Auth.
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full py-4 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-xs text-slate-500 dark:text-slate-400 border-t border-[#DBEAFE] dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors">
        © 2026 Pengurus Rukun Warga 08 Sukamaju • Sistem Manajemen Terpadu & Layanan Warga
      </footer>
    </div>
  );
};
