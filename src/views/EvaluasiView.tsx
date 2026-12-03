import React, { useState, useEffect } from 'react';
import {
  Award,
  Plus,
  Search,
  Star,
  CheckCircle,
  TrendingUp,
  MessageCircle,
  FileCheck2,
  Trash2,
  Edit2,
  X,
  Sparkles,
  CheckSquare,
  Square,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { EvaluasiKinerja } from '../types';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import { SearchEmptyState } from '../components/SearchEmptyState';
import { ModernSearchInput, ModernSelectDropdown, FilterResetBar } from '../components/FilterControls';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

export const EvaluasiView: React.FC = () => {
  const {
    currentUser,
    evaluasiList,
    addEvaluasi,
    updateEvaluasi,
    deleteEvaluasi,
    deleteManyEvaluasi,
    canManageModule,
    sendWhatsAppMessage,
  } = useRW();

  const [filterDivisi, setFilterDivisi] = useState('Semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'skor_desc' | 'skor_asc' | 'name_asc'>('skor_desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Pagination State (Max 3 per halaman)
  const PAGE_SIZE = 3;
  const [currentPage, setCurrentPage] = useState(1);

  // Reset page when filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterDivisi, sortBy]);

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

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    nama: '',
    roleTipe: 'Petugas Keamanan' as EvaluasiKinerja['roleTipe'],
    periodeBulan: 'September 2026',
    targetBulanan: '',
    capaian: '',
    nilaiKedisiplinan: 90,
    nilaiKualitasKerja: 92,
    nilaiInisiatifRespon: 88,
    nilaiKepuasanWarga: 90,
    catatanEvaluasi: '',
    dievaluasiOleh: currentUser?.name || 'Ketua RW',
  });

  const canEdit = canManageModule('evaluasi');

  const filteredList = evaluasiList
    .filter((e) => {
      const matchesDivisi = filterDivisi === 'Semua' || e.roleTipe === filterDivisi;
      const matchesSearch =
        e.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
        e.targetBulanan.toLowerCase().includes(searchTerm.toLowerCase()) ||
        e.capaian.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesDivisi && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'skor_asc') return a.skorAkhir - b.skorAkhir;
      if (sortBy === 'name_asc') return a.nama.localeCompare(b.nama);
      return b.skorAkhir - a.skorAkhir;
    });

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedList = filteredList.slice(
    (safeCurrentPage - 1) * PAGE_SIZE,
    safeCurrentPage * PAGE_SIZE
  );

  // Calculate Average Score
  const avgScore = evaluasiList.length > 0
    ? Number((evaluasiList.reduce((acc, c) => acc + c.skorAkhir, 0) / evaluasiList.length).toFixed(1))
    : 95;

  const topPerformer = [...evaluasiList].sort((a, b) => b.skorAkhir - a.skorAkhir)[0];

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
      setSelectedIds(filteredList.map((e) => e.id));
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
      deleteEvaluasi(deleteConfirm.id);
    } else if (deleteConfirm.type === 'batch') {
      deleteManyEvaluasi(selectedIds);
      setSelectedIds([]);
    }
    setDeleteConfirm({ isOpen: false, type: 'single' });
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({
      nama: '',
      roleTipe: 'Petugas Keamanan',
      periodeBulan: 'September 2026',
      targetBulanan: '',
      capaian: '',
      nilaiKedisiplinan: 90,
      nilaiKualitasKerja: 92,
      nilaiInisiatifRespon: 88,
      nilaiKepuasanWarga: 90,
      catatanEvaluasi: '',
      dievaluasiOleh: currentUser?.name || 'Ketua RW',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: EvaluasiKinerja) => {
    setEditingId(item.id);
    setFormData({
      nama: item.nama || '',
      roleTipe: item.roleTipe || 'Petugas Keamanan',
      periodeBulan: item.periodeBulan || 'September 2026',
      targetBulanan: item.targetBulanan || '',
      capaian: item.capaian || '',
      nilaiKedisiplinan: item.nilaiKedisiplinan ?? 90,
      nilaiKualitasKerja: item.nilaiKualitasKerja ?? 90,
      nilaiInisiatifRespon: item.nilaiInisiatifRespon ?? 90,
      nilaiKepuasanWarga: item.nilaiKepuasanWarga ?? 90,
      catatanEvaluasi: item.catatanEvaluasi || '',
      dievaluasiOleh: item.dievaluasiOleh || currentUser?.name || 'Ketua RW',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nama.trim() || !formData.targetBulanan.trim()) return;

    if (editingId) {
      // Calculate weighted score & predicate
      const skorAkhir = Number(
        (
          formData.nilaiKedisiplinan * 0.25 +
          formData.nilaiKualitasKerja * 0.35 +
          formData.nilaiInisiatifRespon * 0.2 +
          formData.nilaiKepuasanWarga * 0.2
        ).toFixed(1)
      );

      let predikat: EvaluasiKinerja['predikat'] = 'Cukup (C)';
      if (skorAkhir >= 95) predikat = 'Teladan (A+)';
      else if (skorAkhir >= 85) predikat = 'Sangat Baik (A)';
      else if (skorAkhir >= 75) predikat = 'Baik (B)';
      else if (skorAkhir < 65) predikat = 'Perlu Pembinaan (D)';

      updateEvaluasi(editingId, {
        nama: formData.nama,
        roleTipe: formData.roleTipe,
        periodeBulan: formData.periodeBulan,
        targetBulanan: formData.targetBulanan,
        capaian: formData.capaian,
        nilaiKedisiplinan: Number(formData.nilaiKedisiplinan),
        nilaiKualitasKerja: Number(formData.nilaiKualitasKerja),
        nilaiInisiatifRespon: Number(formData.nilaiInisiatifRespon),
        nilaiKepuasanWarga: Number(formData.nilaiKepuasanWarga),
        skorAkhir,
        predikat,
        catatanEvaluasi: formData.catatanEvaluasi,
        dievaluasiOleh: currentUser?.name || 'Ketua RW',
      });
    } else {
      addEvaluasi({
        nama: formData.nama,
        roleTipe: formData.roleTipe,
        periodeBulan: formData.periodeBulan,
        targetBulanan: formData.targetBulanan,
        capaian: formData.capaian,
        nilaiKedisiplinan: Number(formData.nilaiKedisiplinan),
        nilaiKualitasKerja: Number(formData.nilaiKualitasKerja),
        nilaiInisiatifRespon: Number(formData.nilaiInisiatifRespon),
        nilaiKepuasanWarga: Number(formData.nilaiKepuasanWarga),
        catatanEvaluasi: formData.catatanEvaluasi,
        dievaluasiOleh: currentUser?.name || 'Ketua RW',
      });
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6 relative">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#1D4ED8] dark:text-sky-400 tracking-tight flex items-center gap-2">
            <span>Evaluasi Berbasis Kinerja (KPI) Aparatur & Kader RW 08</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#3B82F6] dark:bg-sky-400 shadow-[0_0_8px_rgba(102,163,191,0.6)] animate-pulse" />
          </h2>
          <p className="text-xs sm:text-sm text-[#3B82F6] dark:text-slate-300">
            Penilaian objektif bulanan berdasarkan 4 pilar: Kedisiplinan (25%), Kualitas (35%), Inisiatif (20%), dan Kepuasan Warga (20%)
          </p>
        </div>

        {canEdit && (
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleOpenAdd();
            }}
            className="sim-btn-primary bubble-interactive-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1e3c5e] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Input Penilaian Kinerja
          </button>
        )}
      </div>

      {/* Top Banner / Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm space-y-1 relative overflow-hidden group">
          <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-gradient-to-br from-white/40 dark:from-sky-400/10 to-transparent pointer-events-none blur-md group-hover:scale-125 transition-transform" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Rata-Rata Kinerja RW</span>
            <div className="w-8 h-8 rounded-full bg-[#DBEAFE]/60 dark:bg-sky-900/40 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
            </div>
          </div>
          <p className="text-3xl font-black text-[#1D4ED8] dark:text-white">{avgScore} / 100</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Predikat Keseluruhan: Sangat Baik (A)</p>
        </div>

        {topPerformer && (
          <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#1D4ED8]/30 dark:border-sky-600/40 bg-gradient-to-br from-[#1D4ED8]/10 via-[#3B82F6]/15 to-[#BFD8C0]/20 dark:from-sky-950/60 dark:via-slate-800/80 dark:to-emerald-950/30 shadow-sm space-y-1 relative overflow-hidden group">
            <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-white/40 dark:bg-sky-400/10 pointer-events-none blur-md group-hover:scale-125 transition-transform" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1D4ED8] dark:text-sky-300 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                Aparatur Teladan Bulan Ini
              </span>
              <Sparkles className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
            </div>
            <p className="text-lg font-black text-[#1D4ED8] dark:text-white">{topPerformer.nama}</p>
            <p className="text-xs font-semibold text-[#1E3A8A] dark:text-sky-200">
              {topPerformer.roleTipe} • Skor {topPerformer.skorAkhir} ({topPerformer.predikat})
            </p>
          </div>
        )}

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm space-y-1 relative overflow-hidden group">
          <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-gradient-to-br from-white/40 dark:from-sky-400/10 to-transparent pointer-events-none blur-md group-hover:scale-125 transition-transform" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Total Personel Terevaluasi</span>
            <div className="w-8 h-8 rounded-full bg-[#DBEAFE]/60 dark:bg-sky-900/40 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
            </div>
          </div>
          <p className="text-3xl font-black text-[#1D4ED8] dark:text-white">{evaluasiList.length} Orang</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Pengurus, Jumantik, PKK, Linmas, Kebersihan</p>
        </div>
      </div>

      {/* Filter, Search & Select All Bar */}
      <div className="bubble-glass-soft p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-xs backdrop-blur-md relative z-20">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 flex-1 min-w-0">
            {canEdit && filteredList.length > 0 && (
              <button
                onClick={handleSelectAll}
                className="bubble-interactive-btn flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white text-[#1D4ED8] dark:text-sky-300 text-xs font-bold transition-all shrink-0 cursor-pointer"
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
              placeholder="Cari nama aparatur, target tugas, atau capaian..."
              className="flex-1 min-w-[200px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:w-[390px] shrink-0">
            <ModernSelectDropdown
              value={filterDivisi}
              onChange={setFilterDivisi}
              icon={<Filter className="w-3.5 h-3.5" />}
              ariaLabel="Filter divisi aparatur"
              options={[
                { value: 'Semua', label: 'Semua Divisi / Peran' },
                { value: 'Pengurus RW', label: 'Pengurus RW' },
                { value: 'Kader Jumantik', label: 'Kader Jumantik' },
                { value: 'Kader Dasawisma', label: 'Kader Dasawisma' },
                { value: 'Petugas Keamanan', label: 'Petugas Keamanan' },
                { value: 'Petugas Kebersihan', label: 'Petugas Kebersihan' },
              ]}
            />

            <ModernSelectDropdown
              value={sortBy}
              onChange={(val) => setSortBy(val as any)}
              icon={<ArrowUpDown className="w-3.5 h-3.5" />}
              ariaLabel="Urutkan evaluasi"
              options={[
                { value: 'skor_desc', label: 'Skor Tertinggi' },
                { value: 'skor_asc', label: 'Skor Terendah' },
                { value: 'name_asc', label: 'Nama A–Z' },
              ]}
            />
          </div>
        </div>

        <FilterResetBar
          activeCount={
            (searchTerm ? 1 : 0) +
            (filterDivisi !== 'Semua' ? 1 : 0) +
            (sortBy !== 'skor_desc' ? 1 : 0)
          }
          totalCount={evaluasiList.length}
          filteredCount={filteredList.length}
          itemLabel="evaluasi kinerja"
          onReset={() => {
            setSearchTerm('');
            setFilterDivisi('Semua');
            setSortBy('skor_desc');
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Multi-delete notification bar */}
      {selectedIds.length > 0 && canEdit && (
        <div className="bubble-glass p-3 px-4 rounded-2xl border border-rose-200/80 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/40 flex flex-wrap items-center justify-between gap-3 sm:gap-4 animate-in slide-in-from-top-2 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#1D4ED8] dark:bg-rose-600 text-white text-xs font-bold flex items-center justify-center shadow-[0_0_8px_rgba(51,104,160,0.5)]">
              {selectedIds.length}
            </span>
            <span className="text-xs font-bold text-[#1D4ED8] dark:text-rose-200">Data evaluasi kinerja dipilih</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-xs font-semibold text-[#1D4ED8] dark:text-slate-200 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              onClick={(e) => {
                spawnBubbleRipple(e);
                handleDeleteSelected();
              }}
              className="bubble-interactive-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus Terpilih ({selectedIds.length})
            </button>
          </div>
        </div>
      )}

      {/* List of Evaluasi Cards */}
      {paginatedList.length === 0 ? (
        <SearchEmptyState
          keyword={searchTerm}
          onReset={() => {
            setSearchTerm('');
            setFilterDivisi('Semua');
            setSortBy('skor_desc');
            setCurrentPage(1);
          }}
        />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {paginatedList.map((item) => {
          const isSelected = selectedIds.includes(item.id);
          return (
            <div
              key={item.id}
              className={`bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between relative overflow-hidden ${
                isSelected
                  ? 'border-[#1D4ED8] dark:border-sky-500 ring-2 ring-[#1D4ED8]/30 shadow-md bg-white/95 dark:bg-slate-800/95'
                  : 'border-[#BFDBFE] dark:border-slate-700/60 shadow-sm hover:border-[#3B82F6]/40 dark:hover:border-sky-500/50 hover:shadow-md'
              }`}
            >
              {/* Specular bubble sheen */}
              <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-white/40 dark:bg-sky-400/5 pointer-events-none blur-lg transition-transform" />

              <div className="space-y-3.5 relative z-10">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleToggleSelect(item.id)}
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
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DBEAFE]/60 dark:bg-sky-900/40 text-[#1D4ED8] dark:text-sky-300 border border-[#DBEAFE] dark:border-sky-700/50">
                        {item.roleTipe} • {item.periodeBulan}
                      </span>
                      <h3 className="font-extrabold text-base text-[#1D4ED8] dark:text-white mt-1.5 leading-snug">
                        {item.nama}
                      </h3>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-2xl font-black text-[#1D4ED8] dark:text-sky-300">{item.skorAkhir}</span>
                    <p className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase">{item.predikat}</p>
                  </div>
                </div>

                {/* Targets & Realizations */}
                <div className="space-y-1.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-white/75 dark:bg-slate-800/70 border border-[#DBEAFE]/60 dark:border-slate-700">
                    <span className="text-[10px] font-bold text-[#1E40AF] dark:text-sky-400 block uppercase">Target Tugas:</span>
                    <p className="text-[#1D4ED8] dark:text-slate-200 font-medium">{item.targetBulanan}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/75 dark:bg-slate-800/70 border border-[#DBEAFE]/60 dark:border-slate-700">
                    <span className="text-[10px] font-bold text-[#1D4ED8] dark:text-sky-300 block uppercase">Realisasi & Capaian:</span>
                    <p className="text-[#1D4ED8] dark:text-slate-200 font-medium">{item.capaian}</p>
                  </div>
                </div>

                {/* Rubric Breakdown (Disiplin, Kualitas, Inisiatif, Kepuasan) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center">
                  <div className="p-2 rounded-xl bg-[#EFF6FF] dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700">
                    <span className="text-[9px] text-slate-600 dark:text-slate-400 font-bold block">Disiplin (25%)</span>
                    <strong className="text-xs text-[#1D4ED8] dark:text-sky-300">{item.nilaiKedisiplinan}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-[#EFF6FF] dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700">
                    <span className="text-[9px] text-slate-600 dark:text-slate-400 font-bold block">Kualitas (35%)</span>
                    <strong className="text-xs text-[#1D4ED8] dark:text-sky-300">{item.nilaiKualitasKerja}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-[#EFF6FF] dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700">
                    <span className="text-[9px] text-slate-600 dark:text-slate-400 font-bold block">Inisiatif (20%)</span>
                    <strong className="text-xs text-[#1D4ED8] dark:text-sky-300">{item.nilaiInisiatifRespon}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-[#EFF6FF] dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700">
                    <span className="text-[9px] text-slate-600 dark:text-slate-400 font-bold block">Warga (20%)</span>
                    <strong className="text-xs text-[#1D4ED8] dark:text-sky-300">{item.nilaiKepuasanWarga}</strong>
                  </div>
                </div>

                {item.catatanEvaluasi && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 italic bg-white/75 dark:bg-slate-800/70 p-2.5 rounded-xl border border-[#DBEAFE]/60 dark:border-slate-700">
                    "{item.catatanEvaluasi}" — <em>Penilai: {item.dievaluasiOleh}</em>
                  </p>
                )}
              </div>

              {/* Bottom Actions: Single Edit, Single Delete, Kirim Rapor */}
              <div className="pt-3 mt-3 border-t border-[#DBEAFE]/50 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 relative z-10">
                <button
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    const text = `🏆 *HASIL EVALUASI KINERJA BULAN ${item.periodeBulan.toUpperCase()}*\n\nKepada Yth. *${item.nama}* (${item.roleTipe}),\n\nSelamat! Berdasarkan rekapitulasi penilaian kinerja RW 08, Anda memperoleh:\n- Skor Akhir: *${item.skorAkhir} / 100*\n- Predikat: *${item.predikat}*\n- Nilai Disiplin: ${item.nilaiKedisiplinan}\n- Nilai Kualitas Kerja: ${item.nilaiKualitasKerja}\n- Nilai Inisiatif: ${item.nilaiInisiatifRespon}\n- Nilai Kepuasan Warga: ${item.nilaiKepuasanWarga}\n- Catatan Pengurus: "${item.catatanEvaluasi}"\n\nTerima kasih atas dedikasi dan pengabdian luar biasa untuk warga RW 08 Sukamaju.\n_Pengurus RW 08_`;
                    sendWhatsAppMessage('', text);
                  }}
                  className="group bubble-interactive-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 hover:bg-[#1D4ED8] dark:hover:bg-sky-600 text-[#1D4ED8] dark:text-sky-300 hover:text-white text-xs font-bold transition-all shadow-2xs border border-[#DBEAFE]/60 dark:border-slate-700 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5 fill-current" />
                  Kirim Rapor via WA
                </button>

                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        spawnBubbleRipple(e);
                        handleOpenEdit(item);
                      }}
                      className="bubble-interactive-btn p-1.5 rounded-xl text-[#3B82F6] dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-sky-400 hover:bg-white/80 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      title="Edit Nilai Evaluasi"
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
                          name: `Evaluasi ${item.nama}`,
                        });
                      }}
                      className="bubble-interactive-btn p-1.5 rounded-xl text-[#3B82F6] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                      title="Hapus Satuan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Pagination (Max 3 data per halaman) */}
      <Pagination
        currentPage={safeCurrentPage}
        totalPages={totalPages}
        totalItems={filteredList.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="evaluasi kinerja"
      />

      {/* Modal Add / Edit Evaluasi */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 backdrop-blur-md p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bubble-glass w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 my-auto relative">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#2d5d90] to-[#1E3A8A] text-white flex items-center justify-between gap-2 relative z-10 sticky top-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2.5 h-2.5 rounded-full bg-[#BFD8C0] shadow-[0_0_8px_rgba(191,216,192,0.8)] shrink-0" />
                <h3 className="font-bold text-sm sm:text-base truncate">
                  {editingId ? 'Edit Formulir Penilaian Kinerja' : 'Formulir Penilaian Kinerja Aparatur / Kader'}
                </h3>
              </div>
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  setIsModalOpen(false);
                }}
                className="bubble-interactive-btn p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 relative z-10">
              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Nama Aparatur / Kader</label>
                <input
                  type="text"
                  required
                  placeholder="Nama petugas / kader..."
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Divisi / Peran</label>
                  <select
                    value={formData.roleTipe}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        roleTipe: e.target.value as EvaluasiKinerja['roleTipe'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 font-semibold"
                  >
                    <option value="Pengurus RW">Pengurus RW</option>
                    <option value="Kader Jumantik">Kader Jumantik</option>
                    <option value="Kader Dasawisma">Kader Dasawisma</option>
                    <option value="Petugas Keamanan">Petugas Keamanan</option>
                    <option value="Petugas Kebersihan">Petugas Kebersihan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Periode Evaluasi</label>
                  <input
                    type="text"
                    value={formData.periodeBulan}
                    onChange={(e) => setFormData({ ...formData, periodeBulan: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Target Bulanan</label>
                <input
                  type="text"
                  required
                  placeholder="Target tugas yang harus diselesaikan..."
                  value={formData.targetBulanan}
                  onChange={(e) => setFormData({ ...formData, targetBulanan: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Realisasi & Capaian Nyata</label>
                <input
                  type="text"
                  required
                  placeholder="Hasil nyata yang telah dicapai..."
                  value={formData.capaian}
                  onChange={(e) => setFormData({ ...formData, capaian: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 transition-colors"
                />
              </div>

              {/* 4 Assessment Sliders */}
              <div className="p-3.5 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700 space-y-3">
                <p className="text-xs font-bold text-[#1D4ED8] dark:text-sky-300">Skor Rubrik Penilaian (0 - 100)</p>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#3B82F6] dark:text-slate-300">Kedisiplinan & Presensi (Bobot 25%)</span>
                    <strong className="text-[#1D4ED8] dark:text-sky-300">{formData.nilaiKedisiplinan}</strong>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    value={formData.nilaiKedisiplinan}
                    onChange={(e) => setFormData({ ...formData, nilaiKedisiplinan: Number(e.target.value) })}
                    className="w-full accent-[#1D4ED8] dark:accent-sky-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#3B82F6] dark:text-slate-300">Kualitas Kerja & Kerapian (Bobot 35%)</span>
                    <strong className="text-[#1D4ED8] dark:text-sky-300">{formData.nilaiKualitasKerja}</strong>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    value={formData.nilaiKualitasKerja}
                    onChange={(e) => setFormData({ ...formData, nilaiKualitasKerja: Number(e.target.value) })}
                    className="w-full accent-[#1D4ED8] dark:accent-sky-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#3B82F6] dark:text-slate-300">Inisiatif & Respon Masalah (Bobot 20%)</span>
                    <strong className="text-[#1D4ED8] dark:text-sky-300">{formData.nilaiInisiatifRespon}</strong>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    value={formData.nilaiInisiatifRespon}
                    onChange={(e) => setFormData({ ...formData, nilaiInisiatifRespon: Number(e.target.value) })}
                    className="w-full accent-[#1D4ED8] dark:accent-sky-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#3B82F6] dark:text-slate-300">Kepuasan & Tanggapan Warga (Bobot 20%)</span>
                    <strong className="text-[#1D4ED8] dark:text-sky-300">{formData.nilaiKepuasanWarga}</strong>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    value={formData.nilaiKepuasanWarga}
                    onChange={(e) => setFormData({ ...formData, nilaiKepuasanWarga: Number(e.target.value) })}
                    className="w-full accent-[#1D4ED8] dark:accent-sky-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Catatan & Masukan Pembinaan</label>
                <textarea
                  rows={2}
                  placeholder="Apresiasi atau catatan perbaikan..."
                  value={formData.catatanEvaluasi}
                  onChange={(e) => setFormData({ ...formData, catatanEvaluasi: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 transition-colors"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    setIsModalOpen(false);
                  }}
                  className="bubble-interactive-btn px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  onClick={(e) => spawnBubbleRipple(e)}
                  className="bubble-interactive-btn px-5 py-2.5 text-xs font-bold text-white bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1e3c5e] rounded-xl shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Nilai Evaluasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={deleteConfirm.isOpen}
        title={deleteConfirm.type === 'batch' ? 'Hapus Massal Data Evaluasi Kinerja' : 'Hapus Data Evaluasi'}
        itemName={deleteConfirm.name}
        itemCount={deleteConfirm.count || 1}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteConfirm({ isOpen: false, type: 'single' })}
      />
    </div>
  );
};
