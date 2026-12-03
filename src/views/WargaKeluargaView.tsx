import React, { useState } from 'react';
import {
  Users,
  FolderHeart,
  Plus,
  Edit2,
  Trash2,
  Phone,
  Home,
  ShieldAlert,
  X,
  UserCheck,
  Eye,
  MapPin,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { KeluargaAnggota, KeluargaRecord, WargaRecord } from '../types';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import { Pagination } from '../components/Pagination';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';
import { SearchEmptyState } from '../components/SearchEmptyState';

interface WargaKeluargaViewProps {
  mode: 'warga' | 'keluarga';
}

export const WargaKeluargaView: React.FC<WargaKeluargaViewProps> = ({ mode }) => {
  const {
    currentUser,
    isAdmin,
    isPengurusRW,
    isKetuaRT,
    isWarga,
    wargaList,
    keluargaList,
    addWarga,
    updateWarga,
    deleteWarga,
    addKeluarga,
    updateKeluarga,
    deleteKeluarga,
    showToast,
  } = useRW();

  const isStaff = isAdmin || isPengurusRW;
  const lockedRt =
    isKetuaRT && currentUser?.rtNumber && currentUser.rtNumber !== 'Semua RT'
      ? currentUser.rtNumber
      : null;

  const [search, setSearch] = useState('');
  const [rtFilter, setRtFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'name_asc' | 'rt_asc' | 'newest' | 'members_desc'>('name_asc');
  const [wargaPage, setWargaPage] = useState(1);
  const [kkPage, setKkPage] = useState(1);

  const rtFilterOptions: DropdownOption[] = lockedRt
    ? [{ value: 'all', label: lockedRt }]
    : [
        { value: 'all', label: 'Semua Wilayah RT' },
        ...Array.from({ length: 17 }, (_, i) => {
          const rt = `RT ${String(i + 1).padStart(2, '0')}`;
          return { value: rt, label: rt };
        }),
      ];

  const wargaSortOptions: DropdownOption[] = [
    { value: 'name_asc', label: 'Nama Warga (A–Z)' },
    { value: 'rt_asc', label: 'Wilayah RT (01–17)' },
    { value: 'newest', label: 'Data Terbaru' },
  ];

  const kkSortOptions: DropdownOption[] = [
    { value: 'name_asc', label: 'Kepala Keluarga (A–Z)' },
    { value: 'rt_asc', label: 'Wilayah RT (01–17)' },
    { value: 'members_desc', label: 'Anggota Terbanyak' },
    { value: 'newest', label: 'Data Terbaru' },
  ];

  const [detailWarga, setDetailWarga] = useState<WargaRecord | null>(null);
  const [detailKK, setDetailKK] = useState<KeluargaRecord | null>(null);
  const [deleteWargaTarget, setDeleteWargaTarget] = useState<WargaRecord | null>(null);
  const [deleteKKTarget, setDeleteKKTarget] = useState<KeluargaRecord | null>(null);

  // Warga Modal State
  const [isWargaModalOpen, setIsWargaModalOpen] = useState(false);
  const [editingWarga, setEditingWarga] = useState<WargaRecord | null>(null);
  const [wargaForm, setWargaForm] = useState<Omit<WargaRecord, 'id'>>({
    nik: '',
    noKK: '',
    namaLengkap: '',
    jenisKelamin: 'Laki-laki',
    rt: 'RT 01',
    alamat: '',
    noHp: '',
    pekerjaan: '',
    statusTinggal: 'Tetap',
    statusKependudukan: 'Aktif',
  });

  // Keluarga Modal State
  const [isKKModalOpen, setIsKKModalOpen] = useState(false);
  const [editingKK, setEditingKK] = useState<KeluargaRecord | null>(null);
  const [kkForm, setKkForm] = useState<Omit<KeluargaRecord, 'id'>>({
    noKK: '',
    kepalaKeluarga: '',
    rt: currentUser?.rtNumber || 'RT 01',
    alamat: '',
    noHp: currentUser?.phone || '',
    jumlahAnggota: 1,
    anggota: [],
    statusEkonomi: 'Reguler',
    ownerUserId: currentUser?.id,
  });

  // Security guard: Warga cannot open full RW citizens list (`mode === 'warga'`)
  if (mode === 'warga' && !isStaff) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-rose-200 dark:border-rose-900 shadow-sm max-w-lg mx-auto mt-12">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Akses Ditolak (403 Forbidden)</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
          Data kependudukan seluruh warga bersifat rahasia dan hanya dapat diakses oleh Pengurus RW dan Administrator.
        </p>
      </div>
    );
  }

  // Warga Mode (Staff & Admin)
  if (mode === 'warga') {
    const filteredWarga = wargaList
      .filter((w) => {
        const q = search.toLowerCase();
        const matchesQ =
          w.namaLengkap.toLowerCase().includes(q) ||
          w.nik.toLowerCase().includes(q) ||
          w.noKK.toLowerCase().includes(q) ||
          w.alamat.toLowerCase().includes(q);
        const matchesRt = rtFilter === 'all' || w.rt === rtFilter;
        return matchesQ && matchesRt;
      })
      .sort((a, b) => {
        if (sortBy === 'rt_asc') return a.rt.localeCompare(b.rt) || a.namaLengkap.localeCompare(b.namaLengkap);
        if (sortBy === 'newest') return b.id.localeCompare(a.id);
        return a.namaLengkap.localeCompare(b.namaLengkap);
      });

    const wargaPageSize = 10;
    const wargaTotalPages = Math.max(1, Math.ceil(filteredWarga.length / wargaPageSize));
    const safeWargaPage = Math.min(wargaPage, wargaTotalPages);
    const paginatedWarga = filteredWarga.slice(
      (safeWargaPage - 1) * wargaPageSize,
      safeWargaPage * wargaPageSize
    );

    const wargaKPI = {
      total: wargaList.length,
      laki: wargaList.filter((w) => w.jenisKelamin === 'Laki-laki').length,
      perempuan: wargaList.filter((w) => w.jenisKelamin === 'Perempuan').length,
      tetap: wargaList.filter((w) => w.statusTinggal === 'Tetap').length,
    };

    const openAddWarga = () => {
      setEditingWarga(null);
      setWargaForm({
        nik: '',
        noKK: '',
        namaLengkap: '',
        jenisKelamin: 'Laki-laki',
        rt: lockedRt || 'RT 01',
        alamat: '',
        noHp: '',
        pekerjaan: '',
        statusTinggal: 'Tetap',
        statusKependudukan: 'Aktif',
      });
      setIsWargaModalOpen(true);
    };

    const openEditWarga = (w: WargaRecord) => {
      setEditingWarga(w);
      setWargaForm({
        nik: w.nik || '',
        noKK: w.noKK || '',
        namaLengkap: w.namaLengkap || '',
        jenisKelamin: w.jenisKelamin || 'Laki-laki',
        rt: w.rt || 'RT 01',
        alamat: w.alamat || '',
        noHp: w.noHp || '',
        pekerjaan: w.pekerjaan || '',
        statusTinggal: w.statusTinggal || 'Tetap',
        statusKependudukan: w.statusKependudukan || 'Aktif',
        ownerUserId: w.ownerUserId,
      });
      setIsWargaModalOpen(true);
    };

    const handleSaveWarga = (e: React.FormEvent) => {
      e.preventDefault();
      if (!wargaForm.namaLengkap.trim() || !wargaForm.nik.trim()) {
        showToast('Nama lengkap dan NIK wajib diisi.', 'error');
        return;
      }
      if (editingWarga) {
        updateWarga(editingWarga.id, wargaForm);
      } else {
        addWarga(wargaForm);
      }
      setIsWargaModalOpen(false);
    };

    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        <div className="bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
              <Users className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
                {isAdmin ? 'Monitoring Data Warga RW 08' : 'Data Warga Terdaftar'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAdmin
                  ? 'Pemantauan master data kependudukan warga lintas RT 01 s/d RT 17.'
                  : 'Kelola data penduduk, status tinggal, dan validasi warga di wilayah RW 08.'}
              </p>
            </div>
          </div>

          {isPengurusRW && (
            <button
              onClick={(e) => {
                spawnBubbleRipple(e);
                openAddWarga();
              }}
              className="sim-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] text-white text-xs font-bold shadow-md cursor-pointer shrink-0 bubble-interactive-btn"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Warga</span>
            </button>
          )}
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Total Warga Terdata</p>
            <p className="text-2xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">{wargaKPI.total}</p>
          </div>
          <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Laki-laki</p>
            <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">{wargaKPI.laki}</p>
          </div>
          <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Perempuan</p>
            <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{wargaKPI.perempuan}</p>
          </div>
          <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Penduduk Tetap</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{wargaKPI.tetap}</p>
          </div>
        </div>

        {/* Search, Filter & Sort */}
        <div className="relative z-20 bubble-glass p-4 rounded-3xl border border-[#BFDBFE] dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <ModernSearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setWargaPage(1);
              }}
              placeholder="Cari nama warga, NIK, No. KK, atau alamat..."
              className="sm:col-span-2"
            />
            <ModernSelectDropdown
              value={rtFilter}
              onChange={(val) => {
                setRtFilter(val);
                setWargaPage(1);
              }}
              options={rtFilterOptions}
              icon={<MapPin className="w-3.5 h-3.5" />}
              ariaLabel="Filter Wilayah RT"
            />
            <ModernSelectDropdown
              value={sortBy}
              onChange={(val) => {
                setSortBy(val as any);
                setWargaPage(1);
              }}
              options={wargaSortOptions}
              icon={<ArrowUpDown className="w-3.5 h-3.5" />}
              ariaLabel="Urutkan Data Warga"
            />
          </div>
          <FilterResetBar
            activeCount={(search.trim() ? 1 : 0) + (rtFilter !== 'all' ? 1 : 0)}
            totalCount={wargaList.length}
            filteredCount={filteredWarga.length}
            itemLabel="warga"
            onReset={() => {
              setSearch('');
              setRtFilter('all');
              setSortBy('name_asc');
              setWargaPage(1);
            }}
          />
        </div>

        <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                  <th className="py-3 px-4">Nama Lengkap & NIK</th>
                  <th className="py-3 px-4">No. KK</th>
                  <th className="py-3 px-4">RT & Alamat</th>
                  <th className="py-3 px-4">Pekerjaan & Kontak</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedWarga.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 dark:text-slate-100">{w.namaLengkap}</p>
                      <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">NIK: {w.nik} • {w.jenisKelamin}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">{w.noKK}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400">
                        {w.rt}
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{w.alamat}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{w.pekerjaan || '-'}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">{w.noHp || '-'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {w.statusTinggal} • {w.statusKependudukan}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailWarga(w)}
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title="Lihat Detail Warga"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditWarga(w)}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                          title="Edit Warga"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteWargaTarget(w)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Hapus Warga"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {paginatedWarga.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-4">
                      <SearchEmptyState
                        keyword={search}
                        message="Belum ada data warga yang sesuai dengan filter wilayah RT saat ini."
                        onReset={() => {
                          setSearch('');
                          setRtFilter('all');
                          setWargaPage(1);
                        }}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <Pagination
          currentPage={safeWargaPage}
          totalPages={wargaTotalPages}
          totalItems={filteredWarga.length}
          pageSize={wargaPageSize}
          onPageChange={setWargaPage}
          itemLabel="warga"
        />

        {isWargaModalOpen && (
          <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
            <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
              <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
                <h3 className="font-bold text-sm sm:text-base">{editingWarga ? 'Edit Data Warga' : 'Tambah Data Warga'}</h3>
                <button type="button" onClick={() => setIsWargaModalOpen(false)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveWarga} className="p-5 space-y-3 text-xs text-slate-800 dark:text-slate-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nama Lengkap *</label>
                    <input type="text" required value={wargaForm.namaLengkap} onChange={(e) => setWargaForm({ ...wargaForm, namaLengkap: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">NIK *</label>
                    <input type="text" required value={wargaForm.nik} onChange={(e) => setWargaForm({ ...wargaForm, nik: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">No. KK</label>
                    <input type="text" value={wargaForm.noKK} onChange={(e) => setWargaForm({ ...wargaForm, noKK: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Wilayah RT</label>
                    <select
                      value={wargaForm.rt}
                      disabled={Boolean(lockedRt)}
                      onChange={(e) => setWargaForm({ ...wargaForm, rt: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      {(lockedRt ? [lockedRt] : Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`)).map((rt) => (
                        <option key={rt} value={rt}>{rt}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Jenis Kelamin</label>
                    <select value={wargaForm.jenisKelamin} onChange={(e) => setWargaForm({ ...wargaForm, jenisKelamin: e.target.value as any })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Status Tinggal</label>
                    <select value={wargaForm.statusTinggal} onChange={(e) => setWargaForm({ ...wargaForm, statusTinggal: e.target.value as any })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                      <option value="Tetap">Tetap</option>
                      <option value="Kontrak">Kontrak</option>
                      <option value="Musiman">Musiman</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">No. HP / WhatsApp</label>
                    <input type="text" value={wargaForm.noHp} onChange={(e) => setWargaForm({ ...wargaForm, noHp: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Pekerjaan</label>
                    <input type="text" value={wargaForm.pekerjaan} onChange={(e) => setWargaForm({ ...wargaForm, pekerjaan: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Alamat Rumah</label>
                  <input type="text" value={wargaForm.alamat} onChange={(e) => setWargaForm({ ...wargaForm, alamat: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" onClick={() => setIsWargaModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer">
                    Batal
                  </button>
                  <button type="submit" className="sim-btn-primary px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                    Simpan Data Warga
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {detailWarga && (
          <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
            <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
              <div className="px-5 py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm">{detailWarga.namaLengkap}</h3>
                  <p className="text-[11px] text-blue-100 font-mono">NIK: {detailWarga.nik}</p>
                </div>
                <button type="button" onClick={() => setDetailWarga(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs text-slate-800 dark:text-slate-100">
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#EFF6FF]/60 dark:bg-slate-800/60 border border-[#DBEAFE] dark:border-slate-700">
                  <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">No. KK</span><strong className="font-mono text-slate-900 dark:text-slate-100">{detailWarga.noKK || '-'}</strong></div>
                  <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Wilayah RT</span><strong className="text-slate-900 dark:text-slate-100">{detailWarga.rt}</strong></div>
                  <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Jenis Kelamin</span><strong className="text-slate-900 dark:text-slate-100">{detailWarga.jenisKelamin}</strong></div>
                  <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Status</span><strong className="text-slate-900 dark:text-slate-100">{detailWarga.statusTinggal} • {detailWarga.statusKependudukan}</strong></div>
                  <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Pekerjaan</span><strong className="text-slate-900 dark:text-slate-100">{detailWarga.pekerjaan || '-'}</strong></div>
                  <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">No. HP</span><strong className="text-slate-900 dark:text-slate-100">{detailWarga.noHp || '-'}</strong></div>
                  <div className="col-span-2"><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Alamat Domisili</span><strong className="text-slate-900 dark:text-slate-100">{detailWarga.alamat || '-'}</strong></div>
                </div>
                <div className="flex justify-end">
                  <button type="button" onClick={() => setDetailWarga(null)} className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <ConfirmDeleteModal
          isOpen={Boolean(deleteWargaTarget)}
          title="Hapus Data Warga"
          itemName={deleteWargaTarget ? `${deleteWargaTarget.namaLengkap} (${deleteWargaTarget.nik})` : undefined}
          onConfirm={() => {
            if (deleteWargaTarget) deleteWarga(deleteWargaTarget.id);
          }}
          onClose={() => setDeleteWargaTarget(null)}
        />
      </div>
    );
  }

  // Keluarga Mode (Staff sees all KKs; Warga sees & manages strictly their own KK)
  const visibleKK = keluargaList
    .filter((kk) => {
      const q = search.toLowerCase();
      const matchesQ =
        kk.kepalaKeluarga.toLowerCase().includes(q) ||
        kk.noKK.toLowerCase().includes(q) ||
        kk.alamat.toLowerCase().includes(q);
      const matchesRt = rtFilter === 'all' || kk.rt === rtFilter;
      return matchesQ && matchesRt;
    })
    .sort((a, b) => {
      if (sortBy === 'rt_asc') return a.rt.localeCompare(b.rt) || a.kepalaKeluarga.localeCompare(b.kepalaKeluarga);
      if (sortBy === 'members_desc') {
        const countA = a.anggota?.length || a.jumlahAnggota || 0;
        const countB = b.anggota?.length || b.jumlahAnggota || 0;
        return countB - countA;
      }
      if (sortBy === 'newest') return b.id.localeCompare(a.id);
      return a.kepalaKeluarga.localeCompare(b.kepalaKeluarga);
    });

  const kkPageSize = 6;
  const kkTotalPages = Math.max(1, Math.ceil(visibleKK.length / kkPageSize));
  const safeKKPage = Math.min(kkPage, kkTotalPages);
  const paginatedKK = visibleKK.slice((safeKKPage - 1) * kkPageSize, safeKKPage * kkPageSize);

  const kkKPI = {
    totalKK: keluargaList.length,
    totalJiwa: keluargaList.reduce((acc, kk) => acc + (kk.anggota?.length || kk.jumlahAnggota || 0), 0),
    rentan: keluargaList.filter((kk) => kk.statusEkonomi === 'Pra-Sejahtera').length,
    rtCovered: new Set(keluargaList.map((kk) => kk.rt)).size,
  };

  const openAddKK = () => {
    setEditingKK(null);
    setKkForm({
      noKK: '',
      kepalaKeluarga: '',
      rt: currentUser?.rtNumber || 'RT 01',
      alamat: '',
      noHp: '',
      jumlahAnggota: 1,
      anggota: [
        { nama: '', nik: '', hubungan: 'Kepala Keluarga', jenisKelamin: 'Laki-laki', statusAktif: 'Aktif' },
      ],
      statusEkonomi: 'Reguler',
    });
    setIsKKModalOpen(true);
  };

  const openEditKK = (kk: KeluargaRecord) => {
    setEditingKK(kk);
    setKkForm({
      noKK: kk.noKK || '',
      kepalaKeluarga: kk.kepalaKeluarga || '',
      rt: kk.rt || 'RT 01',
      alamat: kk.alamat || '',
      noHp: kk.noHp || '',
      jumlahAnggota: kk.jumlahAnggota ?? 1,
      anggota: (kk.anggota || []).map((a) => ({
        nama: a.nama || '',
        nik: a.nik || '',
        hubungan: a.hubungan || 'Anak',
        jenisKelamin: a.jenisKelamin || 'Laki-laki',
        statusAktif: a.statusAktif || 'Aktif',
      })),
      statusEkonomi: kk.statusEkonomi || 'Reguler',
      ownerUserId: kk.ownerUserId,
    });
    setIsKKModalOpen(true);
  };

  const addMemberRow = () => {
    const nextMember: KeluargaAnggota = {
      nama: '',
      nik: '',
      hubungan: 'Anak',
      jenisKelamin: 'Laki-laki',
      statusAktif: 'Aktif',
    };
    const nextAnggota = [...(kkForm.anggota || []), nextMember];
    setKkForm({ ...kkForm, anggota: nextAnggota, jumlahAnggota: nextAnggota.length });
  };

  const handleSaveKK = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kkForm.noKK.trim() || !kkForm.kepalaKeluarga.trim()) {
      showToast('Nomor KK dan Nama Kepala Keluarga wajib diisi.', 'error');
      return;
    }
    const payload = {
      ...kkForm,
      jumlahAnggota: kkForm.anggota?.length || kkForm.jumlahAnggota || 1,
    };
    if (editingKK) {
      updateKeluarga(editingKK.id, payload);
    } else {
      addKeluarga(payload);
    }
    setIsKKModalOpen(false);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            <FolderHeart className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
              {isWarga ? 'Data Keluarga Saya' : 'Data Kartu Keluarga (KK) RW 08'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isWarga
                ? 'Informasi Kartu Keluarga dan daftar anggota keluarga yang terhubung dengan akun Anda.'
                : 'Kelola data Kartu Keluarga dan komposisi anggota rumah tangga di RW 08.'}
            </p>
          </div>
        </div>

        {isStaff && (
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              openAddKK();
            }}
            className="sim-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] text-white text-xs font-bold shadow-md cursor-pointer shrink-0 bubble-interactive-btn"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Kartu Keluarga</span>
          </button>
        )}
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Total Kartu Keluarga</p>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">{kkKPI.totalKK}</p>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Total Anggota Tercatat</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{kkKPI.totalJiwa}</p>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Pra-Sejahtera</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{kkKPI.rentan}</p>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Cakupan Wilayah RT</p>
          <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">{kkKPI.rtCovered} RT</p>
        </div>
      </div>

      {isStaff && (
        <div className="relative z-20 bubble-glass p-4 rounded-3xl border border-[#BFDBFE] dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <ModernSearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setKkPage(1);
              }}
              placeholder="Cari nomor KK, kepala keluarga, atau alamat..."
              className="sm:col-span-2"
            />
            <ModernSelectDropdown
              value={rtFilter}
              onChange={(val) => {
                setRtFilter(val);
                setKkPage(1);
              }}
              options={rtFilterOptions}
              icon={<MapPin className="w-3.5 h-3.5" />}
              ariaLabel="Filter Wilayah RT KK"
            />
            <ModernSelectDropdown
              value={sortBy}
              onChange={(val) => {
                setSortBy(val as any);
                setKkPage(1);
              }}
              options={kkSortOptions}
              icon={<ArrowUpDown className="w-3.5 h-3.5" />}
              ariaLabel="Urutkan Kartu Keluarga"
            />
          </div>
          <FilterResetBar
            activeCount={(search.trim() ? 1 : 0) + (rtFilter !== 'all' ? 1 : 0)}
            totalCount={keluargaList.length}
            filteredCount={visibleKK.length}
            itemLabel="kartu keluarga"
            onReset={() => {
              setSearch('');
              setRtFilter('all');
              setSortBy('name_asc');
              setKkPage(1);
            }}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {paginatedKK.map((kk) => (
          <div
            key={kk.id}
            className="bubble-card p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 border border-[#DBEAFE] dark:border-slate-700">
                    {kk.rt} • {kk.jumlahAnggota} Anggota
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      kk.statusEkonomi === 'Pra-Sejahtera'
                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    }`}
                  >
                    {kk.statusEkonomi || 'Reguler'}
                  </span>
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-slate-100 mt-1.5">{kk.kepalaKeluarga}</h3>
                <p className="text-xs font-mono text-slate-500">No. KK: {kk.noKK}</p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDetailKK(kk)}
                  className="p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Detail KK"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openEditKK(kk)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1D4ED8] dark:text-cyan-400 bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{isWarga ? 'Perbarui Data' : 'Edit'}</span>
                </button>
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => setDeleteKKTarget(kk)}
                    className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title="Hapus KK"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300 bg-[#EFF6FF]/60 dark:bg-slate-800/60 p-3 rounded-2xl border border-[#DBEAFE]/70 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Home className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                <span className="truncate">{kk.alamat}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                <span>{kk.noHp || '-'}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Daftar Anggota Keluarga</p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden">
                {(kk.anggota || []).map((ang, idx) => (
                  <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-white dark:bg-slate-900">
                    <div className="flex items-center gap-2 min-w-0">
                      <UserCheck className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 dark:text-slate-100 truncate">{ang.nama}</p>
                        <p className="text-[10px] font-mono text-slate-400">NIK: {ang.nik || '-'}</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 shrink-0">
                      {ang.hubungan}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
        {paginatedKK.length === 0 && (
          <div className="col-span-full p-8 text-center rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 text-xs text-slate-500">
            Belum ada data Kartu Keluarga yang terhubung dengan akun Anda. Hubungi Pengurus RT/RW setempat untuk sinkronisasi nomor KK.
          </div>
        )}
      </div>

      <Pagination
        currentPage={safeKKPage}
        totalPages={kkTotalPages}
        totalItems={visibleKK.length}
        pageSize={kkPageSize}
        onPageChange={setKkPage}
        itemLabel="kartu keluarga"
      />

      {isKKModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base">{editingKK ? 'Perbarui Data Kartu Keluarga' : 'Tambah Kartu Keluarga'}</h3>
              <button type="button" onClick={() => setIsKKModalOpen(false)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveKK} className="p-5 space-y-3.5 text-xs text-slate-800 dark:text-slate-100 max-h-[80dvh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nomor KK *</label>
                  <input type="text" required disabled={isWarga} value={kkForm.noKK} onChange={(e) => setKkForm({ ...kkForm, noKK: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-60" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Kepala Keluarga *</label>
                  <input type="text" required value={kkForm.kepalaKeluarga} onChange={(e) => setKkForm({ ...kkForm, kepalaKeluarga: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Alamat Domisili</label>
                  <input type="text" value={kkForm.alamat} onChange={(e) => setKkForm({ ...kkForm, alamat: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">No. HP Kontak</label>
                  <input type="text" value={kkForm.noHp} onChange={(e) => setKkForm({ ...kkForm, noHp: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Kategori Ekonomi</label>
                  <select
                    disabled={isWarga}
                    value={kkForm.statusEkonomi || 'Reguler'}
                    onChange={(e) => setKkForm({ ...kkForm, statusEkonomi: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  >
                    <option value="Reguler">Reguler</option>
                    <option value="Pra-Sejahtera">Pra-Sejahtera</option>
                    <option value="Mandiri">Mandiri</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700 dark:text-slate-200">Anggota Keluarga ({(kkForm.anggota || []).length})</span>
                  <button type="button" onClick={addMemberRow} className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 font-bold cursor-pointer">
                    + Tambah Anggota
                  </button>
                </div>
                {(kkForm.anggota || []).map((ang, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-2 items-center p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <input
                      type="text"
                      placeholder="Nama anggota"
                      value={ang.nama}
                      onChange={(e) => {
                        const copy = [...kkForm.anggota];
                        copy[idx] = { ...copy[idx], nama: e.target.value };
                        setKkForm({ ...kkForm, anggota: copy });
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      placeholder="NIK"
                      value={ang.nik}
                      onChange={(e) => {
                        const copy = [...kkForm.anggota];
                        copy[idx] = { ...copy[idx], nik: e.target.value };
                        setKkForm({ ...kkForm, anggota: copy });
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                    <select
                      value={ang.hubungan}
                      onChange={(e) => {
                        const copy = [...kkForm.anggota];
                        copy[idx] = { ...copy[idx], hubungan: e.target.value as any };
                        setKkForm({ ...kkForm, anggota: copy });
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Kepala Keluarga">Kepala Keluarga</option>
                      <option value="Istri">Istri</option>
                      <option value="Anak">Anak</option>
                      <option value="Orang Tua">Orang Tua</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                    <button
                      type="button"
                      disabled={(kkForm.anggota || []).length <= 1}
                      onClick={() => {
                        const copy = (kkForm.anggota || []).filter((_, i) => i !== idx);
                        setKkForm({ ...kkForm, anggota: copy, jumlahAnggota: copy.length });
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 cursor-pointer"
                      title="Hapus Baris Anggota"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIsKKModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer">
                  Batal
                </button>
                <button type="submit" className="sim-btn-primary px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                  Simpan Kartu Keluarga
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailKK && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Kartu Keluarga: {detailKK.kepalaKeluarga}</h3>
                <p className="text-[11px] text-blue-100 font-mono">No. KK: {detailKK.noKK} • {detailKK.rt}</p>
              </div>
              <button type="button" onClick={() => setDetailKK(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-800 dark:text-slate-100">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-[#EFF6FF]/60 dark:bg-slate-800/60 border border-[#DBEAFE] dark:border-slate-700">
                <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Alamat</span><strong className="text-slate-900 dark:text-slate-100">{detailKK.alamat || '-'}</strong></div>
                <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Kontak & Kategori</span><strong className="text-slate-900 dark:text-slate-100">{detailKK.noHp || '-'} • {detailKK.statusEkonomi || 'Reguler'}</strong></div>
              </div>
              <div className="space-y-1.5">
                <p className="font-bold text-slate-700 dark:text-slate-200">Anggota Keluarga ({(detailKK.anggota || []).length})</p>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden">
                  {(detailKK.anggota || []).map((ang, i) => (
                    <div key={i} className="px-3 py-2 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-100">{ang.nama}</p>
                        <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">NIK: {ang.nik || '-'}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400">
                        {ang.hubungan}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button type="button" onClick={() => setDetailKK(null)} className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteKKTarget)}
        title="Hapus Data Kartu Keluarga"
        itemName={deleteKKTarget ? `${deleteKKTarget.kepalaKeluarga} (${deleteKKTarget.noKK})` : undefined}
        onConfirm={() => {
          if (deleteKKTarget) deleteKeluarga(deleteKKTarget.id);
        }}
        onClose={() => setDeleteKKTarget(null)}
      />
    </div>
  );
};
