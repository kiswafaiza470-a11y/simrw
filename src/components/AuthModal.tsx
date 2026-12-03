import React, { useState, useEffect } from 'react';
import { X, UserPlus, LogIn, Shield, CheckCircle, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useRW } from '../context/RWContext';
import { ModernSelectDropdown } from './FilterControls';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
}) => {
  const { loginUser, registerUser } = useRW();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [initialMode, isOpen]);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register form state (public registration strictly creates Warga accounts)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRt, setRegRt] = useState('RT 01');
  const [regPhone, setRegPhone] = useState('');

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLoading(true);

    try {
      const res = await loginUser(loginEmail, loginPassword);
      if (res.success) {
        setSuccessMsg(`Berhasil masuk! Selamat datang, ${res.user?.name || ''}`);
        setTimeout(() => {
          onClose();
        }, 600);
      } else {
        setErrorMsg(res.message || 'Login gagal. Periksa kembali email dan kata sandi Anda.');
      }
    } catch (err: any) {
      setErrorMsg('Terjadi kendala saat login: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!regName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setErrorMsg('Nama lengkap, email, dan kata sandi wajib diisi.');
      return;
    }

    if (regName.trim().length < 2) {
      setErrorMsg('Nama lengkap minimal 2 karakter.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setErrorMsg('Format alamat email tidak valid.');
      return;
    }

    if (regPassword.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await registerUser({
        name: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        role: 'warga',
        roleTitle: 'Warga Terdaftar',
        phone: regPhone.trim(),
        rtNumber: regRt,
      });

      if (res.success) {
        setSuccessMsg('Akun baru berhasil didaftarkan ke database!');
        setTimeout(() => {
          onClose();
        }, 800);
      } else {
        setErrorMsg(res.message || 'Pendaftaran gagal. Silakan coba kembali.');
      }
    } catch (err: any) {
      setErrorMsg('Terjadi kendala saat mendaftar: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="bubble-glass rounded-3xl shadow-2xl border border-[#BFDBFE] dark:border-slate-800 w-full max-w-lg overflow-hidden flex flex-col max-h-[92dvh] my-auto relative z-10 backdrop-blur-xl">
        {/* Modal Header */}
        <div className="bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#3B82F6] px-4 sm:px-6 py-4 sm:py-5 text-white flex items-center justify-between gap-2 relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1/2 bg-white/10 bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center ring-2 ring-white/30 overflow-hidden shadow-xs shrink-0">
              <Shield className="w-5 h-5 text-white relative z-10" />
              <span className="absolute top-1 left-1.5 w-3 h-3 rounded-full bg-white/40 blur-[0.5px]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-base sm:text-lg leading-tight truncate">Autentikasi Multi-Pengguna</h3>
              <p className="text-xs text-white/90 truncate">SIM-RW 08 Sukamaju Database Terpadu</p>
            </div>
          </div>
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              onClose();
            }}
            className="relative z-10 p-2 rounded-full bg-white/15 hover:bg-white/25 transition-all text-white cursor-pointer bubble-interactive-btn shrink-0"
            aria-label="Tutup Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector with Animated Bubble Capsule */}
        <div className="p-2.5 bg-[#EFF6FF]/80 dark:bg-slate-900/80 backdrop-blur-xs border-b border-[#DBEAFE] dark:border-slate-800 grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={(e) => {
              spawnBubbleRipple(e);
              setMode('login');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`w-full py-2.5 px-3.5 min-h-[44px] text-xs font-bold rounded-2xl transition-all duration-300 flex items-center justify-center gap-2.5 cursor-pointer bubble-interactive-btn ${
              mode === 'login'
                ? 'sim-btn-primary bg-[#1D4ED8] text-white shadow-md shadow-[#1D4ED8]/25'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/70'
            }`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Masuk Akun</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              spawnBubbleRipple(e);
              setMode('register');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`w-full py-2.5 px-3.5 min-h-[44px] text-xs font-bold rounded-2xl transition-all duration-300 flex items-center justify-center gap-2.5 cursor-pointer bubble-interactive-btn ${
              mode === 'register'
                ? 'sim-btn-primary bg-[#1D4ED8] text-white shadow-md shadow-[#1D4ED8]/25'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/70'
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>Daftar Akun Baru</span>
          </button>
        </div>

        {/* Feedback Messages */}
        <div className="px-4 sm:px-6 pt-3 sm:pt-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Alamat Email</label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="contoh: bambang@rw08.desa.id"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Kata Sandi</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] transition-all pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                onClick={(e) => spawnBubbleRipple(e)}
                className="sim-btn-primary w-full py-3 px-4 min-h-[46px] rounded-2xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold text-sm shadow-md shadow-[#1D4ED8]/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 bubble-interactive-btn"
              >
                {isLoading ? (
                  <span>Memverifikasi...</span>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>Masuk ke Akun</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="contoh: Ir. Farhan Pratama"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Alamat Email *</label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="email@warga.id"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Kata Sandi *</label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Peran Akun</label>
                  <div className="w-full px-3 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 text-xs font-bold flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span>Warga Terdaftar</span>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Wilayah RT</label>
                  <ModernSelectDropdown
                    value={regRt}
                    onChange={setRegRt}
                    ariaLabel="Pilih Wilayah RT"
                    options={Array.from({ length: 17 }, (_, i) => {
                      const rt = `RT ${String(i + 1).padStart(2, '0')}`;
                      return { value: rt, label: rt };
                    })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Nomor WhatsApp / HP</label>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="contoh: 08123456789"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] transition-all"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  onClick={(e) => spawnBubbleRipple(e)}
                  className="sim-btn-primary w-full py-3 px-4 min-h-[46px] rounded-2xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold text-sm shadow-md shadow-[#1D4ED8]/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 bubble-interactive-btn"
                >
                  {isLoading ? (
                    <span>Menyimpan ke Database...</span>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Daftarkan Akun ke Database</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-6 py-3 bg-[#EFF6FF] dark:bg-slate-900/90 border-t border-[#DBEAFE] dark:border-slate-800 text-center text-[11px] text-slate-600 dark:text-slate-400">
          Semua data pengguna tersimpan aman di Database SQLite dan terenkripsi menggunakan bcrypt.
        </div>
      </div>
    </div>
  );
};
