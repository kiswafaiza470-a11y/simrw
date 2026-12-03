import React, { useState, useEffect } from 'react';
import {
  Trash2,
  Plus,
  Search,
  Truck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  FileSpreadsheet,
  Trash,
  X,
  Gauge,
  Edit2,
  CheckSquare,
  Square,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { KebersihanRecord } from '../types';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import { SearchEmptyState } from '../components/SearchEmptyState';
import { ModernSearchInput, ModernSelectDropdown, FilterResetBar } from '../components/FilterControls';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

export const KebersihanView: React.FC = () => {
  const {
    kebersihanList,
    addKebersihan,
    updateKebersihan,
    deleteKebersihan,
    deleteManyKebersihan,
    canManageModule,
    sendWhatsAppMessage,
    broadcastWhatsApp,
  } = useRW();

  const [filterTPS, setFilterTPS] = useState('Semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'volume_desc'>('newest');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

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

  // Pagination State (Maksimal 3 data per halaman)
  const pageSize = 3;
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Reset page when filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterTPS, sortBy]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<Omit<KebersihanRecord, 'id'>>({
    namaPetugas: '',
    armada: 'Motor Sampah Roda 3 No. 01',
    ruteJalur: 'RT 01, RT 02, RT 03',
    tanggal: new Date().toISOString().split('T')[0],
    statusPelaksanaan: 'Selesai Diangkut',
    volumeSampahEst: 350,
    kondisiTPS: 'Normal (<50%)',
    catatan: '',
    noHp: '081234567806',
  });

  const canEdit = canManageModule('kebersihan');

  const totalSampah = kebersihanList.reduce((acc, c) => acc + c.volumeSampahEst, 0);
  const isOverload = kebersihanList.some((k) => k.kondisiTPS.includes('Overload'));

  const filteredList = kebersihanList
    .filter((k) => {
      const matchesTPS = filterTPS === 'Semua' || k.kondisiTPS.includes(filterTPS);
      const matchesSearch =
        k.namaPetugas.toLowerCase().includes(searchTerm.toLowerCase()) ||
        k.armada.toLowerCase().includes(searchTerm.toLowerCase()) ||
        k.ruteJalur.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesTPS && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'oldest') return (a.tanggal || '').localeCompare(b.tanggal || '');
      if (sortBy === 'volume_desc') return (b.volumeSampahEst || 0) - (a.volumeSampahEst || 0);
      return (b.tanggal || '').localeCompare(a.tanggal || '');
    });

  // Calculate Pagination
  const totalItems = filteredList.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedList = filteredList.slice(startIndex, endIndex);

  // Checkbox helpers
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    const currentPageIds = paginatedList.map((k) => k.id);
    const allSelectedOnPage = currentPageIds.every((id) => selectedIds.includes(id));
    if (allSelectedOnPage) {
      setSelectedIds((prev) => prev.filter((id) => !currentPageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...currentPageIds])));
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
      deleteKebersihan(deleteConfirm.id);
    } else if (deleteConfirm.type === 'batch') {
      deleteManyKebersihan(selectedIds);
      setSelectedIds([]);
    }
    setDeleteConfirm({ isOpen: false, type: 'single' });
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({
      namaPetugas: '',
      armada: 'Motor Sampah Roda 3 No. 01',
      ruteJalur: 'RT 01, RT 02, RT 03',
      tanggal: new Date().toISOString().split('T')[0],
      statusPelaksanaan: 'Selesai Diangkut',
      volumeSampahEst: 350,
      kondisiTPS: 'Normal (<50%)',
      catatan: '',
      noHp: '081234567806',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: KebersihanRecord) => {
    setEditingId(item.id);
    setFormData({
      namaPetugas: item.namaPetugas || '',
      armada: item.armada || '',
      ruteJalur: item.ruteJalur || '',
      tanggal: item.tanggal || new Date().toISOString().split('T')[0],
      statusPelaksanaan: item.statusPelaksanaan || 'Selesai Diangkut',
      volumeSampahEst: item.volumeSampahEst ?? 0,
      kondisiTPS: item.kondisiTPS || 'Normal (<50%)',
      catatan: item.catatan || '',
      noHp: item.noHp || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.namaPetugas.trim() || !formData.ruteJalur.trim()) return;

    if (editingId) {
      updateKebersihan(editingId, formData);
    } else {
      addKebersihan(formData);
    }
    setIsModalOpen(false);
  };

  const handleBroadcastDLH = () => {
    const text = `🚨 *PERMOHONAN PENGANGKUTAN TRUK DLH KOTA*\n\nKepada Yth. Petugas Dinas Lingkungan Hidup (DLH),\n\nDisampaikan dari Pengurus RW 08 Kelurahan Sukamaju bahwa *Kondisi TPS Sentral RW saat ini telah mencapai batas padat/overload* dengan akumulasi estimasi volume: ${totalSampah} kg.\n\nDimohon bantuan pengiriman armada truk angkut untuk pengosongan kontainer utama TPS RW 08.\nNarahubung Koordinator: 0812-3456-7806 (Bpk. Slamet Riyadi).\n\nTerima kasih.`;
    broadcastWhatsApp(text);
  };

  return (
    <div className="space-y-6 relative">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#1D4ED8] dark:text-sky-400 tracking-tight flex items-center gap-2">
            <span>Data Petugas Kebersihan, Armada & TPS Sentral RW 08</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#3B82F6] dark:bg-sky-400 shadow-[0_0_8px_rgba(102,163,191,0.6)] animate-pulse" />
          </h2>
          <p className="text-xs sm:text-sm text-[#3B82F6] dark:text-slate-300">
            Jadwal operasional motor sampah roda tiga, rute angkutan harian, kapasitas TPS, dan koordinasi DLH
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleBroadcastDLH();
            }}
            className="group bubble-interactive-btn inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-sky-300 text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 fill-current" />
            Panggil Truk DLH
          </button>

          {canEdit && (
            <button
              onClick={(e) => {
                spawnBubbleRipple(e);
                handleOpenAdd();
              }}
              className="sim-btn-primary bubble-interactive-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1e3c5e] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Catat Pengangkutan Sampah
            </button>
          )}
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm space-y-1 relative overflow-hidden group">
          <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-gradient-to-br from-white/40 dark:from-sky-400/10 to-transparent pointer-events-none blur-md group-hover:scale-125 transition-transform" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Akumulasi Sampah Terangkut</span>
            <div className="w-8 h-8 rounded-full bg-[#DBEAFE]/60 dark:bg-sky-900/40 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
            </div>
          </div>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-white">{totalSampah.toLocaleString('id-ID')} kg</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Total sampah warga terdata</p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm space-y-1 relative overflow-hidden group">
          <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-gradient-to-br from-white/40 dark:from-sky-400/10 to-transparent pointer-events-none blur-md group-hover:scale-125 transition-transform" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Status TPS Sentral RW</span>
            <div className="w-8 h-8 rounded-full bg-[#DBEAFE]/60 dark:bg-sky-900/40 flex items-center justify-center shrink-0">
              <Gauge className={`w-4 h-4 ${isOverload ? 'text-rose-500 dark:text-rose-400 animate-pulse' : 'text-[#1D4ED8] dark:text-sky-400'}`} />
            </div>
          </div>
          <p className={`text-2xl font-black ${isOverload ? 'text-rose-600 dark:text-rose-400' : 'text-[#1D4ED8] dark:text-white'}`}>
            {isOverload ? 'Overload (>90%)' : 'Terkendali (75%)'}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            {isOverload ? 'Perlu tindakan cepat angkut ke TPA' : 'Truk DLH dijadwalkan berkala'}
          </p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm space-y-1 relative overflow-hidden group">
          <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-gradient-to-br from-white/40 dark:from-sky-400/10 to-transparent pointer-events-none blur-md group-hover:scale-125 transition-transform" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Total Entri Pelayanan</span>
            <div className="w-8 h-8 rounded-full bg-[#DBEAFE]/60 dark:bg-sky-900/40 flex items-center justify-center shrink-0">
              <Truck className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
            </div>
          </div>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-white">{kebersihanList.length} Catatan</p>
          <p className="text-[11px] text-[#1D4ED8] dark:text-sky-300 font-semibold">2 Motor Roda Tiga, Gerobak, Truk DLH</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bubble-glass-soft p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/50 shadow-xs backdrop-blur-md relative z-20">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <ModernSearchInput
            value={searchTerm}
            onChange={(val) => {
              setSearchTerm(val);
              setCurrentPage(1);
            }}
            placeholder="Cari armada, rute RT, atau nama petugas..."
            className="flex-1 min-w-0"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:w-[360px] shrink-0">
            <ModernSelectDropdown
              value={filterTPS}
              onChange={(val) => {
                setFilterTPS(val);
                setCurrentPage(1);
              }}
              icon={<Filter className="w-3.5 h-3.5" />}
              ariaLabel="Filter status TPS"
              options={[
                { value: 'Semua', label: 'Semua Status TPS' },
                { value: 'Normal', label: 'Normal (<50%)' },
                { value: 'Padat', label: 'Padat (75%)' },
                { value: 'Overload', label: 'Overload (>90%)' },
              ]}
            />

            <ModernSelectDropdown
              value={sortBy}
              onChange={(val) => {
                setSortBy(val as any);
                setCurrentPage(1);
              }}
              icon={<ArrowUpDown className="w-3.5 h-3.5" />}
              ariaLabel="Urutkan log kebersihan"
              options={[
                { value: 'newest', label: 'Terbaru' },
                { value: 'oldest', label: 'Terlama' },
                { value: 'volume_desc', label: 'Volume Tertinggi' },
              ]}
            />
          </div>
        </div>

        <FilterResetBar
          activeCount={
            (searchTerm ? 1 : 0) +
            (filterTPS !== 'Semua' ? 1 : 0) +
            (sortBy !== 'newest' ? 1 : 0)
          }
          totalCount={kebersihanList.length}
          filteredCount={filteredList.length}
          itemLabel="catatan pengangkutan"
          onReset={() => {
            setSearchTerm('');
            setFilterTPS('Semua');
            setSortBy('newest');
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
            <span className="text-xs font-bold text-[#1D4ED8] dark:text-rose-200">Data pengangkutan sampah dipilih</span>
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

      {/* Table of Records with Checkboxes and Actions */}
      <div className="bubble-glass rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm overflow-hidden backdrop-blur-md">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse">
            <thead>
              <tr className="bg-[#3B82F6]/10 dark:bg-slate-800/80 border-b border-[#DBEAFE]/60 dark:border-slate-700 text-[11px] font-bold text-[#1E40AF] dark:text-sky-300 uppercase tracking-wider">
                {canEdit && (
                  <th className="py-3 px-3 w-10 text-center">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 transition-colors cursor-pointer"
                      title="Pilih Halaman Ini"
                    >
                      {paginatedList.length > 0 && paginatedList.every((k) => selectedIds.includes(k.id)) ? (
                        <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                )}
                <th className="py-3 px-4">Tanggal & Armada</th>
                <th className="py-3 px-4">Petugas / Driver</th>
                <th className="py-3 px-4">Rute Wilayah</th>
                <th className="py-3 px-4">Status & Volume</th>
                <th className="py-3 px-4">Kondisi TPS</th>
                <th className="py-3 px-4">Catatan Operasional</th>
                {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {paginatedList.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="p-4">
                    <SearchEmptyState
                      keyword={searchTerm}
                      onReset={() => {
                        setSearchTerm('');
                        setFilterTPS('Semua');
                        setSortBy('newest');
                        setCurrentPage(1);
                      }}
                    />
                  </td>
                </tr>
              ) : (
                paginatedList.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-[#EFF6FF] dark:hover:bg-slate-800/60 transition-colors ${
                        isSelected ? 'bg-[#EFF6FF] dark:bg-sky-950/30' : ''
                      }`}
                    >
                      {canEdit && (
                        <td className="py-3.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleSelect(item.id)}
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
                        <p className="font-bold text-[#1D4ED8] dark:text-white">{item.armada}</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">{item.tanggal}</p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-bold text-[#1D4ED8] dark:text-slate-200">{item.namaPetugas}</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">{item.noHp}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-[#1D4ED8] dark:text-sky-300">{item.ruteJalur}</span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            item.statusPelaksanaan === 'Selesai Diangkut'
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                              : item.statusPelaksanaan === 'Kendala Armada'
                              ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                              : 'bg-sky-50 dark:bg-sky-950/50 text-[#1D4ED8] dark:text-sky-300 border-sky-200 dark:border-sky-800/60'
                          }`}
                        >
                          {item.statusPelaksanaan}
                        </span>
                        <p className="text-[11px] font-black text-[#1D4ED8] dark:text-sky-300 mt-1">{item.volumeSampahEst} kg</p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            item.kondisiTPS.includes('Overload')
                              ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60 animate-pulse'
                              : item.kondisiTPS.includes('Padat')
                              ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                              : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                          }`}
                        >
                          {item.kondisiTPS}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs text-slate-600 dark:text-slate-300">
                        <p className="text-[11px] line-clamp-2">{item.catatan}</p>
                      </td>

                      {canEdit && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleOpenEdit(item)}
                              className="p-1.5 rounded-lg text-[#3B82F6] dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-sky-400 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 transition-colors cursor-pointer"
                              title="Edit Data"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setDeleteConfirm({
                                  isOpen: true,
                                  type: 'single',
                                  id: item.id,
                                  name: `${item.armada} (${item.namaPetugas})`,
                                })
                              }
                              className="p-1.5 rounded-lg text-[#3B82F6] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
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
        currentPage={validCurrentPage}
        totalPages={totalPages}
        totalItems={totalItems}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        itemLabel="log kebersihan"
      />

      {/* Modal Add / Edit Log */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 backdrop-blur-md p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bubble-glass w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 my-auto relative">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#2d5d90] to-[#1E3A8A] text-white flex items-center justify-between gap-2 relative z-10 sticky top-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2.5 h-2.5 rounded-full bg-[#BFD8C0] shadow-[0_0_8px_rgba(191,216,192,0.8)] shrink-0" />
                <h3 className="font-bold text-sm sm:text-base truncate">
                  {editingId ? 'Edit Log Kebersihan & Armada TPS' : 'Catat Log Kebersihan & Armada TPS'}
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
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Nama Petugas / Driver</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Slamet Riyadi / Kardianto"
                  value={formData.namaPetugas}
                  onChange={(e) => setFormData({ ...formData, namaPetugas: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Armada Angkutan</label>
                  <select
                    value={formData.armada}
                    onChange={(e) => setFormData({ ...formData, armada: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  >
                    <option value="Motor Sampah Roda 3 No. 01">Motor Sampah Roda 3 No. 01</option>
                    <option value="Motor Sampah Roda 3 No. 02">Motor Sampah Roda 3 No. 02</option>
                    <option value="Gerobak Manual RT 04-05">Gerobak Manual RT 04-05</option>
                    <option value="Truk Angkut DLH Pemkot">Truk Angkut DLH Pemkot</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Rute Wilayah</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: RT 01, RT 02, RT 03"
                    value={formData.ruteJalur}
                    onChange={(e) => setFormData({ ...formData, ruteJalur: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Status Pengangkutan</label>
                  <select
                    value={formData.statusPelaksanaan}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        statusPelaksanaan: e.target.value as KebersihanRecord['statusPelaksanaan'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  >
                    <option value="Selesai Diangkut">Selesai Diangkut</option>
                    <option value="Sedang Berjalan">Sedang Berjalan</option>
                    <option value="Jadwal Sore">Jadwal Sore</option>
                    <option value="Kendala Armada">Kendala Armada</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Kondisi TPS Sentral</label>
                  <select
                    value={formData.kondisiTPS}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        kondisiTPS: e.target.value as KebersihanRecord['kondisiTPS'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  >
                    <option value="Normal (<50%)">Normal (&lt;50%)</option>
                    <option value="Padat (75%)">Padat (75%)</option>
                    <option value="Overload (>90%)">Overload (&gt;90%)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Estimasi Volume Sampah (kg)</label>
                  <input
                    type="number"
                    min="10"
                    required
                    value={formData.volumeSampahEst}
                    onChange={(e) => setFormData({ ...formData, volumeSampahEst: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">No. WhatsApp Petugas</label>
                  <input
                    type="text"
                    required
                    placeholder="08123456789"
                    value={formData.noHp}
                    onChange={(e) => setFormData({ ...formData, noHp: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#DBEAFE]/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Catatan Tambahan</label>
                <textarea
                  rows={2}
                  placeholder="Catatan kebersihan lingkungan..."
                  value={formData.catatan}
                  onChange={(e) => setFormData({ ...formData, catatan: e.target.value })}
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
                  {editingId ? 'Simpan Pembaruan' : 'Simpan Laporan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={deleteConfirm.isOpen}
        title={deleteConfirm.type === 'batch' ? 'Hapus Massal Log Kebersihan' : 'Hapus Log Kebersihan'}
        itemName={deleteConfirm.name}
        itemCount={deleteConfirm.count || 1}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteConfirm({ isOpen: false, type: 'single' })}
      />
    </div>
  );
};
