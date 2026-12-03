import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Filter,
  UserPlus,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  Eye,
  Key,
  Mail,
  Phone,
  Home,
  Calendar,
  Lock,
  X,
  AlertTriangle,
  RotateCcw,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import {
  User,
  UserRole,
  getRoleDisplayLabel,
  getRoleGroupLabel,
  isKetuaRtRole,
  isKetuaRwRole,
  resolveRoleGroup,
} from '../types';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { SearchEmptyState } from '../components/SearchEmptyState';
import { EmptyState } from '../components/EmptyState';
import { AvatarBadge } from '../components/AvatarBadge';
import { Pagination } from '../components/Pagination';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

export const UserManagementView: React.FC = () => {
  const {
    currentUser,
    allUsers,
    canManageUsers,
    loadUsers,
    createUserByAdmin,
    updateUserByAdmin,
    toggleUserStatus,
    deleteUserByAdmin,
    showToast,
  } = useRW();

  // Search, Filters, Sorting & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name_asc' | 'role' | 'rt_asc'>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Loading state
  const [isLoading, setIsLoading] = useState(false);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    action: () => void;
    variant: 'danger' | 'warning' | 'info';
    confirmLabel: string;
  }>({
    isOpen: false,
    title: '',
    message: '',
    action: () => {},
    variant: 'warning',
    confirmLabel: 'Ya, Lanjutkan',
  });

  // Form state for Add/Edit
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'warga' as UserRole,
    roleTitle: 'Warga Terdaftar',
    phone: '',
    rtNumber: 'RT 01',
    status: 'active' as 'active' | 'inactive',
  });

  // Load latest users from database on mount
  useEffect(() => {
    const fetch = async () => {
      setIsLoading(true);
      await loadUsers();
      setIsLoading(false);
    };
    fetch();
  }, []);

  // Strict RBAC Access Control Guard: Only Admin
  if (!canManageUsers) {
    return (
      <div className="p-5 sm:p-8 max-w-lg mx-auto text-center space-y-4 my-6 sm:my-10 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 shadow-lg">
        <div className="w-16 h-16 rounded-2xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-xs">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-rose-900 dark:text-rose-200">
          Akses Ditolak (403 Forbidden)
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Halaman Manajemen Pengguna dan Hak Akses hanya dapat diakses oleh akun dengan peran{' '}
          <strong>Administrator Sistem (admin)</strong>. Akun Anda (
          {currentUser?.roleTitle || currentUser?.role || 'Warga'}) tidak memiliki wewenang untuk melihat atau mengelola data akun pengguna lain.
        </p>
      </div>
    );
  }

  // Filtered Users List
  const filteredUsers = allUsers.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.phone.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.rtNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.roleTitle.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesRole =
      roleFilter === 'all' ||
      u.role === roleFilter ||
      (roleFilter === 'pengurus_rw'
        ? resolveRoleGroup(u.role) === 'pengurus_rw' && !isKetuaRwRole(u.role) && !isKetuaRtRole(u.role)
        : (roleFilter === 'admin' || roleFilter === 'warga') && resolveRoleGroup(u.role) === roleFilter);
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && (u.status === 'active' || !u.status)) ||
      (statusFilter === 'inactive' && u.status === 'inactive');

    return matchesSearch && matchesRole && matchesStatus;
  });

  // Open Add Modal
  const handleOpenAdd = () => {
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'warga',
      roleTitle: 'Warga Terdaftar',
      phone: '',
      rtNumber: 'RT 01',
      status: 'active',
    });
    setIsAddModalOpen(true);
  };

  // Submit Add
  const handleSubmitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.password) {
      showToast('Nama, Email, dan Kata Sandi wajib diisi!', 'error');
      return;
    }
    if (formData.password.length < 6) {
      showToast('Kata sandi minimal 6 karakter!', 'error');
      return;
    }

    const res = await createUserByAdmin(formData);
    if (res.success) {
      setIsAddModalOpen(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (user: User) => {
    setSelectedUser(user);
    setFormData({
      name: user.name || '',
      email: user.email || '',
      password: '',
      role: user.role || 'warga',
      roleTitle: user.roleTitle || 'Warga Terdaftar',
      phone: user.phone || '',
      rtNumber: user.rtNumber || 'RT 01',
      status: user.status === 'inactive' ? 'inactive' : 'active',
    });
    setIsEditModalOpen(true);
  };

  // Submit Edit
  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    const payload: any = {
      name: formData.name,
      email: formData.email,
      role: formData.role,
      roleTitle: formData.roleTitle,
      phone: formData.phone,
      rtNumber: formData.rtNumber,
      status: formData.status,
    };
    if (formData.password) {
      if (formData.password.length < 6) {
        showToast('Kata sandi baru minimal 6 karakter!', 'error');
        return;
      }
      payload.password = formData.password;
    }

    const res = await updateUserByAdmin(selectedUser.id, payload);
    if (res.success) {
      setIsEditModalOpen(false);
      setSelectedUser(null);
    }
  };

  // Open Detail Modal
  const handleOpenDetail = (user: User) => {
    setSelectedUser(user);
    setIsDetailModalOpen(true);
  };

  // Toggle Status with Confirmation
  const handleConfirmToggleStatus = (user: User) => {
    const isCurrentlyActive = user.status !== 'inactive';
    const nextStatus = isCurrentlyActive ? 'inactive' : 'active';
    const actionLabel = isCurrentlyActive ? 'Menonaktifkan' : 'Mengaktifkan';

    if (currentUser?.id === user.id && isCurrentlyActive) {
      showToast('Anda tidak dapat menonaktifkan akun sendiri yang sedang aktif.', 'error');
      return;
    }

    setConfirmModal({
      isOpen: true,
      title: `${actionLabel} Akun Pengguna`,
      message: isCurrentlyActive
        ? `Apakah Anda yakin ingin menonaktifkan akun "${user.name}"? Pengguna tidak akan dapat masuk ke sistem sampai diaktifkan kembali.`
        : `Apakah Anda yakin ingin mengaktifkan kembali akun "${user.name}"? Pengguna akan dapat masuk kembali ke sistem.`,
      variant: isCurrentlyActive ? 'warning' : 'info',
      confirmLabel: isCurrentlyActive ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan',
      action: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        await toggleUserStatus(user.id, nextStatus);
      },
    });
  };

  // Delete User with Confirmation
  const handleConfirmDelete = (user: User) => {
    if (currentUser?.id === user.id) {
      showToast('Anda tidak dapat menghapus akun Anda sendiri.', 'error');
      return;
    }

    setConfirmModal({
      isOpen: true,
      title: 'Hapus Akun Pengguna',
      message: `Tindakan ini tidak dapat dibatalkan. Apakah Anda yakin ingin menghapus akun "${user.name}" (${user.email}) dari sistem?`,
      variant: 'danger',
      confirmLabel: 'Hapus Permanen',
      action: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        await deleteUserByAdmin(user.id);
      },
    });
  };

  // Preset role titles mapper
  const handleRoleChange = (role: UserRole) => {
    const titles: Record<UserRole, string> = {
      admin: 'Administrator Sistem',
      pengurus_rw: 'Pengurus RW 08',
      ketua_rt: 'Ketua RT',
      ketua_rw: 'Ketua RW 08',
      sekretaris: 'Sekretaris RW 08',
      jumantik_lead: 'Koordinator Jumantik',
      pkk_lead: 'Ketua Tim Penggerak PKK',
      keamanan_lead: 'Komandan Linmas / Kamtibmas',
      kebersihan_lead: 'Koordinator Kebersihan & TPS',
      warga: 'Warga Terdaftar',
    };
    setFormData((prev) => ({
      ...prev,
      role,
      roleTitle: titles[role] || 'Warga Terdaftar',
    }));
  };

  const getRoleBadge = (role: UserRole) => {
    const group = resolveRoleGroup(role);
    if (group === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1D4ED8]/10 dark:bg-[#1D4ED8]/30 text-[#1D4ED8] dark:text-sky-300 border border-[#1D4ED8]/20">
          <ShieldCheck className="w-3 h-3" />
          Admin
        </span>
      );
    }
    if (isKetuaRwRole(role)) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
          <ShieldCheck className="w-3 h-3" />
          Ketua RW
        </span>
      );
    }
    if (isKetuaRtRole(role)) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
          <ShieldCheck className="w-3 h-3" />
          Ketua RT
        </span>
      );
    }
    if (group === 'pengurus_rw') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/40 text-[#1D4ED8] dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
          <ShieldCheck className="w-3 h-3" />
          {getRoleGroupLabel(role)}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
        {getRoleDisplayLabel(role)}
      </span>
    );
  };

  const getStatusBadge = (status?: 'active' | 'inactive') => {
    const isActive = status !== 'inactive';
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
          isActive
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
            : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
        }`}
      >
        {isActive ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
        {isActive ? 'Aktif' : 'Nonaktif'}
      </span>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            <Users className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
                Manajemen Pengguna & Hak Akses
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1D4ED8] text-white">
                Khusus Admin
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Kelola seluruh akun pengguna terdaftar, status keaktifan, dan hak akses menu sistem RW 08.
            </p>
          </div>
        </div>

        <button
          onClick={(e) => {
            spawnBubbleRipple(e);
            handleOpenAdd();
          }}
          className="sim-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer shrink-0 bubble-interactive-btn"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      {/* Filter & Search Bar with Glassmorphic Bubble styling */}
      <div className="bubble-glass p-4 sm:p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-2xs backdrop-blur-md relative z-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <ModernSearchInput
            value={searchQuery}
            onChange={(val) => {
              setSearchQuery(val);
              setCurrentPage(1);
            }}
            placeholder="Cari nama, email, HP, atau RT..."
            className="lg:col-span-2"
          />

          <ModernSelectDropdown
            value={roleFilter}
            onChange={(val) => {
              setRoleFilter(val);
              setCurrentPage(1);
            }}
            icon={<Shield className="w-3.5 h-3.5" />}
            ariaLabel="Filter peran pengguna"
            options={[
              { value: 'all', label: 'Semua Peran' },
              { value: 'admin', label: 'Admin Sistem' },
              { value: 'ketua_rw', label: 'Ketua RW' },
              { value: 'pengurus_rw', label: 'Pengurus RW' },
              { value: 'ketua_rt', label: 'Ketua RT' },
              { value: 'warga', label: 'Warga Terdaftar' },
            ] as DropdownOption[]}
          />

          <ModernSelectDropdown
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setCurrentPage(1);
            }}
            icon={<Filter className="w-3.5 h-3.5" />}
            ariaLabel="Filter status akun"
            options={[
              { value: 'all', label: 'Semua Status' },
              { value: 'active', label: 'Status: Aktif' },
              { value: 'inactive', label: 'Status: Nonaktif' },
            ] as DropdownOption[]}
          />

          <ModernSelectDropdown
            value={sortBy}
            onChange={(val) => {
              setSortBy(val as any);
              setCurrentPage(1);
            }}
            icon={<ArrowUpDown className="w-3.5 h-3.5" />}
            ariaLabel="Urutkan pengguna"
            options={[
              { value: 'newest', label: 'Urutkan: Terbaru' },
              { value: 'name_asc', label: 'Urutkan: Nama A–Z' },
              { value: 'role', label: 'Urutkan: Peran' },
              { value: 'rt_asc', label: 'Urutkan: Wilayah RT' },
            ] as DropdownOption[]}
          />
        </div>

        <FilterResetBar
          activeCount={
            (searchQuery ? 1 : 0) +
            (roleFilter !== 'all' ? 1 : 0) +
            (statusFilter !== 'all' ? 1 : 0) +
            (sortBy !== 'newest' ? 1 : 0)
          }
          totalCount={allUsers.length}
          filteredCount={filteredUsers.length}
          itemLabel="pengguna"
          onReset={() => {
            setSearchQuery('');
            setRoleFilter('all');
            setStatusFilter('all');
            setSortBy('newest');
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Main Table Content */}
      {isLoading ? (
        <LoadingSkeleton type="table" rows={6} message="Memuat daftar pengguna dari SQLite..." />
      ) : filteredUsers.length === 0 ? (
        searchQuery || roleFilter !== 'all' || statusFilter !== 'all' ? (
          <SearchEmptyState
            keyword={searchQuery}
            onReset={() => {
              setSearchQuery('');
              setRoleFilter('all');
              setStatusFilter('all');
            }}
          />
        ) : (
          <EmptyState
            icon={Users}
            title="Belum Ada Pengguna Terdaftar"
            description="Silakan klik tombol Tambah Pengguna untuk mendaftarkan akun pertama."
            actionLabel="Tambah Pengguna"
            onAction={handleOpenAdd}
          />
        )
      ) : (
        <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden backdrop-blur-md">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                  <th className="py-3 px-4">Pengguna</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Peran (Role)</th>
                  <th className="py-3 px-4">Wilayah</th>
                  <th className="py-3 px-4">Status Akun</th>
                  <th className="py-3 px-4">Tgl Terdaftar</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...filteredUsers]
                  .sort((a, b) => {
                    if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
                    if (sortBy === 'role') return resolveRoleGroup(a.role).localeCompare(resolveRoleGroup(b.role));
                    if (sortBy === 'rt_asc') return (a.rtNumber || '').localeCompare(b.rtNumber || '');
                    return (b.createdAt || '').localeCompare(a.createdAt || '');
                  })
                  .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                  .map((user) => {
                  const isCurrent = currentUser?.id === user.id;
                  const isActive = user.status !== 'inactive';
                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <AvatarBadge
                            src={user.avatarUrl}
                            name={user.name}
                            sizeClass="w-8 h-8"
                            textClass="text-[11px]"
                            roundedClass="rounded-full"
                            ringClass="ring-1 ring-slate-200 dark:ring-slate-700"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                              {user.name}
                              {isCurrent && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                                  Anda
                                </span>
                              )}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {user.phone || 'Tanpa no. telepon'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {user.email}
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          {getRoleBadge(user.role)}
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                            {user.roleTitle}
                          </p>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">
                        {user.rtNumber || 'RT 01'}
                      </td>

                      <td className="py-3 px-4">{getStatusBadge(user.status)}</td>

                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 text-[11px]">
                        {user.createdAt ? new Date(user.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        }) : '-'}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Detail */}
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(user)}
                            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Lihat Detail Pengguna"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Edit */}
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(user)}
                            className="p-1.5 rounded-lg text-blue-600 dark:text-sky-400 hover:text-blue-800 dark:hover:text-sky-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                            title="Edit Data & Peran Pengguna"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          {/* Toggle Active/Inactive */}
                          <button
                            type="button"
                            onClick={() => handleConfirmToggleStatus(user)}
                            disabled={isCurrent && isActive}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isActive
                                ? 'text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-40'
                                : 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                            }`}
                            title={
                              isCurrent && isActive
                                ? 'Tidak dapat menonaktifkan akun sendiri'
                                : isActive
                                ? 'Nonaktifkan Akun'
                                : 'Aktifkan Akun'
                            }
                          >
                            {isActive ? <XCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(user)}
                            disabled={isCurrent}
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-40"
                            title={isCurrent ? 'Tidak dapat menghapus akun sendiri' : 'Hapus Pengguna'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredUsers.length > pageSize && (
            <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800">
              <Pagination
                currentPage={currentPage}
                totalPages={Math.max(1, Math.ceil(filteredUsers.length / pageSize))}
                onPageChange={setCurrentPage}
                totalItems={filteredUsers.length}
                pageSize={pageSize}
              />
            </div>
          )}
        </div>
      )}

      {/* MODAL: TAMBAH PENGGUNA */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto no-print">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <UserPlus className="w-5 h-5 shrink-0" />
                <h3 className="font-bold text-sm sm:text-base truncate">Tambah Pengguna Baru</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdd} className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Ahmad Fauzi"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="nama@gmail.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Kata Sandi Awal *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Min. 6 karakter"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Peran (Role Sistem)
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="warga">Warga Terdaftar (warga)</option>
                    <option value="ketua_rt">Ketua RT (ketua_rt)</option>
                    <option value="pengurus_rw">Pengurus RW (pengurus_rw)</option>
                    <option value="ketua_rw">Ketua RW (ketua_rw)</option>
                    <option value="admin">Administrator Sistem (admin)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Judul Jabatan / Keterangan
                  </label>
                  <input
                    type="text"
                    value={formData.roleTitle}
                    onChange={(e) => setFormData({ ...formData, roleTitle: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Wilayah RT
                  </label>
                  <select
                    value={formData.rtNumber}
                    onChange={(e) => setFormData({ ...formData, rtNumber: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`).map((rt) => (
                      <option key={rt} value={rt}>{rt}</option>
                    ))}
                    <option value="Semua RT">Semua RT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    No. Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    placeholder="0812xxxx"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Simpan Pengguna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT PENGGUNA */}
      {isEditModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto no-print">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <Edit2 className="w-5 h-5 shrink-0" />
                <h3 className="font-bold text-sm sm:text-base truncate">Edit Pengguna: {selectedUser.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEdit} className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Reset Sandi (Kosongkan jika tidak diganti)
                  </label>
                  <input
                    type="password"
                    placeholder="Kosongkan jika tetap"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Peran (Role)
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="warga">Warga Terdaftar (warga)</option>
                    <option value="ketua_rt">Ketua RT (ketua_rt)</option>
                    <option value="pengurus_rw">Pengurus RW (pengurus_rw)</option>
                    <option value="ketua_rw">Ketua RW (ketua_rw)</option>
                    <option value="admin">Administrator Sistem (admin)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Status Akun
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="active">Aktif (Dapat Login)</option>
                    <option value="inactive">Nonaktif (Diblokir)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Wilayah RT
                  </label>
                  <select
                    value={formData.rtNumber}
                    onChange={(e) => setFormData({ ...formData, rtNumber: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`).map((rt) => (
                      <option key={rt} value={rt}>{rt}</option>
                    ))}
                    <option value="Semua RT">Semua RT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    No. Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DETAIL PENGGUNA */}
      {isDetailModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto no-print">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl my-auto">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-100 dark:bg-slate-800 flex items-center justify-between border-b border-slate-200 dark:border-slate-700">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Detail Profil Pengguna
              </h3>
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              <div className="flex items-center gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <AvatarBadge
                  src={selectedUser.avatarUrl}
                  name={selectedUser.name}
                  sizeClass="w-16 h-16"
                  textClass="text-lg"
                  roundedClass="rounded-2xl"
                  ringClass="ring-2 ring-[#DBEAFE] dark:ring-slate-700"
                />
                <div>
                  <h4 className="font-bold text-base text-slate-900 dark:text-slate-100">
                    {selectedUser.name}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedUser.roleTitle}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    {getRoleBadge(selectedUser.role)}
                    {getStatusBadge(selectedUser.status)}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="font-mono break-all">{selectedUser.email}</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{selectedUser.phone || 'Belum diisi'}</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                  <Home className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Domisili: {selectedUser.rtNumber || 'RT 01'}</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>
                    Terdaftar:{' '}
                    {selectedUser.createdAt
                      ? new Date(selectedUser.createdAt).toLocaleDateString('id-ID', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })
                      : '-'}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-6 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.action}
        title={confirmModal.title}
        message={confirmModal.message}
        variant={confirmModal.variant}
        confirmLabel={confirmModal.confirmLabel}
      />
    </div>
  );
};
