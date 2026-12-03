import React, { useState } from 'react';
import {
  MessageSquareWarning,
  Lightbulb,
  Plus,
  MapPin,
  Clock,
  CheckCircle2,
  XCircle,
  MessageCircle,
  Trash2,
  X,
  Send,
  Eye,
  ImagePlus,
  Filter,
  Tag,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { PengaduanRecord } from '../types';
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

interface PengaduanAspirasiViewProps {
  mode: 'pengaduan' | 'aspirasi';
}

export const PengaduanAspirasiView: React.FC<PengaduanAspirasiViewProps> = ({ mode }) => {
  const {
    currentUser,
    isAdmin,
    isPengurusRW,
    isWarga,
    pengaduanList,
    addPengaduan,
    updatePengaduan,
    deletePengaduan,
    showToast,
  } = useRW();

  const isStaff = isAdmin || isPengurusRW;
  const targetTipe: PengaduanRecord['tipe'] = mode === 'aspirasi' ? 'Aspirasi' : 'Pengaduan';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [kategoriFilter, setKategoriFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title_asc'>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 6;

  const kategoriOptions: DropdownOption[] = [
    { value: 'all', label: 'Semua Kategori' },
    { value: 'Infrastruktur', label: 'Infrastruktur' },
    { value: 'Keamanan', label: 'Keamanan' },
    { value: 'Kebersihan', label: 'Kebersihan' },
    { value: 'Kesehatan & Lingkungan', label: 'Kesehatan & Lingkungan' },
    { value: 'Pelayanan Administrasi', label: 'Pelayanan Administrasi' },
    { value: 'Sosial', label: 'Sosial' },
  ];

  const statusOptions: DropdownOption[] = [
    { value: 'all', label: 'Semua Status' },
    { value: 'Baru', label: 'Baru' },
    { value: 'Ditindaklanjuti', label: 'Ditindaklanjuti' },
    { value: 'Selesai', label: 'Selesai' },
    { value: 'Ditolak', label: 'Ditolak' },
  ];

  const sortOptions: DropdownOption[] = [
    { value: 'newest', label: 'Laporan Terbaru' },
    { value: 'oldest', label: 'Laporan Terlama' },
    { value: 'title_asc', label: 'Judul (A–Z)' },
  ];

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<PengaduanRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PengaduanRecord | null>(null);

  // Create form state
  const [judul, setJudul] = useState('');
  const [kategori, setKategori] = useState<PengaduanRecord['kategori']>(
    mode === 'aspirasi' ? 'Sosial' : 'Infrastruktur'
  );
  const [lokasi, setLokasi] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');

  // Response Modal (Staff)
  const [activeItem, setActiveItem] = useState<PengaduanRecord | null>(null);
  const [respStatus, setRespStatus] = useState<PengaduanRecord['status']>('Ditindaklanjuti');
  const [respText, setRespText] = useState('');

  const scopedByType = pengaduanList.filter((item) => item.tipe === targetTipe);
  const filteredList = scopedByType
    .filter((item) => {
      const q = search.toLowerCase();
      const matchesQ =
        item.judul.toLowerCase().includes(q) ||
        item.deskripsi.toLowerCase().includes(q) ||
        item.namaPelapor.toLowerCase().includes(q) ||
        item.lokasi.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesKategori = kategoriFilter === 'all' || item.kategori === kategoriFilter;
      return matchesQ && matchesStatus && matchesKategori;
    })
    .sort((a, b) => {
      if (sortBy === 'title_asc') return a.judul.localeCompare(b.judul);
      const timeA = new Date(a.tanggal).getTime() || 0;
      const timeB = new Date(b.tanggal).getTime() || 0;
      return sortBy === 'oldest' ? timeA - timeB : timeB - timeA;
    });

  const totalPages = Math.max(1, Math.ceil(filteredList.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const visibleList = filteredList.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('Format foto harus PNG, JPG, atau WEBP.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Ukuran foto maksimal 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim() || !deskripsi.trim()) {
      showToast('Judul dan rincian isi wajib diisi.', 'error');
      return;
    }
    addPengaduan({
      tipe: targetTipe,
      kategori,
      judul: judul.trim(),
      deskripsi: deskripsi.trim(),
      lokasi: lokasi.trim() || `${currentUser?.rtNumber || 'RT 01'} RW 08`,
      rt: currentUser?.rtNumber || 'RT 01',
      userId: currentUser?.id || '',
      namaPelapor: currentUser?.name || 'Warga',
      fotoUrl: fotoUrl || undefined,
    });
    setJudul('');
    setLokasi('');
    setDeskripsi('');
    setFotoUrl('');
    setIsNewModalOpen(false);
  };

  const openRespondModal = (item: PengaduanRecord) => {
    setActiveItem(item);
    setRespStatus(item.status === 'Baru' ? 'Ditindaklanjuti' : item.status);
    setRespText(item.tanggapanPengurus || '');
  };

  const handleConfirmRespond = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    updatePengaduan(activeItem.id, {
      status: respStatus,
      tanggapanPengurus:
        respText.trim() ||
        (respStatus === 'Selesai'
          ? 'Laporan telah ditangani dan diselesaikan oleh Pengurus RW.'
          : 'Laporan diterima dan sedang ditindaklanjuti.'),
    });
    setActiveItem(null);
  };

  const getStatusBadge = (status: PengaduanRecord['status']) => {
    switch (status) {
      case 'Selesai':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            Selesai
          </span>
        );
      case 'Ditolak':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <XCircle className="w-3 h-3" />
            Ditolak
          </span>
        );
      case 'Ditindaklanjuti':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <Clock className="w-3 h-3" />
            Ditindaklanjuti
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <Clock className="w-3 h-3" />
            Baru
          </span>
        );
    }
  };

  const counts = {
    total: scopedByType.length,
    baru: scopedByType.filter((i) => i.status === 'Baru').length,
    proses: scopedByType.filter((i) => i.status === 'Ditindaklanjuti').length,
    selesai: scopedByType.filter((i) => i.status === 'Selesai').length,
  };

  const IconMain = mode === 'aspirasi' ? Lightbulb : MessageSquareWarning;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 shrink-0 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            <IconMain className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
                {mode === 'aspirasi'
                  ? isStaff
                    ? 'Aspirasi & Usulan Warga RW'
                    : 'Aspirasi & Usulan Saya'
                  : isStaff
                  ? 'Monitoring & Tindak Lanjut Pengaduan'
                  : 'Pengaduan Masalah Lingkungan'}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700">
                {isWarga ? 'Laporan Pribadi' : isAdmin ? 'Monitoring Admin' : 'Penanganan RW'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {mode === 'aspirasi'
                ? 'Sampaikan ide perbaikan fasilitas, kegiatan, dan kemajuan lingkungan RW 08.'
                : isStaff
                ? 'Kelola laporan keluhan warga, ubah status penanganan, dan berikan tanggapan resmi.'
                : 'Laporkan gangguan fasilitas, keamanan, atau kebersihan lingkungan dan pantau tindak lanjutnya.'}
            </p>
          </div>
        </div>

        <button
          onClick={(e) => {
            spawnBubbleRipple(e);
            setIsNewModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 hover:opacity-95 transition-all cursor-pointer shrink-0 bubble-interactive-btn"
        >
          <Plus className="w-4 h-4" />
          <span>{mode === 'aspirasi' ? 'Kirim Aspirasi' : 'Buat Pengaduan'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Total {targetTipe}</p>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">{counts.total}</p>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Menunggu Respon</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{counts.baru}</p>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Sedang Ditindaklanjuti</p>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">{counts.proses}</p>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Selesai Ditangani</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{counts.selesai}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="relative z-20 bubble-glass p-4 rounded-3xl border border-[#BFDBFE] dark:border-slate-800">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <ModernSearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setCurrentPage(1);
            }}
            placeholder={`Cari judul, kategori, lokasi ${targetTipe.toLowerCase()}...`}
            className="sm:col-span-2"
          />
          <ModernSelectDropdown
            value={kategoriFilter}
            onChange={(val) => {
              setKategoriFilter(val);
              setCurrentPage(1);
            }}
            options={kategoriOptions}
            icon={<Tag className="w-3.5 h-3.5" />}
            ariaLabel="Filter Kategori"
          />
          <ModernSelectDropdown
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setCurrentPage(1);
            }}
            options={statusOptions}
            icon={<Filter className="w-3.5 h-3.5" />}
            ariaLabel="Filter Status"
          />
          <ModernSelectDropdown
            value={sortBy}
            onChange={(val) => {
              setSortBy(val as any);
              setCurrentPage(1);
            }}
            options={sortOptions}
            icon={<ArrowUpDown className="w-3.5 h-3.5" />}
            ariaLabel="Urutkan Laporan"
          />
        </div>
        <FilterResetBar
          activeCount={(search.trim() ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0) + (kategoriFilter !== 'all' ? 1 : 0)}
          totalCount={scopedByType.length}
          filteredCount={filteredList.length}
          itemLabel={targetTipe.toLowerCase()}
          onReset={() => {
            setSearch('');
            setStatusFilter('all');
            setKategoriFilter('all');
            setSortBy('newest');
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Cards List */}
      {visibleList.length === 0 ? (
        scopedByType.length > 0 ? (
          <SearchEmptyState
            keyword={search}
            message={`Tidak ada ${targetTipe.toLowerCase()} yang sesuai dengan filter saat ini.`}
            onReset={() => {
              setSearch('');
              setStatusFilter('all');
              setKategoriFilter('all');
              setCurrentPage(1);
            }}
          />
        ) : (
          <div className="p-10 text-center rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <IconMain className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Belum ada data {targetTipe.toLowerCase()} ditemukan
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Klik tombol di kanan atas untuk mengirimkan {targetTipe.toLowerCase()} baru.
            </p>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleList.map((item) => {
            const isOwner = item.userId === currentUser?.id;
            return (
              <div
                key={item.id}
                className="bubble-card p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400">
                        {item.kategori}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {item.rt}
                      </span>
                    </div>
                    {getStatusBadge(item.status)}
                  </div>

                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{item.judul}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed line-clamp-3">{item.deskripsi}</p>
                  </div>

                  {item.fotoUrl && (
                    <button
                      type="button"
                      onClick={() => setDetailItem(item)}
                      className="block w-full overflow-hidden rounded-2xl border border-[#DBEAFE] dark:border-slate-700 cursor-pointer group"
                    >
                      <img
                        src={item.fotoUrl}
                        alt={`Lampiran ${item.judul}`}
                        className="w-full h-36 object-cover group-hover:scale-[1.02] transition-transform"
                      />
                    </button>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#3B82F6]" />
                      {item.lokasi}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {item.tanggal}
                    </span>
                    <span>Pelapor: <strong className="text-slate-700 dark:text-slate-200">{item.namaPelapor}</strong></span>
                  </div>

                  {item.tanggapanPengurus && (
                    <div className="p-3 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 text-xs">
                      <p className="font-bold text-[#1D4ED8] dark:text-sky-400 flex items-center gap-1.5 mb-1">
                        <MessageCircle className="w-3.5 h-3.5" />
                        Tanggapan {item.ditanganiOleh || 'Pengurus RW'}:
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{item.tanggapanPengurus}</p>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400 font-mono">{item.id}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailItem(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-[#EFF6FF] dark:hover:bg-slate-700 hover:text-[#1D4ED8] dark:hover:text-sky-300 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detail</span>
                    </button>
                    {isStaff && (
                      <button
                        type="button"
                        onClick={() => openRespondModal(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        Tindak Lanjuti
                      </button>
                    )}
                    {(isAdmin || (isOwner && item.status === 'Baru')) && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filteredList.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        itemLabel={targetTipe.toLowerCase()}
      />

      {/* Modal Create New */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base">
                {mode === 'aspirasi' ? 'Kirim Aspirasi / Usulan Baru' : 'Buat Laporan Pengaduan Baru'}
              </h3>
              <button onClick={() => setIsNewModalOpen(false)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitNew} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Judul *</label>
                <input
                  type="text"
                  required
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder={mode === 'aspirasi' ? 'Contoh: Usulan Perbaikan Taman Baca RW' : 'Contoh: Lampu Jalan Gang 3 Padam'}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Kategori</label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value as PengaduanRecord['kategori'])}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Infrastruktur">Infrastruktur</option>
                    <option value="Keamanan">Keamanan</option>
                    <option value="Kebersihan">Kebersihan</option>
                    <option value="Kesehatan & Lingkungan">Kesehatan & Lingkungan</option>
                    <option value="Pelayanan Administrasi">Pelayanan Administrasi</option>
                    <option value="Sosial">Sosial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Lokasi Kejadian / Usulan</label>
                  <input
                    type="text"
                    value={lokasi}
                    onChange={(e) => setLokasi(e.target.value)}
                    placeholder={`Contoh: ${currentUser?.rtNumber || 'RT 01'} Gang Mawar`}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Deskripsi Rinci *</label>
                <textarea
                  rows={4}
                  required
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Jelaskan kondisi atau usulan secara singkat dan jelas..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Foto Bukti / Lampiran (Opsional, Maks. 2 MB)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-[#3B82F6] bg-[#EFF6FF]/60 dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 text-xs font-bold cursor-pointer hover:bg-[#DBEAFE]/50">
                    <ImagePlus className="w-4 h-4" />
                    <span>{fotoUrl ? 'Ganti Foto' : 'Pilih Foto (PNG/JPG)'}</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handlePhotoChange} className="hidden" />
                  </label>
                  {fotoUrl && (
                    <button
                      type="button"
                      onClick={() => setFotoUrl('')}
                      className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>
                {fotoUrl && (
                  <img
                    src={fotoUrl}
                    alt="Preview lampiran"
                    className="mt-2.5 w-full max-h-40 object-cover rounded-2xl border border-[#DBEAFE] dark:border-slate-700"
                  />
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                >
                  Kirim Sekarang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Staff Response */}
      {activeItem && isStaff && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Tindak Lanjut {activeItem.tipe}</h3>
              <button onClick={() => setActiveItem(null)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmRespond} className="p-5 space-y-4">
              <div className="p-3 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-xs space-y-1">
                <p className="font-bold text-slate-900 dark:text-slate-100">{activeItem.judul}</p>
                <p className="text-slate-500 dark:text-slate-400">Pelapor: {activeItem.namaPelapor} ({activeItem.rt})</p>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Status Penanganan</label>
                <select
                  value={respStatus}
                  onChange={(e) => setRespStatus(e.target.value as PengaduanRecord['status'])}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="Baru">Baru</option>
                  <option value="Ditindaklanjuti">Ditindaklanjuti</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tanggapan Resmi Pengurus</label>
                <textarea
                  rows={3}
                  value={respText}
                  onChange={(e) => setRespText(e.target.value)}
                  placeholder="Tulis rencana tindak lanjut atau hasil penyelesaian..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                >
                  Simpan Tanggapan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Pengaduan / Aspirasi */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">{detailItem.judul}</h3>
                <p className="text-[11px] text-blue-100">{detailItem.kategori} • {detailItem.rt}</p>
              </div>
              <button type="button" onClick={() => setDetailItem(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                {getStatusBadge(detailItem.status)}
                <span className="text-[11px] text-slate-400">{detailItem.tanggal} • {detailItem.lokasi}</span>
              </div>
              {detailItem.fotoUrl && (
                <img
                  src={detailItem.fotoUrl}
                  alt={`Bukti ${detailItem.judul}`}
                  className="w-full max-h-64 object-cover rounded-2xl border border-[#DBEAFE] dark:border-slate-700"
                />
              )}
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">{detailItem.deskripsi}</p>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Pelapor: <strong className="text-slate-800 dark:text-slate-100">{detailItem.namaPelapor}</strong></p>
                {detailItem.tanggapanPengurus && (
                  <p className="mt-2 text-slate-700 dark:text-slate-200">
                    <strong className="text-[#1D4ED8] dark:text-sky-400">Tanggapan ({detailItem.ditanganiOleh || 'Pengurus RW'}):</strong>{' '}
                    {detailItem.tanggapanPengurus}
                  </p>
                )}
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={() => setDetailItem(null)} className="px-4 py-2 rounded-xl bg-[#1D4ED8] text-white font-bold cursor-pointer">
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={`Hapus ${targetTipe}`}
        itemName={deleteTarget?.judul}
        onConfirm={() => {
          if (deleteTarget) deletePengaduan(deleteTarget.id);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
