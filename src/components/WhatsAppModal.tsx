import React, { useState, useEffect } from 'react';
import { X, MessageCircle, Send, Users, Sparkles, Copy, Check } from 'lucide-react';
import { useRW } from '../context/RWContext';
import { ModernSelectDropdown } from './FilterControls';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

interface WhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPhone?: string;
  initialMessage?: string;
}

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  isOpen,
  onClose,
  initialPhone = '',
  initialMessage = '',
}) => {
  const { allUsers, pengurusList, sendWhatsAppMessage, broadcastWhatsApp } = useRW();

  const [selectedTarget, setSelectedTarget] = useState<'broadcast' | 'direct'>(initialPhone ? 'direct' : 'broadcast');
  const [phoneNumber, setPhoneNumber] = useState(initialPhone || '');
  const [message, setMessage] = useState(initialMessage || '');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedTarget(initialPhone ? 'direct' : 'broadcast');
      setPhoneNumber(initialPhone || '');
      setMessage(initialMessage || '');
    }
  }, [isOpen, initialPhone, initialMessage]);

  // Template options
  const templates = [
    {
      id: 'jumantik_alert',
      title: '🚨 Peringatan ABJ Jumantik & PSN 3M',
      text: `🚨 *PERINGATAN DINI KESEHATAN RW 08*\n\nKepada Warga RW 08 yang terhormat,\n\nBerdasarkan pemantauan Jumantik pekan ini, masih ditemukan beberapa titik jentik nyamuk Aedes aegypti di lingkungan kita. Mari laksanakan *Gerakan 3M Plus Serentak*:\n1. Menguras bak penampungan air & dispenser\n2. Menutup rapat wadah toren / drum air\n3. Memanfaatkan kembali wadah yang berpotensi menampung air hujan\n\nJadwal kerja bakti PSN: Minggu Pagi, Pukul 07.00 WIB.\n\n_Salam Sehat, Tim Jumantik & Pengurus RW 08 Sukamaju_`,
    },
    {
      id: 'ronda_schedule',
      title: '🛡️ Jadwal Siskamling & Keamanan',
      text: `🛡️ *JADWAL RONDA & KEAMANAN RW 08*\n\nKepada Yth. Bapak-Bapak Warga & Regu Linmas,\n\nDisampaikan jadwal piket jaga Pos Ronda malam ini:\n⏰ Shift: 22.00 - 05.00 WIB\n📍 Titik Kumpul: Pos Pantau Utama\n\nMohon portal gang dipastikan tertutup tepat pukul 23.00 WIB demi keamanan lingkungan bersama.\nNomor Darurat Posko: 0812-3456-7805.\n\n_Koordinator Keamanan & Linmas RW 08_`,
    },
    {
      id: 'posyandu_pkk',
      title: '🌸 Undangan Posyandu & Dasawisma PKK',
      text: `🌸 *UNDANGAN POSYANDU TERATAI RW 08*\n\nKepada Ibu-Ibu warga RW 08 yang memiliki Balita & Lansia,\n\nHadirilah pelayanan Posyandu Balita & Posbindu Lansia bulan ini:\n🗓️ Hari/Tanggal: Sabtu pertama bulan ini\n⏰ Pukul: 08.30 - 11.30 WIB\n📍 Tempat: Balai Warga RW 08\n\nKegiatan meliputi:\n- Penimbangan & pengukuran tinggi badan balita (pencegahan stunting)\n- Pemberian Makanan Tambahan (PMT) bergizi\n- Cek tensi dan gula darah gratis untuk lansia\n\n_Tim Penggerak PKK & Dasawisma RW 08_`,
    },
    {
      id: 'sampah_tps',
      title: '🧹 Pengumuman Armada Sampah & TPS',
      text: `🧹 *INFORMASI PENGANGKUTAN SAMPAH RW 08*\n\nDiberitahukan kepada seluruh warga RW 08:\n\nArmada Motor Roda Tiga akan melakukan pengangkutan sampah warga sesuai rute:\n- RT 01 s/d RT 04: Pagi pukul 08.00 WIB\n- RT 05 s/d RT 08: Siang pukul 13.00 WIB\n\nDimohon warga telah menempatkan sampah terbungkus rapi di depan pagar masing-masing dan telah memisahkan sampah anorganik (plastik/kardus) untuk disetor ke Bank Sampah.\n\n_Seksi Lingkungan & Kebersihan RW 08_`,
    },
    {
      id: 'aset_pinjam',
      title: '📦 Konfirmasi Peminjaman Aset RW',
      text: `📦 *KONFIRMASI PEMINJAMAN INVENTARIS RW 08*\n\nPermohonan peminjaman inventaris RW berupa (Tenda / Kursi / Sound System) telah *DISETUJUI* oleh Sekretariat RW 08.\n\nHarap menjaga kondisi barang dengan baik dan mengembalikan tepat waktu sesuai jadwal peminjaman.\n\n_Sekretariat Pengurus RW 08 Sukamaju_`,
    },
  ];

  if (!isOpen) return null;

  const handleApplyTemplate = (tplText: string) => {
    setMessage(tplText);
  };

  const handleSend = () => {
    if (!message.trim()) return;

    if (selectedTarget === 'direct' && phoneNumber) {
      sendWhatsAppMessage(phoneNumber, message);
    } else {
      broadcastWhatsApp(message);
    }
    onClose();
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto no-print animate-in fade-in">
      <div className="bubble-glass relative w-full max-w-2xl rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-800 overflow-hidden my-auto backdrop-blur-xl animate-in zoom-in-95">
        {/* Modal Header */}
        <div className="relative px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#4A7C59] to-[#3B82F6] text-white flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-white/20 backdrop-blur-xs border border-white/30 flex items-center justify-center shadow-xs shrink-0">
              <MessageCircle className="w-5 h-5 fill-white text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                <span className="truncate">Pusat Notifikasi & Koordinasi WhatsApp</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
              </h3>
              <p className="text-xs text-white/90 truncate">Kirim pemberitahuan cepat ke grup warga atau nomor pengurus</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Target Audience Switch */}
          <div>
            <label className="block text-xs font-bold text-[#1D4ED8] dark:text-cyan-400 mb-2 uppercase tracking-wider">
              Tujuan Pengiriman
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  setSelectedTarget('broadcast');
                }}
                className={`flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer bubble-interactive-btn ${
                  selectedTarget === 'broadcast'
                    ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-cyan-300 ring-2 ring-[#1D4ED8]/30 shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Users className="w-4 h-4 text-[#1D4ED8] dark:text-cyan-400" />
                Broadcast ke Grup RW / RT
              </button>

              <button
                type="button"
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  setSelectedTarget('direct');
                }}
                className={`flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer bubble-interactive-btn ${
                  selectedTarget === 'direct'
                    ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-cyan-300 ring-2 ring-[#1D4ED8]/30 shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Send className="w-4 h-4 text-[#1D4ED8] dark:text-cyan-400" />
                Kirim ke Kontak / Nomor Tertentu
              </button>
            </div>
          </div>

          {/* Quick Contact Picker if Direct */}
          {selectedTarget === 'direct' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#1D4ED8] dark:text-sky-400">
                Pilih Kontak Pengurus atau Masukkan Nomor WhatsApp
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <ModernSelectDropdown
                  value={phoneNumber}
                  onChange={(val) => {
                    if (val) setPhoneNumber(val);
                  }}
                  placeholder="-- Pilih Kontak Pengurus --"
                  className="w-full sm:w-1/2"
                  ariaLabel="Pilih Kontak Pengurus"
                  options={[
                    { value: '', label: '-- Pilih Kontak Pengurus --' },
                    ...pengurusList.map((p) => ({
                      value: p.noHp,
                      label: `${p.jabatan} - ${p.nama}`,
                      hint: p.noHp,
                    })),
                  ]}
                />

                <input
                  type="text"
                  placeholder="Nomor WhatsApp (misal: 08123456789)"
                  value={phoneNumber ?? ''}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full sm:flex-1 px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
                />
              </div>
            </div>
          )}

          {/* Preset Templates */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
              <label className="text-xs font-bold text-[#1D4ED8] dark:text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#3B82F6] dark:text-sky-400" />
                Template Cepat
              </label>
              <span className="text-[11px] text-[#3B82F6] dark:text-sky-400">Klik untuk menggunakan template</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    handleApplyTemplate(tpl.text);
                  }}
                  className="px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 hover:border-[#3B82F6] hover:bg-[#3B82F6]/10 text-slate-700 dark:text-slate-300 text-xs font-medium whitespace-nowrap transition-all cursor-pointer bubble-interactive-btn shadow-2xs"
                >
                  {tpl.title}
                </button>
              ))}
            </div>
          </div>

          {/* Message Area */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#1D4ED8] dark:text-cyan-400">Isi Pesan WhatsApp</label>
              <button
                type="button"
                onClick={handleCopy}
                className="text-xs text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Tersalin' : 'Salin Teks'}
              </button>
            </div>
            <textarea
              rows={7}
              value={message ?? ''}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tulis pesan pengumuman atau koordinasi di sini..."
              className="w-full p-3.5 text-xs sm:text-sm font-mono rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] leading-relaxed shadow-inner"
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="relative px-4 sm:px-6 py-4 bg-slate-50/70 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 backdrop-blur-xs">
          <button
            type="button"
            onClick={(e) => {
              spawnBubbleRipple(e);
              onClose();
            }}
            className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer bubble-interactive-btn"
          >
            Batal
          </button>

          <button
            type="button"
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleSend();
            }}
            disabled={!message.trim()}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#128C7E] bg-gradient-to-r from-[#25D366] to-[#128C7E] hover:from-[#1ebd5b] hover:to-[#0f7267] disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-emerald-500/20 transition-all cursor-pointer bubble-interactive-btn"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            Buka di WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
};
