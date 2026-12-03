import React, { useState } from 'react';
import {
  FileText,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  CheckSquare,
  Trash2,
  X,
  Download,
  Eye,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { PengajuanSuratRecord } from '../types';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import { Pagination } from '../components/Pagination';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { downloadOfficialSuratPdf } from '../utils/suratPdfGenerator';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';

interface SuratServiceViewProps {
  mode: 'surat' | 'verifikasi-surat' | 'riwayat-surat';
}

export const SuratServiceView: React.FC<SuratServiceViewProps> = ({ mode }) => {
  const {
    currentUser,
    isAdmin,
    isPengurusRW,
    isWarga,
    pengajuanSuratList,
    systemSettings,
    addPengajuanSurat,
    updatePengajuanSurat,
    deletePengajuanSurat,
    showToast,
  } = useRW();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(mode === 'verifikasi-surat' ? 'Menunggu Verifikasi' : 'all');
  const [jenisFilter, setJenisFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  const jenisSuratOptions: DropdownOption[] = [
    { value: 'Surat Keterangan Domisili', label: 'Surat Keterangan Domisili' },
    { value: 'Surat Pengantar KTP / KK', label: 'Surat Pengantar KTP / KK' },
    { value: 'Surat Keterangan Usaha (SKU)', label: 'Surat Keterangan Usaha (SKU)' },
    { value: 'Surat Keterangan Tidak Mampu', label: 'Surat Keterangan Tidak Mampu' },
    { value: 'Surat Pengantar Nikah / KUA', label: 'Surat Pengantar Nikah / KUA' },
    { value: 'Surat Keterangan Lainnya', label: 'Surat Keterangan Lainnya' },
  ];

  const jenisFilterOptions: DropdownOption[] = [
    { value: 'all', label: 'Semua Jenis Surat' },
    ...jenisSuratOptions,
  ];

  const statusFilterOptions: DropdownOption[] = [
    { value: 'all', label: 'Semua Status Surat' },
    { value: 'Menunggu Verifikasi', label: 'Menunggu Verifikasi' },
    { value: 'Diproses', label: 'Diproses' },
    { value: 'Disetujui', label: 'Disetujui' },
    { value: 'Ditolak', label: 'Ditolak' },
  ];

  const sortOptions: DropdownOption[] = [
    { value: 'newest', label: 'Pengajuan Terbaru' },
    { value: 'oldest', label: 'Pengajuan Terlama' },
    { value: 'name', label: 'Nama Pemohon (A–Z)' },
  ];

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<PengajuanSuratRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PengajuanSuratRecord | null>(null);

  // Warga / Staff submit form
  const [jenisSurat, setJenisSurat] = useState<PengajuanSuratRecord['jenisSurat']>('Surat Keterangan Domisili');
  const [keperluan, setKeperluan] = useState('');
  const [nikPemohon, setNikPemohon] = useState('');

  // Verification Modal (Pengurus RW)
  const [verifyItem, setVerifyItem] = useState<PengajuanSuratRecord | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<PengajuanSuratRecord['status']>('Disetujui');
  const [verifyNote, setVerifyNote] = useState('');

  const filteredList = pengajuanSuratList
    .filter((item) => {
      const q = search.toLowerCase();
      const matchesQ =
        item.namaPemohon.toLowerCase().includes(q) ||
        item.jenisSurat.toLowerCase().includes(q) ||
        item.keperluan.toLowerCase().includes(q) ||
        (item.nomorSurat || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesJenis = jenisFilter === 'all' || item.jenisSurat === jenisFilter;
      return matchesQ && matchesStatus && matchesJenis;
    })
    .sort((a, b) => {
      if (sortBy === 'name') return a.namaPemohon.localeCompare(b.namaPemohon);
      const timeA = new Date(a.tanggalPengajuan).getTime() || 0;
      const timeB = new Date(b.tanggalPengajuan).getTime() || 0;
      return sortBy === 'oldest' ? timeA - timeB : timeB - timeA;
    });

  const totalPages = Math.max(1, Math.ceil(filteredList.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const visibleList = filteredList.slice((safePage - 1) * pageSize, safePage * pageSize);

  const summaryCounts = {
    total: pengajuanSuratList.length,
    menunggu: pengajuanSuratList.filter((i) => i.status === 'Menunggu Verifikasi').length,
    diproses: pengajuanSuratList.filter((i) => i.status === 'Diproses').length,
    disetujui: pengajuanSuratList.filter((i) => i.status === 'Disetujui').length,
  };

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keperluan.trim()) {
      showToast('Keperluan surat wajib diisi.', 'error');
      return;
    }
    addPengajuanSurat({
      jenisSurat,
      keperluan: keperluan.trim(),
      userId: currentUser?.id || '',
      namaPemohon: currentUser?.name || 'Warga',
      nikPemohon: nikPemohon.trim() || '3276050000000000',
      rt: currentUser?.rtNumber || 'RT 01',
      noHpPemohon: currentUser?.phone || '',
    });
    setKeperluan('');
    setNikPemohon('');
    setIsNewModalOpen(false);
  };

  const openVerifyModal = (item: PengajuanSuratRecord) => {
    setVerifyItem(item);
    setVerifyStatus(item.status === 'Menunggu Verifikasi' ? 'Disetujui' : item.status);
    setVerifyNote(item.catatanVerifikator || '');
  };

  const handleConfirmVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyItem) return;
    if (verifyStatus === 'Ditolak' && !verifyNote.trim()) {
      showToast('Catatan alasan penolakan wajib diisi saat menolak pengajuan surat.', 'error');
      return;
    }
    updatePengajuanSurat(verifyItem.id, {
      status: verifyStatus,
      catatanVerifikator:
        verifyNote.trim() ||
        (verifyStatus === 'Disetujui' ? 'Berkas lengkap, disetujui.' : 'Sedang diproses pengurus RW.'),
    });
    setVerifyItem(null);
  };

  const getStatusBadge = (status: PengajuanSuratRecord['status']) => {
    switch (status) {
      case 'Disetujui':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            Disetujui
          </span>
        );
      case 'Ditolak':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <XCircle className="w-3 h-3" />
            Ditolak
          </span>
        );
      case 'Diproses':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <Clock className="w-3 h-3" />
            Diproses
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <Clock className="w-3 h-3" />
            Menunggu Verifikasi
          </span>
        );
    }
  };

  const titleText =
    mode === 'verifikasi-surat'
      ? 'Verifikasi Pengajuan Surat Warga'
      : mode === 'riwayat-surat'
      ? 'Riwayat Pengajuan Surat Saya'
      : isAdmin
      ? 'Monitoring Layanan Surat RW 08'
      : isPengurusRW
      ? 'Pelayanan & Arsip Surat Warga'
      : 'Pengajuan Surat Pengantar';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            {mode === 'verifikasi-surat' ? <CheckSquare className="w-5 h-5 sm:w-6 sm:h-6" /> : <FileText className="w-5 h-5 sm:w-6 sm:h-6" />}
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">{titleText}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isWarga
                ? 'Ajukan surat pengantar resmi RW/RT dan pantau status penerbitan nomor surat Anda secara real-time.'
                : isAdmin
                ? 'Pantau seluruh permohonan surat warga, status penyelesaian, dan verifikator pengurus.'
                : 'Proses pengajuan surat pengantar warga, berikan catatan, dan terbitkan nomor surat resmi.'}
            </p>
          </div>
        </div>

        {(isWarga || (isPengurusRW && mode === 'surat')) && (
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              setIsNewModalOpen(true);
            }}
            className="sim-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] text-white text-xs font-bold shadow-md cursor-pointer shrink-0 bubble-interactive-btn"
          >
            <Plus className="w-4 h-4" />
            <span>Ajukan Surat Baru</span>
          </button>
        )}
      </div>

      {/* Inline Quick Form for Warga on `surat` tab */}
      {isWarga && mode === 'surat' && (
        <form
          onSubmit={handleSubmitNew}
          className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-xs space-y-4"
        >
          <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">Formulir Permohonan Surat Pengantar</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="relative z-30">
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Jenis Surat *</label>
              <ModernSelectDropdown
                value={jenisSurat}
                onChange={(val) => setJenisSurat(val as any)}
                options={jenisSuratOptions}
                ariaLabel="Jenis Surat"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">NIK Pemohon</label>
              <input
                type="text"
                placeholder="16 digit NIK sesuai KTP"
                value={nikPemohon}
                onChange={(e) => setNikPemohon(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Keperluan *</label>
              <input
                type="text"
                required
                placeholder="Contoh: Syarat perpanjangan paspor"
                value={keperluan}
                onChange={(e) => setKeperluan(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="sim-btn-primary px-5 py-2.5 rounded-full bg-[#1D4ED8] text-white text-xs font-bold shadow-sm cursor-pointer bubble-interactive-btn"
            >
              Kirim Pengajuan Surat
            </button>
          </div>
        </form>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Total Pengajuan</p>
          <p className="text-2xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">{summaryCounts.total}</p>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Menunggu Verifikasi</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{summaryCounts.menunggu}</p>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Sedang Diproses</p>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">{summaryCounts.diproses}</p>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Disetujui / Terbit</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{summaryCounts.disetujui}</p>
        </div>
      </div>

      {/* Search, Status, Type & Sort Filter */}
      <div className="relative z-20 bubble-glass p-4 rounded-3xl border border-[#BFDBFE] dark:border-slate-800">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <ModernSearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setCurrentPage(1);
            }}
            placeholder="Cari jenis surat, nama pemohon, nomor surat, atau keperluan..."
            className="sm:col-span-2"
          />
          <ModernSelectDropdown
            value={jenisFilter}
            onChange={(val) => {
              setJenisFilter(val);
              setCurrentPage(1);
            }}
            options={jenisFilterOptions}
            icon={<FileText className="w-3.5 h-3.5" />}
            ariaLabel="Filter Jenis Surat"
          />
          <ModernSelectDropdown
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setCurrentPage(1);
            }}
            options={statusFilterOptions}
            icon={<Filter className="w-3.5 h-3.5" />}
            ariaLabel="Filter Status Surat"
          />
          <ModernSelectDropdown
            value={sortBy}
            onChange={(val) => {
              setSortBy(val as any);
              setCurrentPage(1);
            }}
            options={sortOptions}
            icon={<ArrowUpDown className="w-3.5 h-3.5" />}
            ariaLabel="Urutkan Surat"
          />
        </div>
        <FilterResetBar
          activeCount={(search.trim() ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0) + (jenisFilter !== 'all' ? 1 : 0)}
          totalCount={pengajuanSuratList.length}
          filteredCount={filteredList.length}
          itemLabel="pengajuan surat"
          onReset={() => {
            setSearch('');
            setStatusFilter('all');
            setJenisFilter('all');
            setSortBy('newest');
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Table */}
      <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                <th className="py-3 px-4">Jenis Surat & Nomor</th>
                <th className="py-3 px-4">Pemohon</th>
                <th className="py-3 px-4">Keperluan</th>
                <th className="py-3 px-4">Status & Catatan</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleList.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <p className="font-bold text-slate-900 dark:text-slate-100">{item.jenisSurat}</p>
                    <p className="text-[10px] font-mono text-[#1D4ED8] dark:text-cyan-400">
                      {item.nomorSurat ? `No: ${item.nomorSurat}` : `Diajukan: ${item.tanggalPengajuan}`}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-bold text-slate-800 dark:text-slate-200">{item.namaPemohon}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{item.rt} • NIK {item.nikPemohon}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs">{item.keperluan}</td>
                  <td className="py-3 px-4 space-y-1">
                    {getStatusBadge(item.status)}
                    {item.catatanVerifikator && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">{item.catatanVerifikator}</p>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Lihat Detail & Progres"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {item.status === 'Disetujui' && (
                        <button
                          type="button"
                          onClick={() => downloadOfficialSuratPdf(item, systemSettings)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-[11px] hover:bg-emerald-100 cursor-pointer"
                          title="Unduh Surat Resmi (PDF)"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      )}
                      {(isPengurusRW || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => openVerifyModal(item)}
                          className="px-3 py-1.5 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 font-bold text-[11px] hover:bg-[#DBEAFE] dark:hover:bg-slate-700 cursor-pointer"
                        >
                          Verifikasi
                        </button>
                      )}
                      {((isWarga && item.status === 'Menunggu Verifikasi') || isAdmin || isPengurusRW) && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Batalkan / Hapus Pengajuan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {visibleList.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Belum ada pengajuan surat pada kategori ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filteredList.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        itemLabel="pengajuan surat"
      />

      {/* Modal Ajukan Surat */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Ajukan Surat Baru</h3>
              <button type="button" onClick={() => setIsNewModalOpen(false)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitNew} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Jenis Surat *</label>
                <select value={jenisSurat} onChange={(e) => setJenisSurat(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                  <option value="Surat Keterangan Domisili">Surat Keterangan Domisili</option>
                  <option value="Surat Pengantar KTP / KK">Surat Pengantar KTP / KK</option>
                  <option value="Surat Keterangan Usaha (SKU)">Surat Keterangan Usaha (SKU)</option>
                  <option value="Surat Keterangan Tidak Mampu">Surat Keterangan Tidak Mampu</option>
                  <option value="Surat Pengantar Nikah / KUA">Surat Pengantar Nikah / KUA</option>
                  <option value="Surat Keterangan Lainnya">Surat Keterangan Lainnya</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">NIK Pemohon</label>
                <input type="text" value={nikPemohon} onChange={(e) => setNikPemohon(e.target.value)} placeholder="3276..." className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Keperluan *</label>
                <textarea rows={3} required value={keperluan} onChange={(e) => setKeperluan(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIsNewModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer">
                  Batal
                </button>
                <button type="submit" className="sim-btn-primary px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                  Kirim Pengajuan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Verifikasi Surat (Pengurus RW / Admin) */}
      {verifyItem && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Verifikasi Surat: {verifyItem.namaPemohon}</h3>
              <button type="button" onClick={() => setVerifyItem(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmVerify} className="p-5 space-y-3.5 text-xs">
              <div className="p-3 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700">
                <p className="font-bold text-slate-900 dark:text-slate-100">{verifyItem.jenisSurat}</p>
                <p className="text-slate-600 dark:text-slate-300 mt-1">{verifyItem.keperluan}</p>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Keputusan Verifikasi</label>
                <select value={verifyStatus} onChange={(e) => setVerifyStatus(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                  <option value="Diproses">Diproses</option>
                  <option value="Disetujui">Disetujui (Terbitkan Nomor Surat)</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Catatan Verifikator {verifyStatus === 'Ditolak' && <span className="text-rose-600 dark:text-rose-400">* (Wajib saat menolak)</span>}
                </label>
                <textarea
                  rows={2}
                  required={verifyStatus === 'Ditolak'}
                  value={verifyNote}
                  onChange={(e) => setVerifyNote(e.target.value)}
                  placeholder={verifyStatus === 'Ditolak' ? 'Jelaskan alasan penolakan / berkas yang perlu dilengkapi...' : 'Contoh: Surat dapat diunduh atau diambil di sekretariat RW.'}
                  className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setVerifyItem(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer">
                  Batal
                </button>
                <button type="submit" className="sim-btn-primary px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                  Simpan Status Surat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail & Progres 3 Langkah */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">{detailItem.jenisSurat}</h3>
                <p className="text-[11px] text-blue-100 font-mono">
                  {detailItem.nomorSurat || `Ref: ${detailItem.id}`}
                </p>
              </div>
              <button type="button" onClick={() => setDetailItem(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              {/* 3-Step Visual Stepper */}
              <div className="p-3.5 rounded-2xl bg-[#EFF6FF]/70 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Progres Layanan Surat
                </p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold">
                    1. Diajukan
                    <span className="block text-[10px] font-normal mt-0.5">{detailItem.tanggalPengajuan}</span>
                  </div>
                  <div
                    className={`p-2 rounded-xl border font-bold ${
                      detailItem.status === 'Diproses' || detailItem.status === 'Disetujui' || detailItem.status === 'Ditolak'
                        ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                    }`}
                  >
                    2. Diproses RW
                    <span className="block text-[10px] font-normal mt-0.5">
                      {detailItem.status === 'Menunggu Verifikasi' ? 'Menunggu' : 'Ditinjau'}
                    </span>
                  </div>
                  <div
                    className={`p-2 rounded-xl border font-bold ${
                      detailItem.status === 'Disetujui'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : detailItem.status === 'Ditolak'
                        ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                    }`}
                  >
                    3. {detailItem.status === 'Ditolak' ? 'Ditolak' : 'Selesai'}
                    <span className="block text-[10px] font-normal mt-0.5">
                      {detailItem.tanggalVerifikasi || (detailItem.status === 'Disetujui' ? 'Terbit' : '-')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-[10px] text-slate-400 block">Nama Pemohon</span>
                  <strong className="text-slate-900 dark:text-slate-100">{detailItem.namaPemohon}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Wilayah / NIK</span>
                  <strong className="text-slate-900 dark:text-slate-100">{detailItem.rt} • {detailItem.nikPemohon}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] text-slate-400 block">Keperluan</span>
                  <p className="text-slate-700 dark:text-slate-300 mt-0.5">{detailItem.keperluan}</p>
                </div>
                {detailItem.catatanVerifikator && (
                  <div className="col-span-2">
                    <span className="text-[10px] text-slate-400 block">Catatan Verifikator ({detailItem.verifikatorNama || 'Pengurus RW'})</span>
                    <p className="text-slate-700 dark:text-slate-300 italic mt-0.5">{detailItem.catatanVerifikator}</p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {detailItem.status === 'Disetujui' && (
                  <button
                    type="button"
                    onClick={() => downloadOfficialSuratPdf(detailItem, systemSettings)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh Surat Resmi (PDF)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="sim-btn-primary px-4 py-2 rounded-xl bg-[#1D4ED8] text-white font-bold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Pengajuan Surat"
        itemName={deleteTarget ? `${deleteTarget.jenisSurat} (${deleteTarget.namaPemohon})` : undefined}
        onConfirm={() => {
          if (deleteTarget) deletePengajuanSurat(deleteTarget.id);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
