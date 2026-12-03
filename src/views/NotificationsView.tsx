import React, { useState } from 'react';
import { Bell, CheckCheck, Clock, ArrowRight, ShieldAlert, CheckCircle2, Info, Filter, ArrowUpDown } from 'lucide-react';
import { useRW } from '../context/RWContext';
import { canAccessTab } from '../types';
import { Pagination } from '../components/Pagination';
import { SearchEmptyState } from '../components/SearchEmptyState';
import { ModernSearchInput, ModernSelectDropdown, FilterResetBar } from '../components/FilterControls';

interface NotificationsViewProps {
  onNavigateTab: (tab: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({ onNavigateTab }) => {
  const { currentUser, notifications, unreadNotifCount, markAsRead, markAllNotificationsAsRead } = useRW();
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'unread_first'>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  const filteredNotifs = notifications
    .filter((n) => {
      if (filterMode === 'unread' && n.dibaca) return false;
      if (kategoriFilter !== 'all' && n.kategori !== kategoriFilter) return false;
      const q = search.toLowerCase();
      if (q) {
        return n.judul.toLowerCase().includes(q) || n.pesan.toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'unread_first') {
        if (a.dibaca !== b.dibaca) return a.dibaca ? 1 : -1;
      }
      return 0;
    });

  const totalPages = Math.max(1, Math.ceil(filteredNotifs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const visibleNotifs = filteredNotifs.slice((safePage - 1) * pageSize, safePage * pageSize);

  const getLevelIcon = (tingkat: string) => {
    if (tingkat === 'critical' || tingkat === 'warning') {
      return <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
    }
    if (tingkat === 'success') {
      return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    }
    return <Info className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" />;
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">Pusat Notifikasi</h1>
              {unreadNotifCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">
                  {unreadNotifCount} Belum Dibaca
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pemberitahuan realtime terkait status layanan surat, iuran, pengaduan, dan info wilayah RW 08.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setFilterMode(filterMode === 'all' ? 'unread' : 'all');
              setCurrentPage(1);
            }}
            className="px-3.5 py-2 rounded-full text-xs font-bold border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 cursor-pointer"
          >
            {filterMode === 'all' ? 'Tampilkan Belum Dibaca' : 'Tampilkan Semua'}
          </button>
          {unreadNotifCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsAsRead}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Tandai Semua Dibaca</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bubble-glass p-4 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 relative z-20">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <ModernSearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setCurrentPage(1);
            }}
            placeholder="Cari judul atau isi notifikasi..."
            className="sm:col-span-2"
          />

          <ModernSelectDropdown
            value={kategoriFilter}
            onChange={(val) => {
              setKategoriFilter(val);
              setCurrentPage(1);
            }}
            icon={<Filter className="w-3.5 h-3.5" />}
            ariaLabel="Filter kategori notifikasi"
            options={[
              { value: 'all', label: 'Semua Kategori' },
              { value: 'Umum', label: 'Umum' },
              { value: 'Jumantik', label: 'Jumantik' },
              { value: 'Keamanan', label: 'Keamanan' },
              { value: 'Kebersihan', label: 'Kebersihan' },
              { value: 'Aset', label: 'Aset' },
            ]}
          />

          <ModernSelectDropdown
            value={sortBy}
            onChange={(val) => {
              setSortBy(val as any);
              setCurrentPage(1);
            }}
            icon={<ArrowUpDown className="w-3.5 h-3.5" />}
            ariaLabel="Urutkan notifikasi"
            options={[
              { value: 'newest', label: 'Urutan Terbaru' },
              { value: 'unread_first', label: 'Belum Dibaca Dulu' },
            ]}
          />
        </div>

        <FilterResetBar
          activeCount={
            (search ? 1 : 0) +
            (kategoriFilter !== 'all' ? 1 : 0) +
            (filterMode !== 'all' ? 1 : 0) +
            (sortBy !== 'newest' ? 1 : 0)
          }
          totalCount={notifications.length}
          filteredCount={filteredNotifs.length}
          itemLabel="notifikasi"
          onReset={() => {
            setSearch('');
            setKategoriFilter('all');
            setFilterMode('all');
            setSortBy('newest');
            setCurrentPage(1);
          }}
        />
      </div>

      {visibleNotifs.length === 0 ? (
        search || kategoriFilter !== 'all' || filterMode === 'unread' ? (
          <SearchEmptyState
            keyword={search}
            onReset={() => {
              setSearch('');
              setKategoriFilter('all');
              setFilterMode('all');
              setSortBy('newest');
              setCurrentPage(1);
            }}
          />
        ) : (
          <div className="p-10 text-center rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <Bell className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Tidak ada notifikasi</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Semua pemberitahuan yang cocok dengan filter telah terbaca atau belum tersedia.</p>
          </div>
        )
      ) : (
        <div className="space-y-3">
          {visibleNotifs.map((n) => {
            const canNav = Boolean(n.linkTab && canAccessTab(currentUser, n.linkTab));
            return (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.dibaca) markAsRead(n.id);
                }}
                className={`bubble-card p-4 sm:p-5 rounded-3xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  !n.dibaca
                    ? 'bg-[#EFF6FF]/80 dark:bg-slate-800/80 border-[#3B82F6]/40 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-[#DBEAFE] dark:border-slate-800 opacity-90'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-white dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    {getLevelIcon(n.tingkat)}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700">
                        {n.kategori}
                      </span>
                      {!n.dibaca && (
                        <span className="w-2 h-2 rounded-full bg-rose-500" />
                      )}
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {n.waktu}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{n.judul}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{n.pesan}</p>
                  </div>
                </div>

                {canNav && n.linkTab && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!n.dibaca) markAsRead(n.id);
                      onNavigateTab(n.linkTab!);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shrink-0 cursor-pointer self-end sm:self-center"
                  >
                    <span>Buka Modul</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filteredNotifs.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        itemLabel="notifikasi"
      />
    </div>
  );
};
