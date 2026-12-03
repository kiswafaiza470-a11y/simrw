import React, { useState, useEffect } from 'react';
import {
  User as UserIcon,
  Mail,
  Phone,
  Home,
  Shield,
  Key,
  Camera,
  CheckCircle2,
  AlertCircle,
  Save,
  RotateCcw,
  Calendar,
  Lock,
  Eye,
  EyeOff,
  Check,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { AvatarBadge } from '../components/AvatarBadge';
import { ModernSelectDropdown } from '../components/FilterControls';
import { AvatarPickerModal } from '../components/AvatarPickerModal';
import { ProfilePhotoCropModal } from '../components/ProfilePhotoCropModal';
import { PRESET_AVATARS } from '../constants/avatars';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

interface ProfileViewProps {
  mode?: 'profile' | 'account-settings';
}

export const ProfileView: React.FC<ProfileViewProps> = ({ mode = 'profile' }) => {
  const { currentUser, isKetuaRT, updateUserProfile, changeUserPassword, showToast } = useRW();

  // Profile Form State
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [rtNumber, setRtNumber] = useState(currentUser?.rtNumber || 'RT 01');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [isAvatarPickerOpen, setIsAvatarPickerOpen] = useState(false);
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || '');
      setPhone(currentUser.phone || '');
      setRtNumber(currentUser.rtNumber || 'RT 01');
      setAvatarUrl(currentUser.avatarUrl || '');
    }
  }, [currentUser]);

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [isChangingPass, setIsChangingPass] = useState(false);

  // Validate and open interactive crop/zoom/pan modal (no file size limit)
  const handleSelectFileForCrop = (file: File) => {
    const isImageFile =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|bmp|avif|svg|ico)$/i.test(file.name);
    if (!isImageFile) {
      showToast('Harap pilih berkas gambar (JPG, PNG, atau WebP)!', 'error');
      return;
    }

    setPendingCropFile(file);
  };

  // Persist selected avatar immediately from AvatarPickerModal ("Gunakan Foto Ini")
  const handleApplyAvatarFromModal = async (nextAvatarUrl: string) => {
    const res = await updateUserProfile({
      name: name.trim() || currentUser?.name || 'Pengguna',
      phone: phone.trim(),
      rtNumber,
      avatarUrl: nextAvatarUrl,
    });
    if (res.success) {
      setAvatarUrl(nextAvatarUrl);
      setIsAvatarPickerOpen(false);
    }
  };

  // Apply and persist cropped + auto-compressed photo directly to backend/Supabase
  const handleSaveCroppedAvatar = async (croppedDataUrl: string) => {
    const res = await updateUserProfile({
      name: name.trim() || currentUser?.name || 'Pengguna',
      phone: phone.trim(),
      rtNumber,
      avatarUrl: croppedDataUrl,
    });
    if (res.success) {
      setAvatarUrl(croppedDataUrl);
      setPendingCropFile(null);
      setIsAvatarPickerOpen(false);
    }
  };

  // Submit Profile Changes
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Nama tidak boleh kosong!', 'error');
      return;
    }

    setIsSavingProfile(true);
    try {
      await updateUserProfile({
        name: name.trim(),
        phone: phone.trim(),
        rtNumber,
        avatarUrl,
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Reset Profile Form
  const handleResetProfile = () => {
    if (currentUser) {
      setName(currentUser.name || '');
      setPhone(currentUser.phone || '');
      setRtNumber(currentUser.rtNumber || 'RT 01');
      setAvatarUrl(currentUser.avatarUrl || '');
      showToast('Perubahan formulir dibatalkan.', 'info');
    }
  };

  // Submit Password Change
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast('Kata sandi saat ini wajib diisi!', 'error');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      showToast('Kata sandi baru minimal 6 karakter!', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Konfirmasi kata sandi tidak cocok!', 'error');
      return;
    }

    setIsChangingPass(true);
    try {
      const res = await changeUserPassword({
        currentPassword,
        newPassword,
      });
      if (res.success) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } finally {
      setIsChangingPass(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-[max(4rem,calc(2rem+env(safe-area-inset-bottom)))] sm:pb-16">
      {/* Header Profile Title with Bubble Glass */}
      <div className="bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 backdrop-blur-md">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            <UserIcon className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
              {mode === 'account-settings' ? 'Pengaturan Akun & Keamanan' : 'Profil & Pengaturan Akun'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {mode === 'account-settings'
                ? 'Perbarui kata sandi keamanan akun serta preferensi kontak warga Anda.'
                : 'Kelola data identitas diri, foto profil, dan keamanan kata sandi Anda.'}
            </p>
          </div>
        </div>

        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs shrink-0">
          <Shield className="w-3.5 h-3.5" />
          <span>{currentUser?.roleTitle || 'Warga'}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Account Overview Card */}
        <div className="md:col-span-1 space-y-6">
          <div className="bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm text-center space-y-4 backdrop-blur-md">
            <div className="relative inline-block mx-auto">
              <AvatarBadge
                src={avatarUrl}
                name={name || currentUser?.name || 'Pengguna'}
                sizeClass="w-24 h-24"
                textClass="text-2xl"
                roundedClass="rounded-full"
                ringClass="ring-4 ring-[#DBEAFE] dark:ring-slate-700 shadow-md mx-auto"
              />
              <button
                type="button"
                onClick={() => setIsAvatarPickerOpen(true)}
                className="absolute bottom-0 right-0 p-2 rounded-full bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white shadow-md cursor-pointer transition-transform hover:scale-110"
                title="Pilih Foto Profil"
                aria-label="Pilih Foto Profil"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                {name || currentUser?.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {currentUser?.email}
              </p>
              <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#1D4ED8]/10 dark:bg-[#1D4ED8]/30 text-[#1D4ED8] dark:text-sky-300">
                {currentUser?.roleTitle || 'Warga Terdaftar'}
              </div>
            </div>

            {/* Quick stats / metadata */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-left space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Home className="w-3.5 h-3.5 text-slate-400" />
                  Domisili Wilayah:
                </span>
                <strong className="text-slate-800 dark:text-slate-200">{rtNumber}</strong>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  No. Telepon:
                </span>
                <strong className="text-slate-800 dark:text-slate-200">{phone || '-'}</strong>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Terdaftar Sejak:
                </span>
                <strong className="text-slate-800 dark:text-slate-200">
                  {currentUser?.createdAt
                    ? new Date(currentUser.createdAt).toLocaleDateString('id-ID', {
                        month: 'short',
                        year: 'numeric',
                      })
                    : '2026'}
                </strong>
              </div>
            </div>

            {/* Preset Avatars Choice & Picker Modal Trigger */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-left space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Pilih Karakter Avatar:
                </label>
                <button
                  type="button"
                  onClick={() => setIsAvatarPickerOpen(true)}
                  className="text-[11px] font-bold text-[#1D4ED8] dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  Pilih Foto Profil
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {PRESET_AVATARS.map((avatar) => {
                  const isSelected = avatarUrl === avatar.url;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      onClick={() => {
                        setAvatarUrl(avatar.url);
                        showToast('Avatar dipilih. Klik Simpan Perubahan.', 'info');
                      }}
                      title={avatar.label}
                      aria-label={avatar.label}
                      aria-pressed={isSelected}
                      className={`relative aspect-square rounded-2xl overflow-hidden bg-white dark:bg-slate-800 border-2 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#1D4ED8] ring-2 ring-[#DBEAFE] dark:ring-[#1D4ED8]/30 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 hover:border-[#3B82F6]'
                      }`}
                    >
                      <img
                        src={avatar.url}
                        alt={avatar.label}
                        draggable={false}
                        className="w-full h-full object-contain bg-white dark:bg-slate-800 p-0.5"
                      />
                      {isSelected && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shadow-xs ring-1 ring-white">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Forms */}
        <div className="md:col-span-2 space-y-6">
          {/* Form 1: Data Identitas Profil */}
          <div className="bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm backdrop-blur-md">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <UserIcon className="w-5 h-5 text-[#1D4ED8] dark:text-sky-400" />
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  Informasi Profil Pengguna
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Perbarui nama, nomor kontak WhatsApp, dan domisili RT Anda.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama Lengkap Anda"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Alamat Email (Tidak dapat diubah)
                  </label>
                  <input
                    type="email"
                    disabled
                    value={currentUser?.email || ''}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 cursor-not-allowed font-mono"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Email terikat dengan identitas login sistem.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Peran / Hak Akses (Ditetapkan Admin)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={currentUser?.roleTitle || 'Warga Terdaftar'}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 cursor-not-allowed font-semibold"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Hubungi Ketua RW untuk penyesuaian hak akses.
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    No. Handphone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Contoh: 0812-3456-7890"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-[#1D4ED8]"
                  />
                </div>

                <div className="relative z-20">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Domisili Wilayah RT
                  </label>
                  {isKetuaRT ? (
                    <>
                      <input
                        type="text"
                        disabled
                        value={rtNumber}
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 cursor-not-allowed font-semibold"
                      />
                      <span className="text-[10px] text-slate-400 mt-0.5 block">
                        Wilayah tugas Ketua RT ditetapkan oleh Administrator RW.
                      </span>
                    </>
                  ) : (
                    <ModernSelectDropdown
                      value={rtNumber}
                      onChange={setRtNumber}
                      icon={<Home className="w-3.5 h-3.5" />}
                      ariaLabel="Domisili Wilayah RT"
                      options={[
                        ...Array.from({ length: 17 }, (_, i) => {
                          const rt = `RT ${String(i + 1).padStart(2, '0')}`;
                          return { value: rt, label: rt };
                        }),
                        { value: 'Semua RT', label: 'Semua RT' },
                      ]}
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 sm:gap-3 pt-3">
                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    handleResetProfile();
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer bubble-interactive-btn"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Batal</span>
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  onClick={(e) => spawnBubbleRipple(e)}
                  className="sim-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-full bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer disabled:opacity-50 bubble-interactive-btn"
                >
                  <Save className="w-3.5 h-3.5 shrink-0" />
                  <span>{isSavingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Form 2: Ubah Kata Sandi */}
          <div className="bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm backdrop-blur-md">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <Key className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  Ubah Kata Sandi (Keamanan Akun)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Gunakan kata sandi baru yang kuat minimal 5 karakter untuk menjaga keamanan akun Anda.
                </p>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Kata Sandi Saat Ini *
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPass ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan kata sandi lama Anda"
                    className="w-full pl-3.5 pr-10 py-2.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-[#1D4ED8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Kata Sandi Baru *
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min. 6 karakter"
                      className="w-full pl-3.5 pr-10 py-2.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Konfirmasi Kata Sandi Baru *
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPass ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi kata sandi baru"
                      className="w-full pl-3.5 pr-10 py-2.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPass(!showConfirmPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2.5 sm:gap-3 pt-3">
                <button
                  type="submit"
                  disabled={isChangingPass}
                  onClick={(e) => spawnBubbleRipple(e)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-full bg-amber-600 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white text-xs font-bold shadow-md shadow-amber-600/25 transition-all cursor-pointer disabled:opacity-50 bubble-interactive-btn"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>{isChangingPass ? 'Memproses...' : 'Perbarui Kata Sandi'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <AvatarPickerModal
        isOpen={isAvatarPickerOpen}
        currentAvatarUrl={avatarUrl}
        userName={name || currentUser?.name || 'Pengguna'}
        onClose={() => setIsAvatarPickerOpen(false)}
        onSelectFileForCrop={handleSelectFileForCrop}
        onApplyAvatar={handleApplyAvatarFromModal}
      />

      {pendingCropFile && (
        <ProfilePhotoCropModal
          file={pendingCropFile}
          userName={name || currentUser?.name || 'Pengguna'}
          onCancel={() => setPendingCropFile(null)}
          onSave={handleSaveCroppedAvatar}
        />
      )}
    </div>
  );
};
