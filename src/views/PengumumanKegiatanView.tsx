import React, { useState } from 'react';
import {
  Megaphone,
  CalendarDays,
  Plus,
  MapPin,
  Clock,
  Edit2,
  Trash2,
  X,
  UserCheck,
  Eye,
  Calendar,
  Tag,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { PengumumanRecord, KegiatanRecord } from '../types';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import { Pagination } from '../components/Pagination';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';

interface PengumumanKegiatanViewProps {
  mode: 'pengumuman' | 'kegiatan';
}

export const PengumumanKegiatanView: React.FC<PengumumanKegiatanViewProps> = ({ mode }) => {
  const {
    currentUser,
    isAdmin,
    isPengurusRW,
    pengumumanList,
    kegiatanList,
    addPengumuman,
    updatePengumuman,
    deletePengumuman,
    addKegiatan,
    updateKegiatan,
    deleteKegiatan,
    showToast,
  } = useRW();

  const canManage = isAdmin || isPengurusRW;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title_asc'>('newest');
  const [viewMode, setViewMode] = useState<'cards' | 'calendar'>('cards');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 6;

  const categoryOptions: DropdownOption[] =
    mode === 'pengumuman'
      ? [
          { value: 'all', label: 'Semua Kategori' },
          { value: 'Resmi RW', label: 'Resmi RW' },
          { value: 'Kesehatan', label: 'Kesehatan' },
          { value: 'Keamanan', label: 'Keamanan' },
          { value: 'Kebersihan', label: 'Kebersihan' },
          { value: 'Sosial', label: 'Sosial' },
        ]
      : [
          { value: 'all', label: 'Semua Kategori' },
          { value: 'Kerja Bakti', label: 'Kerja Bakti' },
          { value: 'Rapat RW', label: 'Rapat RW' },
          { value: 'Posyandu & Kesehatan', label: 'Posyandu & Kesehatan' },
          { value: 'Siskamling', label: 'Siskamling' },
          { value: 'Sosial & Keagamaan', label: 'Sosial & Keagamaan' },
        ];

  const statusOptions: DropdownOption[] =
    mode === 'pengumuman'
      ? [
          { value: 'all', label: 'Semua Status' },
          { value: 'Aktif', label: 'Aktif' },
          { value: 'Arsip', label: 'Arsip' },
        ]
      : [
          { value: 'all', label: 'Semua Status' },
          { value: 'Akan Datang', label: 'Akan Datang' },
          { value: 'Berlangsung', label: 'Berlangsung' },
          { value: 'Selesai', label: 'Selesai' },
        ];

  const sortOptions: DropdownOption[] = [
    { value: 'newest', label: 'Terbaru' },
    { value: 'oldest', label: 'Terlama' },
    { value: 'title_asc', label: 'Judul (A–Z)' },
  ];

  // Detail & Delete Modal States
  const [detailAnn, setDetailAnn] = useState<PengumumanRecord | null>(null);
  const [detailEvent, setDetailEvent] = useState<KegiatanRecord | null>(null);
  const [deleteAnnTarget, setDeleteAnnTarget] = useState<PengumumanRecord | null>(null);
  const [deleteEventTarget, setDeleteEventTarget] = useState<KegiatanRecord | null>(null);

  // Pengumuman Modal State
  const [isAnnModalOpen, setIsAnnModalOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<PengumumanRecord | null>(null);
  const [annForm, setAnnForm] = useState({
    judul: '',
    isi: '',
    kategori: 'Resmi RW' as PengumumanRecord['kategori'],
    prioritas: 'Normal' as PengumumanRecord['prioritas'],
    status: 'Aktif' as PengumumanRecord['status'],
  });

  // Kegiatan Modal State
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<KegiatanRecord | null>(null);
  const [eventForm, setEventForm] = useState({
    judul: '',
    deskripsi: '',
    kategori: 'Kerja Bakti' as KegiatanRecord['kategori'],
    tanggal: new Date().toISOString().slice(0, 10),
    waktu: '07:00 - 10:00 WIB',
    lokasi: 'Balai Warga RW 08',
    rtTerkait: 'Seluruh RT (01-17)',
    penanggungJawab: currentUser?.name || 'Pengurus RW 08',
    status: 'Akan Datang' as KegiatanRecord['status'],
  });

  const filteredAnnouncements = pengumumanList
    .filter((item) => {
      const q = search.toLowerCase();
      const matchQ =
        item.judul.toLowerCase().includes(q) ||
        item.isi.toLowerCase().includes(q) ||
        item.penulisNama.toLowerCase().includes(q);
      const matchCat = categoryFilter === 'all' || item.kategori === categoryFilter;
      const matchStatus = statusFilter === 'all' || item.status === statusFilter;
      return matchQ && matchCat && matchStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'title_asc') return a.judul.localeCompare(b.judul);
      const tA = new Date(a.tanggal).getTime() || 0;
      const tB = new Date(b.tanggal).getTime() || 0;
      return sortBy === 'oldest' ? tA - tB : tB - tA;
    });

  const filteredEvents = kegiatanList
    .filter((item) => {
      const q = search.toLowerCase();
      const matchQ =
        item.judul.toLowerCase().includes(q) ||
        item.deskripsi.toLowerCase().includes(q) ||
        item.lokasi.toLowerCase().includes(q);
      const matchCat = categoryFilter === 'all' || item.kategori === categoryFilter;
      const matchStatus = statusFilter === 'all' || item.status === statusFilter;
      return matchQ && matchCat && matchStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'title_asc') return a.judul.localeCompare(b.judul);
      const tA = new Date(a.tanggal).getTime() || 0;
      const tB = new Date(b.tanggal).getTime() || 0;
      return sortBy === 'oldest' ? tA - tB : tB - tA;
    });

  const activeTotal = mode === 'pengumuman' ? filteredAnnouncements.length : filteredEvents.length;
  const totalPages = Math.max(1, Math.ceil(activeTotal / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAnnouncements = filteredAnnouncements.slice((safePage - 1) * pageSize, safePage * pageSize);
  const paginatedEvents = filteredEvents.slice((safePage - 1) * pageSize, safePage * pageSize);

  const groupedCalendarEvents = filteredEvents.reduce<Record<string, KegiatanRecord[]>>((acc, ev) => {
    const parsed = new Date(ev.tanggal);
    const key = Number.isNaN(parsed.getTime())
      ? 'Jadwal Lainnya'
      : parsed.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    if (!acc[key]) acc[key] = [];
    acc[key].push(ev);
    return acc;
  }, {});

  const openNewAnn = () => {
    setEditingAnn(null);
    setAnnForm({
      judul: '',
      isi: '',
      kategori: 'Resmi RW',
      prioritas: 'Normal',
      status: 'Aktif',
    });
    setIsAnnModalOpen(true);
  };

  const openEditAnn = (item: PengumumanRecord) => {
    setEditingAnn(item);
    setAnnForm({
      judul: item.judul || '',
      isi: item.isi || '',
      kategori: item.kategori || 'Resmi RW',
      prioritas: item.prioritas || 'Normal',
      status: item.status || 'Aktif',
    });
    setIsAnnModalOpen(true);
  };

  const handleSaveAnn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annForm.judul.trim() || !annForm.isi.trim()) {
      showToast('Judul dan isi pengumuman wajib diisi.', 'error');
      return;
    }
    if (editingAnn) {
      updatePengumuman(editingAnn.id, annForm);
    } else {
      addPengumuman({
        ...annForm,
        penulisNama: currentUser?.name || 'Pengurus RW',
        penulisRole: currentUser?.roleTitle || 'Pengurus RW 08',
      });
    }
    setIsAnnModalOpen(false);
  };

  const openNewEvent = () => {
    setEditingEvent(null);
    setEventForm({
      judul: '',
      deskripsi: '',
      kategori: 'Kerja Bakti',
      tanggal: new Date().toISOString().slice(0, 10),
      waktu: '07:00 - 10:00 WIB',
      lokasi: 'Balai Warga RW 08',
      rtTerkait: 'Seluruh RT (01-17)',
      penanggungJawab: currentUser?.name || 'Pengurus RW 08',
      status: 'Akan Datang',
    });
    setIsEventModalOpen(true);
  };

  const openEditEvent = (item: KegiatanRecord) => {
    setEditingEvent(item);
    setEventForm({
      judul: item.judul || '',
      deskripsi: item.deskripsi || '',
      kategori: item.kategori || 'Kerja Bakti',
      tanggal: item.tanggal || new Date().toISOString().slice(0, 10),
      waktu: item.waktu || '',
      lokasi: item.lokasi || '',
      rtTerkait: item.rtTerkait || '',
      penanggungJawab: item.penanggungJawab || '',
      status: item.status || 'Akan Datang',
    });
    setIsEventModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.judul.trim() || !eventForm.deskripsi.trim()) {
      showToast('Nama kegiatan dan deskripsi wajib diisi.', 'error');
      return;
    }
    if (editingEvent) {
      updateKegiatan(editingEvent.id, eventForm);
    } else {
      addKegiatan(eventForm);
    }
    setIsEventModalOpen(false);
  };

  const getPriorityBadge = (prio: PengumumanRecord['prioritas']) => {
    if (prio === 'Darurat') {
      return 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
    }
    if (prio === 'Penting') {
      return 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
    return 'bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border-[#DBEAFE] dark:border-slate-700';
  };

  const getEventStatusBadge = (status: KegiatanRecord['status']) => {
    if (status === 'Selesai') {
      return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
    if (status === 'Berlangsung') {
      return 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
    return 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
  };

  const IconMain = mode === 'pengumuman' ? Megaphone : CalendarDays;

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
                {mode === 'pengumuman' ? 'Papan Pengumuman Resmi RW 08' : 'Agenda & Jadwal Kegiatan RW 08'}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700">
                {canManage ? 'Kelola Informasi' : 'Informasi Warga'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {mode === 'pengumuman'
                ? 'Informasi resmi, imbauan kesehatan, keamanan, dan surat edaran pengurus RW untuk warga.'
                : 'Jadwal kerja bakti, rapat RW, Posyandu, dan kegiatan kemasyarakatan lintas RT.'}
            </p>
          </div>
        </div>

        {canManage && (
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              if (mode === 'pengumuman') openNewAnn();
              else openNewEvent();
            }}
            className="sim-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 hover:opacity-95 transition-all cursor-pointer shrink-0 bubble-interactive-btn"
          >
            <Plus className="w-4 h-4" />
            <span>{mode === 'pengumuman' ? 'Terbitkan Pengumuman' : 'Tambah Agenda Kegiatan'}</span>
          </button>
        )}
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
            placeholder={mode === 'pengumuman' ? 'Cari judul atau isi pengumuman...' : 'Cari nama kegiatan atau lokasi...'}
            className="sm:col-span-2"
          />
          <ModernSelectDropdown
            value={categoryFilter}
            onChange={(val) => {
              setCategoryFilter(val);
              setCurrentPage(1);
            }}
            options={categoryOptions}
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
          <div className="flex items-center gap-2">
            <ModernSelectDropdown
              value={sortBy}
              onChange={(val) => {
                setSortBy(val as any);
                setCurrentPage(1);
              }}
              options={sortOptions}
              icon={<ArrowUpDown className="w-3.5 h-3.5" />}
              ariaLabel="Urutkan"
              className="flex-1 min-w-0"
            />
            {mode === 'kegiatan' && (
              <button
                type="button"
                onClick={() => setViewMode(viewMode === 'cards' ? 'calendar' : 'cards')}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 text-xs font-bold cursor-pointer shrink-0 hover:bg-[#DBEAFE]/70 dark:hover:bg-slate-700 transition-colors"
                title={viewMode === 'cards' ? 'Tampilan Jadwal Kalender' : 'Tampilan Kartu'}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{viewMode === 'cards' ? 'Kalender' : 'Kartu'}</span>
              </button>
            )}
          </div>
        </div>
        <FilterResetBar
          activeCount={(search.trim() ? 1 : 0) + (categoryFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0)}
          totalCount={mode === 'pengumuman' ? pengumumanList.length : kegiatanList.length}
          filteredCount={activeTotal}
          itemLabel={mode === 'pengumuman' ? 'pengumuman' : 'kegiatan'}
          onReset={() => {
            setSearch('');
            setCategoryFilter('all');
            setStatusFilter('all');
            setSortBy('newest');
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Content */}
      {mode === 'pengumuman' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paginatedAnnouncements.map((item) => (
              <div
                key={item.id}
                className="bubble-card p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getPriorityBadge(item.prioritas)}`}>
                        {item.prioritas}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {item.kategori}
                      </span>
                      {item.status === 'Arsip' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          Arsip
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{item.tanggal}</span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">{item.judul}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line line-clamp-4">{item.isi}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">
                    Diterbitkan oleh <strong className="text-slate-800 dark:text-slate-200">{item.penulisNama}</strong> ({item.penulisRole})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDetailAnn(item)}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title="Baca Selengkapnya"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditAnn(item)}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteAnnTarget(item)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredAnnouncements.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            itemLabel="pengumuman"
          />
        </>
      ) : viewMode === 'calendar' ? (
        <div className="space-y-5">
          {Object.entries(groupedCalendarEvents).map(([monthLabel, events]) => (
            <div key={monthLabel} className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-black text-[#1D4ED8] dark:text-cyan-400 flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                {monthLabel} ({events.length} Agenda)
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 rounded-2xl border border-[#DBEAFE] dark:border-slate-800 overflow-hidden">
                {events.map((ev) => (
                  <div key={ev.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="px-2.5 py-1.5 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 text-center shrink-0 border border-[#DBEAFE] dark:border-slate-700">
                        <span className="text-xs font-black block">{ev.tanggal.slice(8, 10) || '--'}</span>
                        <span className="text-[10px] font-bold">{ev.tanggal.slice(0, 7)}</span>
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{ev.judul}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {ev.waktu} • {ev.lokasi} • {ev.rtTerkait}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getEventStatusBadge(ev.status)}`}>
                        {ev.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDetailEvent(ev)}
                        className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-[#EFF6FF] dark:hover:bg-slate-700 hover:text-[#1D4ED8] dark:hover:text-sky-300 cursor-pointer"
                      >
                        Detail
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paginatedEvents.map((ev) => (
              <div
                key={ev.id}
                className="bubble-card p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400">
                      {ev.kategori}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getEventStatusBadge(ev.status)}`}>
                      {ev.status}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">{ev.judul}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed line-clamp-3">{ev.deskripsi}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300 bg-[#EFF6FF]/60 dark:bg-slate-800/60 p-3 rounded-2xl">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                      <strong>{ev.tanggal}</strong>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#3B82F6] dark:text-sky-400" />
                      {ev.waktu}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                      {ev.lokasi}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      PJ: {ev.penanggungJawab}
                    </span>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">Wilayah: {ev.rtTerkait}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDetailEvent(ev)}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title="Detail Agenda"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditEvent(ev)}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteEventTarget(ev)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredEvents.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            itemLabel="agenda kegiatan"
          />
        </>
      )}

      {/* Modal Pengumuman */}
      {isAnnModalOpen && canManage && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base">
                {editingAnn ? 'Edit Pengumuman' : 'Terbitkan Pengumuman Baru'}
              </h3>
              <button onClick={() => setIsAnnModalOpen(false)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAnn} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Judul Pengumuman *</label>
                <input
                  type="text"
                  required
                  value={annForm.judul}
                  onChange={(e) => setAnnForm({ ...annForm, judul: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Kategori</label>
                  <select
                    value={annForm.kategori}
                    onChange={(e) => setAnnForm({ ...annForm, kategori: e.target.value as PengumumanRecord['kategori'] })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Resmi RW">Resmi RW</option>
                    <option value="Kesehatan">Kesehatan</option>
                    <option value="Keamanan">Keamanan</option>
                    <option value="Kebersihan">Kebersihan</option>
                    <option value="Sosial">Sosial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Prioritas</label>
                  <select
                    value={annForm.prioritas}
                    onChange={(e) => setAnnForm({ ...annForm, prioritas: e.target.value as PengumumanRecord['prioritas'] })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Penting">Penting</option>
                    <option value="Darurat">Darurat</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Status Tayang</label>
                  <select
                    value={annForm.status}
                    onChange={(e) => setAnnForm({ ...annForm, status: e.target.value as PengumumanRecord['status'] })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Arsip">Arsip</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Isi Pengumuman *</label>
                <textarea
                  rows={4}
                  required
                  value={annForm.isi}
                  onChange={(e) => setAnnForm({ ...annForm, isi: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAnnModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="sim-btn-primary px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                >
                  Simpan Pengumuman
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kegiatan */}
      {isEventModalOpen && canManage && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base">
                {editingEvent ? 'Edit Agenda Kegiatan' : 'Tambah Agenda Kegiatan RW'}
              </h3>
              <button onClick={() => setIsEventModalOpen(false)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEvent} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nama Kegiatan *</label>
                <input
                  type="text"
                  required
                  value={eventForm.judul}
                  onChange={(e) => setEventForm({ ...eventForm, judul: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Kategori</label>
                  <select
                    value={eventForm.kategori}
                    onChange={(e) => setEventForm({ ...eventForm, kategori: e.target.value as KegiatanRecord['kategori'] })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Kerja Bakti">Kerja Bakti</option>
                    <option value="Rapat RW">Rapat RW</option>
                    <option value="Posyandu & Kesehatan">Posyandu & Kesehatan</option>
                    <option value="Siskamling">Siskamling</option>
                    <option value="Sosial & Keagamaan">Sosial & Keagamaan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                  <select
                    value={eventForm.status}
                    onChange={(e) => setEventForm({ ...eventForm, status: e.target.value as KegiatanRecord['status'] })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Akan Datang">Akan Datang</option>
                    <option value="Berlangsung">Berlangsung</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={eventForm.tanggal}
                    onChange={(e) => setEventForm({ ...eventForm, tanggal: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Waktu</label>
                  <input
                    type="text"
                    value={eventForm.waktu}
                    onChange={(e) => setEventForm({ ...eventForm, waktu: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Lokasi</label>
                  <input
                    type="text"
                    value={eventForm.lokasi}
                    onChange={(e) => setEventForm({ ...eventForm, lokasi: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Penanggung Jawab</label>
                  <input
                    type="text"
                    value={eventForm.penanggungJawab}
                    onChange={(e) => setEventForm({ ...eventForm, penanggungJawab: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Deskripsi Kegiatan *</label>
                <textarea
                  rows={3}
                  required
                  value={eventForm.deskripsi}
                  onChange={(e) => setEventForm({ ...eventForm, deskripsi: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="sim-btn-primary px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                >
                  Simpan Agenda
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Detail Modal Pengumuman */}
      {detailAnn && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">{detailAnn.judul}</h3>
                <p className="text-[11px] text-blue-100">{detailAnn.kategori} • {detailAnn.tanggal}</p>
              </div>
              <button type="button" onClick={() => setDetailAnn(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getPriorityBadge(detailAnn.prioritas)}`}>
                  {detailAnn.prioritas}
                </span>
                <span className="text-slate-500 dark:text-slate-400">Oleh: <strong className="text-slate-700 dark:text-slate-200">{detailAnn.penulisNama}</strong> ({detailAnn.penulisRole})</span>
              </div>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">{detailAnn.isi}</p>
              <div className="flex justify-end">
                <button type="button" onClick={() => setDetailAnn(null)} className="sim-btn-primary px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal Agenda Kegiatan */}
      {detailEvent && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">{detailEvent.judul}</h3>
                <p className="text-[11px] text-blue-100">{detailEvent.kategori} • {detailEvent.tanggal}</p>
              </div>
              <button type="button" onClick={() => setDetailEvent(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#EFF6FF]/70 dark:bg-slate-800/60 border border-[#DBEAFE] dark:border-slate-700 text-slate-900 dark:text-slate-100">
                <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Tanggal & Waktu</span><strong>{detailEvent.tanggal} ({detailEvent.waktu})</strong></div>
                <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Status</span><strong>{detailEvent.status}</strong></div>
                <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Lokasi</span><strong>{detailEvent.lokasi}</strong></div>
                <div><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Penanggung Jawab</span><strong>{detailEvent.penanggungJawab}</strong></div>
                <div className="col-span-2"><span className="text-[10px] text-slate-500 dark:text-slate-400 block">Wilayah Terkait</span><strong>{detailEvent.rtTerkait}</strong></div>
              </div>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">{detailEvent.deskripsi}</p>
              <div className="flex justify-end">
                <button type="button" onClick={() => setDetailEvent(null)} className="sim-btn-primary px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteAnnTarget)}
        title="Hapus Pengumuman"
        itemName={deleteAnnTarget?.judul}
        onConfirm={() => {
          if (deleteAnnTarget) deletePengumuman(deleteAnnTarget.id);
        }}
        onClose={() => setDeleteAnnTarget(null)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteEventTarget)}
        title="Hapus Agenda Kegiatan"
        itemName={deleteEventTarget?.judul}
        onConfirm={() => {
          if (deleteEventTarget) deleteKegiatan(deleteEventTarget.id);
        }}
        onClose={() => setDeleteEventTarget(null)}
      />
    </div>
  );
};
