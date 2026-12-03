import React, { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  CheckCircle2,
  Clock,
  Calendar,
  AlertCircle,
  MessageCircle,
  FileCheck,
  Check,
  XCircle,
  Edit2,
  Trash2,
  X,
  Share2,
  CheckSquare,
  Square,
  Tag,
  ArrowUpDown,
  Filter,
  RotateCcw,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { AsetRW, PeminjamanAset } from '../types';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';
import { SearchEmptyState } from '../components/SearchEmptyState';

export const AsetView: React.FC = () => {
  const {
    currentUser,
    isKetuaRT,
    asetList,
    peminjamanList,
    addAset,
    updateAset,
    deleteAset,
    deleteManyAset,
    ajukanPeminjaman,
    updateStatusPeminjaman,
    deletePeminjaman,
    deleteManyPeminjaman,
    canManageModule,
    canApproveLoans,
    sendWhatsAppMessage,
  } = useRW();

  const [activeSubTab, setActiveSubTab] = useState<'katalog' | 'peminjaman'>('katalog');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterKategori, setFilterKategori] = useState('Semua');
  const [sortAset, setSortAset] = useState<'name_asc' | 'tersedia_desc' | 'total_desc'>('name_asc');

  const [pinjamSearch, setPinjamSearch] = useState('');
  const [pinjamStatusFilter, setPinjamStatusFilter] = useState('Semua');
  const [pinjamSort, setPinjamSort] = useState<'newest' | 'oldest' | 'name_asc'>('newest');

  // Pagination States (Max 3 per halaman)
  const PAGE_SIZE = 3;
  const [currentPageAset, setCurrentPageAset] = useState(1);
  const [currentPagePinjam, setCurrentPagePinjam] = useState(1);

  // Reset aset page when search or category filter changes
  useEffect(() => {
    setCurrentPageAset(1);
  }, [searchTerm, filterKategori, sortAset]);

  useEffect(() => {
    setCurrentPagePinjam(1);
  }, [pinjamSearch, pinjamStatusFilter, pinjamSort]);

  // Multi-delete states
  const [selectedAsetIds, setSelectedAsetIds] = useState<string[]>([]);
  const [selectedPinjamIds, setSelectedPinjamIds] = useState<string[]>([]);

  // Delete Confirmation Modal State
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    type: 'aset' | 'pinjam';
    mode: 'single' | 'batch';
    id?: string;
    name?: string;
    count?: number;
  }>({
    isOpen: false,
    type: 'aset',
    mode: 'single',
  });

  // Modals
  const [isAsetModalOpen, setIsAsetModalOpen] = useState(false);
  const [editingAsetId, setEditingId] = useState<string | null>(null);

  const [isPinjamModalOpen, setIsPinjamModalOpen] = useState(false);
  const [selectedAsetForPinjam, setSelectedAsetForPinjam] = useState<AsetRW | null>(null);

  const [isEditPinjamModalOpen, setIsEditPinjamModalOpen] = useState(false);
  const [editingPinjam, setEditingPinjam] = useState<PeminjamanAset | null>(null);

  const lockedRt =
    isKetuaRT && currentUser?.rtNumber && currentUser.rtNumber !== 'Semua RT'
      ? currentUser.rtNumber
      : null;

  // RT 01 s/d RT 17 (scoped for Ketua RT)
  const allRTs = lockedRt
    ? [lockedRt]
    : Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`);

  // Form State Aset Baru / Edit
  const [asetForm, setAsetForm] = useState<Omit<AsetRW, 'id' | 'kodeAset'>>({
    namaBarang: '',
    kategori: 'Tenda & Terpal',
    jumlahTotal: 5,
    jumlahTersedia: 5,
    kondisi: 'Baik',
    lokasiSimpan: 'Gudang Balai Warga',
    penanggungJawab: 'Drs. Hendro Wibowo',
    deskripsi: '',
  });

  // Form State Pengajuan Pinjam
  const [pinjamForm, setPinjamForm] = useState({
    asetId: '',
    namaAset: '',
    namaPeminjam: currentUser?.name || 'Warga',
    rtPeminjam: currentUser?.rtNumber === 'Semua RT' ? 'RT 01' : (currentUser?.rtNumber || 'RT 01'),
    noHpPeminjam: currentUser?.phone || '',
    tanggalPinjam: new Date().toISOString().split('T')[0],
    tanggalKembali: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    jumlahPinjam: 1,
    keperluanKegiatan: 'Acara Warga / Pengajian / Syukuran',
  });

  const canEditAset = canManageModule('aset');
  const canApprove = canApproveLoans();

  const totalAset = asetList.reduce((acc, c) => acc + c.jumlahTotal, 0);
  const totalTersedia = asetList.reduce((acc, c) => acc + c.jumlahTersedia, 0);
  const totalDipinjam = totalAset - totalTersedia;
  const pendingRequests = peminjamanList.filter((p) => p.statusPeminjaman === 'Menunggu Persetujuan');

  const kategoriAsetOptions: DropdownOption[] = [
    { value: 'Semua', label: 'Semua Kategori' },
    { value: 'Tenda & Terpal', label: 'Tenda & Terpal' },
    { value: 'Kursi & Meja', label: 'Kursi & Meja' },
    { value: 'Sound System', label: 'Sound System' },
    { value: 'Alat Kebersihan', label: 'Alat Kebersihan' },
    { value: 'Alat Keamanan & Ronda', label: 'Alat Keamanan & Ronda' },
    { value: 'Fasum & Olahraga', label: 'Fasum & Olahraga' },
  ];

  const sortAsetOptions: DropdownOption[] = [
    { value: 'name_asc', label: 'Nama Barang (A–Z)' },
    { value: 'tersedia_desc', label: 'Stok Ready Terbanyak' },
    { value: 'total_desc', label: 'Total Unit Terbanyak' },
  ];

  const pinjamStatusOptions: DropdownOption[] = [
    { value: 'Semua', label: 'Semua Status Pinjam' },
    { value: 'Menunggu Persetujuan', label: 'Menunggu Persetujuan' },
    { value: 'Disetujui / Dipinjam', label: 'Disetujui / Dipinjam' },
    { value: 'Dikembalikan', label: 'Dikembalikan' },
    { value: 'Ditolak', label: 'Ditolak' },
  ];

  const pinjamSortOptions: DropdownOption[] = [
    { value: 'newest', label: 'Tanggal Pinjam Terbaru' },
    { value: 'oldest', label: 'Tanggal Pinjam Terlama' },
    { value: 'name_asc', label: 'Nama Peminjam (A–Z)' },
  ];

  const filteredAset = asetList
    .filter((a) => {
      const matchesKat = filterKategori === 'Semua' || a.kategori === filterKategori;
      const matchesSearch =
        a.namaBarang.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.kodeAset.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.lokasiSimpan.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesKat && matchesSearch;
    })
    .sort((a, b) => {
      if (sortAset === 'tersedia_desc') return (b.jumlahTersedia || 0) - (a.jumlahTersedia || 0);
      if (sortAset === 'total_desc') return (b.jumlahTotal || 0) - (a.jumlahTotal || 0);
      return a.namaBarang.localeCompare(b.namaBarang);
    });

  const totalPagesAset = Math.max(1, Math.ceil(filteredAset.length / PAGE_SIZE));
  const safeCurrentPageAset = Math.min(Math.max(1, currentPageAset), totalPagesAset);
  const paginatedAset = filteredAset.slice(
    (safeCurrentPageAset - 1) * PAGE_SIZE,
    safeCurrentPageAset * PAGE_SIZE
  );

  const filteredPinjam = peminjamanList
    .filter((p) => {
      const q = pinjamSearch.toLowerCase();
      const matchesQ =
        !q ||
        p.namaPeminjam.toLowerCase().includes(q) ||
        p.namaAset.toLowerCase().includes(q) ||
        p.rtPeminjam.toLowerCase().includes(q) ||
        p.keperluanKegiatan.toLowerCase().includes(q);
      const matchesStatus = pinjamStatusFilter === 'Semua' || p.statusPeminjaman === pinjamStatusFilter;
      return matchesQ && matchesStatus;
    })
    .sort((a, b) => {
      if (pinjamSort === 'name_asc') return a.namaPeminjam.localeCompare(b.namaPeminjam);
      const tA = new Date(a.tanggalPinjam).getTime() || 0;
      const tB = new Date(b.tanggalPinjam).getTime() || 0;
      return pinjamSort === 'oldest' ? tA - tB : tB - tA;
    });

  const totalPagesPinjam = Math.max(1, Math.ceil(filteredPinjam.length / PAGE_SIZE));
  const safeCurrentPagePinjam = Math.min(Math.max(1, currentPagePinjam), totalPagesPinjam);
  const paginatedPinjam = filteredPinjam.slice(
    (safeCurrentPagePinjam - 1) * PAGE_SIZE,
    safeCurrentPagePinjam * PAGE_SIZE
  );

  // Checkbox helpers for Aset
  const handleToggleSelectAset = (id: string) => {
    setSelectedAsetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllAset = () => {
    if (selectedAsetIds.length === filteredAset.length) {
      setSelectedAsetIds([]);
    } else {
      setSelectedAsetIds(filteredAset.map((a) => a.id));
    }
  };

  const handleDeleteSelectedAset = () => {
    if (selectedAsetIds.length === 0) return;
    setDeleteConfirm({
      isOpen: true,
      type: 'aset',
      mode: 'batch',
      count: selectedAsetIds.length,
    });
  };

  // Checkbox helpers for Peminjaman
  const handleToggleSelectPinjam = (id: string) => {
    setSelectedPinjamIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllPinjam = () => {
    if (selectedPinjamIds.length === peminjamanList.length) {
      setSelectedPinjamIds([]);
    } else {
      setSelectedPinjamIds(peminjamanList.map((p) => p.id));
    }
  };

  const handleDeleteSelectedPinjam = () => {
    if (selectedPinjamIds.length === 0) return;
    setDeleteConfirm({
      isOpen: true,
      type: 'pinjam',
      mode: 'batch',
      count: selectedPinjamIds.length,
    });
  };

  const handleConfirmDelete = () => {
    if (deleteConfirm.type === 'aset') {
      if (deleteConfirm.mode === 'single' && deleteConfirm.id) {
        deleteAset(deleteConfirm.id);
      } else if (deleteConfirm.mode === 'batch') {
        deleteManyAset(selectedAsetIds);
        setSelectedAsetIds([]);
      }
    } else if (deleteConfirm.type === 'pinjam') {
      if (deleteConfirm.mode === 'single' && deleteConfirm.id) {
        deletePeminjaman(deleteConfirm.id);
      } else if (deleteConfirm.mode === 'batch') {
        deleteManyPeminjaman(selectedPinjamIds);
        setSelectedPinjamIds([]);
      }
    }
    setDeleteConfirm({ isOpen: false, type: 'aset', mode: 'single' });
  };

  const handleOpenAddAset = () => {
    setEditingId(null);
    setAsetForm({
      namaBarang: '',
      kategori: 'Tenda & Terpal',
      jumlahTotal: 5,
      jumlahTersedia: 5,
      kondisi: 'Baik',
      lokasiSimpan: 'Gudang Balai Warga',
      penanggungJawab: 'Drs. Hendro Wibowo',
      deskripsi: '',
    });
    setIsAsetModalOpen(true);
  };

  const handleOpenEditAset = (item: AsetRW) => {
    setEditingId(item.id);
    setAsetForm({
      namaBarang: item.namaBarang || '',
      kategori: item.kategori || 'Tenda & Terpal',
      jumlahTotal: item.jumlahTotal ?? 0,
      jumlahTersedia: item.jumlahTersedia ?? 0,
      kondisi: item.kondisi || 'Baik',
      lokasiSimpan: item.lokasiSimpan || '',
      penanggungJawab: item.penanggungJawab || '',
      deskripsi: item.deskripsi || '',
    });
    setIsAsetModalOpen(true);
  };

  const handleOpenPinjam = (aset: AsetRW) => {
    setSelectedAsetForPinjam(aset);
    setPinjamForm({
      asetId: aset.id,
      namaAset: aset.namaBarang,
      namaPeminjam: currentUser?.name || 'Warga',
      rtPeminjam: currentUser?.rtNumber === 'Semua RT' ? 'RT 01' : (currentUser?.rtNumber || 'RT 01'),
      noHpPeminjam: currentUser?.phone || '',
      tanggalPinjam: new Date().toISOString().split('T')[0],
      tanggalKembali: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
      jumlahPinjam: 1,
      keperluanKegiatan: '',
    });
    setIsPinjamModalOpen(true);
  };

  const handleSaveAset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!asetForm.namaBarang.trim()) return;

    if (editingAsetId) {
      updateAset(editingAsetId, asetForm);
    } else {
      addAset(asetForm);
    }
    setIsAsetModalOpen(false);
  };

  const handleSavePinjam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinjamForm.namaPeminjam.trim() || !pinjamForm.keperluanKegiatan.trim()) return;

    ajukanPeminjaman(pinjamForm);
    setIsPinjamModalOpen(false);
  };

  const handleOpenEditPinjam = (loan: PeminjamanAset) => {
    setEditingPinjam(loan);
    setIsEditPinjamModalOpen(true);
  };

  const handleSaveEditPinjam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPinjam) return;
    updateStatusPeminjaman(
      editingPinjam.id,
      editingPinjam.statusPeminjaman,
      editingPinjam.catatanPersetujuan
    );
    setIsEditPinjamModalOpen(false);
  };

  return (
    <div className="space-y-6 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#1D4ED8] dark:text-sky-400 tracking-tight flex items-center gap-2">
            <span>Manajemen Aset & Inventaris Desa / Rukun Warga</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#3B82F6] shadow-[0_0_8px_rgba(102,163,191,0.6)] animate-pulse" />
          </h2>
          <p className="text-xs sm:text-sm text-[#3B82F6] dark:text-slate-300">
            Katalog barang milik warga (tenda, kursi, sound system, mesin kebersihan) dan transparansi peminjaman
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEditAset && (
            <button
              onClick={(e) => {
                spawnBubbleRipple(e);
                handleOpenAddAset();
              }}
              className="sim-btn-primary bubble-interactive-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1e3c5e] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Inventaris Baru
            </button>
          )}
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-sm space-y-1 relative overflow-hidden group">
          <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-gradient-to-br from-white/40 dark:from-sky-500/10 to-transparent pointer-events-none blur-md group-hover:scale-125 transition-transform" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#1E40AF] dark:text-sky-400">Total Unit Aset</span>
            <div className="w-8 h-8 rounded-full bg-[#DBEAFE] dark:bg-slate-800 flex items-center justify-center shrink-0">
              <Package className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
            </div>
          </div>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-slate-100">{totalAset} Unit</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Tersebar di balai warga & pos</p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-sm space-y-1 relative overflow-hidden group">
          <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-gradient-to-br from-white/40 dark:from-sky-500/10 to-transparent pointer-events-none blur-md group-hover:scale-125 transition-transform" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#1E40AF] dark:text-sky-400">Aset Tersedia (Ready)</span>
            <div className="w-8 h-8 rounded-full bg-[#DBEAFE] dark:bg-slate-800 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
            </div>
          </div>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-slate-100">{totalTersedia} Unit</p>
          <p className="text-[11px] text-[#1D4ED8] dark:text-emerald-400 font-semibold">Siap dipinjam warga</p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-sm space-y-1 relative overflow-hidden group">
          <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-gradient-to-br from-white/40 dark:from-sky-500/10 to-transparent pointer-events-none blur-md group-hover:scale-125 transition-transform" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#1E40AF] dark:text-sky-400">Sedang Dipinjam</span>
            <div className="w-8 h-8 rounded-full bg-[#DBEAFE] dark:bg-slate-800 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
            </div>
          </div>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-slate-100">{totalDipinjam} Unit</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Dalam masa penggunaan</p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-sm space-y-1 relative overflow-hidden group">
          <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-gradient-to-br from-white/40 dark:from-sky-500/10 to-transparent pointer-events-none blur-md group-hover:scale-125 transition-transform" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#1E40AF] dark:text-sky-400">Antrean Persetujuan</span>
            {pendingRequests.length > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8] dark:bg-sky-400 shadow-[0_0_8px_rgba(51,104,160,0.8)] animate-ping shrink-0" />
            )}
          </div>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-sky-400">{pendingRequests.length} Pengajuan</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Menunggu verifikasi ketua/sekretaris</p>
        </div>
      </div>

      {/* Bubble Pill Sub Tabs */}
      <div className="bubble-glass p-1.5 rounded-2xl flex flex-col sm:inline-flex sm:flex-row w-full sm:w-auto gap-1.5 sm:gap-2 border border-[#BFDBFE] dark:border-slate-700/50 shadow-xs backdrop-blur-md">
        <button
          onClick={(e) => {
            spawnBubbleRipple(e);
            setActiveSubTab('katalog');
          }}
          className={`bubble-interactive-btn px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
            activeSubTab === 'katalog'
              ? 'sim-btn-primary bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white shadow-md shadow-[#1D4ED8]/25'
              : 'text-[#1D4ED8] dark:text-sky-300 hover:bg-white/70 dark:hover:bg-slate-800'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Katalog Inventaris ({asetList.length} Barang)</span>
        </button>

        <button
          onClick={(e) => {
            spawnBubbleRipple(e);
            setActiveSubTab('peminjaman');
          }}
          className={`bubble-interactive-btn px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
            activeSubTab === 'peminjaman'
              ? 'sim-btn-primary bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white shadow-md shadow-[#1D4ED8]/25'
              : 'text-[#1D4ED8] dark:text-sky-300 hover:bg-white/70 dark:hover:bg-slate-800'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>Daftar Peminjaman Warga ({peminjamanList.length})</span>
          {pendingRequests.length > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shadow-xs ${
              activeSubTab === 'peminjaman'
                ? 'bg-white/25 text-white'
                : 'bg-[#DBEAFE] dark:bg-slate-700 text-[#1D4ED8] dark:text-sky-300'
            }`}>
              {pendingRequests.length}
            </span>
          )}
        </button>
      </div>

      {/* SUBTAB 1: KATALOG ASET */}
      {activeSubTab === 'katalog' && (
        <div className="space-y-4">
          {/* Filter Bar with Select All */}
          <div className="relative z-20 bubble-glass-soft p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-xs backdrop-blur-md">
            <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
                {canEditAset && filteredAset.length > 0 && (
                  <button
                    onClick={handleSelectAllAset}
                    className="bubble-interactive-btn flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-sky-300 text-xs font-bold transition-all shrink-0 cursor-pointer"
                    title={selectedAsetIds.length === filteredAset.length ? 'Batalkan Semua' : 'Pilih Semua'}
                  >
                    {selectedAsetIds.length === filteredAset.length && filteredAset.length > 0 ? (
                      <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                    ) : (
                      <Square className="w-4 h-4 text-[#3B82F6] dark:text-sky-400" />
                    )}
                    <span>{selectedAsetIds.length === filteredAset.length ? 'Batal Semua' : 'Pilih Semua'}</span>
                  </button>
                )}

                <ModernSearchInput
                  value={searchTerm}
                  onChange={setSearchTerm}
                  placeholder="Cari kode aset, nama barang, atau lokasi simpan..."
                  className="w-full sm:flex-1 sm:min-w-[200px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
                <ModernSelectDropdown
                  value={filterKategori}
                  onChange={setFilterKategori}
                  options={kategoriAsetOptions}
                  icon={<Tag className="w-3.5 h-3.5" />}
                  ariaLabel="Filter Kategori Aset"
                  className="sm:w-48"
                />
                <ModernSelectDropdown
                  value={sortAset}
                  onChange={(val) => setSortAset(val as any)}
                  options={sortAsetOptions}
                  icon={<ArrowUpDown className="w-3.5 h-3.5" />}
                  ariaLabel="Urutkan Aset"
                  className="sm:w-48"
                />
              </div>
            </div>

            <FilterResetBar
              activeCount={(searchTerm.trim() ? 1 : 0) + (filterKategori !== 'Semua' ? 1 : 0)}
              totalCount={asetList.length}
              filteredCount={filteredAset.length}
              itemLabel="aset inventaris"
              onReset={() => {
                setSearchTerm('');
                setFilterKategori('Semua');
                setSortAset('name_asc');
              }}
            />
          </div>

          {/* Multi-delete Floating Action Bar for Aset */}
          {selectedAsetIds.length > 0 && canEditAset && (
            <div className="bubble-glass p-3 px-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 flex flex-wrap items-center justify-between gap-3 sm:gap-4 animate-in slide-in-from-top-2 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] text-white text-xs font-bold flex items-center justify-center shadow-[0_0_8px_rgba(51,104,160,0.5)]">
                  {selectedAsetIds.length}
                </span>
                <span className="text-xs font-bold text-[#1D4ED8] dark:text-sky-300">Barang inventaris dipilih</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedAsetIds([])}
                  className="px-3 py-1.5 rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-xs font-semibold text-[#1D4ED8] dark:text-slate-200 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    handleDeleteSelectedAset();
                  }}
                  className="bubble-interactive-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Terpilih ({selectedAsetIds.length})
                </button>
              </div>
            </div>
          )}

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedAset.map((item) => {
              const isSelected = selectedAsetIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between relative overflow-hidden group ${
                    isSelected
                      ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/30 shadow-md bg-white/95 dark:bg-slate-800/95'
                      : 'border-[#BFDBFE] dark:border-slate-700/50 shadow-sm hover:border-[#3B82F6]/40 hover:shadow-md'
                  }`}
                >
                  {/* Subtle specular bubble corner sheen */}
                  <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-white/40 dark:bg-sky-500/10 pointer-events-none blur-lg group-hover:scale-125 transition-transform" />

                  <div className="space-y-3 relative z-10">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        {canEditAset && (
                          <button
                            type="button"
                            onClick={() => handleToggleSelectAset(item.id)}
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
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DBEAFE]/70 dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 border border-[#BFDBFE]/60 dark:border-slate-700">
                            {item.kodeAset} • {item.kategori}
                          </span>
                          <h3 className="font-extrabold text-base text-[#1D4ED8] dark:text-slate-100 mt-1 leading-snug">
                            {item.namaBarang}
                          </h3>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 border ${
                          item.kondisi === 'Sangat Baik' || item.kondisi === 'Baik'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                        }`}
                      >
                        {item.kondisi}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70 p-2.5 rounded-xl border border-[#DBEAFE]/60 dark:border-slate-700">
                      {item.deskripsi}
                    </p>

                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <div className="flex items-center justify-between">
                        <span>Lokasi Penyimpanan:</span>
                        <strong className="text-[#1D4ED8] dark:text-slate-200">{item.lokasiSimpan}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Penanggung Jawab:</span>
                        <strong className="text-[#1D4ED8] dark:text-slate-200">{item.penanggungJawab}</strong>
                      </div>
                    </div>

                    {/* Stock Availability Indicator */}
                    <div className="pt-2 border-t border-[#DBEAFE]/50 dark:border-slate-700/60 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-400">Ketersediaan Unit:</span>
                        <span className="font-black text-[#1D4ED8] dark:text-sky-400">
                          {item.jumlahTersedia} dari {item.jumlahTotal} Ready
                        </span>
                      </div>
                      <div className="w-full bg-slate-200/70 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            item.jumlahTersedia > 0 ? 'bg-[#1D4ED8] dark:bg-sky-500' : 'bg-rose-500'
                          }`}
                          style={{
                            width: `${Math.round((item.jumlahTersedia / item.jumlahTotal) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bottom Action: Edit, Delete, Pinjam */}
                  <div className="pt-4 mt-4 border-t border-[#DBEAFE]/50 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 relative z-10">
                    <button
                      onClick={(e) => {
                        spawnBubbleRipple(e);
                        handleOpenPinjam(item);
                      }}
                      disabled={item.jumlahTersedia <= 0}
                      className="sim-btn-primary bubble-interactive-btn flex-1 py-2 px-3 rounded-xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1e3c5e] disabled:opacity-40 text-white text-xs font-bold shadow-xs transition-all text-center cursor-pointer"
                    >
                      {item.jumlahTersedia > 0 ? 'Ajukan Pinjam Barang' : 'Stok Habis Dipinjam'}
                    </button>

                    {canEditAset && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            spawnBubbleRipple(e);
                            handleOpenEditAset(item);
                          }}
                          className="bubble-interactive-btn p-2 rounded-xl text-[#1D4ED8] dark:text-sky-400 hover:bg-white/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Edit Aset"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() =>
                            setDeleteConfirm({
                              isOpen: true,
                              type: 'aset',
                              mode: 'single',
                              id: item.id,
                              name: item.namaBarang,
                            })
                          }
                          className="p-2 rounded-xl text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Hapus Satuan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Aset (Max 3 per halaman) */}
          <Pagination
            currentPage={safeCurrentPageAset}
            totalPages={totalPagesAset}
            totalItems={filteredAset.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPageAset}
            itemLabel="aset inventaris"
          />
        </div>
      )}

      {/* SUBTAB 2: DAFTAR PEMINJAMAN WARGA */}
      {activeSubTab === 'peminjaman' && (
        <div className="space-y-4">
          {/* Filter Bar Peminjaman */}
          <div className="relative z-20 bubble-glass-soft p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-xs backdrop-blur-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <ModernSearchInput
                value={pinjamSearch}
                onChange={setPinjamSearch}
                placeholder="Cari peminjam, nama barang, RT, atau keperluan..."
                className="sm:col-span-2"
              />
              <ModernSelectDropdown
                value={pinjamStatusFilter}
                onChange={setPinjamStatusFilter}
                options={pinjamStatusOptions}
                icon={<Filter className="w-3.5 h-3.5" />}
                ariaLabel="Filter Status Peminjaman"
              />
              <ModernSelectDropdown
                value={pinjamSort}
                onChange={(val) => setPinjamSort(val as any)}
                options={pinjamSortOptions}
                icon={<ArrowUpDown className="w-3.5 h-3.5" />}
                ariaLabel="Urutkan Peminjaman"
              />
            </div>
            <FilterResetBar
              activeCount={(pinjamSearch.trim() ? 1 : 0) + (pinjamStatusFilter !== 'Semua' ? 1 : 0)}
              totalCount={peminjamanList.length}
              filteredCount={filteredPinjam.length}
              itemLabel="peminjaman"
              onReset={() => {
                setPinjamSearch('');
                setPinjamStatusFilter('Semua');
                setPinjamSort('newest');
              }}
            />
          </div>

          {/* Multi-delete notification bar for Peminjaman */}
          {selectedPinjamIds.length > 0 && canEditAset && (
            <div className="bubble-glass p-3 px-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 flex flex-wrap items-center justify-between gap-3 sm:gap-4 animate-in slide-in-from-top-2 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] text-white text-xs font-bold flex items-center justify-center shadow-[0_0_8px_rgba(51,104,160,0.5)]">
                  {selectedPinjamIds.length}
                </span>
                <span className="text-xs font-bold text-[#1D4ED8] dark:text-sky-300">Data peminjaman dipilih</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedPinjamIds([])}
                  className="px-3 py-1.5 rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-xs font-semibold text-[#1D4ED8] dark:text-slate-200 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    handleDeleteSelectedPinjam();
                  }}
                  className="bubble-interactive-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Terpilih ({selectedPinjamIds.length})
                </button>
              </div>
            </div>
          )}

          <div className="bubble-glass rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-sm overflow-hidden backdrop-blur-md">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#3B82F6]/10 dark:bg-slate-800/80 border-b border-[#DBEAFE]/60 dark:border-slate-700 text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 uppercase tracking-wider">
                    {canEditAset && (
                      <th className="py-3 px-3 w-10 text-center">
                        <button
                          type="button"
                          onClick={handleSelectAllPinjam}
                          className="text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 transition-colors cursor-pointer"
                        >
                          {peminjamanList.length > 0 && selectedPinjamIds.length === peminjamanList.length ? (
                            <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </th>
                    )}
                    <th className="py-3 px-4">Nama Peminjam & RT</th>
                    <th className="py-3 px-4">Barang & Jumlah</th>
                    <th className="py-3 px-4">Tanggal Pakai</th>
                    <th className="py-3 px-4">Keperluan Kegiatan</th>
                    <th className="py-3 px-4">Status Pinjam</th>
                    <th className="py-3 px-4 text-right">Aksi & Konfirmasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {paginatedPinjam.length === 0 ? (
                    <tr>
                      <td colSpan={canEditAset ? 7 : 6} className="p-4">
                        {peminjamanList.length > 0 ? (
                          <SearchEmptyState
                            keyword={pinjamSearch}
                            message="Tidak ada data peminjaman aset yang sesuai filter."
                            onReset={() => {
                              setPinjamSearch('');
                              setPinjamStatusFilter('Semua');
                            }}
                          />
                        ) : (
                          <div className="text-center py-8 text-[#3B82F6] dark:text-slate-400">
                            Belum ada riwayat peminjaman aset.
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    paginatedPinjam.map((loan) => {
                      const isSelected = selectedPinjamIds.includes(loan.id);
                      return (
                        <tr
                          key={loan.id}
                          className={`hover:bg-[#EFF6FF] dark:hover:bg-slate-800/50 transition-colors ${
                            isSelected ? 'bg-[#EFF6FF] dark:bg-slate-800/70' : ''
                          }`}
                        >
                          {canEditAset && (
                            <td className="py-3.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleSelectPinjam(loan.id)}
                                className="text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 cursor-pointer"
                              >
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            </td>
                          )}

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-bold text-[#1D4ED8] dark:text-slate-100">{loan.namaPeminjam}</p>
                            <p className="text-[11px] text-[#3B82F6] dark:text-slate-400">{loan.rtPeminjam} • {loan.noHpPeminjam}</p>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-bold text-[#1D4ED8] dark:text-slate-100">{loan.namaAset}</span>
                            <p className="text-[11px] text-[#1D4ED8] dark:text-sky-400 font-semibold">{loan.jumlahPinjam} Unit</p>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-semibold text-[#1D4ED8] dark:text-slate-200">{loan.tanggalPinjam}</p>
                            <p className="text-[11px] text-[#3B82F6] dark:text-slate-400">s/d {loan.tanggalKembali}</p>
                          </td>

                          <td className="py-3.5 px-4 max-w-xs text-slate-700 dark:text-slate-200">
                            <p className="line-clamp-2">{loan.keperluanKegiatan}</p>
                            {loan.catatanPersetujuan && (
                              <p className="text-[10px] text-[#1D4ED8] dark:text-sky-400 font-medium mt-0.5">
                                Catatan: {loan.catatanPersetujuan}
                              </p>
                            )}
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                              loan.statusPeminjaman === 'Disetujui'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : loan.statusPeminjaman === 'Menunggu Persetujuan'
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : loan.statusPeminjaman === 'Dikembalikan'
                                ? 'bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 border-[#DBEAFE] dark:border-slate-700'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            }`}>
                              {loan.statusPeminjaman}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
                            {/* WhatsApp confirmation button */}
                            <button
                              onClick={(e) => {
                                spawnBubbleRipple(e);
                                const text = `Halo Bapak/Ibu ${loan.namaPeminjam}, mengenai permohonan pinjam aset *${loan.namaAset} (${loan.jumlahPinjam} unit)* untuk tanggal ${loan.tanggalPinjam}: status saat ini *${loan.statusPeminjaman}*.`;
                                sendWhatsAppMessage(loan.noHpPeminjam, text);
                              }}
                              className="bubble-interactive-btn p-1.5 rounded-xl text-[#1D4ED8] dark:text-sky-400 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="WhatsApp Peminjam"
                            >
                              <MessageCircle className="w-4 h-4 fill-[#1D4ED8] dark:fill-sky-400" />
                            </button>

                            {/* Approval buttons for Admin */}
                            {canApprove && loan.statusPeminjaman === 'Menunggu Persetujuan' && (
                              <>
                                <button
                                  onClick={(e) => {
                                    spawnBubbleRipple(e);
                                    updateStatusPeminjaman(loan.id, 'Disetujui', 'Disetujui pengurus RW');
                                  }}
                                  className="bubble-interactive-btn px-2.5 py-1 rounded-xl bg-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                                  title="Setujui Peminjaman"
                                >
                                  Setujui
                                </button>
                                <button
                                  onClick={(e) => {
                                    spawnBubbleRipple(e);
                                    updateStatusPeminjaman(loan.id, 'Ditolak', 'Jadwal bentrok atau perbaikan');
                                  }}
                                  className="bubble-interactive-btn px-2 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-semibold transition-all cursor-pointer"
                                  title="Tolak"
                                >
                                  Tolak
                                </button>
                              </>
                            )}

                            {canApprove && loan.statusPeminjaman === 'Disetujui' && (
                              <button
                                onClick={(e) => {
                                  spawnBubbleRipple(e);
                                  updateStatusPeminjaman(loan.id, 'Dikembalikan', 'Barang kembali dalam kondisi baik');
                                }}
                                className="bubble-interactive-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                                title="Tandai Sudah Dikembalikan"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Kembalikan
                              </button>
                            )}

                            {/* Edit & Delete Single Peminjaman */}
                            {canEditAset && (
                              <>
                                <button
                                  onClick={(e) => {
                                    spawnBubbleRipple(e);
                                    handleOpenEditPinjam(loan);
                                  }}
                                  className="bubble-interactive-btn p-1.5 rounded-xl text-[#1D4ED8] dark:text-sky-400 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                  title="Edit Status / Catatan Peminjaman"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    spawnBubbleRipple(e);
                                    setDeleteConfirm({
                                      isOpen: true,
                                      type: 'pinjam',
                                      mode: 'single',
                                      id: loan.id,
                                      name: `${loan.namaAset} (${loan.namaPeminjam})`,
                                    });
                                  }}
                                  className="bubble-interactive-btn p-1.5 rounded-xl text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                  title="Hapus Satuan"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Peminjaman (Max 3 per halaman) */}
          <Pagination
            currentPage={safeCurrentPagePinjam}
            totalPages={totalPagesPinjam}
            totalItems={peminjamanList.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPagePinjam}
            itemLabel="peminjaman"
          />
        </div>
      )}

      {/* MODAL 1: ADD / EDIT INVENTARIS ASET */}
      {isAsetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 backdrop-blur-md p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bubble-glass w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 my-auto relative">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#2d5d90] to-[#1E3A8A] text-white flex items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2.5 h-2.5 rounded-full bg-[#BFD8C0] shadow-[0_0_8px_rgba(191,216,192,0.8)] shrink-0" />
                <h3 className="font-bold text-sm sm:text-base truncate">
                  {editingAsetId ? 'Edit Data Inventaris Aset' : 'Tambah Aset Inventaris Baru'}
                </h3>
              </div>
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  setIsAsetModalOpen(false);
                }}
                className="bubble-interactive-btn p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAset} className="p-4 sm:p-6 space-y-4 relative z-10 text-slate-800 dark:text-slate-100">
              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Nama Barang / Fasilitas</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Tenda Kerucut 4x4m, Kursi Lipat Chitose, dll."
                  value={asetForm.namaBarang}
                  onChange={(e) => setAsetForm({ ...asetForm, namaBarang: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Kategori</label>
                  <select
                    value={asetForm.kategori}
                    onChange={(e) =>
                      setAsetForm({
                        ...asetForm,
                        kategori: e.target.value as AsetRW['kategori'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-[#1D4ED8]"
                  >
                    <option value="Tenda & Terpal">Tenda & Terpal</option>
                    <option value="Kursi & Meja">Kursi & Meja</option>
                    <option value="Sound System">Sound System</option>
                    <option value="Alat Kebersihan">Alat Kebersihan</option>
                    <option value="Alat Keamanan & Ronda">Alat Keamanan & Ronda</option>
                    <option value="Fasum & Olahraga">Fasum & Olahraga</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Kondisi Barang</label>
                  <select
                    value={asetForm.kondisi}
                    onChange={(e) =>
                      setAsetForm({
                        ...asetForm,
                        kondisi: e.target.value as AsetRW['kondisi'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-[#1D4ED8]"
                  >
                    <option value="Sangat Baik">Sangat Baik</option>
                    <option value="Baik">Baik</option>
                    <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                    <option value="Rusak">Rusak</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Jumlah Total Unit</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={asetForm.jumlahTotal}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      const currentDiff = asetForm.jumlahTotal - asetForm.jumlahTersedia;
                      setAsetForm({
                        ...asetForm,
                        jumlahTotal: val,
                        jumlahTersedia: Math.max(0, val - currentDiff),
                      });
                    }}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Jumlah Ready / Tersedia</label>
                  <input
                    type="number"
                    min="0"
                    max={asetForm.jumlahTotal}
                    required
                    value={asetForm.jumlahTersedia}
                    onChange={(e) =>
                      setAsetForm({
                        ...asetForm,
                        jumlahTersedia: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Lokasi Penyimpanan</label>
                  <input
                    type="text"
                    required
                    placeholder="Gudang Balai Warga RW 08"
                    value={asetForm.lokasiSimpan}
                    onChange={(e) => setAsetForm({ ...asetForm, lokasiSimpan: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Penanggung Jawab</label>
                  <input
                    type="text"
                    required
                    placeholder="Nama pengurus..."
                    value={asetForm.penanggungJawab}
                    onChange={(e) => setAsetForm({ ...asetForm, penanggungJawab: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Deskripsi & Spesifikasi</label>
                <textarea
                  rows={2}
                  placeholder="Keterangan merk, kelengkapan, dll..."
                  value={asetForm.deskripsi}
                  onChange={(e) => setAsetForm({ ...asetForm, deskripsi: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    setIsAsetModalOpen(false);
                  }}
                  className="bubble-interactive-btn px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  onClick={(e) => spawnBubbleRipple(e)}
                  className="sim-btn-primary bubble-interactive-btn px-5 py-2.5 text-xs font-bold text-white bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1e3c5e] rounded-xl shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
                >
                  {editingAsetId ? 'Simpan Perubahan' : 'Simpan Aset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: FORM PENGAJUAN PINJAM OLEH WARGA */}
      {isPinjamModalOpen && selectedAsetForPinjam && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 backdrop-blur-md p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bubble-glass w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 my-auto relative">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#2d5d90] to-[#1E3A8A] text-white flex items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2.5 h-2.5 rounded-full bg-[#BFD8C0] shadow-[0_0_8px_rgba(191,216,192,0.8)] shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base truncate">Formulir Peminjaman Inventaris RW</h3>
                  <p className="text-xs text-white/80 truncate">Pinjam: {selectedAsetForPinjam.namaBarang}</p>
                </div>
              </div>
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  setIsPinjamModalOpen(false);
                }}
                className="bubble-interactive-btn p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePinjam} className="p-4 sm:p-6 space-y-4 relative z-10 text-slate-800 dark:text-slate-100">
              <div className="p-3.5 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700 text-xs text-[#1D4ED8] dark:text-sky-300">
                Unit tersedia saat ini: <strong>{selectedAsetForPinjam.jumlahTersedia} unit</strong>.
                Barang inventaris ini merupakan milik bersama warga RW 08. Harap dijaga dengan amanah.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Nama Peminjam</label>
                  <input
                    type="text"
                    required
                    value={pinjamForm.namaPeminjam}
                    onChange={(e) => setPinjamForm({ ...pinjamForm, namaPeminjam: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Wilayah RT</label>
                  <select
                    value={pinjamForm.rtPeminjam}
                    disabled={Boolean(lockedRt)}
                    onChange={(e) => setPinjamForm({ ...pinjamForm, rtPeminjam: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-[#1D4ED8] font-semibold disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {allRTs.map((rt) => (
                      <option key={rt} value={rt}>{rt}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">No. WhatsApp</label>
                  <input
                    type="text"
                    required
                    value={pinjamForm.noHpPeminjam}
                    onChange={(e) => setPinjamForm({ ...pinjamForm, noHpPeminjam: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Jumlah Unit Dipinjam</label>
                  <input
                    type="number"
                    min="1"
                    max={selectedAsetForPinjam.jumlahTersedia}
                    required
                    value={pinjamForm.jumlahPinjam}
                    onChange={(e) => setPinjamForm({ ...pinjamForm, jumlahPinjam: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Tanggal Mulai Pinjam</label>
                  <input
                    type="date"
                    required
                    value={pinjamForm.tanggalPinjam}
                    onChange={(e) => setPinjamForm({ ...pinjamForm, tanggalPinjam: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Rencana Kembali</label>
                  <input
                    type="date"
                    required
                    value={pinjamForm.tanggalKembali}
                    onChange={(e) => setPinjamForm({ ...pinjamForm, tanggalKembali: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Keperluan Kegiatan</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Contoh: Tasyakuran pernikahan di rumah / Kerja bakti RT..."
                  value={pinjamForm.keperluanKegiatan}
                  onChange={(e) => setPinjamForm({ ...pinjamForm, keperluanKegiatan: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    setIsPinjamModalOpen(false);
                  }}
                  className="bubble-interactive-btn px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  onClick={(e) => spawnBubbleRipple(e)}
                  className="sim-btn-primary bubble-interactive-btn px-5 py-2.5 text-xs font-bold text-white bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1e3c5e] rounded-xl shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
                >
                  Kirim Permohonan Pinjam
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: EDIT PEMINJAMAN STATUS & CATATAN */}
      {isEditPinjamModalOpen && editingPinjam && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 backdrop-blur-md p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bubble-glass w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 my-auto relative">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#2d5d90] to-[#1E3A8A] text-white flex items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2.5 h-2.5 rounded-full bg-[#BFD8C0] shadow-[0_0_8px_rgba(191,216,192,0.8)] shrink-0" />
                <h3 className="font-bold text-sm sm:text-base truncate">Edit Status Peminjaman</h3>
              </div>
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  setIsEditPinjamModalOpen(false);
                }}
                className="bubble-interactive-btn p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditPinjam} className="p-4 sm:p-6 space-y-4 relative z-10 text-slate-800 dark:text-slate-100">
              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Peminjam & Barang</label>
                <p className="text-xs font-semibold text-[#1D4ED8] dark:text-slate-200 bg-white/80 dark:bg-slate-800/80 p-2.5 rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700">
                  {editingPinjam.namaPeminjam} ({editingPinjam.rtPeminjam}) — {editingPinjam.namaAset} ({editingPinjam.jumlahPinjam} Unit)
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Status Peminjaman</label>
                <select
                  value={editingPinjam.statusPeminjaman || 'Menunggu Persetujuan'}
                  onChange={(e) =>
                    setEditingPinjam({
                      ...editingPinjam,
                      statusPeminjaman: e.target.value as PeminjamanAset['statusPeminjaman'],
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-[#1D4ED8]"
                >
                  <option value="Menunggu Persetujuan">Menunggu Persetujuan</option>
                  <option value="Disetujui">Disetujui</option>
                  <option value="Sedang Digunakan">Sedang Digunakan</option>
                  <option value="Dikembalikan">Dikembalikan</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Catatan Persetujuan / Kondisi Pengembalian</label>
                <textarea
                  rows={3}
                  placeholder="Catatan verifikasi pengurus..."
                  value={editingPinjam.catatanPersetujuan || ''}
                  onChange={(e) =>
                    setEditingPinjam({
                      ...editingPinjam,
                      catatanPersetujuan: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] transition-colors"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    setIsEditPinjamModalOpen(false);
                  }}
                  className="bubble-interactive-btn px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  onClick={(e) => spawnBubbleRipple(e)}
                  className="bubble-interactive-btn px-5 py-2.5 text-xs font-bold text-white bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1e3c5e] rounded-xl shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={deleteConfirm.isOpen}
        title={
          deleteConfirm.type === 'aset'
            ? deleteConfirm.mode === 'batch'
              ? 'Hapus Massal Inventaris Aset'
              : 'Hapus Inventaris Aset'
            : deleteConfirm.mode === 'batch'
            ? 'Hapus Massal Data Peminjaman'
            : 'Hapus Data Peminjaman'
        }
        itemName={deleteConfirm.name}
        itemCount={deleteConfirm.count || 1}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteConfirm({ isOpen: false, type: 'aset', mode: 'single' })}
      />
    </div>
  );
};
