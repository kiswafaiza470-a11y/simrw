import React, { useState, useEffect } from 'react';
import {
  Shield,
  Plus,
  Search,
  Clock,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Radio,
  PhoneCall,
  MessageCircle,
  Trash2,
  Edit2,
  X,
  FileCheck,
  CheckSquare,
  Square,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { KeamananRecord } from '../types';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import { SearchEmptyState } from '../components/SearchEmptyState';
import { ModernSearchInput, ModernSelectDropdown, FilterResetBar } from '../components/FilterControls';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

export const KeamananView: React.FC = () => {
  const {
    keamananList,
    addKeamanan,
    updateKeamanan,
    deleteKeamanan,
    deleteManyKeamanan,
    canManageModule,
    sendWhatsAppMessage,
    broadcastWhatsApp,
  } = useRW();

  const [filterShift, setFilterShift] = useState('Semua');
  const [filterKondisi, setFilterKondisi] = useState('Semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'kondisi'>('newest');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Pagination State (Max 3 data per halaman)
  const PAGE_SIZE = 3;
  const [currentPage, setCurrentPage] = useState(1);

  // Reset page when filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterShift, filterKondisi, sortBy]);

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
  const [formData, setFormData] = useState<Omit<KeamananRecord, 'id'>>({
    namaPetugas: '',
    regu: 'Regu Rajawali (Shift 1)',
    shift: 'Pagi (07:00 - 15:00)',
    lokasiPos: 'Pos Utama Gerbang Utama',
    tanggal: new Date().toISOString().split('T')[0],
    statusKehadiran: 'Hadir',
    kondisiKeamanan: 'Aman Terkendali',
    catatanPatroli: '',
    noHp: '',
    kelengkapanJaga: ['HT / Walkie Talkie', 'Buku Tamu', 'Senter'],
  });

  const canEdit = canManageModule('keamanan');

  const hadirCount = keamananList.filter((k) => k.statusKehadiran === 'Hadir' || k.statusKehadiran === 'Patroli').length;
  const insidenCount = keamananList.filter((k) => k.kondisiKeamanan !== 'Aman Terkendali').length;

  const filteredList = keamananList
    .filter((k) => {
      const matchesShift = filterShift === 'Semua' || k.shift.includes(filterShift);
      const matchesKondisi = filterKondisi === 'Semua' || k.kondisiKeamanan === filterKondisi;
      const matchesSearch =
        k.namaPetugas.toLowerCase().includes(searchTerm.toLowerCase()) ||
        k.lokasiPos.toLowerCase().includes(searchTerm.toLowerCase()) ||
        k.catatanPatroli.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesShift && matchesKondisi && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'oldest') return (a.tanggal || '').localeCompare(b.tanggal || '');
      if (sortBy === 'kondisi') {
        const score = (k: string) => (k === 'Aman Terkendali' ? 1 : 0);
        return score(a.kondisiKeamanan) - score(b.kondisiKeamanan);
      }
      return (b.tanggal || '').localeCompare(a.tanggal || '');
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
      setSelectedIds(filteredList.map((k) => k.id));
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
      deleteKeamanan(deleteConfirm.id);
    } else if (deleteConfirm.type === 'batch') {
      deleteManyKeamanan(selectedIds);
      setSelectedIds([]);
    }
    setDeleteConfirm({ isOpen: false, type: 'single' });
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({
      namaPetugas: '',
      regu: 'Regu Rajawali (Shift 1)',
      shift: 'Pagi (07:00 - 15:00)',
      lokasiPos: 'Pos Utama Gerbang Utama',
      tanggal: new Date().toISOString().split('T')[0],
      statusKehadiran: 'Hadir',
      kondisiKeamanan: 'Aman Terkendali',
      catatanPatroli: '',
      noHp: '081299887701',
      kelengkapanJaga: ['HT / Walkie Talkie', 'Buku Tamu', 'Senter'],
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: KeamananRecord) => {
    setEditingId(item.id);
    setFormData({
      namaPetugas: item.namaPetugas || '',
      regu: item.regu || '',
      shift: item.shift || 'Pagi (07:00 - 15:00)',
      lokasiPos: item.lokasiPos || '',
      tanggal: item.tanggal || new Date().toISOString().split('T')[0],
      statusKehadiran: item.statusKehadiran || 'Hadir',
      kondisiKeamanan: item.kondisiKeamanan || 'Aman Terkendali',
      catatanPatroli: item.catatanPatroli || '',
      noHp: item.noHp || '',
      kelengkapanJaga: item.kelengkapanJaga || [],
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.namaPetugas.trim() || !formData.catatanPatroli.trim()) return;

    if (editingId) {
      updateKeamanan(editingId, formData);
    } else {
      addKeamanan(formData);
    }
    setIsModalOpen(false);
  };

  const handleBroadcastKeamanan = () => {
    const text = `🛡️ *LAPORAN SITUASI KAMTIBMAS RW 08*\nTanggal: ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}\n\n*Status Keamanan Lingkungan:*\n- Petugas Jaga: ${hadirCount} Personil Linmas Aktif\n- Kondisi Umum: Aman Kondusif\n- Penutupan Portal Malam: Pukul 23.00 WIB\n\nBagi warga yang menerima tamu menginap lebih dari 1x24 jam, harap lapor ke pos keamanan atau ketua RT setempat.\nKontak Darurat Posko: 0812-3456-7805.\n\n_Koordinator Keamanan & Ketertiban RW 08_`;
    broadcastWhatsApp(text);
  };

  return (
    <div className="space-y-6 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-[#1D4ED8] dark:text-sky-400 tracking-tight">
              Data Petugas Keamanan, Linmas & Siskamling RW 08
            </h2>
            <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6] animate-ping" />
          </div>
          <p className="text-xs sm:text-sm text-[#3B82F6] dark:text-slate-300 mt-0.5">
            Jadwal 3 shift ronda poskamling, presensi jaga, log patroli, dan mitigasi insiden lingkungan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleBroadcastKeamanan();
            }}
            className="bubble-interactive-btn inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-sky-300 text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 fill-current" />
            Laporan Situasi WA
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
              Catat Presensi & Log Jaga
            </button>
          )}
        </div>
      </div>

      {/* Metric Cards with bubble-card & bubble-glass */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 relative z-10">
        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-6 -right-6 w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500/10 to-transparent blur-xs pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Petugas Bertugas Hari Ini</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-sky-400">{hadirCount} Personil</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Regu Rajawali, Garuda, Cendrawasih</p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-6 -right-6 w-16 h-16 rounded-full bg-gradient-to-br from-[#3B82F6]/15 to-transparent blur-xs pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Status Portal & Pos Kamling</span>
            <Radio className="w-4 h-4 text-[#3B82F6] dark:text-sky-400 animate-pulse" />
          </div>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-sky-400">3 Pos Pantau</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Pos Utama, Pos RT 03, Pos Lapangan</p>
        </div>

        <div className="bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700/60 shadow-sm relative overflow-hidden backdrop-blur-md space-y-1">
          <div className="absolute -top-6 -right-6 w-16 h-16 rounded-full bg-gradient-to-br from-amber-500/10 to-transparent blur-xs pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Catatan Insiden Khusus</span>
            <AlertTriangle className={`w-4 h-4 ${insidenCount > 0 ? 'text-amber-500 dark:text-amber-400' : 'text-slate-400'}`} />
          </div>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-sky-400">{insidenCount} Catatan</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold">Semua insiden tertangani baik</p>
        </div>
      </div>

      {/* Emergency Contacts Strip with Bubble Glassmorphism */}
      <div className="bubble-glass p-4 rounded-3xl border border-[#BFDBFE]/60 dark:border-slate-700/60 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8]/90 to-[#1E3A8A]/90 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-md relative overflow-hidden z-10 backdrop-blur-md">
        <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/10 blur-md pointer-events-none" />
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center ring-2 ring-white/30 shadow-xs">
            <PhoneCall className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="font-bold text-sm">Saluran Siaga Darurat Kamtibmas RW 08</h4>
            <p className="text-xs text-white/80">Hubungi langsung posko keamanan, Babinsa TNI, atau Bhabinkamtibmas Polri</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap relative z-10">
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              sendWhatsAppMessage('081234567805', '🚨 DARURAT KEAMANAN: Membutuhkan kehadiran petugas Linmas RW 08 segera!');
            }}
            className="bubble-interactive-btn px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-300 border border-blue-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 fill-current" />
            Danru Linmas (Joko)
          </button>

          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              sendWhatsAppMessage('081299880011', 'Lapor Bapak Babinsa/Bhabinkamtibmas dari Pengurus RW 08 Sukamaju.');
            }}
            className="bubble-interactive-btn px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-semibold transition-all border border-white/30 cursor-pointer"
          >
            Babinsa / Polsek
          </button>
        </div>
      </div>

      {/* Filter and Search Bar with Select All */}
      <div className="bubble-glass-soft p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-800 shadow-2xs backdrop-blur-md relative z-20">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 flex-1 min-w-0">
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
              placeholder="Cari petugas, lokasi pos jaga, atau catatan patroli..."
              className="flex-1 min-w-[200px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 lg:w-[500px] shrink-0">
            <ModernSelectDropdown
              value={filterShift}
              onChange={setFilterShift}
              icon={<Clock className="w-3.5 h-3.5" />}
              ariaLabel="Filter shift ronda"
              options={[
                { value: 'Semua', label: 'Semua Shift' },
                { value: 'Pagi', label: 'Shift Pagi (07:00-15:00)' },
                { value: 'Sore', label: 'Shift Sore (15:00-23:00)' },
                { value: 'Malam', label: 'Shift Malam (23:00-07:00)' },
              ]}
            />

            <ModernSelectDropdown
              value={filterKondisi}
              onChange={setFilterKondisi}
              icon={<Filter className="w-3.5 h-3.5" />}
              ariaLabel="Filter kondisi keamanan"
              options={[
                { value: 'Semua', label: 'Semua Kondisi' },
                { value: 'Aman Terkendali', label: 'Aman Terkendali' },
                { value: 'Tamu Wajib Lapor', label: 'Tamu Wajib Lapor' },
                { value: 'Peringatan Portal', label: 'Peringatan Portal' },
                { value: 'Insiden Diselesaikan', label: 'Insiden Diselesaikan' },
              ]}
            />

            <ModernSelectDropdown
              value={sortBy}
              onChange={(val) => setSortBy(val as any)}
              icon={<ArrowUpDown className="w-3.5 h-3.5" />}
              ariaLabel="Urutkan log keamanan"
              options={[
                { value: 'newest', label: 'Terbaru' },
                { value: 'oldest', label: 'Terlama' },
                { value: 'kondisi', label: 'Prioritas Insiden' },
              ]}
            />
          </div>
        </div>

        <FilterResetBar
          activeCount={
            (searchTerm ? 1 : 0) +
            (filterShift !== 'Semua' ? 1 : 0) +
            (filterKondisi !== 'Semua' ? 1 : 0) +
            (sortBy !== 'newest' ? 1 : 0)
          }
          totalCount={keamananList.length}
          filteredCount={filteredList.length}
          itemLabel="log patroli"
          onReset={() => {
            setSearchTerm('');
            setFilterShift('Semua');
            setFilterKondisi('Semua');
            setSortBy('newest');
            setCurrentPage(1);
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
            <span className="text-xs font-bold text-[#1D4ED8] dark:text-rose-200">Data log keamanan dipilih</span>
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

      {/* Grid of Security Logs with bubble-card and bubble-glass */}
      {paginatedList.length === 0 ? (
        <SearchEmptyState
          keyword={searchTerm}
          onReset={() => {
            setSearchTerm('');
            setFilterShift('Semua');
            setFilterKondisi('Semua');
            setSortBy('newest');
            setCurrentPage(1);
          }}
        />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
        {paginatedList.map((item) => {
          const isSelected = selectedIds.includes(item.id);
          return (
            <div
              key={item.id}
              className={`bubble-card bubble-glass p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between relative overflow-hidden backdrop-blur-md ${
                isSelected
                  ? 'border-[#1D4ED8] ring-2 ring-[#3B82F6]/40 shadow-md bg-white/95 dark:bg-slate-800/95'
                  : 'border-[#BFDBFE] dark:border-slate-700/60 hover:border-[#3B82F6]/50 dark:hover:border-sky-500/50 shadow-sm'
              }`}
            >
              <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-gradient-to-br from-[#3B82F6]/15 via-white/20 dark:via-sky-500/10 to-transparent blur-xs pointer-events-none" />

              <div className="space-y-3 relative z-10">
                <div className="flex items-start justify-between gap-2">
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
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#1D4ED8]/10 dark:bg-sky-900/50 text-[#1D4ED8] dark:text-sky-300 border border-[#1D4ED8]/20 dark:border-sky-700/50">
                        {item.shift.split(' ')[0]} Shift
                      </span>
                      <h3 className="font-extrabold text-base text-[#1D4ED8] dark:text-slate-100 mt-1.5">{item.namaPetugas}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">{item.regu}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.8 rounded-full shadow-2xs shrink-0 ${
                      item.kondisiKeamanan === 'Aman Terkendali'
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60'
                        : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60'
                    }`}
                  >
                    {item.kondisiKeamanan}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#3B82F6] dark:text-sky-400 shrink-0" />
                    <span>{item.lokasiPos}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#3B82F6] dark:text-sky-400 shrink-0" />
                    <span>{item.tanggal} • {item.shift}</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/70 border border-[#DBEAFE]/60 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-300 backdrop-blur-xs">
                  <strong className="text-[#1D4ED8] dark:text-sky-400 block mb-0.5">Catatan Patroli:</strong>
                  <p className="leading-relaxed">{item.catatanPatroli}</p>
                </div>

                <div className="flex flex-wrap gap-1">
                  {item.kelengkapanJaga.map((eq, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md bg-[#3B82F6]/10 dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 text-[10px] font-semibold border border-[#3B82F6]/20 dark:border-slate-700"
                    >
                      ✓ {eq}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3.5 mt-3.5 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 relative z-10">
                <button
                  onClick={(e) => {
                    spawnBubbleRipple(e);
                    const text = `Halo Pak ${item.namaPetugas}, koordinasi piket ronda pos keamanan RW 08.`;
                    sendWhatsAppMessage(item.noHp, text);
                  }}
                  className="group bubble-interactive-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 hover:bg-[#1D4ED8] dark:hover:bg-[#1D4ED8] text-[#1D4ED8] dark:text-sky-300 hover:text-white dark:hover:text-white border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5 fill-current" />
                  WhatsApp Petugas
                </button>

                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        spawnBubbleRipple(e);
                        handleOpenEdit(item);
                      }}
                      className="bubble-interactive-btn p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Edit Log Jaga"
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
                          name: `Petugas ${item.namaPetugas}`,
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
      )}

      {/* Pagination (Max 3 data per halaman) */}
      <Pagination
        currentPage={safeCurrentPage}
        totalPages={totalPages}
        totalItems={filteredList.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="log keamanan"
      />

      {/* Modal Add / Edit Presensi with Bubble Glass */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto no-print">
          <div className="bubble-glass w-full max-w-lg rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 overflow-hidden my-auto relative max-h-[92dvh] overflow-y-auto">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between relative z-10">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Shield className="w-5 h-5 text-cyan-300 shrink-0" />
                <span>{editingId ? 'Edit Presensi & Log Jaga Keamanan' : 'Catat Presensi & Log Jaga Keamanan'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Nama Petugas Linmas</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Joko Susilo / Mulyadi"
                  value={formData.namaPetugas}
                  onChange={(e) => setFormData({ ...formData, namaPetugas: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Regu Linmas</label>
                  <select
                    value={formData.regu}
                    onChange={(e) => setFormData({ ...formData, regu: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-blue-600"
                  >
                    <option value="Regu Rajawali (Shift 1)">Regu Rajawali (Shift 1)</option>
                    <option value="Regu Garuda (Shift 2)">Regu Garuda (Shift 2)</option>
                    <option value="Regu Cendrawasih (Shift 3)">Regu Cendrawasih (Shift 3)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Waktu Shift</label>
                  <select
                    value={formData.shift}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        shift: e.target.value as KeamananRecord['shift'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-blue-600"
                  >
                    <option value="Pagi (07:00 - 15:00)">Pagi (07:00 - 15:00)</option>
                    <option value="Sore (15:00 - 23:00)">Sore (15:00 - 23:00)</option>
                    <option value="Malam (23:00 - 07:00)">Malam (23:00 - 07:00)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Lokasi Pos Jaga</label>
                  <select
                    value={formData.lokasiPos}
                    onChange={(e) => setFormData({ ...formData, lokasiPos: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-blue-600"
                  >
                    <option value="Pos Utama Gerbang Utama">Pos Utama Gerbang Utama</option>
                    <option value="Pos Ronda RT 03">Pos Ronda RT 03</option>
                    <option value="Pos Pantau Lapangan RT 06">Pos Pantau Lapangan RT 06</option>
                    <option value="Patroli Keliling Seluruh RT">Patroli Keliling Seluruh RT</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Kondisi Keamanan</label>
                  <select
                    value={formData.kondisiKeamanan}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        kondisiKeamanan: e.target.value as KeamananRecord['kondisiKeamanan'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-blue-600"
                  >
                    <option value="Aman Terkendali">Aman Terkendali</option>
                    <option value="Tamu Wajib Lapor">Tamu Wajib Lapor</option>
                    <option value="Peringatan Portal">Peringatan Portal</option>
                    <option value="Insiden Diselesaikan">Insiden Diselesaikan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">No. WhatsApp Petugas</label>
                <input
                  type="text"
                  required
                  placeholder="08123456789"
                  value={formData.noHp}
                  onChange={(e) => setFormData({ ...formData, noHp: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-400 mb-1">Catatan Patroli / Kejadian</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Tuliskan hasil pemantauan lingkungan, portal, dan situasi warga..."
                  value={formData.catatanPatroli}
                  onChange={(e) => setFormData({ ...formData, catatanPatroli: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-blue-600"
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
                  {editingId ? 'Simpan Pembaruan' : 'Simpan Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={deleteConfirm.isOpen}
        title={deleteConfirm.type === 'batch' ? 'Hapus Massal Log Keamanan' : 'Hapus Log Keamanan'}
        itemName={deleteConfirm.name}
        itemCount={deleteConfirm.count || 1}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteConfirm({ isOpen: false, type: 'single' })}
      />
    </div>
  );
};
