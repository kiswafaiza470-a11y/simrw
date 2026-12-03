import React, { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Receipt,
  Plus,
  CheckCircle2,
  Clock,
  XCircle,
  Wallet,
  X,
  QrCode,
  Building2,
  Smartphone,
  RefreshCw,
  Download,
  Edit3,
  Ban,
  AlertTriangle,
  Copy,
  Check,
  Shield,
  ShieldCheck,
  Users,
  Trash2,
  Eye,
  Filter,
  Tag,
  Calendar,
  MapPin,
  ArrowUpDown,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import {
  DigitalPaymentMethod,
  PaymentReceiptData,
  PaymentTransactionRecord,
  PembayaranIuranRecord,
  PembayaranKategori,
  PembayaranStatus,
  resolveRoleGroup,
} from '../types';
import { apiService } from '../services/apiService';
import { downloadPaymentReceiptPdf } from '../utils/paymentReceiptPdf';
import { Pagination } from '../components/Pagination';
import { PaymentReceiptModal } from '../components/PaymentReceiptModal';
import { spawnBubbleRipple } from '../utils/bubbleEffect';
import {
  ModernSearchInput,
  ModernSelectDropdown,
  FilterResetBar,
  DropdownOption,
} from '../components/FilterControls';
import { SearchEmptyState } from '../components/SearchEmptyState';

interface PembayaranIuranViewProps {
  mode: 'pembayaran' | 'riwayat-pembayaran';
}

const DUES_CATEGORIES: PembayaranKategori[] = [
  'Iuran Kebersihan',
  'Iuran Keamanan',
  'Iuran Kas RW',
  'Iuran Kegiatan',
  'Iuran Sosial',
  'Iuran Lainnya',
];

const RT_OPTIONS = Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`);

function normalizeBillStatus(status?: string): PembayaranStatus {
  if (status === 'Belum Lunas') return 'Belum Dibayar';
  if (status === 'Menunggu Konfirmasi') return 'Menunggu Pembayaran';
  if (status === 'Ditolak') return 'Gagal';
  return (status as PembayaranStatus) || 'Belum Dibayar';
}

function formatCurrency(val?: number | string): string {
  return `Rp ${Number(val || 0).toLocaleString('id-ID')}`;
}

function formatDateTimeId(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' ' +
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  );
}

const SimulatedQrSvg: React.FC<{ seed: string }> = ({ seed }) => {
  const size = 21;
  const cells = useMemo(() => {
    const input = seed || 'SIMRW-QRIS-SIMULASI';
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }

    const isFinder = (r: number, c: number, top: number, left: number) => {
      const dr = r - top;
      const dc = c - left;
      if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
      return false;
    };

    const grid: boolean[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const f1 = isFinder(r, c, 0, 0);
        if (f1 !== null) {
          grid.push(f1);
          continue;
        }
        const f2 = isFinder(r, c, 0, size - 7);
        if (f2 !== null) {
          grid.push(f2);
          continue;
        }
        const f3 = isFinder(r, c, size - 7, 0);
        if (f3 !== null) {
          grid.push(f3);
          continue;
        }
        if ((r === 7 && c <= 7) || (c === 7 && r <= 7) || (r === 7 && c >= size - 8) || (c === size - 8 && r <= 7) || (r === size - 8 && c <= 7) || (c === 7 && r >= size - 8)) {
          grid.push(false);
          continue;
        }
        let x = h ^ (r * 374761393 + c * 668265263);
        x = Math.imul(x ^ (x >>> 13), 1274126177);
        x = x ^ (x >>> 16);
        grid.push((x & 1) === 1);
      }
    }
    return grid;
  }, [seed]);

  return (
    <svg
      viewBox="0 0 23 23"
      className="w-44 h-44 mx-auto rounded-xl border border-slate-200 bg-white p-2 shadow-2xs"
      role="img"
      aria-label="QRIS Simulasi Pembayaran"
    >
      <rect width="23" height="23" fill="#ffffff" />
      {cells.map((filled, idx) => {
        if (!filled) return null;
        const r = Math.floor(idx / size);
        const c = idx % size;
        return <rect key={idx} x={c + 1} y={r + 1} width="1" height="1" fill="#0f172a" />;
      })}
    </svg>
  );
};

export const PembayaranIuranView: React.FC<PembayaranIuranViewProps> = ({ mode }) => {
  const {
    currentUser,
    isAdmin,
    isPengurusRW,
    isKetuaRT,
    isWarga,
    allUsers,
    systemSettings,
    pembayaranIuranList,
    paymentTransactionsList,
    paymentMethods,
    createBatchBills,
    editDigitalBill,
    cancelDigitalBill,
    deletePembayaranIuran,
    createDigitalPayment,
    confirmSimulationPayment,
    refreshPaymentGatewayStatus,
    showToast,
  } = useRW();

  const isStaff = isPengurusRW || isAdmin;
  const scopedRt =
    isKetuaRT && currentUser?.rtNumber && currentUser.rtNumber !== 'Semua RT'
      ? currentUser.rtNumber
      : null;

  useEffect(() => {
    refreshPaymentGatewayStatus();
  }, []);

  // Navigation subtabs
  const [staffTab, setStaffTab] = useState<'bills' | 'transactions'>('bills');
  const [wargaTab, setWargaTab] = useState<'active' | 'history'>(
    mode === 'riwayat-pembayaran' ? 'history' : 'active'
  );

  useEffect(() => {
    if (isWarga) {
      setWargaTab(mode === 'riwayat-pembayaran' ? 'history' : 'active');
    }
  }, [mode, isWarga]);

  // Search, Filters & Sorting
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [rtFilter, setRtFilter] = useState('all');
  const [kategoriFilter, setKategoriFilter] = useState('all');
  const [periodeFilter, setPeriodeFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'nominal_desc' | 'nominal_asc' | 'name_asc' | 'due_asc'>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 6;

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, rtFilter, kategoriFilter, periodeFilter, sortBy, staffTab, wargaTab]);

  // Warga Checkout State
  const [checkoutBill, setCheckoutBill] = useState<PembayaranIuranRecord | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<DigitalPaymentMethod>('QRIS');
  const [selectedChannel, setSelectedChannel] = useState<string>('qris');
  const [activeTransaction, setActiveTransaction] = useState<PaymentTransactionRecord | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [confirmingTxId, setConfirmingTxId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadingBillId, setDownloadingBillId] = useState<string | null>(null);
  const [loadingReceiptBillId, setLoadingReceiptBillId] = useState<string | null>(null);
  const [receiptModalData, setReceiptModalData] = useState<PaymentReceiptData | null>(null);

  // Pengurus RW Create Batch Bill Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [creatingBill, setCreatingBill] = useState(false);
  const wargaUsers = useMemo(
    () =>
      allUsers.filter((u) => {
        if (resolveRoleGroup(u.role) !== 'warga' || u.status === 'inactive') return false;
        if (scopedRt) {
          return (u.rtNumber || '').trim().toLowerCase() === scopedRt.trim().toLowerCase();
        }
        return true;
      }),
    [allUsers, scopedRt]
  );

  const defaultDueDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  }, []);

  const [createForm, setCreateForm] = useState({
    kategori: 'Iuran Kebersihan' as PembayaranKategori,
    judulTagihan: 'Iuran Kebersihan Lingkungan',
    periode: 'Oktober 2026',
    nominal: 50000,
    tanggalJatuhTempo: defaultDueDate,
    catatanPembayaran: '',
    targetMode: (scopedRt ? 'rt' : 'all_warga') as 'all_warga' | 'rt' | 'users',
    rtTarget: scopedRt || 'RT 01',
    selectedUserIds: [] as string[],
    wargaSearch: '',
  });

  useEffect(() => {
    if (scopedRt) {
      setCreateForm((prev) => ({
        ...prev,
        targetMode: prev.targetMode === 'all_warga' ? 'rt' : prev.targetMode,
        rtTarget: scopedRt,
      }));
    }
  }, [scopedRt]);

  // Edit & Cancel Bill Modals
  const [editTargetBill, setEditTargetBill] = useState<PembayaranIuranRecord | null>(null);
  const [editForm, setEditForm] = useState({
    judulTagihan: '',
    kategori: 'Iuran Kebersihan' as PembayaranKategori,
    periode: '',
    nominal: 50000,
    tanggalJatuhTempo: '',
    catatanPembayaran: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const [cancelTargetBill, setCancelTargetBill] = useState<PembayaranIuranRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('Tagihan diterbitkan keliru / disesuaikan ulang');
  const [cancellingBill, setCancellingBill] = useState(false);

  // Sync active modal transaction live when realtime event updates it
  useEffect(() => {
    if (!activeTransaction) return;
    const live = paymentTransactionsList.find((t) => t.id === activeTransaction.id);
    if (live && (live.status !== activeTransaction.status || live.updatedAt !== activeTransaction.updatedAt)) {
      setActiveTransaction(live);
    }
  }, [paymentTransactionsList, activeTransaction]);

  useEffect(() => {
    if (!checkoutBill) return;
    const liveBill = pembayaranIuranList.find((b) => b.id === checkoutBill.id);
    if (liveBill && liveBill.status !== checkoutBill.status) {
      setCheckoutBill(liveBill);
    }
  }, [pembayaranIuranList, checkoutBill]);

  // Normalized Bills
  const normalizedBills = useMemo(
    () =>
      pembayaranIuranList.map((b) => ({
        ...b,
        status: normalizeBillStatus(b.status),
      })),
    [pembayaranIuranList]
  );

  // Staff KPIs
  const staffStats = useMemo(() => {
    const totalBills = normalizedBills.length;
    const paidBills = normalizedBills.filter((b) => b.status === 'Lunas');
    const unpaidBills = normalizedBills.filter(
      (b) => b.status === 'Belum Dibayar' || b.status === 'Kedaluwarsa' || b.status === 'Gagal'
    );
    const pendingBills = normalizedBills.filter(
      (b) => b.status === 'Menunggu Pembayaran' || b.status === 'Sedang Diproses'
    );

    const paidResidents = new Set(paidBills.map((b) => b.userId)).size;
    const unpaidResidents = new Set(unpaidBills.map((b) => b.userId)).size;
    const txSuccessCount = paymentTransactionsList.filter((t) => t.status === 'Berhasil').length;
    const txPendingCount = paymentTransactionsList.filter(
      (t) => t.status === 'Menunggu Pembayaran' || t.status === 'Sedang Diproses'
    ).length;
    const totalVerifiedRevenue = paidBills.reduce((sum, b) => sum + Number(b.nominal || 0), 0);

    return {
      totalBills,
      paidCount: paidBills.length,
      paidResidents,
      unpaidCount: unpaidBills.length,
      unpaidResidents,
      pendingCount: Math.max(pendingBills.length, txPendingCount),
      txSuccessCount,
      totalVerifiedRevenue,
    };
  }, [normalizedBills, paymentTransactionsList]);

  // Warga KPIs
  const wargaStats = useMemo(() => {
    const activeBills = normalizedBills.filter((b) =>
      ['Belum Dibayar', 'Menunggu Pembayaran', 'Sedang Diproses', 'Kedaluwarsa', 'Gagal'].includes(b.status)
    );
    const pendingBills = normalizedBills.filter(
      (b) => b.status === 'Menunggu Pembayaran' || b.status === 'Sedang Diproses'
    );
    const paidBills = normalizedBills.filter((b) => b.status === 'Lunas');
    return {
      activeCount: activeBills.length,
      activeAmount: activeBills.reduce((s, b) => s + Number(b.nominal || 0), 0),
      pendingCount: pendingBills.length,
      paidCount: paidBills.length,
      paidAmount: paidBills.reduce((s, b) => s + Number(b.nominal || 0), 0),
    };
  }, [normalizedBills]);

  const periodeOptions = useMemo(() => {
    const set = new Set<string>();
    normalizedBills.forEach((b) => {
      if (b.periode) set.add(b.periode);
    });
    paymentTransactionsList.forEach((tx) => {
      if (tx.periode) set.add(tx.periode);
    });
    return Array.from(set);
  }, [normalizedBills, paymentTransactionsList]);

  const statusDropdownOptions: DropdownOption[] = useMemo(() => {
    if (staffTab === 'transactions' && isStaff) {
      return [
        { value: 'all', label: 'Semua Status' },
        { value: 'Menunggu Pembayaran', label: 'Menunggu Pembayaran' },
        { value: 'Sedang Diproses', label: 'Sedang Diproses' },
        { value: 'Berhasil', label: 'Berhasil' },
        { value: 'Kedaluwarsa', label: 'Kedaluwarsa' },
        { value: 'Gagal', label: 'Gagal' },
      ];
    }
    return [
      { value: 'all', label: 'Semua Status' },
      { value: 'Belum Dibayar', label: 'Belum Dibayar' },
      { value: 'Menunggu Pembayaran', label: 'Menunggu Pembayaran' },
      { value: 'Sedang Diproses', label: 'Sedang Diproses' },
      { value: 'Lunas', label: 'Lunas' },
      { value: 'Kedaluwarsa', label: 'Kedaluwarsa' },
      { value: 'Gagal', label: 'Gagal' },
      { value: 'Dibatalkan', label: 'Dibatalkan' },
    ];
  }, [staffTab, isStaff]);

  const kategoriDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'all', label: 'Semua Jenis Iuran' },
      ...DUES_CATEGORIES.map((k) => ({ value: k, label: k })),
    ],
    []
  );

  const periodeDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'all', label: 'Semua Periode' },
      ...periodeOptions.map((p) => ({ value: p, label: p })),
    ],
    [periodeOptions]
  );

  const rtDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'all', label: 'Semua Wilayah RT' },
      ...RT_OPTIONS.map((rt) => ({ value: rt, label: rt })),
    ],
    []
  );

  const sortDropdownOptions: DropdownOption[] = [
    { value: 'newest', label: 'Terbaru' },
    { value: 'nominal_desc', label: 'Nominal Tertinggi' },
    { value: 'nominal_asc', label: 'Nominal Terendah' },
    { value: 'due_asc', label: 'Jatuh Tempo Terdekat' },
    { value: 'name_asc', label: 'Nama Warga (A–Z)' },
  ];

  // Filtering & Sorting
  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return normalizedBills
      .filter((b) => {
        if (isWarga) {
          if (wargaTab === 'active') {
            if (b.status === 'Lunas' || b.status === 'Dibatalkan') return false;
          } else if (wargaTab === 'history') {
            if (b.status !== 'Lunas' && b.status !== 'Dibatalkan') return false;
          }
        }
        const matchesQ =
          !q ||
          b.judulTagihan.toLowerCase().includes(q) ||
          b.namaWarga.toLowerCase().includes(q) ||
          b.periode.toLowerCase().includes(q) ||
          (b.noKK || '').toLowerCase().includes(q) ||
          (b.referensiBayar || '').toLowerCase().includes(q) ||
          (b.receiptNumber || '').toLowerCase().includes(q);
        const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
        const matchesRt = rtFilter === 'all' || b.rt === rtFilter;
        const matchesKat = kategoriFilter === 'all' || b.kategori === kategoriFilter;
        const matchesPeriode = periodeFilter === 'all' || b.periode === periodeFilter;
        return matchesQ && matchesStatus && matchesRt && matchesKat && matchesPeriode;
      })
      .sort((a, b) => {
        if (sortBy === 'nominal_desc') return Number(b.nominal || 0) - Number(a.nominal || 0);
        if (sortBy === 'nominal_asc') return Number(a.nominal || 0) - Number(b.nominal || 0);
        if (sortBy === 'name_asc') return a.namaWarga.localeCompare(b.namaWarga);
        if (sortBy === 'due_asc') {
          return (new Date(a.tanggalJatuhTempo).getTime() || 0) - (new Date(b.tanggalJatuhTempo).getTime() || 0);
        }
        return (new Date(b.createdAt || b.tanggalBayar || b.tanggalJatuhTempo).getTime() || 0) -
          (new Date(a.createdAt || a.tanggalBayar || a.tanggalJatuhTempo).getTime() || 0);
      });
  }, [normalizedBills, isWarga, wargaTab, search, statusFilter, rtFilter, kategoriFilter, periodeFilter, sortBy]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return paymentTransactionsList
      .filter((tx) => {
        const matchesQ =
          !q ||
          tx.namaWarga.toLowerCase().includes(q) ||
          (tx.noKK || '').toLowerCase().includes(q) ||
          tx.transactionCode.toLowerCase().includes(q) ||
          tx.gatewayTransactionId.toLowerCase().includes(q) ||
          tx.judulTagihan.toLowerCase().includes(q);
        const matchesStatus = statusFilter === 'all' || tx.status === statusFilter;
        const matchesRt = rtFilter === 'all' || tx.rt === rtFilter;
        const matchesKat = kategoriFilter === 'all' || tx.kategori === kategoriFilter;
        const matchesPeriode = periodeFilter === 'all' || tx.periode === periodeFilter;
        return matchesQ && matchesStatus && matchesRt && matchesKat && matchesPeriode;
      })
      .sort((a, b) => {
        if (sortBy === 'nominal_desc') return Number(b.nominal || 0) - Number(a.nominal || 0);
        if (sortBy === 'nominal_asc') return Number(a.nominal || 0) - Number(b.nominal || 0);
        if (sortBy === 'name_asc') return a.namaWarga.localeCompare(b.namaWarga);
        return (new Date(b.paidAt || b.createdAt).getTime() || 0) - (new Date(a.paidAt || a.createdAt).getTime() || 0);
      });
  }, [paymentTransactionsList, search, statusFilter, rtFilter, kategoriFilter, periodeFilter, sortBy]);

  const activeDatasetCount =
    (isStaff && staffTab === 'transactions') || (isWarga && wargaTab === 'history' && filteredTransactions.length > 0 && filteredBills.length === 0)
      ? filteredTransactions.length
      : isStaff && staffTab === 'transactions'
      ? filteredTransactions.length
      : filteredBills.length;

  const totalPages = Math.max(1, Math.ceil(activeDatasetCount / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedBills = filteredBills.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const paginatedTransactions = filteredTransactions.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const channelsForSelectedMethod = useMemo(
    () => paymentMethods.filter((m) => m.method === selectedMethod && m.isActive),
    [paymentMethods, selectedMethod]
  );

  useEffect(() => {
    if (channelsForSelectedMethod.length > 0 && !channelsForSelectedMethod.some((c) => c.channel === selectedChannel)) {
      setSelectedChannel(channelsForSelectedMethod[0].channel);
    }
  }, [channelsForSelectedMethod, selectedChannel]);

  const openCheckoutForBill = (bill: PembayaranIuranRecord) => {
    setCheckoutBill(bill);
    const existingTx = bill.activeTransactionId
      ? paymentTransactionsList.find((t) => t.id === bill.activeTransactionId)
      : paymentTransactionsList.find(
          (t) =>
            t.billId === bill.id &&
            t.gatewayProvider === 'simulasi' &&
            t.status === 'Menunggu Pembayaran'
        );

    if (
      existingTx &&
      existingTx.gatewayProvider === 'simulasi' &&
      (existingTx.status === 'Menunggu Pembayaran' || existingTx.status === 'Sedang Diproses') &&
      (!existingTx.expiresAt || new Date(existingTx.expiresAt).getTime() > Date.now())
    ) {
      setActiveTransaction(existingTx);
      setSelectedMethod(existingTx.paymentMethod);
      setSelectedChannel(existingTx.paymentChannel);
    } else {
      setActiveTransaction(null);
      setSelectedMethod('QRIS');
      setSelectedChannel('qris');
    }
  };

  const handleStartDigitalPayment = async () => {
    if (!checkoutBill) return;
    setCheckoutLoading(true);
    const res = await createDigitalPayment({
      billId: checkoutBill.id,
      paymentMethod: selectedMethod,
      paymentChannel: selectedChannel,
      preferredProvider: 'simulasi',
    });
    setCheckoutLoading(false);

    if (res.success && res.data) {
      setActiveTransaction(res.data.transaction);
      setCheckoutBill(res.data.bill);
    }
  };

  const handleConfirmSimulation = async (txId: string) => {
    setConfirmingTxId(txId);
    const res = await confirmSimulationPayment(txId);
    setConfirmingTxId(null);
    if (res.success && res.data) {
      if (activeTransaction?.id === txId) {
        setActiveTransaction(res.data.transaction);
      }
      if (checkoutBill?.id === res.data.bill.id) {
        setCheckoutBill(res.data.bill);
      }
    }
  };

  const handleDownloadReceipt = async (billId: string) => {
    setDownloadingBillId(billId);
    const res = await apiService.fetchPaymentReceipt(billId);
    setDownloadingBillId(null);
    if (res.success && res.data) {
      downloadPaymentReceiptPdf(res.data);
      showToast('Bukti pembayaran PDF berhasil diunduh.', 'success');
    } else {
      showToast(res.message || 'Gagal mengunduh bukti pembayaran PDF.', 'error');
    }
  };

  const handleOpenReceiptModal = async (billId: string) => {
    setLoadingReceiptBillId(billId);
    const res = await apiService.fetchPaymentReceipt(billId);
    setLoadingReceiptBillId(null);
    if (res.success && res.data) {
      setReceiptModalData(res.data);
    } else {
      showToast(res.message || 'Gagal memuat tampilan kwitansi pembayaran.', 'error');
    }
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast('Berhasil disalin ke clipboard.', 'info');
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      showToast('Gagal menyalin teks.', 'error');
    }
  };

  const handleSubmitCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createForm.targetMode === 'users' && createForm.selectedUserIds.length === 0) {
      showToast('Pilih minimal satu warga penerima tagihan.', 'error');
      return;
    }
    setCreatingBill(true);
    const res = await createBatchBills({
      kategori: createForm.kategori,
      judulTagihan: createForm.judulTagihan,
      periode: createForm.periode,
      nominal: Number(createForm.nominal),
      tanggalJatuhTempo: createForm.tanggalJatuhTempo,
      catatanPembayaran: createForm.catatanPembayaran,
      targetMode: createForm.targetMode,
      userIds: createForm.targetMode === 'users' ? createForm.selectedUserIds : undefined,
      rtTarget: createForm.targetMode === 'rt' ? createForm.rtTarget : undefined,
    });
    setCreatingBill(false);
    if (res.success) {
      setIsCreateModalOpen(false);
    }
  };

  const openEditModal = (bill: PembayaranIuranRecord) => {
    setEditTargetBill(bill);
    setEditForm({
      judulTagihan: bill.judulTagihan ?? '',
      kategori: (bill.kategori as PembayaranKategori) ?? 'Iuran Kebersihan',
      periode: bill.periode ?? '',
      nominal: Number(bill.nominal ?? 50000),
      tanggalJatuhTempo: bill.tanggalJatuhTempo ?? defaultDueDate,
      catatanPembayaran: bill.catatanPembayaran ?? '',
    });
  };

  const handleSubmitEditBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTargetBill) return;
    setSavingEdit(true);
    const patch: Partial<PembayaranIuranRecord> = {
      judulTagihan: editForm.judulTagihan,
      kategori: editForm.kategori,
      periode: editForm.periode,
      tanggalJatuhTempo: editForm.tanggalJatuhTempo,
      catatanPembayaran: editForm.catatanPembayaran,
    };
    if (normalizeBillStatus(editTargetBill.status) !== 'Menunggu Pembayaran') {
      patch.nominal = Number(editForm.nominal);
    }
    const res = await editDigitalBill(editTargetBill.id, patch);
    setSavingEdit(false);
    if (res.success) {
      setEditTargetBill(null);
    }
  };

  const handleSubmitCancelBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetBill) return;
    setCancellingBill(true);
    const res = await cancelDigitalBill(cancelTargetBill.id, cancelReason);
    setCancellingBill(false);
    if (res.success) {
      setCancelTargetBill(null);
    }
  };

  const getStatusBadge = (statusRaw: string) => {
    const status = normalizeBillStatus(statusRaw);
    switch (status) {
      case 'Lunas':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
            <CheckCircle2 className="w-3 h-3" />
            Lunas
          </span>
        );
      case 'Menunggu Pembayaran':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 whitespace-nowrap">
            <Clock className="w-3 h-3" />
            Menunggu Pembayaran
          </span>
        );
      case 'Sedang Diproses':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 whitespace-nowrap">
            <RefreshCw className="w-3 h-3 animate-spin" />
            Sedang Diproses
          </span>
        );
      case 'Kedaluwarsa':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 whitespace-nowrap">
            <Clock className="w-3 h-3" />
            Kedaluwarsa
          </span>
        );
      case 'Gagal':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
            <XCircle className="w-3 h-3" />
            Gagal
          </span>
        );
      case 'Dibatalkan':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
            <Ban className="w-3 h-3" />
            Dibatalkan
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
            <Clock className="w-3 h-3" />
            Belum Dibayar
          </span>
        );
    }
  };

  const getTxStatusBadge = (status: PaymentTransactionRecord['status']) => {
    switch (status) {
      case 'Berhasil':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
            <CheckCircle2 className="w-3 h-3" />
            Berhasil
          </span>
        );
      case 'Sedang Diproses':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 whitespace-nowrap">
            <RefreshCw className="w-3 h-3" />
            Sedang Diproses
          </span>
        );
      case 'Kedaluwarsa':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 whitespace-nowrap">
            <Clock className="w-3 h-3" />
            Kedaluwarsa
          </span>
        );
      case 'Gagal':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
            <XCircle className="w-3 h-3" />
            Gagal
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 whitespace-nowrap">
            <Clock className="w-3 h-3" />
            Menunggu Pembayaran
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bubble-glass p-4 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl bg-[#1D4ED8] bg-gradient-to-tr from-[#1D4ED8] to-[#3B82F6] flex items-center justify-center text-white shadow-sm ring-4 ring-[#DBEAFE]/50 dark:ring-slate-800">
            {mode === 'riwayat-pembayaran' ? (
              <Receipt className="w-5 h-5 sm:w-6 sm:h-6" />
            ) : (
              <CreditCard className="w-5 h-5 sm:w-6 sm:h-6" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
              {mode === 'riwayat-pembayaran'
                ? 'Riwayat Transaksi & Bukti Pembayaran'
                : isAdmin
                ? 'Monitoring Pembayaran Iuran Digital (Simulasi)'
                : isPengurusRW
                ? 'Tagihan & Monitoring Pembayaran Iuran Digital'
                : 'Tagihan & Pembayaran Iuran Digital (Simulasi)'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isWarga
                ? 'Bayar tagihan iuran melalui metode QRIS (Simulasi), Virtual Account (Simulasi), atau E-Wallet (Simulasi) lengkap dengan bukti PDF.'
                : 'Terbitkan tagihan iuran untuk warga/RT, pantau pembayaran simulasi secara real-time, dan unduh kwitansi digital.'}
            </p>
          </div>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={(e) => {
              spawnBubbleRipple(e);
              setIsCreateModalOpen(true);
            }}
            className="sim-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white text-xs font-bold shadow-md cursor-pointer shrink-0 bubble-interactive-btn"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Tagihan Iuran</span>
          </button>
        )}
      </div>

      {/* Standalone Simulation Status Banner */}
      <div className="p-4 rounded-3xl border text-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#EFF6FF]/90 dark:bg-slate-900 border-[#BFDBFE] dark:border-slate-800 text-[#1E3A8A] dark:text-cyan-200">
        <div className="flex items-start gap-3 min-w-0">
          <ShieldCheck className="w-5 h-5 text-[#1D4ED8] dark:text-cyan-400 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <p className="font-extrabold">
              Sistem QRIS Simulasi Mandiri &amp; Pembayaran Digital Simulasi Aktif
            </p>
            <p className="text-[11px] opacity-90">
              Seluruh metode pembayaran (QRIS Simulasi Mandiri, Virtual Account, dan E-Wallet) berjalan secara mandiri tanpa ketergantungan payment gateway berbayar, dilengkapi validasi kepemilikan tagihan dan pencegahan pembayaran ganda.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 text-[11px] font-extrabold text-[#1D4ED8] dark:text-cyan-300 shrink-0 self-start lg:self-center">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>QRIS SIMULASI MANDIRI</span>
        </span>
      </div>

      {/* Summary KPIs */}
      {isStaff ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          <div className="bubble-card p-4 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Total Tagihan</p>
            <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">{staffStats.totalBills}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Tagihan terbit</p>
          </div>
          <div className="bubble-card p-4 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Warga Sudah Bayar</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{staffStats.paidCount}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{staffStats.paidResidents} akun warga</p>
          </div>
          <div className="bubble-card p-4 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Warga Belum Bayar</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{staffStats.unpaidCount}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{staffStats.unpaidResidents} akun warga</p>
          </div>
          <div className="bubble-card p-4 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Transaksi Pending</p>
            <p className="text-2xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">{staffStats.pendingCount}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Menunggu pelunasan</p>
          </div>
          <div className="bubble-card p-4 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Pembayaran Berhasil</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {Math.max(staffStats.txSuccessCount, staffStats.paidCount)}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Terverifikasi sistem</p>
          </div>
          <div className="bubble-card p-4 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 col-span-2 sm:col-span-1">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Nominal Pembayaran Simulasi</p>
            <p className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 truncate">
              {formatCurrency(staffStats.totalVerifiedRevenue)}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Total kas iuran lunas (simulasi)</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bubble-card p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Tagihan Aktif</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
              {formatCurrency(wargaStats.activeAmount)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{wargaStats.activeCount} tagihan belum selesai</p>
          </div>
          <div className="bubble-card p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Menunggu Konfirmasi Simulasi</p>
            <p className="text-2xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">
              {wargaStats.pendingCount} Transaksi
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Klik Lanjutkan Simulasi untuk menyelesaikan</p>
          </div>
          <div className="bubble-card p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Sudah Dibayar (Simulasi)</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {formatCurrency(wargaStats.paidAmount)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{wargaStats.paidCount} bukti pembayaran tersedia</p>
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isStaff ? (
          <div className="inline-flex p-1 rounded-2xl bg-white/90 dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setStaffTab('bills');
                setStatusFilter('all');
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                staffTab === 'bills'
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800'
              }`}
            >
              Daftar Tagihan & Status Warga ({normalizedBills.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setStaffTab('transactions');
                setStatusFilter('all');
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                staffTab === 'transactions'
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800'
              }`}
            >
              Transaksi Simulasi Terbaru ({paymentTransactionsList.length})
            </button>
          </div>
        ) : (
          <div className="inline-flex p-1 rounded-2xl bg-white/90 dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setWargaTab('active');
                setStatusFilter('all');
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                wargaTab === 'active'
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800'
              }`}
            >
              Tagihan Aktif ({wargaStats.activeCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setWargaTab('history');
                setStatusFilter('all');
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                wargaTab === 'history'
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800'
              }`}
            >
              Riwayat Pembayaran & Kwitansi ({wargaStats.paidCount})
            </button>
          </div>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="relative z-20 bubble-glass p-4 rounded-3xl border border-[#BFDBFE] dark:border-slate-800">
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${isStaff ? 'lg:grid-cols-7' : 'lg:grid-cols-6'} gap-3`}>
          <ModernSearchInput
            value={search ?? ''}
            onChange={setSearch}
            placeholder={
              isStaff
                ? 'Cari nama warga, No. KK, judul iuran, atau transaksi...'
                : 'Cari tagihan, periode, atau nomor transaksi...'
            }
            className="sm:col-span-2"
          />
          <ModernSelectDropdown
            value={statusFilter ?? 'all'}
            onChange={setStatusFilter}
            options={statusDropdownOptions}
            icon={<Filter className="w-3.5 h-3.5" />}
            ariaLabel="Filter Status Pembayaran"
          />
          <ModernSelectDropdown
            value={kategoriFilter ?? 'all'}
            onChange={setKategoriFilter}
            options={kategoriDropdownOptions}
            icon={<Tag className="w-3.5 h-3.5" />}
            ariaLabel="Filter Jenis Iuran"
          />
          <ModernSelectDropdown
            value={periodeFilter ?? 'all'}
            onChange={setPeriodeFilter}
            options={periodeDropdownOptions}
            icon={<Calendar className="w-3.5 h-3.5" />}
            ariaLabel="Filter Periode"
          />
          {isStaff && (
            <ModernSelectDropdown
              value={rtFilter ?? 'all'}
              onChange={setRtFilter}
              options={rtDropdownOptions}
              icon={<MapPin className="w-3.5 h-3.5" />}
              ariaLabel="Filter Wilayah RT"
            />
          )}
          <ModernSelectDropdown
            value={sortBy}
            onChange={(val) => setSortBy(val as any)}
            options={sortDropdownOptions}
            icon={<ArrowUpDown className="w-3.5 h-3.5" />}
            ariaLabel="Urutkan Tagihan"
          />
        </div>
        <FilterResetBar
          activeCount={
            (search.trim() ? 1 : 0) +
            (statusFilter !== 'all' ? 1 : 0) +
            (kategoriFilter !== 'all' ? 1 : 0) +
            (periodeFilter !== 'all' ? 1 : 0) +
            (isStaff && rtFilter !== 'all' ? 1 : 0)
          }
          totalCount={isStaff && staffTab === 'transactions' ? paymentTransactionsList.length : normalizedBills.length}
          filteredCount={activeDatasetCount}
          itemLabel={isStaff && staffTab === 'transactions' ? 'transaksi' : 'tagihan'}
          onReset={() => {
            setSearch('');
            setStatusFilter('all');
            setKategoriFilter('all');
            setPeriodeFilter('all');
            setRtFilter('all');
            setSortBy('newest');
          }}
        />
      </div>

      {/* MAIN TABLE SECTION */}
      {isStaff && staffTab === 'transactions' ? (
        <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                  <th className="py-3 px-4">Nama Warga</th>
                  <th className="py-3 px-4">No. KK / Identitas</th>
                  <th className="py-3 px-4">RT</th>
                  <th className="py-3 px-4">Jenis Iuran</th>
                  <th className="py-3 px-4">Nominal</th>
                  <th className="py-3 px-4">Tanggal Pembayaran</th>
                  <th className="py-3 px-4">Metode Pembayaran</th>
                  <th className="py-3 px-4">Status Transaksi</th>
                  <th className="py-3 px-4">ID Transaksi</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">{tx.namaWarga}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {tx.noKK || tx.userId}
                    </td>
                    <td className="py-3 px-4">{tx.rt}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{tx.kategori}</p>
                      <p className="text-[10px] text-slate-500">{tx.periode}</p>
                    </td>
                    <td className="py-3 px-4 font-black text-slate-900 dark:text-slate-100">
                      {formatCurrency(tx.nominal)}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600 dark:text-slate-300">
                      {formatDateTimeId(tx.paidAt || tx.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{tx.paymentMethod}</p>
                      <p className="text-[10px] text-slate-500 uppercase">
                        {tx.paymentChannel} • {tx.gatewayProvider}
                      </p>
                    </td>
                    <td className="py-3 px-4">{getTxStatusBadge(tx.status)}</td>
                    <td className="py-3 px-4 font-mono text-[10px] text-slate-500">
                      <p className="font-bold text-slate-700 dark:text-slate-300">{tx.transactionCode}</p>
                      <p className="truncate max-w-[140px]">{tx.gatewayTransactionId}</p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1.5">
                        {tx.status !== 'Berhasil' && tx.gatewayProvider !== 'simulasi' && (
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Arsip historis</span>
                        )}
                        {tx.status !== 'Berhasil' && tx.gatewayProvider === 'simulasi' && (
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Menunggu warga</span>
                        )}
                        {tx.status === 'Berhasil' && (
                          <>
                            <button
                              type="button"
                              disabled={loadingReceiptBillId === tx.billId}
                              onClick={() => handleOpenReceiptModal(tx.billId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 font-bold text-[11px] hover:bg-[#DBEAFE] dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
                              title="Lihat tampilan kwitansi A4"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Kwitansi</span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingBillId === tx.billId}
                              onClick={() => handleDownloadReceipt(tx.billId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-[11px] hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer disabled:opacity-50"
                            >
                              <Download className="w-3 h-3" />
                              <span>PDF</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {paginatedTransactions.length === 0 && (
                  <tr>
                    <td colSpan={10} className="p-4">
                      <SearchEmptyState
                        keyword={search}
                        message="Belum ada transaksi pembayaran simulasi yang sesuai dengan filter saat ini."
                        onReset={() => {
                          setSearch('');
                          setStatusFilter('all');
                          setKategoriFilter('all');
                          setPeriodeFilter('all');
                          setRtFilter('all');
                        }}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                  <th className="py-3 px-4">Tagihan & Kategori</th>
                  <th className="py-3 px-4">Warga & No. KK</th>
                  <th className="py-3 px-4">Nominal</th>
                  <th className="py-3 px-4">Jatuh Tempo / Lunas</th>
                  <th className="py-3 px-4">Metode & ID Transaksi</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedBills.map((item) => {
                  const status = normalizeBillStatus(item.status);
                  const linkedTx = item.activeTransactionId
                    ? paymentTransactionsList.find((t) => t.id === item.activeTransactionId)
                    : paymentTransactionsList.find((t) => t.billId === item.id);
                  const canPayWarga =
                    isWarga &&
                    ['Belum Dibayar', 'Menunggu Pembayaran', 'Kedaluwarsa', 'Gagal'].includes(status);
                  const canEditStaff =
                    isStaff && ['Belum Dibayar', 'Menunggu Pembayaran', 'Kedaluwarsa', 'Gagal'].includes(status);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900 dark:text-slate-100">{item.judulTagihan}</p>
                        <p className="text-[10px] text-[#1D4ED8] dark:text-cyan-400 font-semibold">
                          {item.kategori} • {item.periode}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{item.namaWarga}</p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          {item.rt} {item.noKK ? `• KK ${item.noKK}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-black text-slate-900 dark:text-slate-100">
                        {formatCurrency(item.nominal)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[11px] text-slate-700 dark:text-slate-300">
                          Tempo: {item.tanggalJatuhTempo}
                        </p>
                        {item.tanggalBayar && (
                          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                            Bayar: {item.waktuBayar ? formatDateTimeId(item.waktuBayar) : item.tanggalBayar}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-700 dark:text-slate-300">
                          {item.metodePembayaran
                            ? `${item.metodePembayaran}${item.channelPembayaran ? ` (${item.channelPembayaran.toUpperCase()})` : ''}`
                            : '-'}
                        </p>
                        <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          {item.referensiBayar || item.gatewayTransactionId || '-'}
                        </p>
                      </td>
                      <td className="py-3 px-4">{getStatusBadge(status)}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {canPayWarga && (
                            <button
                              type="button"
                              onClick={() => openCheckoutForBill(item)}
                              className="sim-btn-primary inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1D4ED8] text-white font-bold text-[11px] hover:bg-[#1E3A8A] cursor-pointer shadow-2xs"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>{status === 'Menunggu Pembayaran' ? 'Lanjutkan Simulasi' : 'Bayar Sekarang'}</span>
                            </button>
                          )}

                          {status === 'Lunas' && (
                            <>
                              <button
                                type="button"
                                disabled={loadingReceiptBillId === item.id}
                                onClick={() => handleOpenReceiptModal(item.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 font-bold text-[11px] hover:bg-[#DBEAFE] dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
                                title="Lihat tampilan kwitansi resmi"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Kwitansi</span>
                              </button>
                              <button
                                type="button"
                                disabled={downloadingBillId === item.id}
                                onClick={() => handleDownloadReceipt(item.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-[11px] hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer disabled:opacity-50"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Bukti PDF</span>
                              </button>
                            </>
                          )}

                          {canEditStaff && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="p-1.5 rounded-lg text-[#1D4ED8] dark:text-sky-400 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 cursor-pointer"
                                title="Edit Tagihan"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelTargetBill(item);
                                  setCancelReason('Tagihan disesuaikan / dibatalkan pengurus RW');
                                }}
                                className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                                title="Batalkan Tagihan"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {isStaff && status !== 'Lunas' && (
                            <button
                              type="button"
                              onClick={() => deletePembayaranIuran(item.id)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title="Hapus Tagihan"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {paginatedBills.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      {isWarga && wargaTab === 'active'
                        ? 'Tidak ada tagihan aktif yang perlu dibayar saat ini.'
                        : 'Tidak ada data tagihan atau pembayaran yang sesuai filter.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Warga Transaction History Table (if user opens history tab) */}
      {isWarga && wargaTab === 'history' && filteredTransactions.length > 0 && (
        <div className="bubble-glass rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100">
              Riwayat Transaksi Pembayaran Simulasi Saya
            </h2>
            <span className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400">{filteredTransactions.length} Transaksi</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#DBEAFE] dark:border-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                  <th className="py-2.5 px-4">Nomor Transaksi</th>
                  <th className="py-2.5 px-4">Iuran & Periode</th>
                  <th className="py-2.5 px-4">Metode (Simulasi)</th>
                  <th className="py-2.5 px-4">Nominal</th>
                  <th className="py-2.5 px-4">Waktu Pembayaran</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      {tx.transactionCode}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{tx.judulTagihan}</p>
                      <p className="text-[10px] text-slate-500">{tx.kategori} • {tx.periode}</p>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      {tx.paymentMethod} ({tx.paymentChannel.toUpperCase()}) • {tx.gatewayProvider === 'simulasi' ? 'Simulasi' : tx.gatewayProvider}
                    </td>
                    <td className="py-2.5 px-4 font-black text-slate-900 dark:text-slate-100">{formatCurrency(tx.nominal)}</td>
                    <td className="py-2.5 px-4 text-[11px] text-slate-600 dark:text-slate-300">{formatDateTimeId(tx.paidAt || tx.createdAt)}</td>
                    <td className="py-2.5 px-4">{getTxStatusBadge(tx.status)}</td>
                    <td className="py-2.5 px-4 text-center">
                      {tx.status === 'Berhasil' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={loadingReceiptBillId === tx.billId}
                            onClick={() => handleOpenReceiptModal(tx.billId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 font-bold text-[11px] hover:bg-[#DBEAFE] dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Kwitansi</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadingBillId === tx.billId}
                            onClick={() => handleDownloadReceipt(tx.billId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-[11px] hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-3 h-3" />
                            <span>Unduh PDF</span>
                          </button>
                        </div>
                      ) : tx.gatewayProvider === 'simulasi' ? (
                        <button
                          type="button"
                          disabled={confirmingTxId === tx.id}
                          onClick={() => handleConfirmSimulation(tx.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 font-bold text-[11px] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Konfirmasi Simulasi</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Arsip historis</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={activeDatasetCount}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel={isStaff && staffTab === 'transactions' ? 'transaksi' : 'tagihan'}
      />

      {/* ===================================================================
          WARGA DIGITAL PAYMENT SIMULATION CHECKOUT MODAL
         =================================================================== */}
      {checkoutBill && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto my-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl">
            <div className="px-5 py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-5 h-5" />
                <div>
                  <h3 className="font-bold text-sm">Pembayaran Iuran Digital (Simulasi)</h3>
                  <p className="text-[10px] text-blue-100">Simulasi sistem — tidak memproses transaksi uang sungguhan</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutBill(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Explicit Simulation Disclosure Banner */}
              <div className="px-3.5 py-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800 text-[#1D4ED8] dark:text-cyan-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <p className="text-[11px] font-bold">
                  PEMBAYARAN SIMULASI — Bukan transaksi uang sungguhan (khusus demonstrasi sistem SIM-RW).
                </p>
              </div>

              {/* Locked DB Bill Summary */}
              <div className="p-4 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-cyan-400">
                    {checkoutBill.kategori} • {checkoutBill.periode}
                  </span>
                  <p className="font-extrabold text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                    {checkoutBill.judulTagihan}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Jatuh tempo: {checkoutBill.tanggalJatuhTempo}
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <p className="text-[10px] font-bold text-slate-500">Total Tagihan</p>
                  <p className="text-xl font-black text-[#1D4ED8] dark:text-cyan-400">
                    {formatCurrency(checkoutBill.nominal)}
                  </p>
                </div>
              </div>

              {/* If bill became Lunas in real time */}
              {normalizeBillStatus(checkoutBill.status) === 'Lunas' ? (
                <div className="p-5 sm:p-6 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-4">
                  <div className="text-center space-y-2">
                    <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
                    <div>
                      <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-extrabold tracking-wide">
                        BERHASIL — PEMBAYARAN SIMULASI
                      </span>
                    </div>
                    <p className="font-black text-sm sm:text-base text-emerald-900 dark:text-emerald-100 pt-1">
                      Pembayaran Simulasi Berhasil &amp; Status Tagihan Lunas!
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/80 border border-emerald-200/80 dark:border-emerald-800/70 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                      <span className="text-slate-500 font-semibold">Nama Warga</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100 text-right">
                        {checkoutBill.namaWarga}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                      <span className="text-slate-500 font-semibold">Metode Pembayaran</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100 text-right">
                        {checkoutBill.metodePembayaran === 'QRIS'
                          ? 'QRIS Simulasi'
                          : `${checkoutBill.metodePembayaran || 'Digital Simulasi'}${
                              checkoutBill.channelPembayaran
                                ? ` (${checkoutBill.channelPembayaran.toUpperCase()})`
                                : ''
                            } [Simulasi]`}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                      <span className="text-slate-500 font-semibold">Nomor Kwitansi</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-right">
                        {checkoutBill.receiptNumber || activeTransaction?.receiptNumber || '-'}
                      </span>
                    </div>
                    {(checkoutBill.referensiBayar || activeTransaction?.transactionCode) && (
                      <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                        <span className="text-slate-500 font-semibold">Nomor Transaksi</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-right">
                          {activeTransaction?.transactionCode || checkoutBill.referensiBayar}
                        </span>
                      </div>
                    )}
                    {(checkoutBill.waktuBayar || activeTransaction?.paidAt) && (
                      <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                        <span className="text-slate-500 font-semibold">Waktu Pembayaran</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                          {formatDateTimeId(activeTransaction?.paidAt || checkoutBill.waktuBayar)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={loadingReceiptBillId === checkoutBill.id}
                      onClick={() => handleOpenReceiptModal(checkoutBill.id)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#BFDBFE] dark:border-slate-700 text-[#1D4ED8] dark:text-cyan-300 font-bold hover:bg-[#EFF6FF] dark:hover:bg-slate-700 cursor-pointer disabled:opacity-60"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Lihat Kwitansi Resmi</span>
                    </button>
                    <button
                      type="button"
                      disabled={downloadingBillId === checkoutBill.id}
                      onClick={() => handleDownloadReceipt(checkoutBill.id)}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-60 shadow-xs"
                    >
                      <Download className="w-4 h-4" />
                      <span>Unduh Bukti Pembayaran (PDF)</span>
                    </button>
                  </div>
                </div>
              ) : activeTransaction ? (
                /* Dedicated Simulation Payment Page by Selected Method */
                <div className="space-y-4">
                  {activeTransaction.paymentMethod === 'QRIS' ? (
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#BFDBFE] dark:border-slate-700 overflow-hidden shadow-xs">
                      {/* SIM-RW 08 Sukamaju Identity & Title */}
                      <div className="px-4 py-3.5 bg-[#EFF6FF] dark:bg-slate-800/90 border-b border-[#DBEAFE] dark:border-slate-700 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0 shadow-2xs">
                            <Shield className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-black uppercase tracking-wide text-[#1D4ED8] dark:text-cyan-300 truncate">
                              {systemSettings.appName || 'SIM-RW 08 Sukamaju'}
                            </p>
                            <p className="text-[10px] text-slate-600 dark:text-slate-300 truncate">
                              {systemSettings.rwCode || 'RW 08'} • {systemSettings.kelurahan || 'Kelurahan Sukamaju'}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-cyan-300 border border-[#BFDBFE] dark:border-slate-600 shrink-0">
                          SIMULASI
                        </span>
                      </div>

                      <div className="p-4 sm:p-5 space-y-4">
                        <div className="text-center space-y-1">
                          <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
                            Pembayaran QRIS Simulasi
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Periksa detail tagihan di bawah sebelum menekan tombol konfirmasi.
                          </p>
                        </div>

                        {/* Bill & Citizen Details Grid */}
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 divide-y divide-slate-200/80 dark:divide-slate-700 text-xs">
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Nama Warga</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100 text-right">
                              {activeTransaction.namaWarga}
                            </span>
                          </div>
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Nomor Tagihan</span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-right">
                              {checkoutBill.id}
                            </span>
                          </div>
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Periode Pembayaran</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100 text-right">
                              {activeTransaction.periode}
                            </span>
                          </div>
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Nominal Tagihan</span>
                            <span className="font-black text-base text-[#1D4ED8] dark:text-cyan-400 tabular-nums text-right">
                              {formatCurrency(activeTransaction.nominal)}
                            </span>
                          </div>
                          <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Kode Transaksi</span>
                            <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 text-right">
                              {activeTransaction.transactionCode}
                            </span>
                          </div>
                        </div>

                        {/* Visual QR Illustration */}
                        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-dashed border-[#93C5FD] dark:border-slate-600 text-center space-y-2.5">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D4ED8] dark:text-cyan-300">
                            Ilustrasi QR Pembayaran Simulasi
                          </p>
                          <SimulatedQrSvg seed={activeTransaction.qrString || activeTransaction.transactionCode} />
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                            Gambar QR di atas hanya merupakan <strong>ilustrasi visual simulasi</strong> dan{' '}
                            <strong>bukan QRIS resmi</strong> yang dapat menerima pembayaran maupun memotong saldo nyata.
                          </p>
                        </div>

                        {/* Mandatory Non-Real-Money Warning Box */}
                        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <p className="text-[11.5px] font-black tracking-tight">
                              QRIS SIMULASI — TIDAK DAPAT DIGUNAKAN UNTUK TRANSAKSI UANG SUNGGUHAN.
                            </p>
                            <p className="text-[10.5px] opacity-90">
                              Tekan tombol <strong>Konfirmasi Pembayaran Simulasi</strong> di bawah untuk memvalidasi pelunasan simulasi pada sistem SIM-RW.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div>
                          <p className="text-[10px] font-bold text-slate-500">Nomor Transaksi Simulasi</p>
                          <p className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {activeTransaction.transactionCode}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 border border-[#BFDBFE] dark:border-slate-700">
                            SIMULASI
                          </span>
                          {getTxStatusBadge(activeTransaction.status)}
                        </div>
                      </div>

                      {activeTransaction.paymentMethod === 'Virtual Account' && activeTransaction.vaNumber && (
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                                Virtual Account {activeTransaction.vaBank || activeTransaction.paymentChannel} (Simulasi)
                              </p>
                              <p className="text-lg font-mono font-black text-[#1D4ED8] dark:text-cyan-400 tracking-wide mt-0.5">
                                {activeTransaction.vaNumber}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyText(activeTransaction.vaNumber!, 'va-copy')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 font-bold cursor-pointer"
                            >
                              {copiedKey === 'va-copy' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                              <span>Salin</span>
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Nomor Virtual Account di atas adalah nomor simulasi. Tidak perlu melakukan transfer bank sungguhan — tekan <strong>Konfirmasi Pembayaran Simulasi</strong> di bawah.
                          </p>
                        </div>
                      )}

                      {activeTransaction.paymentMethod === 'E-Wallet' && (
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                                E-Wallet {activeTransaction.paymentChannel.toUpperCase()} (Simulasi)
                              </p>
                              <p className="text-base font-mono font-black text-[#1D4ED8] dark:text-cyan-400 mt-0.5">
                                {activeTransaction.billKey || activeTransaction.transactionCode}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(
                                  activeTransaction.billKey || activeTransaction.transactionCode,
                                  'ew-copy'
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 font-bold cursor-pointer"
                            >
                              {copiedKey === 'ew-copy' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                              <span>Salin Kode</span>
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Kode E-Wallet di atas adalah simulasi. Tekan <strong>Konfirmasi Pembayaran Simulasi</strong> untuk mensimulasikan persetujuan pembayaran.
                          </p>
                        </div>
                      )}

                      {activeTransaction.expiresAt && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Batas waktu simulasi: <strong>{formatDateTimeId(activeTransaction.expiresAt)}</strong>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setActiveTransaction(null)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                    >
                      Ganti Metode
                    </button>
                    <button
                      type="button"
                      disabled={confirmingTxId === activeTransaction.id}
                      onClick={() => handleConfirmSimulation(activeTransaction.id)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-60 shadow-sm"
                    >
                      {confirmingTxId === activeTransaction.id ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>
                        {confirmingTxId === activeTransaction.id
                          ? 'Memvalidasi Simulasi...'
                          : 'Konfirmasi Pembayaran Simulasi'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Select Simulation Payment Method & Channel */
                <div className="space-y-4">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-2">
                      1. Pilih Metode Pembayaran Simulasi
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'QRIS', label: 'QRIS (Simulasi)', icon: QrCode },
                          { id: 'Virtual Account', label: 'Virtual Account (Simulasi)', icon: Building2 },
                          { id: 'E-Wallet', label: 'E-Wallet (Simulasi)', icon: Smartphone },
                        ] as const
                      ).map((m) => {
                        const Icon = m.icon;
                        const active = selectedMethod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setSelectedMethod(m.id)}
                            className={`p-3 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'border-[#1D4ED8] bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 font-extrabold shadow-2xs'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#3B82F6] dark:hover:bg-slate-800/70'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                            <span className="text-[11px] leading-tight">{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedMethod === 'QRIS' ? (
                    <div className="p-3.5 rounded-2xl border border-[#BFDBFE] dark:border-slate-700 bg-[#EFF6FF]/70 dark:bg-slate-800/70 space-y-1.5">
                      <div className="flex items-center gap-2 text-[#1D4ED8] dark:text-cyan-300 font-extrabold">
                        <QrCode className="w-4 h-4 shrink-0" />
                        <span>QRIS Simulasi Mandiri — {systemSettings.appName || 'SIM-RW 08 Sukamaju'}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Metode ini menampilkan halaman <strong>Pembayaran QRIS Simulasi</strong> mandiri lengkap dengan identitas tagihan dan tombol konfirmasi. Klik tombol di bawah untuk membuka halaman QRIS Simulasi dan memeriksa detail tagihan.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-200 mb-2">
                        2. Pilih Channel Simulasi
                      </label>
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {channelsForSelectedMethod.map((ch) => (
                          <label
                            key={ch.id}
                            className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                              selectedChannel === ch.channel
                                ? 'border-[#1D4ED8] bg-[#EFF6FF]/70 dark:bg-slate-800'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="radio"
                                name="paymentChannel"
                                checked={selectedChannel === ch.channel}
                                onChange={() => setSelectedChannel(ch.channel)}
                                className="accent-[#1D4ED8]"
                              />
                              <div>
                                <p className="font-bold text-slate-900 dark:text-slate-100">{ch.label}</p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400">{ch.description}</p>
                              </div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setCheckoutBill(null)}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                    >
                      Tutup
                    </button>
                    <button
                      type="button"
                      disabled={checkoutLoading}
                      onClick={handleStartDigitalPayment}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer disabled:opacity-60"
                    >
                      {checkoutLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                      <span>
                        {selectedMethod === 'QRIS'
                          ? 'Buka Halaman QRIS Simulasi'
                          : 'Lanjutkan ke Pembayaran Simulasi'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          PENGURUS RW CREATE BATCH / TARGETED BILL MODAL
         =================================================================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto my-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl">
            <div className="px-5 py-4 bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                <h3 className="font-bold text-sm">Terbitkan Tagihan Iuran Digital Warga</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitCreateBatch} className="p-5 space-y-3.5 text-xs text-slate-800 dark:text-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Kategori Iuran *</label>
                  <select
                    value={createForm.kategori ?? 'Iuran Kebersihan'}
                    onChange={(e) => setCreateForm({ ...createForm, kategori: e.target.value as PembayaranKategori })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {DUES_CATEGORIES.map((kat) => (
                      <option key={kat} value={kat}>
                        {kat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nominal (Rp) *</label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={createForm.nominal ?? 0}
                    onChange={(e) => setCreateForm({ ...createForm, nominal: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nama Tagihan *</label>
                <input
                  type="text"
                  required
                  value={createForm.judulTagihan ?? ''}
                  onChange={(e) => setCreateForm({ ...createForm, judulTagihan: e.target.value })}
                  placeholder="Contoh: Iuran Kebersihan Lingkungan"
                  className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Periode Pembayaran *</label>
                  <input
                    type="text"
                    required
                    value={createForm.periode ?? ''}
                    onChange={(e) => setCreateForm({ ...createForm, periode: e.target.value })}
                    placeholder="Contoh: Oktober 2026"
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Tanggal Jatuh Tempo *</label>
                  <input
                    type="date"
                    required
                    value={createForm.tanggalJatuhTempo ?? ''}
                    onChange={(e) => setCreateForm({ ...createForm, tanggalJatuhTempo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Target Penerima Tagihan *</label>
                <div className={`grid gap-2 ${scopedRt ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  {[
                    ...(!scopedRt ? [{ id: 'all_warga', label: 'Semua Warga' }] : []),
                    { id: 'rt', label: scopedRt ? `Wilayah ${scopedRt}` : 'Per Wilayah RT' },
                    { id: 'users', label: 'Pilih Warga' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCreateForm({ ...createForm, targetMode: opt.id as any })}
                      className={`py-2 px-2.5 rounded-xl border font-bold cursor-pointer ${
                        createForm.targetMode === opt.id
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {createForm.targetMode === 'rt' && (
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Pilih RT Target</label>
                  <select
                    disabled={Boolean(scopedRt)}
                    value={scopedRt || (createForm.rtTarget ?? 'RT 01')}
                    onChange={(e) => setCreateForm({ ...createForm, rtTarget: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75"
                  >
                    {(scopedRt ? [scopedRt] : RT_OPTIONS).map((rt) => (
                      <option key={rt} value={rt}>
                        {rt} ({wargaUsers.filter((u) => u.rtNumber === rt).length} akun warga)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {createForm.targetMode === 'users' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-slate-200">Pilih Warga ({createForm.selectedUserIds.length} dipilih)</label>
                    <button
                      type="button"
                      onClick={() =>
                        setCreateForm({
                          ...createForm,
                          selectedUserIds:
                            createForm.selectedUserIds.length === wargaUsers.length
                              ? []
                              : wargaUsers.map((u) => u.id),
                        })
                      }
                      className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      {createForm.selectedUserIds.length === wargaUsers.length ? 'Kosongkan' : 'Pilih Semua'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={createForm.wargaSearch ?? ''}
                    onChange={(e) => setCreateForm({ ...createForm, wargaSearch: e.target.value })}
                    placeholder="Cari nama warga..."
                    className="w-full px-3 py-1.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <div className="max-h-36 overflow-y-auto border border-[#DBEAFE] dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                    {wargaUsers
                      .filter(
                        (u) =>
                          !createForm.wargaSearch.trim() ||
                          u.name.toLowerCase().includes(createForm.wargaSearch.toLowerCase()) ||
                          u.rtNumber.toLowerCase().includes(createForm.wargaSearch.toLowerCase())
                      )
                      .map((u) => {
                        const checked = createForm.selectedUserIds.includes(u.id);
                        return (
                          <label
                            key={u.id}
                            className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...createForm.selectedUserIds, u.id]
                                    : createForm.selectedUserIds.filter((id) => id !== u.id);
                                  setCreateForm({ ...createForm, selectedUserIds: next });
                                }}
                                className="accent-[#1D4ED8]"
                              />
                              <span className="font-semibold text-slate-800 dark:text-slate-200">{u.name}</span>
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">{u.rtNumber}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={createForm.catatanPembayaran ?? ''}
                  onChange={(e) => setCreateForm({ ...createForm, catatanPembayaran: e.target.value })}
                  placeholder="Keterangan tambahan tagihan..."
                  className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creatingBill}
                  className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {creatingBill ? 'Menerbitkan...' : 'Terbitkan Tagihan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================
          EDIT BILL MODAL (PENGURUS RW / ADMIN)
         =================================================================== */}
      {editTargetBill && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto my-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl">
            <div className="px-5 py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Edit Tagihan ({editTargetBill.namaWarga})</h3>
              <button type="button" onClick={() => setEditTargetBill(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitEditBill} className="p-5 space-y-3 text-xs text-slate-800 dark:text-slate-100">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Kategori Iuran</label>
                <select
                  value={editForm.kategori ?? 'Iuran Kebersihan'}
                  onChange={(e) => setEditForm({ ...editForm, kategori: e.target.value as PembayaranKategori })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {DUES_CATEGORIES.map((kat) => (
                    <option key={kat} value={kat}>
                      {kat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Judul Tagihan</label>
                <input
                  type="text"
                  required
                  value={editForm.judulTagihan ?? ''}
                  onChange={(e) => setEditForm({ ...editForm, judulTagihan: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Periode</label>
                  <input
                    type="text"
                    required
                    value={editForm.periode ?? ''}
                    onChange={(e) => setEditForm({ ...editForm, periode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    min={1000}
                    disabled={normalizeBillStatus(editTargetBill.status) === 'Menunggu Pembayaran'}
                    value={editForm.nominal ?? 0}
                    onChange={(e) => setEditForm({ ...editForm, nominal: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Tanggal Jatuh Tempo</label>
                <input
                  type="date"
                  required
                  value={editForm.tanggalJatuhTempo ?? ''}
                  onChange={(e) => setEditForm({ ...editForm, tanggalJatuhTempo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setEditTargetBill(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={savingEdit} className="sim-btn-primary px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer">
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================
          CANCEL BILL MODAL (PENGURUS RW / ADMIN)
         =================================================================== */}
      {cancelTargetBill && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto my-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl">
            <div className="px-5 py-4 bg-amber-600 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Batalkan Tagihan Iuran</h3>
              <button type="button" onClick={() => setCancelTargetBill(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitCancelBill} className="p-5 space-y-3 text-xs text-slate-800 dark:text-slate-100">
              <p className="text-slate-600 dark:text-slate-300">
                Anda akan membatalkan tagihan <strong>{cancelTargetBill.judulTagihan}</strong> milik{' '}
                <strong>{cancelTargetBill.namaWarga}</strong> ({formatCurrency(cancelTargetBill.nominal)}).
              </p>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Alasan Pembatalan</label>
                <input
                  type="text"
                  required
                  value={cancelReason ?? ''}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setCancelTargetBill(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer">
                  Kembali
                </button>
                <button type="submit" disabled={cancellingBill} className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer">
                  {cancellingBill ? 'Memproses...' : 'Ya, Batalkan Tagihan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PaymentReceiptModal
        receipt={receiptModalData}
        onClose={() => setReceiptModalData(null)}
      />
    </div>
  );
};
