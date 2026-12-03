import React, { useState } from 'react';
import {
  MessageCircle,
  Send,
  Users,
  Sparkles,
  Copy,
  Check,
  Phone,
  Shield,
  Bug,
  HeartHandshake,
  Trash2,
  Package,
  Megaphone,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { Pagination } from '../components/Pagination';
import { ModernSelectDropdown } from '../components/FilterControls';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

export const WhatsAppCoordinationView: React.FC = () => {
  const {
    pengurusList,
    currentUser,
    sendWhatsAppMessage,
    broadcastWhatsApp,
    triggerPushNotification,
    showToast,
  } = useRW();

  const canBroadcastPortal = Boolean(
    currentUser && ['admin', 'ketua_rw', 'sekretaris', 'ketua_rt'].includes(currentUser.role)
  );

  const [selectedTarget, setSelectedTarget] = useState<'broadcast' | 'direct'>('broadcast');
  const [targetPhone, setTargetPhone] = useState('');
  const [message, setMessage] = useState(
    `🚨 *PERINGATAN DINI KESEHATAN RW 08*\n\nKepada seluruh Ketua RT 01 s/d RT 08 & Warga Sukamaju,\n\nMari kita laksanakan *Kerja Bakti Serentak PSN 3M Plus* pada Minggu pagi pukul 07.00 WIB untuk memberantas sarang jentik nyamuk Aedes aegypti di lingkungan kita.\n\n_Pengurus RW 08 Sukamaju_`
  );
  const [copied, setCopied] = useState(false);

  // Pagination for Directory (Max 3 per halaman)
  const PAGE_SIZE = 3;
  const [dirPage, setDirPage] = useState(1);
  const totalDirPages = Math.max(1, Math.ceil(pengurusList.length / PAGE_SIZE));
  const safeDirPage = Math.min(Math.max(1, dirPage), totalDirPages);
  const paginatedPengurus = pengurusList.slice((safeDirPage - 1) * PAGE_SIZE, safeDirPage * PAGE_SIZE);

  const presets = [
    {
      title: 'Kerja Bakti PSN 3M (Jumantik)',
      icon: Bug,
      category: 'Kesehatan',
      text: `🚨 *PERINGATAN DINI KESEHATAN RW 08*\n\nKepada seluruh Ketua RT 01 s/d RT 08 & Warga Sukamaju,\n\nMari kita laksanakan *Kerja Bakti Serentak PSN 3M Plus* pada Minggu pagi pukul 07.00 WIB untuk memberantas sarang jentik nyamuk Aedes aegypti di lingkungan kita.\n\n_Pengurus RW 08 Sukamaju_`,
    },
    {
      title: 'Peringatan Portal & Jam Malam',
      icon: Shield,
      category: 'Keamanan',
      text: `🛡️ *PEMBERITAHUAN JAM MALAM & PORTAL RW 08*\n\nKepada Bapak/Ibu Warga RW 08,\n\nDiingatkan kembali bahwa seluruh portal gang ditutup mulai pukul *23.00 WIB* demi keamanan bersama. Akses masuk hanya melalui Gerbang Utama.\n\nBagi yang memiliki tamu wajib lapor ke Pos Jaga Linmas.\nNomor Siaga: 0812-3456-7805.\n\n_Koordinator Keamanan & Linmas_`,
    },
    {
      title: 'Pelayanan Posyandu Balita & Lansia',
      icon: HeartHandshake,
      category: 'PKK & Dasawisma',
      text: `🌸 *JADWAL POSYANDU TERATAI RW 08*\n\nHari/Tanggal: Sabtu Pekan Ini\nWaktu: Pukul 08.30 - 11.30 WIB\nTempat: Balai Warga RW 08\n\nKegiatan: Penimbangan balita, PMT bergizi pencegahan stunting, serta cek tensi dan gula darah gratis untuk lansia.\n\n_Tim Penggerak PKK RW 08_`,
    },
    {
      title: 'Pengangkutan Sampah TPS Sentral',
      icon: Trash2,
      category: 'Kebersihan',
      text: `🧹 *INFORMASI PENGANGKUTAN SAMPAH BESAR*\n\nDiberitahukan kepada warga bahwa armada pengangkut sampah akan melayani rute pengambilan sampah daun/pohon pada Sabtu pagi. Harap sampah diletakkan rapi di depan rumah.\n\n_Seksi Kebersihan RW 08_`,
    },
    {
      title: 'Peminjaman Tenda & Kursi RW',
      icon: Package,
      category: 'Aset',
      text: `📦 *INFORMASI PEMINJAMAN INVENTARIS RW 08*\n\nWarga yang memerlukan tenda, kursi, atau sound system untuk acara hajatan/syukuran dapat mengajukan permohonan melalui portal SIM-RW atau menghubungi Sekretariat RW 08.\n\n_Seksi Aset & Pembangunan RW 08_`,
    },
  ];

  const handleSend = () => {
    if (!message.trim()) return;
    if (selectedTarget === 'direct' && targetPhone) {
      sendWhatsAppMessage(targetPhone, message);
    } else {
      broadcastWhatsApp(message);
    }
  };

  const handleBroadcastPortal = () => {
    const clean = message
      .replace(/\*/g, '')
      .replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, '$1$2')
      .trim();
    if (!clean) return;
    const firstLine = clean.split('\n').find((l) => l.trim().length > 0) || 'Pengumuman Pengurus RW 08';
    const judul = firstLine.slice(0, 70);
    triggerPushNotification({
      judul,
      pesan: clean.slice(0, 240),
      kategori: 'Umum',
      tingkat: 'info',
      linkTab: 'dashboard',
      targetRoles: ['*'],
    });
    showToast('Pengumuman live berhasil dikirim ke seluruh akun warga & pengurus!', 'success');
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6 relative">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-[#1D4ED8] dark:text-sky-400 tracking-tight flex items-center gap-2">
          <span>Pusat Koordinasi & Notifikasi WhatsApp Terpadu</span>
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#3B82F6] shadow-[0_0_8px_rgba(102,163,191,0.6)] animate-pulse" />
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          Kirim siaran pengumuman ke grup RT/RW atau koordinasi privat langsung ke ponsel aparatur
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Message Editor & Target (2 Cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bubble-card bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-sm space-y-4 relative group z-20">
            {/* Specular corner highlight */}
            <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none">
              <div className="absolute top-2 right-2 w-28 h-28 rounded-full bg-white/40 dark:bg-sky-500/10 blur-xl group-hover:scale-125 transition-transform" />
            </div>

            <div className="relative z-10">
              <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-2 uppercase tracking-wider">
                1. Mode Pengiriman Pesan
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    setSelectedTarget('broadcast');
                  }}
                  className={`bubble-interactive-btn flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
                    selectedTarget === 'broadcast'
                      ? 'sim-btn-primary border-[#1D4ED8] bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white shadow-md shadow-[#1D4ED8]/25'
                      : 'border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 text-[#1D4ED8] dark:text-sky-300'
                  }`}
                >
                  <Users className={`w-4 h-4 ${selectedTarget === 'broadcast' ? 'text-white' : 'text-[#1D4ED8] dark:text-sky-400'}`} />
                  Broadcast ke Grup WhatsApp
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    setSelectedTarget('direct');
                  }}
                  className={`bubble-interactive-btn flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
                    selectedTarget === 'direct'
                      ? 'sim-btn-primary border-[#1D4ED8] bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white shadow-md shadow-[#1D4ED8]/25'
                      : 'border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 text-[#1D4ED8] dark:text-sky-300'
                  }`}
                >
                  <Send className={`w-4 h-4 ${selectedTarget === 'direct' ? 'text-white' : 'text-[#1D4ED8] dark:text-sky-400'}`} />
                  Kirim ke Kontak Tertentu
                </button>
              </div>
            </div>

            {selectedTarget === 'direct' && (
              <div className="space-y-2 relative z-30">
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400">Pilih Kontak Aparatur atau Masukkan No. HP</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <ModernSelectDropdown
                    value={targetPhone}
                    onChange={setTargetPhone}
                    placeholder="-- Pilih Aparatur --"
                    icon={<Users className="w-3.5 h-3.5" />}
                    className="w-full sm:w-1/2"
                    options={[
                      { value: '', label: '-- Pilih Aparatur --' },
                      ...pengurusList.map((p) => ({
                        value: p.noHp,
                        label: `${p.jabatan}: ${p.nama}`,
                      })),
                    ]}
                  />
                  <input
                    type="text"
                    placeholder="Nomor WA (contoh: 08123456789)"
                    value={targetPhone}
                    onChange={(e) => setTargetPhone(e.target.value)}
                    className="w-full sm:flex-1 px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>
              </div>
            )}

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#1D4ED8] dark:text-sky-400 uppercase tracking-wider">
                  2. Isi Pesan WhatsApp
                </label>
                <button
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    handleCopy();
                  }}
                  className="bubble-interactive-btn text-xs text-[#1D4ED8] dark:text-sky-400 hover:text-[#1E3A8A] dark:hover:text-sky-300 flex items-center gap-1 font-semibold px-2 py-1 rounded-lg hover:bg-white/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Tersalin' : 'Salin Pesan'}
                </button>
              </div>
              <textarea
                rows={9}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full p-4 text-xs sm:text-sm font-mono rounded-2xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] leading-relaxed transition-colors"
                placeholder="Tulis pesan Anda..."
              />
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                Tip: Gunakan tanda bintang (*) untuk menebalkan teks, strip (_) untuk miring.
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 relative z-10">
              {canBroadcastPortal && (
                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    handleBroadcastPortal();
                  }}
                  disabled={!message.trim()}
                  className="sim-btn-primary bubble-interactive-btn w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#172554] disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
                >
                  <Megaphone className="w-4 h-4" />
                  Kirim Pengumuman Live ke Portal Warga
                </button>
              )}
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  handleSend();
                }}
                disabled={!message.trim()}
                className="bubble-interactive-btn w-full sm:w-auto flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-2xl bg-emerald-600 bg-gradient-to-r from-emerald-600 via-teal-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-emerald-700/25 transition-all cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 fill-white" />
                Lanjutkan ke WhatsApp Web / Aplikasi
              </button>
            </div>
          </div>
        </div>

        {/* Right: Template Shortcuts & Quick Contacts (1 Col) */}
        <div className="space-y-4">
          <div className="bubble-card bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-sm space-y-4 relative overflow-hidden group">
            {/* Specular corner highlight */}
            <div className="absolute top-2 right-2 w-20 h-20 rounded-full bg-white/40 dark:bg-sky-500/10 pointer-events-none blur-lg group-hover:scale-125 transition-transform" />

            <div className="flex items-center gap-2 relative z-10">
              <div className="w-7 h-7 rounded-full bg-[#DBEAFE] dark:bg-slate-800 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
              </div>
              <h3 className="font-bold text-sm text-[#1D4ED8] dark:text-sky-300">Template Pesan Cepat</h3>
            </div>

            <div className="space-y-2.5 relative z-10">
              {presets.map((p, i) => {
                const Icon = p.icon;
                return (
                  <button
                    key={i}
                    onClick={(e) => {
                      spawnBubbleRipple(e);
                      setMessage(p.text);
                    }}
                    className="bubble-interactive-btn w-full p-3 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 bg-white/85 dark:bg-slate-800/75 hover:bg-white dark:hover:bg-slate-800 text-left transition-all flex items-start gap-3 group shadow-2xs cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#DBEAFE]/70 dark:bg-slate-700/80 group-hover:bg-[#1D4ED8] text-[#1D4ED8] dark:text-sky-300 group-hover:text-white flex items-center justify-center shrink-0 mt-0.5 transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-bold text-[#3B82F6] dark:text-sky-400 uppercase">{p.category}</span>
                      <p className="text-xs font-bold text-[#1D4ED8] dark:text-slate-100 leading-snug">{p.title}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Directory */}
          <div className="bubble-card bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-sm space-y-3 relative overflow-hidden group">
            {/* Specular corner highlight */}
            <div className="absolute top-2 right-2 w-20 h-20 rounded-full bg-white/40 dark:bg-sky-500/10 pointer-events-none blur-lg group-hover:scale-125 transition-transform" />

            <div className="flex items-center justify-between relative z-10">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#1D4ED8] dark:text-sky-300">Kontak Cepat Aparatur</h4>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DBEAFE]/70 dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 border border-[#BFDBFE]/60 dark:border-slate-700">
                {pengurusList.length} Aparatur
              </span>
            </div>
            <div className="space-y-2 relative z-10">
              {paginatedPengurus.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-white/85 dark:bg-slate-800/75 border border-[#BFDBFE] dark:border-slate-700/50 shadow-2xs">
                  <div className="truncate pr-2">
                    <p className="font-bold text-[#1D4ED8] dark:text-slate-100 truncate">{p.nama.split(',')[0]}</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400 truncate">{p.jabatan}</p>
                  </div>
                  <button
                    onClick={(e) => {
                      spawnBubbleRipple(e);
                      sendWhatsAppMessage(p.noHp, `Halo ${p.nama}, koordinasi dari Pengurus RW 08.`);
                    }}
                    className="bubble-interactive-btn p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 shrink-0 transition-colors cursor-pointer"
                    title="Kirim Pesan"
                  >
                    <MessageCircle className="w-3.5 h-3.5 fill-emerald-600 dark:fill-emerald-400" />
                  </button>
                </div>
              ))}
            </div>

            {/* Pagination for Quick Directory (Max 3 per halaman) */}
            <Pagination
              currentPage={safeDirPage}
              totalPages={totalDirPages}
              totalItems={pengurusList.length}
              pageSize={PAGE_SIZE}
              onPageChange={setDirPage}
              itemLabel="aparatur"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
