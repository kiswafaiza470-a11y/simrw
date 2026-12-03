import React, { useState, useEffect } from 'react';
import {
  HeartHandshake,
  Plus,
  Baby,
  Users,
  HeartPulse,
  Apple,
  MessageCircle,
  FileSpreadsheet,
  Edit2,
  Trash2,
  X,
  Sparkles,
  CheckSquare,
  Square,
  MapPin,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { DasawismaRecord } from '../types';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';

export const DasawismaView: React.FC = () => {
  const {
    currentUser,
    isKetuaRT,
    dasawismaList,
    addDasawisma,
    updateDasawisma,
    deleteDasawisma,
    deleteManyDasawisma,
    canManageModule,
    sendWhatsAppMessage,
    broadcastWhatsApp,
  } = useRW();

  const lockedRt =
    isKetuaRT && currentUser?.rtNumber && currentUser.rtNumber !== 'Semua RT'
      ? currentUser.rtNumber
      : null;

  const [filterRT, setFilterRT] = useState('Semua');
  const [sortBy, setSortBy] = useState<'rt_asc' | 'jiwa_desc' | 'stunting_desc'>('rt_asc');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Pagination State (Max 3 data per halaman)
  const PAGE_SIZE = 3;
  const [currentPage, setCurrentPage] = useState(1);

  // Reset page when filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterRT, sortBy]);

  // Delete Confirmation Modal State
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    type: 'single' | 'batch';
    id?: string;
    name?: string;
    count?: number;
  }>({
    isOpen: false,
    type: 'single',
  });

  // List of RT 01 to RT 17 (scoped for Ketua RT)
  const allRTs = lockedRt
    ? [lockedRt]
    : Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<Omit<DasawismaRecord, 'id'>>({
    namaKelompok: '',
    rt: 'RT 01',
    ketuaDasawisma: '',
    noHpKetua: '',
    jumlahKK: 20,
    jumlahJiwa: 75,
    jumlahBalita: 6,
    balitaStuntingRisk: 0,
    jumlahLansia: 10,
    jumlahIbuHamil: 1,
    jumlahWUS: 18,
    pemilikanJambanSehat: 20,
    tempatSampahTerpilah: 18,
    pemanfaatanPekarangan: 'Kebun TOGA & Hidroponik Sayur',
    kegiatanAktif: ['Posyandu Balita', 'Bank Sampah'],
    bulanLaporan: 'September 2026',
    catatan: '',
  });

  const canEdit = canManageModule('dasawisma');

  // Aggregations
  const totalKK = dasawismaList.reduce((acc, c) => acc + c.jumlahKK, 0);
  const totalJiwa = dasawismaList.reduce((acc, c) => acc + c.jumlahJiwa, 0);
  const totalBalita = dasawismaList.reduce((acc, c) => acc + c.jumlahBalita, 0);
  const totalStunting = dasawismaList.reduce((acc, c) => acc + c.balitaStuntingRisk, 0);
  const totalLansia = dasawismaList.reduce((acc, c) => acc + c.jumlahLansia, 0);
  const totalBumil = dasawismaList.reduce((acc, c) => acc + c.jumlahIbuHamil, 0);

  const rtFilterOptions: DropdownOption[] = lockedRt
    ? [{ value: 'Semua', label: lockedRt }]
    : [
        { value: 'Semua', label: 'Semua Wilayah RT (01–17)' },
        ...allRTs.map((rt) => ({ value: rt, label: rt })),
      ];

  const sortOptions: DropdownOption[] = [
    { value: 'rt_asc', label: 'Wilayah RT (01–17)' },
    { value: 'jiwa_desc', label: 'Jumlah Jiwa Terbanyak' },
    { value: 'stunting_desc', label: 'Risiko Stunting Tertinggi' },
  ];

  const filteredList = dasawismaList
    .filter((d) => {
      const matchesRT = filterRT === 'Semua' || d.rt === filterRT;
      const matchesSearch =
        d.namaKelompok.toLowerCase().includes(searchTerm.toLowerCase()) ||
        d.ketuaDasawisma.toLowerCase().includes(searchTerm.toLowerCase()) ||
        d.pemanfaatanPekarangan.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesRT && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'jiwa_desc') return (b.jumlahJiwa || 0) - (a.jumlahJiwa || 0);
      if (sortBy === 'stunting_desc') return (b.balitaStuntingRisk || 0) - (a.balitaStuntingRisk || 0);
      return a.rt.localeCompare(b.rt) || a.namaKelompok.localeCompare(b.namaKelompok);
    });

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedList = filteredList.slice(
    (safeCurrentPage - 1) * PAGE_SIZE,
    safeCurrentPage * PAGE_SIZE
  );

  // Checkbox helpers
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredList.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredList.map((d) => d.id));
    }
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    setDeleteConfirm({
      isOpen: true,
      type: 'batch',
      count: selectedIds.length,
    });
  };

  const handleConfirmDelete = () => {
    if (deleteConfirm.type === 'single' && deleteConfirm.id) {
      deleteDasawisma(deleteConfirm.id);
    } else if (deleteConfirm.type === 'batch') {
      deleteManyDasawisma(selectedIds);
      setSelectedIds([]);
    }
    setDeleteConfirm({ isOpen: false, type: 'single' });
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({
      namaKelompok: '',
      rt: lockedRt || 'RT 01',
      ketuaDasawisma: '',
      noHpKetua: '',
      jumlahKK: 20,
      jumlahJiwa: 75,
      jumlahBalita: 5,
      balitaStuntingRisk: 0,
      jumlahLansia: 10,
      jumlahIbuHamil: 1,
      jumlahWUS: 18,
      pemilikanJambanSehat: 20,
      tempatSampahTerpilah: 18,
      pemanfaatanPekarangan: 'Tanaman Obat Keluarga (TOGA)',
      kegiatanAktif: ['Posyandu', 'UP2K'],
      bulanLaporan: 'September 2026',
      catatan: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (d: DasawismaRecord) => {
    setEditingId(d.id);
    setFormData({
      namaKelompok: d.namaKelompok || '',
      rt: d.rt || 'RT 01',
      ketuaDasawisma: d.ketuaDasawisma || '',
      noHpKetua: d.noHpKetua || '',
      jumlahKK: d.jumlahKK ?? 0,
      jumlahJiwa: d.jumlahJiwa ?? 0,
      jumlahBalita: d.jumlahBalita ?? 0,
      balitaStuntingRisk: d.balitaStuntingRisk ?? 0,
      jumlahLansia: d.jumlahLansia ?? 0,
      jumlahIbuHamil: d.jumlahIbuHamil ?? 0,
      jumlahWUS: d.jumlahWUS ?? 0,
      pemilikanJambanSehat: d.pemilikanJambanSehat ?? 0,
      tempatSampahTerpilah: d.tempatSampahTerpilah ?? 0,
      pemanfaatanPekarangan: d.pemanfaatanPekarangan || '',
      kegiatanAktif: d.kegiatanAktif || [],
      bulanLaporan: d.bulanLaporan || 'September 2026',
      catatan: d.catatan || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.namaKelompok.trim() || !formData.ketuaDasawisma.trim()) return;

    if (editingId) {
      updateDasawisma(editingId, formData);
    } else {
      addDasawisma(formData);
    }
    setIsModalOpen(false);
  };

  const handleBroadcastPKK = () => {
    const text = `🌸 *PENGUMUMAN TP-PKK & DASAWISMA RW 08*\n\nKepada seluruh Ibu-Ibu Ketua Dasawisma RT 01 s/d RT 17,\n\nMari kita tingkatkan pemantauan gizi anak balita dan kesehatan lansia. Rekapitulasi bulan ini:\n- Total Balita: ${totalBalita} Anak\n- Balita Pendampingan PMT: ${totalStunting} Anak\n- Total Lansia: ${totalLansia} Orang\n- Ibu Hamil Terdata: ${totalBumil} Orang\n\nJadwal Posyandu Teratai & Posbindu PTM akan diadakan Sabtu depan di Balai Warga. Mohon informasikan kepada seluruh warga dasawisma masing-masing.\n\n_Ketua TP-PKK & Dasawisma RW 08 Sukamaju_`;
    broadcastWhatsApp(text);
  };

  return (
    <div className="space-y-6 relative">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-[#1D4ED8] dark:text-sky-400 tracking-tight">
              Data Dasawisma & Tim Penggerak PKK (RT 01 - RT 17)
            </h2>
            <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6] animate-ping" />
          </div>
          <p className="text-xs sm:text-sm text-[#3B82F6] dark:text-slate-300 mt-0.5">
            Pendataan keluarga, pemantauan stunting balita, ibu hamil, lansia, dan ketahanan pangan pekarangan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleBroadcastPKK();
            }}
            className="bubble-interactive-btn inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-sky-300 text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 fill-current" />
            Broadcast Info Posyandu
          </button>

          {canEdit && (
            <button
              onClick={(e) => {
                spawnBubbleRipple(e);
                handleOpenAdd();
              }}
              className="sim-btn-primary bubble-interactive-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1c3857] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Kelompok Dasawisma
            </button>
          )}
        </div>
      </div>

      {/* Metric Cards with bubble-card & bubble-glass */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 relative z-10">
        <div className="bubble-card bubble-glass p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-4 -right-4 w-12 h-12 rounded-full bg-gradient-to-br from-[#3B82F6]/15 to-transparent blur-xs pointer-events-none" />
          <span className="text-[10px] font-bold text-[#1E40AF] dark:text-sky-400 uppercase">Total Balita</span>
          <div className="flex items-center gap-2">
            <Baby className="w-4 h-4 text-[#3B82F6] dark:text-sky-400" />
            <p className="text-xl font-black text-[#1D4ED8] dark:text-slate-100">{totalBalita}</p>
          </div>
          <p className="text-[10px] text-slate-600 dark:text-slate-400">Usia 0 - 59 Bulan</p>
        </div>

        <div className="bubble-card bubble-glass p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-4 -right-4 w-12 h-12 rounded-full bg-gradient-to-br from-rose-500/15 to-transparent blur-xs pointer-events-none" />
          <span className="text-[10px] font-bold text-[#1E40AF] dark:text-sky-400 uppercase">Risiko Stunting</span>
          <div className="flex items-center gap-2">
            <Apple className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            <p className="text-xl font-black text-rose-600 dark:text-rose-400">{totalStunting}</p>
          </div>
          <p className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">Didampingi PMT</p>
        </div>

        <div className="bubble-card bubble-glass p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-4 -right-4 w-12 h-12 rounded-full bg-gradient-to-br from-pink-500/15 to-transparent blur-xs pointer-events-none" />
          <span className="text-[10px] font-bold text-[#1E40AF] dark:text-sky-400 uppercase">Ibu Hamil</span>
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-pink-500 dark:text-pink-400" />
            <p className="text-xl font-black text-[#1D4ED8] dark:text-slate-100">{totalBumil}</p>
          </div>
          <p className="text-[10px] text-slate-600 dark:text-slate-400">Buku KIA Lengkap</p>
        </div>

        <div className="bubble-card bubble-glass p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-4 -right-4 w-12 h-12 rounded-full bg-gradient-to-br from-amber-500/15 to-transparent blur-xs pointer-events-none" />
          <span className="text-[10px] font-bold text-[#1E40AF] dark:text-sky-400 uppercase">Warga Lansia</span>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <p className="text-xl font-black text-[#1D4ED8] dark:text-slate-100">{totalLansia}</p>
          </div>
          <p className="text-[10px] text-slate-600 dark:text-slate-400">Posbindu Teratur</p>
        </div>

        <div className="bubble-card bubble-glass p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-4 -right-4 w-12 h-12 rounded-full bg-gradient-to-br from-emerald-500/15 to-transparent blur-xs pointer-events-none" />
          <span className="text-[10px] font-bold text-[#1E40AF] dark:text-sky-400 uppercase">Total KK Terdata</span>
          <p className="text-xl font-black text-emerald-700 dark:text-emerald-400">{totalKK} KK</p>
          <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">100% Jamban Sehat</p>
        </div>

        <div className="bubble-card bubble-glass p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-4 -right-4 w-12 h-12 rounded-full bg-gradient-to-br from-[#1D4ED8]/15 to-transparent blur-xs pointer-events-none" />
          <span className="text-[10px] font-bold text-[#1E40AF] dark:text-sky-400 uppercase">Total Jiwa</span>
          <p className="text-xl font-black text-[#1D4ED8] dark:text-sky-400">{totalJiwa} Jiwa</p>
          <p className="text-[10px] text-[#1D4ED8] dark:text-slate-300 font-bold">{dasawismaList.length} Kelompok</p>
        </div>
      </div>

      {/* Filter, Search Bar, and Batch Action with Glassmorphic Bubble styling */}
      <div className="bubble-glass-soft p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-800 shadow-2xs backdrop-blur-md relative z-20">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
            {canEdit && filteredList.length > 0 && (
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  handleSelectAll();
                }}
                className="bubble-interactive-btn flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-sky-300 text-xs font-bold transition-all shrink-0 cursor-pointer shadow-2xs"
                title={selectedIds.length === filteredList.length ? 'Batalkan Semua' : 'Pilih Semua'}
              >
                {selectedIds.length === filteredList.length && filteredList.length > 0 ? (
                  <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                ) : (
                  <Square className="w-4 h-4 text-[#3B82F6] dark:text-sky-400" />
                )}
                <span>{selectedIds.length === filteredList.length ? 'Batal Semua' : 'Pilih Semua'}</span>
              </button>
            )}

            <ModernSearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Cari kelompok dasawisma, ketua, atau pemanfaatan pekarangan..."
              className="w-full sm:flex-1 sm:min-w-[200px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
            <ModernSelectDropdown
              value={filterRT}
              onChange={setFilterRT}
              options={rtFilterOptions}
              icon={<MapPin className="w-3.5 h-3.5" />}
              ariaLabel="Filter Wilayah RT"
              className="sm:w-48"
            />
            <ModernSelectDropdown
              value={sortBy}
              onChange={(val) => setSortBy(val as any)}
              options={sortOptions}
              icon={<ArrowUpDown className="w-3.5 h-3.5" />}
              ariaLabel="Urutkan Dasawisma"
              className="sm:w-48"
            />
          </div>
        </div>

        <FilterResetBar
          activeCount={(searchTerm.trim() ? 1 : 0) + (filterRT !== 'Semua' ? 1 : 0)}
          totalCount={dasawismaList.length}
          filteredCount={filteredList.length}
          itemLabel="kelompok dasawisma"
          onReset={() => {
            setSearchTerm('');
            setFilterRT('Semua');
            setSortBy('rt_asc');
          }}
        />
      </div>

      {/* Multi-delete notification bar */}
      {selectedIds.length > 0 && canEdit && (
        <div className="bubble-glass p-3 px-4 rounded-2xl border border-rose-200/80 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/40 flex flex-wrap items-center justify-between gap-3 sm:gap-4 animate-in slide-in-from-top-2 relative z-10 backdrop-blur-md shadow-sm">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#1D4ED8] dark:bg-rose-600 text-white text-xs font-bold flex items-center justify-center shadow-xs">
              {selectedIds.length}
            </span>
            <span className="text-xs font-bold text-[#1D4ED8] dark:text-rose-200">Data dasawisma dipilih</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 rounded-lg border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              onClick={(e) => {
                spawnBubbleRipple(e);
                handleDeleteSelected();
              }}
              className="bubble-interactive-btn flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus Terpilih ({selectedIds.length})
            </button>
          </div>
        </div>
      )}

      {/* Grid of Dasawisma Cards with bubble-card and bubble-glass */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10">
        {paginatedList.map((item) => {
          const isSelected = selectedIds.includes(item.id);
          return (
            <div
              key={item.id}
              className={`bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border transition-all space-y-4 relative overflow-hidden backdrop-blur-md ${
                isSelected
                  ? 'border-[#1D4ED8] dark:border-sky-500 ring-2 ring-[#3B82F6]/40 shadow-md bg-white/95 dark:bg-slate-800/95'
                  : 'border-[#BFDBFE] dark:border-slate-700/60 hover:border-[#3B82F6]/50 dark:hover:border-sky-500/50 shadow-sm'
              }`}
            >
              <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-gradient-to-br from-[#3B82F6]/15 via-white/20 dark:via-sky-500/10 to-transparent blur-xs pointer-events-none" />

              <div className="flex items-start justify-between gap-3 relative z-10">
                <div className="flex items-start gap-2.5">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={(e) => {
                        spawnBubbleRipple(e);
                        handleToggleSelect(item.id);
                      }}
                      className="mt-1 text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 transition-colors cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#1D4ED8]/10 dark:bg-sky-900/40 text-[#1D4ED8] dark:text-sky-300 border border-[#1D4ED8]/20 dark:border-sky-700/50">
                      {item.rt} • {item.bulanLaporan}
                    </span>
                    <h3 className="font-extrabold text-base text-[#1D4ED8] dark:text-white mt-1">
                      {item.namaKelompok}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ketua: <strong className="text-slate-800 dark:text-slate-200 font-bold">{item.ketuaDasawisma}</strong> ({item.noHpKetua})
                    </p>
                  </div>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        spawnBubbleRipple(e);
                        handleOpenEdit(item);
                      }}
                      className="bubble-interactive-btn p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-sky-400 hover:bg-white/80 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      title="Edit Data"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        spawnBubbleRipple(e);
                        setDeleteConfirm({
                          isOpen: true,
                          type: 'single',
                          id: item.id,
                          name: item.namaKelompok,
                        });
                      }}
                      className="bubble-interactive-btn p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                      title="Hapus Satuan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center p-3 rounded-xl bg-[#EFF6FF] dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700">
                <div>
                  <p className="text-xs font-black text-[#1D4ED8] dark:text-sky-300">{item.jumlahKK}</p>
                  <p className="text-[10px] text-slate-600 dark:text-slate-400 font-medium">KK</p>
                </div>
                <div>
                  <p className="text-xs font-black text-[#1D4ED8] dark:text-sky-300">{item.jumlahJiwa}</p>
                  <p className="text-[10px] text-slate-600 dark:text-slate-400 font-medium">Jiwa</p>
                </div>
                <div>
                  <p className="text-xs font-black text-[#1D4ED8] dark:text-sky-300">{item.jumlahBalita}</p>
                  <p className="text-[10px] text-slate-600 dark:text-slate-400 font-medium">Balita</p>
                </div>
                <div>
                  <p className="text-xs font-black text-[#1D4ED8] dark:text-sky-300">{item.jumlahLansia}</p>
                  <p className="text-[10px] text-slate-600 dark:text-slate-400 font-medium">Lansia</p>
                </div>
              </div>

              {/* Pekarangan & Program */}
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-start gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#3B82F6] dark:text-sky-400 shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-slate-800 dark:text-slate-100">Pekarangan:</strong> {item.pemanfaatanPekarangan}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {item.kegiatanAktif.map((act, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md bg-[#EFF6FF] dark:bg-sky-900/30 text-[#1D4ED8] dark:text-sky-300 text-[10px] font-bold border border-[#DBEAFE] dark:border-sky-800/50"
                    >
                      {act}
                    </span>
                  ))}
                </div>

                {item.catatan && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 italic bg-[#EFF6FF] dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 p-2 rounded-lg">
                    {item.catatan}
                  </p>
                )}
              </div>

              {/* Direct Contact WhatsApp */}
              <div className="pt-2 border-t border-[#DBEAFE] dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-600 dark:text-slate-400">
                  Jamban: {item.pemilikanJambanSehat}/{item.jumlahKK} • Sampah: {item.tempatSampahTerpilah}/{item.jumlahKK}
                </span>
                <button
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    const text = `Halo Ibu ${item.ketuaDasawisma} (${item.namaKelompok}), koordinasi terkait Posyandu dan kegiatan Dasawisma PKK.`;
                    sendWhatsAppMessage(item.noHpKetua, text);
                  }}
                  className="group bubble-interactive-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 hover:bg-[#1D4ED8] dark:hover:bg-sky-600 text-[#1D4ED8] dark:text-sky-300 hover:text-white border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5 fill-current" />
                  WhatsApp Ketua
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination (Max 3 data per halaman) */}
      <Pagination
        currentPage={safeCurrentPage}
        totalPages={totalPages}
        totalItems={filteredList.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="kelompok dasawisma"
      />

      {/* Modal Add / Edit with Bubble Glass */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto no-print">
          <div className="bubble-glass w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 my-auto relative">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between relative z-10 sticky top-0">
              <h3 className="font-bold text-base flex items-center gap-2">
                <HeartHandshake className="w-5 h-5 text-cyan-300 shrink-0" />
                <span>{editingId ? 'Edit Data Dasawisma' : 'Tambah Kelompok Dasawisma'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Nama Kelompok</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Dasawisma Mawar 01"
                    value={formData.namaKelompok}
                    onChange={(e) => setFormData({ ...formData, namaKelompok: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>

                {/* COMPLETE RT 1 UNTIL RT 17 DROPDOWN */}
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                    Wilayah RT (Pilihan Lengkap RT 1 - RT 17)
                  </label>
                  <select
                    value={formData.rt}
                    disabled={Boolean(lockedRt)}
                    onChange={(e) => setFormData({ ...formData, rt: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {allRTs.map((rt) => (
                      <option key={rt} value={rt}>
                        {rt} (Rukun Tetangga {parseInt(rt.replace('RT ', ''))})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Nama Ketua Dasawisma</label>
                  <input
                    type="text"
                    required
                    placeholder="Nama ketua..."
                    value={formData.ketuaDasawisma}
                    onChange={(e) => setFormData({ ...formData, ketuaDasawisma: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">No. WhatsApp</label>
                  <input
                    type="text"
                    required
                    placeholder="08123456789"
                    value={formData.noHpKetua}
                    onChange={(e) => setFormData({ ...formData, noHpKetua: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Jumlah KK</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.jumlahKK}
                    onChange={(e) => setFormData({ ...formData, jumlahKK: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Total Jiwa</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.jumlahJiwa}
                    onChange={(e) => setFormData({ ...formData, jumlahJiwa: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Jumlah Balita</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.jumlahBalita}
                    onChange={(e) => setFormData({ ...formData, jumlahBalita: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Balita Risiko Stunting</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.balitaStuntingRisk}
                    onChange={(e) => setFormData({ ...formData, balitaStuntingRisk: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Jumlah Lansia</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.jumlahLansia}
                    onChange={(e) => setFormData({ ...formData, jumlahLansia: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Ibu Hamil</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.jumlahIbuHamil}
                    onChange={(e) => setFormData({ ...formData, jumlahIbuHamil: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Pemanfaatan Pekarangan Rumah</label>
                <input
                  type="text"
                  placeholder="Contoh: Tanaman Obat Keluarga (TOGA), Hidroponik, Budikdamber"
                  value={formData.pemanfaatanPekarangan}
                  onChange={(e) => setFormData({ ...formData, pemanfaatanPekarangan: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Catatan Tambahan & Gizi</label>
                <textarea
                  rows={2}
                  placeholder="Keterangan kondisi kesehatan dan posyandu..."
                  value={formData.catatan}
                  onChange={(e) => setFormData({ ...formData, catatan: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  onClick={(e) => spawnBubbleRipple(e)}
                  className="bubble-interactive-btn px-5 py-2 text-xs font-bold text-white bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1c3857] rounded-xl shadow-md shadow-[#1D4ED8]/25 cursor-pointer"
                >
                  Simpan Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={deleteConfirm.isOpen}
        title={deleteConfirm.type === 'batch' ? 'Hapus Massal Data Dasawisma' : 'Hapus Data Dasawisma'}
        itemName={deleteConfirm.name ? `Kelompok ${deleteConfirm.name}` : undefined}
        itemCount={deleteConfirm.count || 1}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteConfirm({ isOpen: false, type: 'single' })}
      />
    </div>
  );
};
