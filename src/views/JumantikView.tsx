import React, { useState, useEffect } from 'react';
import {
  Bug,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  MapPin,
  MessageCircle,
  FileSpreadsheet,
  Trash2,
  Edit2,
  X,
  Droplets,
  HelpCircle,
  CheckSquare,
  Square,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { JumantikRecord } from '../types';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';

export const JumantikView: React.FC = () => {
  const {
    currentUser,
    isKetuaRT,
    jumantikList,
    addJumantik,
    updateJumantik,
    deleteJumantik,
    deleteManyJumantik,
    canManageModule,
    sendWhatsAppMessage,
    broadcastWhatsApp,
  } = useRW();

  const lockedRt =
    isKetuaRT && currentUser?.rtNumber && currentUser.rtNumber !== 'Semua RT'
      ? currentUser.rtNumber
      : null;

  const [filterRT, setFilterRT] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'rt_asc' | 'status'>('newest');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Pagination State (Max 3 data per halaman)
  const PAGE_SIZE = 3;
  const [currentPage, setCurrentPage] = useState(1);

  // Reset page when filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterRT, filterStatus, sortBy]);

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
  const [formData, setFormData] = useState({
    tanggal: new Date().toISOString().split('T')[0],
    rt: 'RT 03',
    petugasJumantik: 'Kader Jumantik RW 08',
    kepalaKeluarga: '',
    alamat: '',
    temuanJentik: false,
    lokasiJentik: [] as string[],
    tindakan: 'Pemeriksaan rutin tempat penampungan air dan 3M Plus.',
    catatan: '',
  });

  const canEdit = canManageModule('jumantik');

  // ABJ Calculations
  const totalDiperiksa = jumantikList.length;
  const rumahBebas = jumantikList.filter((j) => !j.temuanJentik).length;
  const rumahPositif = jumantikList.filter((j) => j.temuanJentik).length;
  const abjTotal = totalDiperiksa > 0 ? Number(((rumahBebas / totalDiperiksa) * 100).toFixed(1)) : 100;
  const isAbjSafe = abjTotal >= 95;

  const rtFilterOptions: DropdownOption[] = lockedRt
    ? [{ value: 'Semua', label: lockedRt }]
    : [
        { value: 'Semua', label: 'Semua Wilayah RT (01–17)' },
        ...allRTs.map((rt) => ({ value: rt, label: rt })),
      ];

  const statusFilterOptions: DropdownOption[] = [
    { value: 'Semua', label: 'Semua Status Hasil' },
    { value: 'Bebas Jentik', label: 'Bebas Jentik' },
    { value: 'Positif Jentik', label: 'Positif Jentik (Perlu PSN)' },
  ];

  const sortOptions: DropdownOption[] = [
    { value: 'newest', label: 'Pemeriksaan Terbaru' },
    { value: 'oldest', label: 'Pemeriksaan Terlama' },
    { value: 'rt_asc', label: 'Wilayah RT (01–17)' },
    { value: 'status', label: 'Prioritas Positif Jentik' },
  ];

  // Filtered List
  const filteredList = jumantikList
    .filter((j) => {
      const matchesRT = filterRT === 'Semua' || j.rt === filterRT;
      const matchesStatus =
        filterStatus === 'Semua' ||
        (filterStatus === 'Bebas Jentik' && !j.temuanJentik) ||
        (filterStatus === 'Positif Jentik' && j.temuanJentik);
      const matchesSearch =
        j.kepalaKeluarga.toLowerCase().includes(searchTerm.toLowerCase()) ||
        j.alamat.toLowerCase().includes(searchTerm.toLowerCase()) ||
        j.petugasJumantik.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesRT && matchesStatus && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'rt_asc') return a.rt.localeCompare(b.rt);
      if (sortBy === 'status') return Number(b.temuanJentik) - Number(a.temuanJentik);
      const tA = new Date(a.tanggal).getTime() || 0;
      const tB = new Date(b.tanggal).getTime() || 0;
      return sortBy === 'oldest' ? tA - tB : tB - tA;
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
      setSelectedIds(filteredList.map((j) => j.id));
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
      deleteJumantik(deleteConfirm.id);
    } else if (deleteConfirm.type === 'batch') {
      deleteManyJumantik(selectedIds);
      setSelectedIds([]);
    }
    setDeleteConfirm({ isOpen: false, type: 'single' });
  };

  const handleToggleLokasi = (loc: string) => {
    if (formData.lokasiJentik.includes(loc)) {
      setFormData({
        ...formData,
        lokasiJentik: formData.lokasiJentik.filter((l) => l !== loc),
      });
    } else {
      setFormData({
        ...formData,
        lokasiJentik: [...formData.lokasiJentik, loc],
      });
    }
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({
      tanggal: new Date().toISOString().split('T')[0],
      rt: lockedRt || 'RT 03',
      petugasJumantik: 'Kader Jumantik RW 08',
      kepalaKeluarga: '',
      alamat: '',
      temuanJentik: false,
      lokasiJentik: [],
      tindakan: 'Pemeriksaan rutin tempat penampungan air dan 3M Plus.',
      catatan: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: JumantikRecord) => {
    setEditingId(item.id);
    setFormData({
      tanggal: item.tanggal || new Date().toISOString().split('T')[0],
      rt: item.rt || 'RT 01',
      petugasJumantik: item.petugasJumantik || '',
      kepalaKeluarga: item.kepalaKeluarga || '',
      alamat: item.alamat || '',
      temuanJentik: Boolean(item.temuanJentik),
      lokasiJentik: item.lokasiJentik || [],
      tindakan: item.tindakan || '',
      catatan: item.catatan || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.kepalaKeluarga.trim() || !formData.alamat.trim()) return;

    if (editingId) {
      updateJumantik(editingId, {
        tanggal: formData.tanggal,
        rt: formData.rt,
        petugasJumantik: formData.petugasJumantik,
        kepalaKeluarga: formData.kepalaKeluarga,
        alamat: formData.alamat,
        temuanJentik: formData.temuanJentik,
        lokasiJentik: formData.temuanJentik ? formData.lokasiJentik : [],
        tindakan: formData.tindakan,
        statusRumah: formData.temuanJentik ? 'Positif Jentik' : 'Bebas Jentik',
        catatan: formData.catatan,
      });
    } else {
      addJumantik({
        tanggal: formData.tanggal,
        rt: formData.rt,
        petugasJumantik: formData.petugasJumantik,
        kepalaKeluarga: formData.kepalaKeluarga,
        alamat: formData.alamat,
        temuanJentik: formData.temuanJentik,
        lokasiJentik: formData.temuanJentik ? formData.lokasiJentik : [],
        tindakan: formData.tindakan,
        statusRumah: formData.temuanJentik ? 'Positif Jentik' : 'Bebas Jentik',
        catatan: formData.catatan || (formData.temuanJentik ? 'Perlu pemantauan ulang dalam 3 hari.' : 'Kondisi sanitasi terpelihara baik.'),
      });
    }

    setIsModalOpen(false);
  };

  const handleBroadcastJumantik = () => {
    const text = `📊 *LAPORAN REKAPITULASI JUMANTIK RW 08*\nTanggal: ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}\n\n*Statistik Pemantauan:*\n- Total Rumah Diperiksa: ${totalDiperiksa} Rumah\n- Rumah Bebas Jentik: ${rumahBebas}\n- Rumah Positif Jentik: ${rumahPositif}\n- *Angka Bebas Jentik (ABJ): ${abjTotal}%* (${isAbjSafe ? 'Target Aman Terpenuhi' : '⚠️ Di Bawah Standar WHO 95%'})\n\nDimohon warga terus menjaga kebersihan penampungan air dan melaksanakan 3M Plus demi mencegah DBD di lingkungan kita.\n\n_Koordinator Jumantik & Kesehatan RW 08_`;
    broadcastWhatsApp(text);
  };

  const potLokasi = [
    'Bak Mandi / WC',
    'Tatakan Pot Bunga',
    'Penampung Air Dispenser',
    'Talang Air / Saluran Luar',
    'Wadah Barang Bekas',
    'Tempat Minum Burung / Hewan',
    'Toren Air / Drum',
  ];

  return (
    <div className="space-y-6 relative">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-[#1D4ED8] dark:text-sky-400 tracking-tight">
              Pemantauan Jentik Nyamuk (Jumantik) & Sanitasi Lingkungan
            </h2>
            <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6] animate-ping" />
          </div>
          <p className="text-xs sm:text-sm text-[#3B82F6] dark:text-slate-300 mt-0.5">
            Perhitungan Angka Bebas Jentik (ABJ) standar Kemenkes RI & deteksi dini sarang Aedes aegypti
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleBroadcastJumantik();
            }}
            className="bubble-interactive-btn inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-sky-300 text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 fill-current" />
            Share Rekap WhatsApp
          </button>

          {canEdit && (
            <button
              onClick={(e) => {
                spawnBubbleRipple(e);
                handleOpenAdd();
              }}
              className="bubble-interactive-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1c3857] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Catat Pemeriksaan Rumah
            </button>
          )}
        </div>
      </div>

      {/* ABJ Overview Cards with bubble-card and bubble-glass */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 relative z-10">
        <div className={`bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border relative overflow-hidden backdrop-blur-md space-y-2 ${
          isAbjSafe ? 'border-emerald-200/80 dark:border-emerald-700/50' : 'border-rose-200/80 dark:border-rose-700/50'
        }`}>
          <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-gradient-to-br from-[#3B82F6]/15 to-transparent blur-xs pointer-events-none" />
          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs font-bold text-[#3B82F6] dark:text-sky-400">ABJ Rata-Rata RW</span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              isAbjSafe
                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60'
                : 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700/60'
            }`}>
              {isAbjSafe ? 'MEMENUHI TARGET' : 'WASPADA DBD'}
            </span>
          </div>
          <div className="flex items-baseline gap-2 relative z-10">
            <span className={`text-3xl font-black ${isAbjSafe ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {abjTotal}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Standar: ≥ 95%</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-tight relative z-10">
            {isAbjSafe
              ? 'Lingkungan RW dalam status aman dari potensi penularan demam berdarah.'
              : 'Perhatian khusus: Terdapat titik jentik aktif yang harus segera ditindaklanjuti.'}
          </p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-6 -right-6 w-16 h-16 rounded-full bg-gradient-to-br from-[#1D4ED8]/10 to-transparent blur-xs pointer-events-none" />
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Rumah Diperiksa</p>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-sky-400">{totalDiperiksa} Rumah</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Tersebar di RT 01 s/d RT 17</p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-6 -right-6 w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500/10 to-transparent blur-xs pointer-events-none" />
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Rumah Bebas Jentik</p>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400">{rumahBebas} Rumah</p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">{abjTotal}% dari total sampel</p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-6 -right-6 w-16 h-16 rounded-full bg-gradient-to-br from-rose-500/10 to-transparent blur-xs pointer-events-none" />
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Positif Jentik</p>
            <AlertTriangle className={`w-4 h-4 ${rumahPositif > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`} />
          </div>
          <p className={`text-2xl font-black ${rumahPositif > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[#1D4ED8] dark:text-sky-400'}`}>
            {rumahPositif} Rumah
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {rumahPositif > 0 ? 'Segera abatisasi & PSN 3M' : 'Nihil sarang jentik'}
          </p>
        </div>
      </div>

      {/* Filter and Search Bar with Select All */}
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
              placeholder="Cari kepala keluarga, alamat, atau kader pemeriksa..."
              className="w-full sm:flex-1 sm:min-w-[200px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 shrink-0">
            <ModernSelectDropdown
              value={filterRT}
              onChange={setFilterRT}
              options={rtFilterOptions}
              icon={<MapPin className="w-3.5 h-3.5" />}
              ariaLabel="Filter Wilayah RT"
              className="sm:w-44"
            />
            <ModernSelectDropdown
              value={filterStatus}
              onChange={setFilterStatus}
              options={statusFilterOptions}
              icon={<Filter className="w-3.5 h-3.5" />}
              ariaLabel="Filter Status Hasil"
              className="sm:w-44"
            />
            <ModernSelectDropdown
              value={sortBy}
              onChange={(val) => setSortBy(val as any)}
              options={sortOptions}
              icon={<ArrowUpDown className="w-3.5 h-3.5" />}
              ariaLabel="Urutkan Jumantik"
              className="sm:w-44"
            />
          </div>
        </div>

        <FilterResetBar
          activeCount={(searchTerm.trim() ? 1 : 0) + (filterRT !== 'Semua' ? 1 : 0) + (filterStatus !== 'Semua' ? 1 : 0)}
          totalCount={jumantikList.length}
          filteredCount={filteredList.length}
          itemLabel="pemeriksaan rumah"
          onReset={() => {
            setSearchTerm('');
            setFilterRT('Semua');
            setFilterStatus('Semua');
            setSortBy('newest');
          }}
        />
      </div>

      {/* Multi-delete notification bar */}
      {selectedIds.length > 0 && canEdit && (
        <div className="bubble-glass p-3 px-4 rounded-2xl border border-rose-200/80 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/40 flex flex-wrap items-center justify-between gap-3 sm:gap-4 animate-in slide-in-from-top-2 relative z-10 backdrop-blur-md shadow-sm">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center shadow-xs">
              {selectedIds.length}
            </span>
            <span className="text-xs font-bold text-[#1D4ED8] dark:text-rose-200">Data pemeriksaan jentik dipilih</span>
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

      {/* Table of Records with Bubble Glass */}
      <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden relative z-10 backdrop-blur-md">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse">
            <thead>
              <tr className="bg-[#EFF6FF] dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-700 text-[11px] font-bold text-[#3B82F6] dark:text-sky-300 uppercase tracking-wider">
                {canEdit && (
                  <th className="py-3 px-3 w-10 text-center">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 transition-colors"
                    >
                      {filteredList.length > 0 && selectedIds.length === filteredList.length ? (
                        <CheckSquare className="w-4 h-4 text-[#3B82F6] dark:text-sky-400" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                )}
                <th className="py-3 px-4">Tanggal & RT</th>
                <th className="py-3 px-4">Kepala Keluarga & Alamat</th>
                <th className="py-3 px-4">Status Hasil</th>
                <th className="py-3 px-4">Titik Jentik Ditemukan</th>
                <th className="py-3 px-4">Tindakan & Catatan</th>
                <th className="py-3 px-4">Kader Jumantik</th>
                {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="text-center py-10 text-[#3B82F6] dark:text-slate-400">
                    Tidak ada data pemeriksaan jumantik yang cocok.
                  </td>
                </tr>
              ) : (
                paginatedList.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-[#EFF6FF] dark:hover:bg-slate-800/60 transition-colors ${
                        isSelected ? 'bg-[#EFF6FF] dark:bg-slate-800/70' : ''
                      }`}
                    >
                      {canEdit && (
                        <td className="py-3.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleSelect(item.id)}
                            className="text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] dark:hover:text-sky-300"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-[#3B82F6] dark:text-sky-400" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      )}

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-bold text-[#1D4ED8] dark:text-slate-100">{item.rt}</p>
                        <p className="text-[11px] text-[#3B82F6] dark:text-slate-400">{item.tanggal}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#1D4ED8] dark:text-slate-100">{item.kepalaKeluarga}</p>
                        <p className="text-[11px] text-[#3B82F6] dark:text-slate-400 leading-tight">{item.alamat}</p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            item.temuanJentik
                              ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-700/60'
                              : 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/60'
                          }`}
                        >
                          {item.temuanJentik ? (
                            <>
                              <AlertTriangle className="w-3 h-3" />
                              Positif Jentik
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              Bebas Jentik
                            </>
                          )}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {item.lokasiJentik && item.lokasiJentik.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.lokasiJentik.map((loc, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 text-[10px] font-bold border border-[#DBEAFE] dark:border-slate-700"
                              >
                                {loc}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 italic">Tidak ditemukan jentik</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-semibold text-[#1D4ED8] dark:text-slate-200 text-[11px]">{item.tindakan}</p>
                        <p className="text-[10px] text-[#3B82F6] dark:text-slate-400 mt-0.5 line-clamp-1">{item.catatan}</p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-[#3B82F6] dark:text-slate-300 text-[11px]">
                        {item.petugasJumantik}
                      </td>

                      {canEdit && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleOpenEdit(item)}
                              className="p-1.5 rounded-lg text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Edit Pemeriksaan"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setDeleteConfirm({
                                  isOpen: true,
                                  type: 'single',
                                  id: item.id,
                                  name: item.kepalaKeluarga,
                                })
                              }
                              className="p-1.5 rounded-lg text-rose-500 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                              title="Hapus Satuan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination (Max 3 data per halaman) */}
      <Pagination
        currentPage={safeCurrentPage}
        totalPages={totalPages}
        totalItems={filteredList.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="pemeriksaan"
      />

      {/* Modal Input / Edit Pemeriksaan with Bubble Glass */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto no-print">
          <div className="bubble-glass w-full max-w-lg rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 overflow-hidden my-auto relative max-h-[92dvh] overflow-y-auto">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between relative z-10">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Bug className="w-5 h-5 text-cyan-300 shrink-0" />
                <span>{editingId ? 'Edit Data Pemeriksaan Jentik Rumah' : 'Input Data Pemeriksaan Jentik Rumah'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 relative z-10">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Tanggal Cek</label>
                  <input
                    type="date"
                    required
                    value={formData.tanggal}
                    onChange={(e) => setFormData({ ...formData, tanggal: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Wilayah RT</label>
                  <select
                    value={formData.rt}
                    disabled={Boolean(lockedRt)}
                    onChange={(e) => setFormData({ ...formData, rt: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {allRTs.map((rt) => (
                      <option key={rt} value={rt}>{rt}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Nama Kepala Keluarga (KK)</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Bpk. Suryono Pratama"
                  value={formData.kepalaKeluarga}
                  onChange={(e) => setFormData({ ...formData, kepalaKeluarga: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Alamat Lengkap</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Jl. Anggrek No. 09, RT 03"
                  value={formData.alamat}
                  onChange={(e) => setFormData({ ...formData, alamat: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Nama Kader Pemeriksa</label>
                <input
                  type="text"
                  required
                  placeholder="Nama kader Jumantik..."
                  value={formData.petugasJumantik}
                  onChange={(e) => setFormData({ ...formData, petugasJumantik: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              {/* Temuan Jentik Switch */}
              <div className="p-3.5 rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-[#3B82F6]/10 dark:bg-slate-800/80 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#1D4ED8] dark:text-sky-400">Apakah Ditemukan Jentik Nyamuk?</p>
                    <p className="text-[11px] text-[#3B82F6] dark:text-slate-300">Pilih 'Ya' jika ada jentik aedes aegypti</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, temuanJentik: false })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        !formData.temuanJentik
                          ? 'bg-[#1D4ED8] text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-[#DBEAFE] dark:border-slate-600'
                      }`}
                    >
                      Bebas Jentik
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, temuanJentik: true })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        formData.temuanJentik
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-[#DBEAFE] dark:border-slate-600'
                      }`}
                    >
                      Positif Jentik
                    </button>
                  </div>
                </div>

                {/* If Positif, select location */}
                {formData.temuanJentik && (
                  <div className="pt-2 border-t border-[#DBEAFE]/60 dark:border-slate-700 space-y-2">
                    <p className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400">Titik Sarang Jentik yang Ditemukan:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {potLokasi.map((loc) => (
                        <label
                          key={loc}
                          className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 text-xs text-[#1D4ED8] dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700"
                        >
                          <input
                            type="checkbox"
                            checked={formData.lokasiJentik.includes(loc)}
                            onChange={() => handleToggleLokasi(loc)}
                            className="rounded text-[#1D4ED8] focus:ring-[#3B82F6]"
                          />
                          <span className="truncate">{loc}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Tindakan yang Dilakukan</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Pengurasan bak mandi, tabur abate, penyuluhan 3M"
                  value={formData.tindakan}
                  onChange={(e) => setFormData({ ...formData, tindakan: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Catatan Tambahan</label>
                <textarea
                  rows={2}
                  placeholder="Catatan kondisi lingkungan..."
                  value={formData.catatan}
                  onChange={(e) => setFormData({ ...formData, catatan: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  onClick={(e) => spawnBubbleRipple(e)}
                  className="bubble-interactive-btn px-5 py-2 text-xs font-bold text-white bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1c3857] rounded-xl shadow-md shadow-[#1D4ED8]/25 cursor-pointer"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Laporan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={deleteConfirm.isOpen}
        title={deleteConfirm.type === 'batch' ? 'Hapus Massal Data Pemeriksaan Jumantik' : 'Hapus Data Pemeriksaan'}
        itemName={deleteConfirm.name ? `Pemeriksaan ${deleteConfirm.name}` : undefined}
        itemCount={deleteConfirm.count || 1}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteConfirm({ isOpen: false, type: 'single' })}
      />
    </div>
  );
};
