import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Activity,
  Settings,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Save,
  Lock,
  Users,
  Shield,
  UserCheck,
  Filter,
  Layers,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import {
  CanonicalUserRole,
  PrimaryUserRole,
  SystemSettings,
  getRoleDisplayLabel,
  getRoleGroupLabel,
  isKetuaRtRole,
  isKetuaRwRole,
  resolveRoleGroup,
} from '../types';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import { Pagination } from '../components/Pagination';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';
import { SearchEmptyState } from '../components/SearchEmptyState';

const AdminForbiddenCard: React.FC<{ roleTitle?: string }> = ({ roleTitle }) => (
  <div className="p-6 sm:p-8 max-w-lg mx-auto text-center space-y-4 my-8 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 shadow-lg">
    <div className="w-16 h-16 rounded-2xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
      <ShieldAlert className="w-8 h-8" />
    </div>
    <h2 className="text-xl font-black text-rose-900 dark:text-rose-200">Akses Ditolak (403 Forbidden)</h2>
    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
      Halaman ini hanya dapat diakses oleh <strong>Administrator Sistem (admin)</strong>. Akun Anda ({roleTitle || 'Warga'}) tidak memiliki wewenang untuk membuka modul administrasi sistem.
    </p>
  </div>
);

// 1. MANAJEMEN ROLE & HAK AKSES
export const RoleManagementView: React.FC = () => {
  const { currentUser, allUsers, isAdmin, loadUsers, updateUserByAdmin } = useRW();
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    if (isAdmin) {
      loadUsers();
    }
  }, [isAdmin]);

  if (!isAdmin) return <AdminForbiddenCard roleTitle={currentUser?.roleTitle} />;

  const resolveCanonicalRole = (role?: string): CanonicalUserRole => {
    const group = resolveRoleGroup(role);
    if (group === 'admin') return 'admin';
    if (isKetuaRwRole(role)) return 'ketua_rw';
    if (isKetuaRtRole(role)) return 'ketua_rt';
    if (group === 'pengurus_rw') return 'pengurus_rw';
    return 'warga';
  };

  const permissionMatrix = [
    { feature: 'Dashboard Khusus Role', admin: true, ketua_rw: true, pengurus: true, ketua_rt: true, warga: true },
    { feature: 'Manajemen Pengguna, Role, Audit Log & Pengaturan Sistem', admin: true, ketua_rw: false, pengurus: false, ketua_rt: false, warga: false },
    { feature: 'Manajemen Data RW / Unit RT & Pengurus RW', admin: true, ketua_rw: true, pengurus: true, ketua_rt: false, warga: false },
    { feature: 'Kelola Data Warga, KK, Surat & Iuran (Seluruh RW)', admin: true, ketua_rw: true, pengurus: true, ketua_rt: false, warga: false },
    { feature: 'Kelola Data Warga, KK, Surat & Iuran (Khusus Wilayah RT)', admin: true, ketua_rw: true, pengurus: true, ketua_rt: true, warga: false },
    { feature: 'Akses Data Kartu Keluarga, Surat & Tagihan Pribadi', admin: true, ketua_rw: true, pengurus: true, ketua_rt: true, warga: true },
    { feature: 'Tindak Lanjut Pengaduan & Terbitkan Pengumuman / Kegiatan', admin: true, ketua_rw: true, pengurus: true, ketua_rt: true, warga: false },
  ];

  const roleCounts = {
    admin: allUsers.filter((u) => resolveCanonicalRole(u.role) === 'admin').length,
    ketua_rw: allUsers.filter((u) => resolveCanonicalRole(u.role) === 'ketua_rw').length,
    pengurus: allUsers.filter((u) => resolveCanonicalRole(u.role) === 'pengurus_rw').length,
    ketua_rt: allUsers.filter((u) => resolveCanonicalRole(u.role) === 'ketua_rt').length,
    warga: allUsers.filter((u) => resolveCanonicalRole(u.role) === 'warga').length,
  };

  const filteredUsers = allUsers.filter((u) => {
    const q = search.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.roleTitle.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = filteredUsers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleAssignRole = async (userId: string, nextRole: CanonicalUserRole) => {
    setUpdatingId(userId);
    const titleMap: Record<CanonicalUserRole, string> = {
      admin: 'Administrator Sistem',
      ketua_rw: 'Ketua RW 08',
      pengurus_rw: 'Pengurus RW 08',
      ketua_rt: 'Ketua RT',
      warga: 'Warga Terdaftar',
    };
    await updateUserByAdmin(userId, {
      role: nextRole,
      roleTitle: titleMap[nextRole],
    });
    setUpdatingId(null);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
                Manajemen Role & Hak Akses (RBAC)
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1D4ED8] text-white">Khusus Admin</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Matriks otorisasi 5 peran sistem (Admin, Ketua RW, Pengurus RW, Ketua RT, Warga) dan penetapan role akun secara aman.
            </p>
          </div>
        </div>
      </div>

      {/* Role Count KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Admin (`admin`)</p>
            <p className="text-2xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">{roleCounts.admin}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Ketua RW (`ketua_rw`)</p>
            <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{roleCounts.ketua_rw}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Pengurus RW (`pengurus_rw`)</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{roleCounts.pengurus}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Ketua RT (`ketua_rt`)</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{roleCounts.ketua_rt}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
        <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Warga (`warga`)</p>
            <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">{roleCounts.warga}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* RBAC Matrix */}
      <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DBEAFE] dark:border-slate-800 bg-white/70 dark:bg-slate-900/70">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Matriks Hak Akses Sistem 5 Role</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-800 font-bold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Modul / Kapabilitas</th>
                <th className="py-3 px-3 text-center">Admin (`admin`)</th>
                <th className="py-3 px-3 text-center">Ketua RW (`ketua_rw`)</th>
                <th className="py-3 px-3 text-center">Pengurus RW (`pengurus_rw`)</th>
                <th className="py-3 px-3 text-center">Ketua RT (`ketua_rt`)</th>
                <th className="py-3 px-3 text-center">Warga (`warga`)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
              {permissionMatrix.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">{row.feature}</td>
                  <td className="py-2.5 px-3 text-center">
                    {row.admin ? <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {row.ketua_rw ? <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {row.pengurus ? <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {row.ketua_rt ? <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {row.warga ? <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Role Assignment */}
      <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#DBEAFE] dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Penetapan Role Akun Pengguna</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Perubahan role langsung disimpan ke database dan tercatat di Log Aktivitas.</p>
          </div>
          <ModernSearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setCurrentPage(1);
            }}
            placeholder="Cari nama, email, atau jabatan..."
            className="w-full sm:w-72"
          />
        </div>
        <div className="overflow-x-auto bg-white dark:bg-slate-900">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-800 font-bold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Nama & Email</th>
                <th className="py-3 px-4">Role Aktif</th>
                <th className="py-3 px-4">Jabatan</th>
                <th className="py-3 px-4">Ubah Role Utama</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedUsers.map((u) => {
                const canonicalRole = resolveCanonicalRole(u.role);
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 dark:text-slate-100">{u.name}</p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400">
                        {getRoleDisplayLabel(u.role)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {u.roleTitle}{u.rtNumber && u.rtNumber !== 'Semua RT' ? ` (${u.rtNumber})` : ''}
                    </td>
                    <td className="py-3 px-4">
                      {isSelf ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                          <Lock className="w-3.5 h-3.5" /> Akun Sendiri (Terkunci)
                        </span>
                      ) : (
                        <select
                          disabled={updatingId === u.id}
                          value={canonicalRole}
                          onChange={(e) => handleAssignRole(u.id, e.target.value as CanonicalUserRole)}
                          className="px-3 py-1.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer disabled:opacity-50"
                        >
                          <option value="admin">Admin (admin)</option>
                          <option value="ketua_rw">Ketua RW (ketua_rw)</option>
                          <option value="pengurus_rw">Pengurus RW (pengurus_rw)</option>
                          <option value="ketua_rt">Ketua RT (ketua_rt)</option>
                          <option value="warga">Warga (warga)</option>
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filteredUsers.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        itemLabel="akun pengguna"
      />
    </div>
  );
};

// 2. LOG AKTIVITAS SISTEM
export const ActivityLogsView: React.FC = () => {
  const { currentUser, isAdmin, activityLogsList, refreshActivityLogs } = useRW();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (isAdmin) {
      refreshActivityLogs();
    }
  }, [isAdmin]);

  if (!isAdmin) return <AdminForbiddenCard roleTitle={currentUser?.roleTitle} />;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshActivityLogs();
    setIsRefreshing(false);
  };

  const availableModules = Array.from(new Set(activityLogsList.map((l) => l.module).filter(Boolean))).sort();

  const actionOptions: DropdownOption[] = [
    { value: 'all', label: 'Semua Tipe Aksi' },
    { value: 'LOGIN', label: 'LOGIN' },
    { value: 'REGISTER', label: 'REGISTER' },
    { value: 'CREATE', label: 'CREATE' },
    { value: 'UPDATE', label: 'UPDATE' },
    { value: 'DELETE', label: 'DELETE' },
    { value: 'VERIFY', label: 'VERIFY' },
    { value: 'ROLE_CHANGE', label: 'ROLE_CHANGE' },
    { value: 'SETTINGS_UPDATE', label: 'SETTINGS_UPDATE' },
  ];

  const moduleOptions: DropdownOption[] = [
    { value: 'all', label: 'Semua Modul Sistem' },
    ...availableModules.map((mod) => ({ value: mod, label: mod })),
  ];

  const logSortOptions: DropdownOption[] = [
    { value: 'newest', label: 'Waktu Terbaru' },
    { value: 'oldest', label: 'Waktu Terlama' },
  ];

  const filtered = activityLogsList
    .filter((log) => {
      const q = search.toLowerCase();
      const matchQ =
        log.actorName.toLowerCase().includes(q) ||
        log.description.toLowerCase().includes(q) ||
        log.module.toLowerCase().includes(q);
      const matchAct = actionFilter === 'all' || log.action === actionFilter;
      const matchMod = moduleFilter === 'all' || log.module === moduleFilter;
      return matchQ && matchAct && matchMod;
    })
    .sort((a, b) => {
      const tA = new Date(a.timestamp).getTime() || 0;
      const tB = new Date(b.timestamp).getTime() || 0;
      return sortBy === 'oldest' ? tA - tB : tB - tA;
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLogs = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">Log Aktivitas Sistem</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1D4ED8] text-white">Audit Admin</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Jejak audit realtime seluruh aksi login, perubahan role, verifikasi surat, iuran, dan konfigurasi sistem.
            </p>
          </div>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 text-xs font-bold border border-[#DBEAFE] dark:border-slate-700 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>Muat Ulang Log</span>
        </button>
      </div>

      <div className="relative z-20 bubble-glass p-4 rounded-3xl border border-[#BFDBFE] dark:border-slate-800">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <ModernSearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setCurrentPage(1);
            }}
            placeholder="Cari pelaku, modul, atau deskripsi aktivitas..."
            className="sm:col-span-2"
          />
          <ModernSelectDropdown
            value={actionFilter}
            onChange={(val) => {
              setActionFilter(val);
              setCurrentPage(1);
            }}
            options={actionOptions}
            icon={<Filter className="w-3.5 h-3.5" />}
            ariaLabel="Filter Tipe Aksi"
          />
          <ModernSelectDropdown
            value={moduleFilter}
            onChange={(val) => {
              setModuleFilter(val);
              setCurrentPage(1);
            }}
            options={moduleOptions}
            icon={<Layers className="w-3.5 h-3.5" />}
            ariaLabel="Filter Modul Sistem"
          />
          <ModernSelectDropdown
            value={sortBy}
            onChange={(val) => {
              setSortBy(val as any);
              setCurrentPage(1);
            }}
            options={logSortOptions}
            icon={<ArrowUpDown className="w-3.5 h-3.5" />}
            ariaLabel="Urutkan Log"
          />
        </div>
        <FilterResetBar
          activeCount={(search.trim() ? 1 : 0) + (actionFilter !== 'all' ? 1 : 0) + (moduleFilter !== 'all' ? 1 : 0)}
          totalCount={activityLogsList.length}
          filteredCount={filtered.length}
          itemLabel="log aktivitas"
          onReset={() => {
            setSearch('');
            setActionFilter('all');
            setModuleFilter('all');
            setSortBy('newest');
            setCurrentPage(1);
          }}
        />
      </div>

      <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-800 font-bold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Aktor</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Aksi</th>
                <th className="py-3 px-4">Modul</th>
                <th className="py-3 px-4">Deskripsi Aktivitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4">
                    <SearchEmptyState
                      keyword={search}
                      message="Belum ada catatan aktivitas yang sesuai dengan filter saat ini."
                      onReset={() => {
                        setSearch('');
                        setActionFilter('all');
                        setModuleFilter('all');
                        setCurrentPage(1);
                      }}
                    />
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">{log.actorName}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400">
                        {log.actorRole}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">{log.module}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{log.description}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        itemLabel="log aktivitas"
      />
    </div>
  );
};

// 3. PENGATURAN SISTEM
export const SystemSettingsView: React.FC = () => {
  const { currentUser, isAdmin, systemSettings, updateSystemSettings } = useRW();
  const [form, setForm] = useState<SystemSettings>(systemSettings);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setForm((prev) => ({ ...prev, ...systemSettings }));
  }, [systemSettings]);

  if (!isAdmin) return <AdminForbiddenCard roleTitle={currentUser?.roleTitle} />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    await updateSystemSettings(form);
    setIsSaving(false);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
          <Settings className="w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">Pengaturan Sistem</h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1D4ED8] text-white">Khusus Admin</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Konfigurasi identitas aplikasi RW, pendaftaran publik warga, dan kebijakan modul layanan.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bubble-glass p-5 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-5 bg-white/90 dark:bg-slate-900/90">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nama Aplikasi</label>
            <input
              type="text"
              value={form.appName ?? ''}
              onChange={(e) => setForm({ ...form, appName: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Kode Wilayah RW</label>
            <input
              type="text"
              value={form.rwCode ?? ''}
              onChange={(e) => setForm({ ...form, rwCode: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Kelurahan</label>
            <input
              type="text"
              value={form.kelurahan ?? ''}
              onChange={(e) => setForm({ ...form, kelurahan: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Kecamatan</label>
            <input
              type="text"
              value={form.kecamatan ?? ''}
              onChange={(e) => setForm({ ...form, kecamatan: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Kota / Kabupaten</label>
            <input
              type="text"
              value={form.kota ?? ''}
              onChange={(e) => setForm({ ...form, kota: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Retensi Log Aktivitas (Hari)</label>
            <input
              type="number"
              min={7}
              max={365}
              value={form.retentionDaysLogs ?? 90}
              onChange={(e) => setForm({ ...form, retentionDaysLogs: Number(e.target.value) || 90 })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1D4ED8] dark:text-sky-400">
            Kontrol Kebijakan & Layanan
          </h3>
          {[
            { key: 'allowPublicRegistration', label: 'Izinkan Pendaftaran Mandiri Warga (Otomatis Role Warga)' },
            { key: 'enableRealtimeNotifications', label: 'Aktifkan Notifikasi Push & Sinkronisasi Realtime' },
            { key: 'enableWargaSurat', label: 'Aktifkan Pengajuan Surat Online oleh Warga' },
            { key: 'enableWargaIuran', label: 'Aktifkan Portal Pembayaran Iuran Warga' },
            { key: 'enableWargaPengaduan', label: 'Aktifkan Pengaduan & Aspirasi Warga' },
            { key: 'maintenanceMode', label: 'Mode Pemeliharaan Sistem (Maintenance Banner)' },
          ].map((opt) => (
            <label key={opt.key} className="flex items-center justify-between p-3 rounded-2xl bg-[#EFF6FF]/60 dark:bg-slate-800/60 border border-[#DBEAFE] dark:border-slate-700 cursor-pointer">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{opt.label}</span>
              <input
                type="checkbox"
                checked={Boolean((form as any)[opt.key])}
                onChange={(e) => setForm({ ...form, [opt.key]: e.target.checked })}
                className="w-4 h-4 accent-[#1D4ED8] cursor-pointer"
              />
            </label>
          ))}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[11px] text-slate-400">
            {form.updatedAt ? `Terakhir diubah: ${new Date(form.updatedAt).toLocaleString('id-ID')}` : ''}
          </span>
          <button
            type="submit"
            disabled={isSaving}
            onClick={(e) => spawnBubbleRipple(e)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 cursor-pointer disabled:opacity-50 bubble-interactive-btn"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan Sistem'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
