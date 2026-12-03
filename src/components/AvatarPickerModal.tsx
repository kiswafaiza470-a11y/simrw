import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  X,
  Upload,
  Sparkles,
  User as UserIcon,
  Loader2,
  ImagePlus,
} from 'lucide-react';
import { PRESET_AVATARS, findPresetAvatar } from '../constants/avatars';
import { AvatarBadge } from './AvatarBadge';

interface AvatarPickerModalProps {
  isOpen: boolean;
  currentAvatarUrl: string;
  userName: string;
  onClose: () => void;
  onSelectFileForCrop: (file: File) => void;
  onApplyAvatar: (nextAvatarUrl: string) => Promise<void> | void;
}

type PickerTab = 'preset' | 'upload' | 'initials';

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  isOpen,
  currentAvatarUrl,
  userName,
  onClose,
  onSelectFileForCrop,
  onApplyAvatar,
}) => {
  const [activeTab, setActiveTab] = useState<PickerTab>('preset');
  const [selectedUrl, setSelectedUrl] = useState<string>(currentAvatarUrl || '');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const normalized = currentAvatarUrl || '';
    setSelectedUrl(normalized);
    if (!normalized.trim()) {
      setActiveTab('preset');
    } else if (findPresetAvatar(normalized)) {
      setActiveTab('preset');
    } else {
      setActiveTab('upload');
    }
  }, [isOpen, currentAvatarUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const trimmedSelected = selectedUrl.trim();
  const matchedPreset = findPresetAvatar(trimmedSelected);
  const isCustomPhoto = Boolean(trimmedSelected && !matchedPreset);
  const isInitials = trimmedSelected === '';

  const selectionLabel = matchedPreset
    ? `${matchedPreset.label} • Avatar Bawaan`
    : isCustomPhoto
    ? 'Foto Unggahan Kustom'
    : `Inisial Nama (${userName || 'Pengguna'})`;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onSelectFileForCrop(file);
  };

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      await onApplyAvatar(selectedUrl);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg max-h-[92dvh] my-auto overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h3
              id="avatar-picker-title"
              className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100"
            >
              Pilih Foto Profil
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Pilih karakter avatar bawaan, unggah foto sendiri, atau gunakan inisial nama.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70">
            <button
              type="button"
              onClick={() => setActiveTab('preset')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'preset'
                  ? 'bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-cyan-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Avatar Bawaan</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'upload'
                  ? 'bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-cyan-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Upload Sendiri</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('initials');
                setSelectedUrl('');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'initials'
                  ? 'bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-cyan-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Inisial Nama</span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="p-5">
          {activeTab === 'preset' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PRESET_AVATARS.map((avatar) => {
                const isSelected = selectedUrl === avatar.url;
                return (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() => setSelectedUrl(avatar.url)}
                    aria-pressed={isSelected}
                    aria-label={avatar.label}
                    className={`relative group aspect-square rounded-2xl overflow-hidden bg-white border-2 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] ${
                      isSelected
                        ? 'border-[#1D4ED8] ring-4 ring-[#DBEAFE] dark:ring-[#1D4ED8]/30 shadow-md scale-[1.02]'
                        : 'border-slate-200 dark:border-slate-700 hover:border-[#3B82F6] hover:shadow-sm'
                    }`}
                  >
                    <img
                      src={avatar.url}
                      alt={avatar.label}
                      draggable={false}
                      className="w-full h-full object-contain bg-white p-1 transition-transform duration-200 group-hover:scale-105"
                    />
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shadow-md ring-2 ring-white">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full p-6 rounded-2xl border-2 border-dashed border-[#93C5FD] dark:border-slate-700 bg-[#EFF6FF]/60 dark:bg-slate-800/50 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 transition-colors flex flex-col items-center justify-center text-center gap-2.5 cursor-pointer"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8]/10 dark:bg-[#1D4ED8]/30 text-[#1D4ED8] dark:text-cyan-400 flex items-center justify-center">
                  <ImagePlus className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    Pilih Foto dari Perangkat
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                    Mendukung JPG, PNG, atau WebP tanpa batas ukuran file. Tersedia pengaturan zoom, geser posisi, dan kompresi otomatis sebelum disimpan.
                  </p>
                </div>
                <span className="sim-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1D4ED8] text-white text-xs font-bold shadow-xs">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah & Atur Posisi</span>
                </span>
              </button>

              {isCustomPhoto && (
                <div className="p-3 rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800/70 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-12 h-12 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-white">
                      <img
                        src={trimmedSelected}
                        alt={userName}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center ring-1 ring-white">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        Foto Unggahan Aktif
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Siap digunakan atau unggah foto baru untuk mengganti.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'initials' && (
            <button
              type="button"
              onClick={() => setSelectedUrl('')}
              className={`relative w-full p-5 rounded-2xl border-2 transition-all flex items-center gap-4 text-left cursor-pointer ${
                isInitials
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 dark:bg-[#1D4ED8]/15 ring-4 ring-[#DBEAFE] dark:ring-[#1D4ED8]/25'
                  : 'border-slate-200 dark:border-slate-700 hover:border-[#3B82F6]'
              }`}
            >
              <AvatarBadge
                src=""
                name={userName || 'Pengguna'}
                sizeClass="w-16 h-16"
                textClass="text-xl"
                roundedClass="rounded-2xl"
                ringClass="ring-2 ring-[#DBEAFE] dark:ring-slate-700"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  Gunakan Inisial Nama
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Menampilkan lencana inisial otomatis dari nama akun <strong className="text-slate-700 dark:text-slate-200">{userName || 'Pengguna'}</strong> tanpa gambar foto.
                </p>
              </div>
              {isInitials && (
                <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shadow-md shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </span>
              )}
            </button>
          )}
        </div>

        {/* Bottom Selected Avatar Preview + Footer Actions */}
        <div className="px-5 py-4 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0 flex items-center justify-center shadow-2xs">
              {matchedPreset ? (
                <img
                  src={matchedPreset.url}
                  alt={matchedPreset.label}
                  className="w-full h-full object-contain bg-white p-0.5"
                />
              ) : (
                <AvatarBadge
                  src={trimmedSelected}
                  name={userName || 'Pengguna'}
                  sizeClass="w-12 h-12"
                  textClass="text-sm"
                  roundedClass="rounded-2xl"
                  ringClass="ring-0"
                />
              )}
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Pratinjau Pilihan
              </span>
              <span className="block text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                {selectionLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSaving}
              className="sim-btn-primary inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#1D4ED8] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Gunakan Foto Ini</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
