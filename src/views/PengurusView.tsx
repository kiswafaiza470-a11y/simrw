import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  MessageCircle,
  Mail,
  Calendar,
  CheckCircle,
  Clock,
  Edit2,
  Trash2,
  X,
  Phone,
  UserCheck,
  CheckSquare,
  Square,
  AlertCircle,
  Shield,
  BadgeCheck,
  MapPin,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { PengurusRW } from '../types';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';

export const PengurusView: React.FC = () => {
  const {
    currentUser,
    isKetuaRT,
    pengurusList,
    addPengurus,
    updatePengurus,
    deletePengurus,
    deleteManyPengurus,
    canManageModule,
    sendWhatsAppMessage,
  } = useRW();

  const lockedRt =
    isKetuaRT && currentUser?.rtNumber && currentUser.rtNumber !== 'Semua RT'
      ? currentUser.rtNumber
      : null;

  const [searchTerm, setSearchTerm] = useState('');
  const [filterRT, setFilterRT] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [sortBy, setSortBy] = useState<'name_asc' | 'rt_asc' | 'kehadiran_desc'>('name_asc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Pagination State (Max 3 data per halaman)
  const PAGE_SIZE = 3;
  const [currentPage, setCurrentPage] = useState(1);

  // Reset page when search or filter changes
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

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<Omit<PengurusRW, 'id'>>({
    nama: '',
    jabatan: 'Ketua RW',
    roleType: 'Ketua RW',
    rt: 'RT 01',
    noHp: '',
    email: '',
    periode: '2024 - 2027',
    statusKeaktifan: 'Aktif',
    tanggalPelantikan: '2024-01-15',
    tugasUtama: '',
    kehadiranRapatPersen: 95,
  });

  const canEdit = canManageModule('pengurus');

  // List of RT 01 to RT 17 (scoped to assigned RT for Ketua RT)
  const allRTs = lockedRt
    ? [lockedRt]
    : Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`);

  const roleOptions = [
    { label: 'Jumantik', defaultTitle: 'Kader Jumantik RW / Koordinator', desc: 'Pemantauan jentik, ABJ, dan PSN 3M Plus' },
    { label: 'Dasawisma', defaultTitle: 'Kader Dasawisma & TP-PKK', desc: 'Pendataan keluarga, gizi balita & posyandu' },
    { label: 'Karang Taruna', defaultTitle: 'Pengurus Karang Taruna RW', desc: 'Kepemudaan, olahraga, seni & kegiatan sosial' },
    { label: 'Ketua RW', defaultTitle: 'Ketua RW', desc: 'Pimpinan umum rukun warga' },
    { label: 'Wakil Ketua RW', defaultTitle: 'Wakil Ketua RW', desc: 'Wakil pimpinan & koordinasi seksi' },
    { label: 'Sekretaris', defaultTitle: 'Sekretaris RW', desc: 'Administrasi, surat-menyurat & kearsipan' },
    { label: 'Bendahara', defaultTitle: 'Bendahara RW', desc: 'Keuangan kas warga & iuran' },
    { label: 'Seksi Keamanan', defaultTitle: 'Ketua Seksi Keamanan & Linmas', desc: 'Siskamling, siskamtibmas & portal' },
    { label: 'Seksi Kebersihan', defaultTitle: 'Ketua Seksi Lingkungan & Kebersihan', desc: 'Armada sampah & kebersihan TPS' },
    { label: 'Seksi Aset', defaultTitle: 'Ketua Seksi Pembangunan & Aset', desc: 'Inventarisasi & pemeliharaan fasilitas' },
    { label: 'Lainnya', defaultTitle: 'Pengurus Seksi', desc: 'Jabatan atau penugasan khusus' },
  ];

  const rtFilterOptions: DropdownOption[] = lockedRt
    ? [{ value: 'Semua', label: lockedRt }]
    : [
        { value: 'Semua', label: 'Semua RT (RT 01 – RT 17)' },
        ...allRTs.map((rt) => ({ value: rt, label: rt })),
      ];

  const statusFilterOptions: DropdownOption[] = [
    { value: 'Semua', label: 'Semua Status' },
    { value: 'Aktif', label: 'Aktif' },
    { value: 'Cuti', label: 'Cuti' },
    { value: 'Purna', label: 'Purna' },
  ];

  const sortOptions: DropdownOption[] = [
    { value: 'name_asc', label: 'Nama (A–Z)' },
    { value: 'rt_asc', label: 'Wilayah RT (01–17)' },
    { value: 'kehadiran_desc', label: 'Kehadiran Tertinggi' },
  ];

  const filteredPengurus = pengurusList
    .filter((p) => {
      const matchesSearch =
        p.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.jabatan.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.tugasUtama.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesRT = filterRT === 'Semua' || p.rt === filterRT;
      const matchesStatus = filterStatus === 'Semua' || p.statusKeaktifan === filterStatus;
      return matchesSearch && matchesRT && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'rt_asc') return a.rt.localeCompare(b.rt) || a.nama.localeCompare(b.nama);
      if (sortBy === 'kehadiran_desc') return (b.kehadiranRapatPersen || 0) - (a.kehadiranRapatPersen || 0);
      return a.nama.localeCompare(b.nama);
    });

  const totalPages = Math.max(1, Math.ceil(filteredPengurus.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedPengurus = filteredPengurus.slice(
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
    if (selectedIds.length === filteredPengurus.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredPengurus.map((p) => p.id));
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
      deletePengurus(deleteConfirm.id);
    } else if (deleteConfirm.type === 'batch') {
      deleteManyPengurus(selectedIds);
      setSelectedIds([]);
    }
    setDeleteConfirm({ isOpen: false, type: 'single' });
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({
      nama: '',
      jabatan: 'Kader Jumantik RW / Koordinator',
      roleType: 'Jumantik',
      rt: lockedRt || 'RT 01',
      noHp: '',
      email: '',
      periode: '2024 - 2027',
      statusKeaktifan: 'Aktif',
      tanggalPelantikan: new Date().toISOString().split('T')[0],
      tugasUtama: 'Pemantauan jentik berkala dan edukasi PSN 3M Plus.',
      kehadiranRapatPersen: 100,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p: PengurusRW) => {
    setEditingId(p.id);
    setFormData({
      nama: p.nama || '',
      jabatan: p.jabatan || '',
      roleType: p.roleType || 'Ketua RW',
      rt: p.rt || 'RT 01',
      noHp: p.noHp || '',
      email: p.email || '',
      periode: p.periode || '2024 - 2027',
      statusKeaktifan: p.statusKeaktifan || 'Aktif',
      tanggalPelantikan: p.tanggalPelantikan || new Date().toISOString().split('T')[0],
      tugasUtama: p.tugasUtama || '',
      kehadiranRapatPersen: p.kehadiranRapatPersen ?? 100,
    });
    setIsModalOpen(true);
  };

  const handleRoleChange = (selectedRoleLabel: string) => {
    const roleObj = roleOptions.find((r) => r.label === selectedRoleLabel);
    setFormData((prev) => ({
      ...prev,
      roleType: selectedRoleLabel as PengurusRW['roleType'],
      jabatan: roleObj ? roleObj.defaultTitle : prev.jabatan,
      tugasUtama: roleObj && !prev.tugasUtama ? roleObj.desc : prev.tugasUtama,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nama.trim() || !formData.jabatan.trim()) return;

    if (editingId) {
      updatePengurus(editingId, formData);
    } else {
      addPengurus(formData);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6 relative">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-[#1D4ED8] dark:text-sky-400 tracking-tight">
              Data Pengurus & Pamong Rukun Warga (RW 08)
            </h2>
            <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6] animate-ping" />
          </div>
          <p className="text-xs sm:text-sm text-[#3B82F6] dark:text-slate-300 mt-0.5">
            Daftar struktur organisasi, masa bakti, peran khusus (Jumantik, Dasawisma, Karang Taruna), dan kontak koordinasi
          </p>
        </div>

        {canEdit && (
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleOpenAdd();
            }}
            className="sim-btn-primary bubble-interactive-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1c3857] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Pengurus Baru
          </button>
        )}
      </div>

      {/* Filter & Batch Actions Bar with Glassmorphic Bubble styling */}
      <div className="bubble-glass-soft p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-800 shadow-2xs backdrop-blur-md relative z-20">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
            {/* Select All Checkbox */}
            {canEdit && filteredPengurus.length > 0 && (
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  handleSelectAll();
                }}
                className="bubble-interactive-btn flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-sky-300 text-xs font-bold transition-all shrink-0 cursor-pointer shadow-2xs"
                title={selectedIds.length === filteredPengurus.length ? 'Batalkan Semua' : 'Pilih Semua'}
              >
                {selectedIds.length === filteredPengurus.length && filteredPengurus.length > 0 ? (
                  <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                ) : (
                  <Square className="w-4 h-4 text-[#3B82F6] dark:text-sky-400" />
                )}
                <span>{selectedIds.length === filteredPengurus.length ? 'Batal Semua' : 'Pilih Semua'}</span>
              </button>
            )}

            <ModernSearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Cari nama pengurus, jabatan, atau peran (Jumantik, Dasawisma, Karang Taruna)..."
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
              ariaLabel="Filter Status Keaktifan"
              className="sm:w-36"
            />
            <ModernSelectDropdown
              value={sortBy}
              onChange={(val) => setSortBy(val as any)}
              options={sortOptions}
              icon={<ArrowUpDown className="w-3.5 h-3.5" />}
              ariaLabel="Urutkan Pengurus"
              className="sm:w-44"
            />
          </div>
        </div>

        <FilterResetBar
          activeCount={(searchTerm.trim() ? 1 : 0) + (filterRT !== 'Semua' ? 1 : 0) + (filterStatus !== 'Semua' ? 1 : 0)}
          totalCount={pengurusList.length}
          filteredCount={filteredPengurus.length}
          itemLabel="pengurus"
          onReset={() => {
            setSearchTerm('');
            setFilterRT('Semua');
            setFilterStatus('Semua');
            setSortBy('name_asc');
          }}
        />
      </div>

      {/* Multi-delete floating action bar */}
      {selectedIds.length > 0 && canEdit && (
        <div className="bubble-glass p-3 px-4 rounded-2xl border border-rose-200/80 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/40 flex flex-wrap items-center justify-between gap-3 sm:gap-4 animate-in slide-in-from-top-2 relative z-10 backdrop-blur-md shadow-sm">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center shadow-xs">
              {selectedIds.length}
            </span>
            <span className="text-xs font-bold text-[#1D4ED8] dark:text-rose-200">Data pengurus dipilih</span>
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

      {/* Grid of Pengurus Cards with bubble-card & bubble-glass */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
        {paginatedPengurus.map((p) => {
          const isSelected = selectedIds.includes(p.id);
          return (
            <div
              key={p.id}
              className={`bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between relative overflow-hidden backdrop-blur-md ${
                isSelected
                  ? 'border-[#1D4ED8] ring-2 ring-[#3B82F6]/40 shadow-md bg-white/95 dark:bg-slate-800/95'
                  : 'border-[#BFDBFE] dark:border-slate-700/60 hover:border-[#3B82F6]/50 dark:hover:border-sky-500/50 shadow-sm'
              }`}
            >
              {/* Decorative top-right bubble sheen */}
              <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-gradient-to-br from-[#3B82F6]/15 via-white/20 dark:via-sky-500/10 to-transparent blur-xs pointer-events-none" />

              <div className="space-y-3 relative z-10">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {/* Checkbox for Multi-select */}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={(e) => {
                          spawnBubbleRipple(e);
                          handleToggleSelect(p.id);
                        }}
                        className="mt-0.5 text-[#3B82F6] dark:text-sky-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 transition-colors cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#1D4ED8]/10 dark:bg-sky-900/50 text-[#1D4ED8] dark:text-sky-300 border border-[#1D4ED8]/20 dark:border-sky-700/50">
                          {p.rt} • {p.periode}
                        </span>
                        {p.roleType && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#3B82F6]/15 dark:bg-blue-900/40 text-[#1D4ED8] dark:text-blue-300 border border-[#3B82F6]/30 dark:border-blue-700/50">
                            {p.roleType}
                          </span>
                        )}
                      </div>
                      <h3 className="font-extrabold text-sm sm:text-base text-[#1D4ED8] dark:text-slate-100 mt-1.5 leading-snug">
                        {p.nama}
                      </h3>
                      <p className="text-xs font-bold text-[#3B82F6] dark:text-sky-400">{p.jabatan}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 shadow-2xs ${
                      p.statusKeaktifan === 'Aktif'
                        ? 'bg-emerald-100/80 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {p.statusKeaktifan}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 bg-white/60 dark:bg-slate-800/70 p-2.5 rounded-xl border border-[#DBEAFE]/50 dark:border-slate-700/60 backdrop-blur-xs">
                  <strong className="text-[#1D4ED8] dark:text-sky-400">Tupoksi:</strong> {p.tugasUtama}
                </p>

                <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#3B82F6] dark:text-sky-400" />
                    <span className="font-medium text-slate-700 dark:text-slate-200">{p.noHp}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Tingkat Kehadiran Rapat:</span>
                    <span className="text-xs font-bold text-[#1D4ED8] dark:text-sky-400">{p.kehadiranRapatPersen}%</span>
                  </div>
                  <div className="w-full bg-[#DBEAFE]/40 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
                    <div className="h-full bg-[#1D4ED8] bg-gradient-to-r from-[#3B82F6] to-[#1D4ED8] rounded-full" style={{ width: `${p.kehadiranRapatPersen}%` }} />
                  </div>
                </div>
              </div>

              {/* Bottom Actions: Single Edit & Single Delete */}
              <div className="pt-3.5 mt-3.5 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 relative z-10">
                <button
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    const text = `Halo Yth. ${p.jabatan} (${p.nama}), saya ingin berkoordinasi terkait urusan administrasi/kegiatan RW 08.`;
                    sendWhatsAppMessage(p.noHp, text);
                  }}
                  className="group bubble-interactive-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 hover:bg-[#1D4ED8] dark:hover:bg-[#1D4ED8] text-[#1D4ED8] dark:text-sky-300 hover:text-white dark:hover:text-white border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5 fill-current" />
                  Chat WhatsApp
                </button>

                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        spawnBubbleRipple(e);
                        handleOpenEdit(p);
                      }}
                      className="bubble-interactive-btn p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Edit Pengurus"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        spawnBubbleRipple(e);
                        setDeleteConfirm({
                          isOpen: true,
                          type: 'single',
                          id: p.id,
                          name: p.nama,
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
            </div>
          );
        })}
      </div>

      {/* Pagination (Max 3 per halaman) */}
      <Pagination
        currentPage={safeCurrentPage}
        totalPages={totalPages}
        totalItems={filteredPengurus.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="pengurus"
      />

      {/* Add / Edit Modal with Bubble Glassmorphism */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto no-print">
          <div className="bubble-glass w-full max-w-lg rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 overflow-hidden my-auto relative max-h-[92dvh] overflow-y-auto">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between relative z-10">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-cyan-300 animate-pulse" />
                <h3 className="font-bold text-base">
                  {editingId ? 'Edit Data Pengurus RW' : 'Tambah Pengurus RW Baru'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 relative z-10">
              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Nama Lengkap & Gelar</label>
                <input
                  type="text"
                  required
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  placeholder="Contoh: Bpk. H. Bambang Sutrisno, M.Si"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              {/* ROLE (JABATAN/HAK AKSES) DROPDOWN WITH JUMANTIK, DASAWISMA, DAN KARANG TARUNA */}
              <div className="p-3.5 rounded-2xl bg-[#3B82F6]/10 dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700 space-y-3">
                <div>
                  <label className="block text-xs font-black text-[#1D4ED8] dark:text-sky-400 mb-1">
                    Pilihan Role (Jabatan / Hak Akses)
                  </label>
                  <p className="text-[11px] text-[#3B82F6] dark:text-slate-300 mb-2">
                    Pilih kategori peran untuk menyesuaikan tugas dan wewenang pengurus:
                  </p>
                  <select
                    value={formData.roleType || 'Ketua RW'}
                    onChange={(e) => handleRoleChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#1D4ED8] dark:text-slate-100 focus:outline-[#1D4ED8]"
                  >
                    <option value="Jumantik">⭐ Jumantik (Kader / Koordinator Pemantau Jentik)</option>
                    <option value="Dasawisma">⭐ Dasawisma (Kader / Penggerak PKK)</option>
                    <option value="Karang Taruna">⭐ Karang Taruna (Pemuda & Kemasyarakatan)</option>
                    <option value="Ketua RW">Ketua RW</option>
                    <option value="Wakil Ketua RW">Wakil Ketua RW</option>
                    <option value="Sekretaris">Sekretaris RW</option>
                    <option value="Bendahara">Bendahara RW</option>
                    <option value="Seksi Keamanan">Seksi Keamanan & Linmas</option>
                    <option value="Seksi Kebersihan">Seksi Kebersihan & Lingkungan</option>
                    <option value="Seksi Aset">Seksi Pembangunan & Aset</option>
                    <option value="Lainnya">Lainnya / Kustom</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Nama Jabatan Spesifik</label>
                  <input
                    type="text"
                    required
                    value={formData.jabatan}
                    onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                    placeholder="Contoh: Koordinator Jumantik RW / Ketua Dasawisma RT 02"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Status Keaktifan</label>
                  <select
                    value={formData.statusKeaktifan}
                    onChange={(e) =>
                      setFormData({ ...formData, statusKeaktifan: e.target.value as 'Aktif' | 'Cuti' | 'Purna' })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Cuti">Cuti</option>
                    <option value="Purna">Purna</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">No. WhatsApp</label>
                  <input
                    type="text"
                    required
                    value={formData.noHp}
                    onChange={(e) => setFormData({ ...formData, noHp: e.target.value })}
                    placeholder="08123456789"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Masa Bakti</label>
                  <input
                    type="text"
                    value={formData.periode}
                    onChange={(e) => setFormData({ ...formData, periode: e.target.value })}
                    placeholder="2024 - 2027"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 focus:outline-[#1D4ED8] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Tugas Pokok & Fungsi (Tupoksi)</label>
                <textarea
                  rows={3}
                  required
                  value={formData.tugasUtama}
                  onChange={(e) => setFormData({ ...formData, tugasUtama: e.target.value })}
                  placeholder="Ringkasan tugas utama pengurus..."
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
        title={deleteConfirm.type === 'batch' ? 'Hapus Massal Data Pengurus' : 'Hapus Data Pengurus'}
        itemName={deleteConfirm.name}
        itemCount={deleteConfirm.count || 1}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteConfirm({ isOpen: false, type: 'single' })}
      />
    </div>
  );
};
