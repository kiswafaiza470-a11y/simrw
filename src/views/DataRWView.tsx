import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Edit2,
  Trash2,
  Phone,
  Users,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  X,
  Eye,
  ShieldCheck,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { RTUnitRecord } from '../types';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import { Pagination } from '../components/Pagination';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';

export const DataRWView: React.FC = () => {
  const {
    rtUnitsList,
    wargaList,
    keluargaList,
    jumantikList,
    addRTUnit,
    updateRTUnit,
    deleteRTUnit,
    isAdmin,
    isPengurusRW,
    isKetuaRT,
    showToast,
  } = useRW();
  const canEdit = isAdmin || isPengurusRW;
  const canAddOrDelete = canEdit && !isKetuaRT;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Aktif' | 'Dalam Pembinaan'>('all');
  const [sortBy, setSortBy] = useState<'rt_asc' | 'warga_desc' | 'kk_desc'>('rt_asc');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 9;

  const statusOptions: DropdownOption[] = [
    { value: 'all', label: 'Semua Status Posko' },
    { value: 'Aktif', label: 'Status: Aktif' },
    { value: 'Dalam Pembinaan', label: 'Status: Dalam Pembinaan' },
  ];

  const sortOptions: DropdownOption[] = [
    { value: 'rt_asc', label: 'Nomor RT (01–17)' },
    { value: 'warga_desc', label: 'Populasi Terbanyak' },
    { value: 'kk_desc', label: 'Target KK Terbanyak' },
  ];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [detailRT, setDetailRT] = useState<RTUnitRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RTUnitRecord | null>(null);
  const [editing, setEditing] = useState<RTUnitRecord | null>(null);
  const [form, setForm] = useState<Omit<RTUnitRecord, 'id'>>({
    nomorRT: 'RT 01',
    ketuaRT: '',
    noHpKetua: '',
    sekretarisRT: '',
    jumlahKKTarget: 45,
    jumlahWargaTerdata: 140,
    alamatSekretariat: '',
    statusPos: 'Aktif',
    catatan: '',
  });

  const filtered = rtUnitsList
    .filter((item) => {
      const q = search.toLowerCase();
      const matchesQ =
        item.nomorRT.toLowerCase().includes(q) ||
        item.ketuaRT.toLowerCase().includes(q) ||
        item.alamatSekretariat.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || item.statusPos === statusFilter;
      return matchesQ && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'warga_desc') return (b.jumlahWargaTerdata || 0) - (a.jumlahWargaTerdata || 0);
      if (sortBy === 'kk_desc') return (b.jumlahKKTarget || 0) - (a.jumlahKKTarget || 0);
      return a.nomorRT.localeCompare(b.nomorRT);
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRT = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const totalKK = rtUnitsList.reduce((acc, r) => acc + (r.jumlahKKTarget || 0), 0);
  const totalWarga = rtUnitsList.reduce((acc, r) => acc + (r.jumlahWargaTerdata || 0), 0);
  const activeCount = rtUnitsList.filter((r) => r.statusPos === 'Aktif').length;

  const openAdd = () => {
    setEditing(null);
    setForm({
      nomorRT: `RT ${String(rtUnitsList.length + 1).padStart(2, '0')}`,
      ketuaRT: '',
      noHpKetua: '',
      sekretarisRT: '',
      jumlahKKTarget: 45,
      jumlahWargaTerdata: 140,
      alamatSekretariat: 'Jl. Anggrek Raya RW 08 Sukamaju',
      statusPos: 'Aktif',
      catatan: '',
    });
    setIsModalOpen(true);
  };

  const openEdit = (item: RTUnitRecord) => {
    setEditing(item);
    setForm({
      nomorRT: item.nomorRT || 'RT 01',
      ketuaRT: item.ketuaRT || '',
      noHpKetua: item.noHpKetua || '',
      sekretarisRT: item.sekretarisRT || '',
      jumlahKKTarget: item.jumlahKKTarget ?? 0,
      jumlahWargaTerdata: item.jumlahWargaTerdata ?? 0,
      alamatSekretariat: item.alamatSekretariat || '',
      statusPos: item.statusPos || 'Aktif',
      catatan: item.catatan || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nomorRT.trim() || !form.ketuaRT.trim()) {
      showToast('Nomor RT dan Nama Ketua RT wajib diisi.', 'error');
      return;
    }
    if (editing) {
      updateRTUnit(editing.id, form);
    } else {
      addRTUnit(form);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            <Building2 className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
                {isAdmin ? 'Manajemen Data RW 08 & Wilayah RT' : 'Manajemen Wilayah RT (RT 01 s/d RT 17)'}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 border border-[#DBEAFE] dark:border-slate-700">
                {rtUnitsList.length} Unit RT
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Koordinasi pimpinan RT, kapasitas kepala keluarga, serta status keaktifan posko wilayah RW 08 Sukamaju.
            </p>
          </div>
        </div>

        {canAddOrDelete && (
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              openAdd();
            }}
            className="sim-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 cursor-pointer shrink-0 bubble-interactive-btn"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Unit RT</span>
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bubble-card p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Unit RT Aktif</p>
          <p className="text-2xl sm:text-3xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">
            {activeCount} <span className="text-xs font-semibold text-slate-400">/ {rtUnitsList.length} RT</span>
          </p>
        </div>
        <div className="bubble-card p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Target Kepala Keluarga</p>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">
            {totalKK.toLocaleString('id-ID')} <span className="text-xs font-semibold text-slate-400">KK</span>
          </p>
        </div>
        <div className="bubble-card p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Warga Terdata Lintas RT</p>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {totalWarga.toLocaleString('id-ID')} <span className="text-xs font-semibold text-slate-400">Jiwa</span>
          </p>
        </div>
      </div>

      {/* Filter & Sort Bar */}
      <div className="relative z-20 bubble-glass p-4 rounded-3xl border border-[#BFDBFE] dark:border-slate-800">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <ModernSearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setCurrentPage(1);
            }}
            placeholder="Cari nomor RT, nama Ketua RT, atau alamat sekretariat..."
            className="sm:col-span-2"
          />
          <ModernSelectDropdown
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val as any);
              setCurrentPage(1);
            }}
            options={statusOptions}
            icon={<Filter className="w-3.5 h-3.5" />}
            ariaLabel="Filter Status Posko"
          />
          <ModernSelectDropdown
            value={sortBy}
            onChange={(val) => {
              setSortBy(val as any);
              setCurrentPage(1);
            }}
            options={sortOptions}
            icon={<ArrowUpDown className="w-3.5 h-3.5" />}
            ariaLabel="Urutkan Unit RT"
          />
        </div>
        <FilterResetBar
          activeCount={(search.trim() ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0)}
          totalCount={rtUnitsList.length}
          filteredCount={filtered.length}
          itemLabel="unit RT"
          onReset={() => {
            setSearch('');
            setStatusFilter('all');
            setSortBy('rt_asc');
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {paginatedRT.map((item) => (
          <div
            key={item.id}
            className="bubble-card p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 font-black text-xs flex items-center justify-center border border-[#DBEAFE] dark:border-slate-700">
                    {item.nomorRT.replace('RT ', '')}
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">{item.nomorRT}</h3>
                    <p className="text-[11px] font-semibold text-[#1D4ED8] dark:text-cyan-400">Ketua: {item.ketuaRT}</p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    item.statusPos === 'Aktif'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                  }`}
                >
                  {item.statusPos === 'Aktif' ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                  {item.statusPos}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{item.noHpKetua || '-'}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{item.alamatSekretariat}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    <strong>{item.jumlahKKTarget}</strong> KK • <strong>{item.jumlahWargaTerdata}</strong> Jiwa
                  </span>
                </div>
              </div>

              {item.catatan && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-[#EFF6FF]/60 dark:bg-slate-800/70 p-2.5 rounded-xl border border-[#DBEAFE]/70 dark:border-slate-700">
                  {item.catatan}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailRT(item)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 hover:text-[#1D4ED8] dark:hover:text-sky-300 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Detail</span>
              </button>
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1D4ED8] dark:text-cyan-400 bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  {canAddOrDelete && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        itemLabel="unit RT"
      />

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base">{editing ? `Edit Data ${editing.nomorRT}` : 'Tambah Unit RT Baru'}</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nomor RT *</label>
                  <input
                    type="text"
                    required
                    disabled={isKetuaRT}
                    value={form.nomorRT}
                    onChange={(e) => setForm({ ...form, nomorRT: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Status Posko</label>
                  <select
                    value={form.statusPos}
                    onChange={(e) => setForm({ ...form, statusPos: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Dalam Pembinaan">Dalam Pembinaan</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nama Ketua RT *</label>
                  <input
                    type="text"
                    required
                    value={form.ketuaRT}
                    onChange={(e) => setForm({ ...form, ketuaRT: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">No. HP / WhatsApp</label>
                  <input
                    type="text"
                    value={form.noHpKetua}
                    onChange={(e) => setForm({ ...form, noHpKetua: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Target Jumlah KK</label>
                  <input
                    type="number"
                    min={0}
                    value={form.jumlahKKTarget}
                    onChange={(e) => setForm({ ...form, jumlahKKTarget: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Jumlah Warga Terdata</label>
                  <input
                    type="number"
                    min={0}
                    value={form.jumlahWargaTerdata}
                    onChange={(e) => setForm({ ...form, jumlahWargaTerdata: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Alamat Sekretariat / Pos RT</label>
                <input
                  type="text"
                  value={form.alamatSekretariat}
                  onChange={(e) => setForm({ ...form, alamatSekretariat: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Catatan Koordinasi</label>
                <textarea
                  rows={2}
                  value={form.catatan}
                  onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer">
                  Batal
                </button>
                <button type="submit" className="sim-btn-primary px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                  Simpan Data RT
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Detail RT Modal with Cross-Referenced Data */}
      {detailRT && (() => {
        const rtWarga = wargaList.filter((w) => w.rt === detailRT.nomorRT);
        const rtKK = keluargaList.filter((k) => k.rt === detailRT.nomorRT);
        const rtJumantik = jumantikList.filter((j) => j.rt === detailRT.nomorRT);
        const totalDiperiksa = rtJumantik.length;
        const totalBebas = rtJumantik.filter((j) => j.statusRumah === 'Bebas Jentik' && !j.temuanJentik).length;
        const abjRate = totalDiperiksa > 0 ? Math.round((totalBebas / totalDiperiksa) * 100) : 100;

        return (
          <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
            <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
              <div className="px-5 py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm sm:text-base">Profil Wilayah {detailRT.nomorRT}</h3>
                  <p className="text-[11px] text-blue-100">Ketua RT: {detailRT.ketuaRT} • {detailRT.statusPos}</p>
                </div>
                <button type="button" onClick={() => setDetailRT(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-3 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700">
                    <span className="text-[10px] text-slate-500 block">Warga (Master / Profil)</span>
                    <strong className="text-base font-black text-[#1D4ED8] dark:text-cyan-400">
                      {rtWarga.length || detailRT.jumlahWargaTerdata}
                    </strong>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700">
                    <span className="text-[10px] text-slate-500 block">KK Tercatat / Target</span>
                    <strong className="text-base font-black text-slate-900 dark:text-slate-100">
                      {rtKK.length} / {detailRT.jumlahKKTarget}
                    </strong>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700">
                    <span className="text-[10px] text-slate-500 block">Indeks ABJ</span>
                    <strong className={`text-base font-black ${abjRate >= 95 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {abjRate}%
                    </strong>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 space-y-1.5">
                  <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" /> Kontak Ketua RT: <strong>{detailRT.noHpKetua || '-'}</strong></p>
                  <p className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" /> Sekretariat: <strong>{detailRT.alamatSekretariat || '-'}</strong></p>
                  <p className="flex items-center gap-2"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Laporan Jumantik Wilayah: <strong>{rtJumantik.length} laporan</strong></p>
                </div>

                {detailRT.catatan && (
                  <p className="p-3 rounded-2xl bg-[#EFF6FF]/60 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-[#DBEAFE] dark:border-slate-700">
                    {detailRT.catatan}
                  </p>
                )}

                <div className="flex justify-end">
                  <button type="button" onClick={() => setDetailRT(null)} className="px-4 py-2 rounded-xl bg-[#1D4ED8] text-white font-bold cursor-pointer">
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Data Unit RT"
        itemName={deleteTarget ? `${deleteTarget.nomorRT} (${deleteTarget.ketuaRT})` : undefined}
        onConfirm={() => {
          if (deleteTarget) deleteRTUnit(deleteTarget.id);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
