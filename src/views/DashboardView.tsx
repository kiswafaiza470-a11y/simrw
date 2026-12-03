import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  Bug,
  HeartHandshake,
  Shield,
  Trash2,
  Package,
  Award,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  MessageCircle,
  Clock,
  MapPin,
  RefreshCw,
  Bell,
  Search,
  ChevronRight,
  Filter,
  Eye,
  X,
  Phone,
  Send,
  Zap,
  Info,
  Calendar,
  Building,
  Users,
  FileText,
  CreditCard,
  MessageSquareWarning,
  Megaphone,
  CalendarDays,
  Home,
  ShieldCheck,
  Settings,
  ArrowRight,
  UserCheck,
  Download,
} from 'lucide-react';
import { useRW } from '../context/RWContext';
import { Pagination } from '../components/Pagination';
import { ModernSelectDropdown } from '../components/FilterControls';
import { BarChartCard, DonutChartCard } from '../components/LiveCharts';
import { downloadOfficialSuratPdf } from '../utils/suratPdfGenerator';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

interface DashboardViewProps {
  onNavigateTab: (tab: string) => void;
  onOpenWhatsApp: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigateTab,
  onOpenWhatsApp,
}) => {
  const {
    currentUser,
    isAdmin,
    isKetuaRT,
    isWarga,
    allUsers,
    loadUsers,
    pengurusList,
    rtUnitsList,
    keluargaList,
    wargaList,
    pengajuanSuratList,
    pembayaranIuranList,
    pengaduanList,
    pengumumanList,
    kegiatanList,
    activityLogsList,
    refreshActivityLogs,
    jumantikList,
    dasawismaList,
    keamananList,
    kebersihanList,
    asetList,
    peminjamanList,
    notifications,
    laporanConfig,
    broadcastWhatsApp,
  } = useRW();

  useEffect(() => {
    if (isAdmin) {
      loadUsers();
      refreshActivityLogs();
    }
  }, [isAdmin]);

  // Real-Time Clock & Auto-refresh simulation
  const [currentTime, setCurrentTime] = useState<string>('');
  const [selectedRT, setSelectedRT] = useState<string>('Semua');
  const [activeTabCategory, setActiveTabCategory] = useState<'semua' | 'kesehatan' | 'keamanan' | 'kebersihan' | 'aset'>('semua');
  
  // Inspection Popover Modal for specific RT clicked in Radar Map (tracked by RT name so it stays live)
  const [inspectedRTName, setInspectedRTName] = useState<string | null>(null);

  // Quick Broadcast Action Modal
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [broadcastType, setBroadcastType] = useState<'dbd' | 'ronda' | 'sampah' | 'umum'>('dbd');
  const [customBroadcastMsg, setCustomBroadcastMsg] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB'
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Total RTs in RW 08 (scoped to assigned RT for Ketua RT)
  const scopedKetuaRt =
    isKetuaRT && currentUser?.rtNumber && currentUser.rtNumber !== 'Semua RT'
      ? currentUser.rtNumber
      : null;
  const allRTs = scopedKetuaRt
    ? [scopedKetuaRt]
    : Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`);

  // Calculate Aggregates
  const totalKK = dasawismaList.reduce((acc, curr) => acc + (curr.jumlahKK || 0), 0);
  const totalJiwa = dasawismaList.reduce((acc, curr) => acc + (curr.jumlahJiwa || 0), 0);
  const totalBalita = dasawismaList.reduce((acc, curr) => acc + (curr.jumlahBalita || 0), 0);
  const totalLansia = dasawismaList.reduce((acc, curr) => acc + (curr.jumlahLansia || 0), 0);
  const totalIbuHamil = dasawismaList.reduce((acc, curr) => acc + (curr.jumlahIbuHamil || 0), 0);
  const totalStuntingRisk = dasawismaList.reduce((acc, curr) => acc + (curr.balitaStuntingRisk || 0), 0);

  const totalDiperiksa = jumantikList.length;
  const rumahBebas = jumantikList.filter((j) => !j.temuanJentik).length;
  const rumahPositif = jumantikList.filter((j) => j.temuanJentik).length;
  const abjTotal = totalDiperiksa > 0 ? Number(((rumahBebas / totalDiperiksa) * 100).toFixed(1)) : 100;
  const isAbjSafe = abjTotal >= 95;

  const totalSampah = kebersihanList.reduce((acc, curr) => acc + (curr.volumeSampahEst || 0), 0);
  const totalUnitAset = asetList.reduce((acc, curr) => acc + (curr.jumlahTotal || 0), 0);
  const totalAsetTersedia = asetList.reduce((acc, curr) => acc + (curr.jumlahTersedia || 0), 0);
  const asetDipinjam = totalUnitAset - totalAsetTersedia;

  const securityActive = keamananList.filter((k) => k.statusKehadiran === 'Hadir' || k.statusKehadiran === 'Patroli').length;
  const tingkatKesiagaan = keamananList.length > 0 ? Math.round((securityActive / keamananList.length) * 100) : 100;

  // Radar Analysis per RT (17 RT)
  const rtRadarData = allRTs.map((rt) => {
    const jList = jumantikList.filter((j) => j.rt === rt);
    const jTotal = jList.length;
    const jPos = jList.filter((j) => j.temuanJentik).length;
    const jNeg = jTotal - jPos;
    const abj = jTotal > 0 ? Number(((jNeg / jTotal) * 100).toFixed(1)) : 100;

    const dList = dasawismaList.filter((d) => d.rt === rt);
    const rtKK = dList.reduce((acc, curr) => acc + (curr.jumlahKK || 0), 0);
    const rtJiwa = dList.reduce((acc, curr) => acc + (curr.jumlahJiwa || 0), 0);
    const rtBalita = dList.reduce((acc, curr) => acc + (curr.jumlahBalita || 0), 0);
    const rtLansia = dList.reduce((acc, curr) => acc + (curr.jumlahLansia || 0), 0);
    const rtStunting = dList.reduce((acc, curr) => acc + (curr.balitaStuntingRisk || 0), 0);

    const kList = keamananList.filter((k) => k.lokasiPos?.includes(rt));
    const kStatus = kList.length > 0 ? kList[0].kondisiKeamanan : 'Aman Terkendali';

    const pengurusRT = pengurusList.filter((p) => p.rt === rt).map((p) => `${p.jabatan}: ${p.nama}`);

    let status: 'safe' | 'warning' | 'danger' = 'safe';
    let alertReason = 'Kondisi Prima & Bebas Jentik';

    if (jPos >= 2 || (jTotal > 0 && abj < 90)) {
      status = 'danger';
      alertReason = `${jPos} Positif Jentik (Siaga DBD)`;
    } else if (jPos === 1 || (jTotal > 0 && abj < 95) || rtStunting > 0) {
      status = 'warning';
      alertReason = jPos === 1 ? '1 Positif Jentik' : rtStunting > 0 ? `${rtStunting} Balita Perlu PMT` : 'Perhatian Lingkungan';
    }

    return {
      rt,
      status,
      alertReason,
      abj,
      totalRumah: jTotal,
      positifJentik: jPos,
      totalKK: rtKK,
      totalJiwa: rtJiwa,
      totalBalita: rtBalita,
      totalLansia: rtLansia,
      totalStuntingRisk: rtStunting,
      petugasKader: pengurusRT.length > 0 ? pengurusRT : ['Kader RW Terpadu'],
      keamananStatus: kStatus,
    };
  });

  const inspectedRT = useMemo(
    () => (inspectedRTName ? rtRadarData.find((r) => r.rt === inspectedRTName) || null : null),
    [inspectedRTName, rtRadarData]
  );

  // Filtered Radar list based on selected RT
  const displayedRadar = selectedRT === 'Semua' ? rtRadarData : rtRadarData.filter((r) => r.rt === selectedRT);

  // Live Activity Log derived directly from database notifications & latest module records
  const activityLogs = useMemo(() => {
    const items: Array<{
      id: string;
      category: 'kesehatan' | 'keamanan' | 'kebersihan' | 'aset';
      title: string;
      desc: string;
      time: string;
      badge: string;
      badgeColor: string;
    }> = [];

    const mapNotifCategory = (kat: string): 'kesehatan' | 'keamanan' | 'kebersihan' | 'aset' => {
      if (kat === 'Keamanan') return 'keamanan';
      if (kat === 'Kebersihan') return 'kebersihan';
      if (kat === 'Aset') return 'aset';
      return 'kesehatan';
    };

    for (const n of notifications.slice(0, 8)) {
      items.push({
        id: `notif-act-${n.id}`,
        category: mapNotifCategory(n.kategori),
        title: n.judul,
        desc: n.pesan,
        time: n.waktu || 'Live',
        badge: n.kategori === 'Umum' ? 'Pengumuman' : n.kategori,
        badgeColor:
          n.tingkat === 'critical'
            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
            : n.tingkat === 'success'
            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
            : 'bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300',
      });
    }

    for (const j of jumantikList.slice(0, 3)) {
      items.push({
        id: `jm-act-${j.id}`,
        category: 'kesehatan',
        title: j.temuanJentik ? `Temuan Jentik di ${j.rt}` : `Pemeriksaan Bebas Jentik ${j.rt}`,
        desc: `${j.kepalaKeluarga} (${j.alamat}) — ${j.tindakan || (j.temuanJentik ? 'Abatisasi & PSN' : 'Aman terkendali')}`,
        time: j.tanggal || 'Terkini',
        badge: 'Jumantik',
        badgeColor: j.temuanJentik
          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
          : 'bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300',
      });
    }

    for (const k of keamananList.slice(0, 2)) {
      items.push({
        id: `sec-act-${k.id}`,
        category: 'keamanan',
        title: `${k.regu} — ${k.lokasiPos}`,
        desc: `${k.namaPetugas} (${k.statusKehadiran}): ${k.catatanPatroli || k.kondisiKeamanan}`,
        time: k.tanggal || 'Terkini',
        badge: 'Linmas',
        badgeColor: 'bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300',
      });
    }

    for (const kb of kebersihanList.slice(0, 2)) {
      items.push({
        id: `keb-act-${kb.id}`,
        category: 'kebersihan',
        title: `${kb.armada} — ${kb.ruteJalur}`,
        desc: `${kb.statusPelaksanaan} (${kb.volumeSampahEst} kg) • Kondisi TPS: ${kb.kondisiTPS}`,
        time: kb.tanggal || 'Terkini',
        badge: 'Kebersihan',
        badgeColor: 'bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300',
      });
    }

    for (const p of peminjamanList.slice(0, 3)) {
      items.push({
        id: `pinj-act-${p.id}`,
        category: 'aset',
        title: `Peminjaman ${p.namaAset} (${p.statusPeminjaman})`,
        desc: `${p.namaPeminjam} (${p.rtPeminjam}) • ${p.jumlahPinjam} unit — ${p.keperluanKegiatan}`,
        time: p.createdAt || p.tanggalPinjam || 'Terkini',
        badge: 'Aset RW',
        badgeColor:
          p.statusPeminjaman === 'Disetujui'
            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
            : 'bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300',
      });
    }

    for (const d of dasawismaList.slice(0, 2)) {
      items.push({
        id: `dw-act-${d.id}`,
        category: 'kesehatan',
        title: `Pembaruan ${d.namaKelompok} (${d.rt})`,
        desc: `Terdata ${d.jumlahKK} KK (${d.jumlahJiwa} Jiwa), ${d.jumlahBalita} Balita & ${d.jumlahLansia} Lansia.`,
        time: d.bulanLaporan || 'Terkini',
        badge: 'Dasawisma',
        badgeColor: 'bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300',
      });
    }

    return items;
  }, [notifications, jumantikList, keamananList, kebersihanList, peminjamanList, dasawismaList]);

  const filteredLogs = activeTabCategory === 'semua'
    ? activityLogs
    : activityLogs.filter((a) => a.category === activeTabCategory);

  // Pagination for Activity Log Stream (Max 3 per halaman)
  const PAGE_SIZE_LOGS = 3;
  const [currentLogPage, setCurrentLogPage] = useState(1);

  useEffect(() => {
    setCurrentLogPage(1);
  }, [activeTabCategory]);

  const totalLogPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE_LOGS));
  const safeLogPage = Math.min(Math.max(1, currentLogPage), totalLogPages);
  const paginatedLogs = filteredLogs.slice(
    (safeLogPage - 1) * PAGE_SIZE_LOGS,
    safeLogPage * PAGE_SIZE_LOGS
  );

  const handleSendBroadcast = () => {
    let msg = '';
    if (broadcastType === 'dbd') {
      msg = `🚨 *PERINGATAN WASPADA JENTIK & DBD (RW ${laporanConfig.nomorRW})*\nMohon seluruh warga dan Ketua RT 01 s/d RT 17 serentak menguras bak mandi, menutup drum air, dan mendaur ulang barang bekas (PSN 3M Plus). Capaian ABJ saat ini: ${abjTotal}%. Mari jaga lingkungan keluarga kita!`;
    } else if (broadcastType === 'ronda') {
      msg = `🛡️ *PEMBERITAHUAN JADWAL RONDA & KAMTIBMAS (RW ${laporanConfig.nomorRW})*\nPetugas Siskamling Linmas aktif patroli 24 jam. Portal utama ditutup pukul 23:00 WIB. Tamu menginap wajib lapor ke pos RW/RT setempat.`;
    } else if (broadcastType === 'sampah') {
      msg = `🚛 *JADWAL PENGANGKUTAN SAMPAH & KERJA BAKTI (RW ${laporanConfig.nomorRW})*\nArmada kebersihan akan berkeliling rute RT mulai pukul 07:30 WIB. Mohon letakkan sampah terpilah di depan rumah masing-masing.`;
    } else {
      msg = customBroadcastMsg || `Pengumuman resmi dari Pengurus RW ${laporanConfig.nomorRW}.`;
    }

    broadcastWhatsApp(msg);
    setIsBroadcastModalOpen(false);
  };

  // =========================================================================
  // ROLE 1: DASHBOARD ADMIN (Khusus Administrator Sistem)
  // =========================================================================
  if (isAdmin) {
    const suratPending = pengajuanSuratList.filter(
      (s) => s.status === 'Menunggu Verifikasi' || s.status === 'Diproses'
    ).length;
    const suratSelesai = pengajuanSuratList.filter((s) => s.status === 'Disetujui').length;
    const iuranMenunggu = pembayaranIuranList.filter(
      (p) => p.status === 'Menunggu Pembayaran' || p.status === 'Sedang Diproses' || p.status === 'Menunggu Konfirmasi'
    ).length;
    const iuranLunas = pembayaranIuranList.filter((p) => p.status === 'Lunas').length;
    const aduanAktif = pengaduanList.filter(
      (p) => p.status === 'Baru' || p.status === 'Ditindaklanjuti'
    ).length;
    const activeAccountsCount = allUsers.filter((u) => u.status !== 'inactive').length;

    return (
      <div className="space-y-6">
        {/* Admin Header */}
        <div className="p-4 sm:p-6 lg:p-7 rounded-3xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#2f6095] to-[#1E3A8A] text-white shadow-xl relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-white border border-white/20 text-xs font-bold tracking-wide">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                  PANEL ADMINISTRATOR SISTEM
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white text-xs font-mono font-bold border border-white/10">
                  {currentTime || 'LIVE WIB'}
                </span>
                <span className="text-xs text-[#DBEAFE]">
                  • Wilayah RW {laporanConfig.nomorRW} {laporanConfig.kelurahan}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Dashboard Administrasi & Kontrol Sistem
              </h1>
              <p className="text-xs sm:text-sm text-slate-100 max-w-2xl leading-relaxed">
                Pantau total akun pengguna, struktur pengurus RW, data kependudukan warga & RT/KK, ringkasan layanan surat, iuran, pengaduan, serta jejak audit aktivitas sistem.
              </p>
            </div>
            <div className="flex flex-col min-[420px]:flex-row flex-wrap items-stretch min-[420px]:items-center gap-2.5 shrink-0">
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  onNavigateTab('users');
                }}
                className="px-4 py-2.5 min-h-[42px] rounded-full bg-white hover:bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200 text-xs font-bold shadow-md flex items-center justify-center gap-2 cursor-pointer bubble-interactive-btn"
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>Kelola Pengguna</span>
              </button>
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  onNavigateTab('system-settings');
                }}
                className="px-4 py-2.5 min-h-[42px] rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span>Pengaturan Sistem</span>
              </button>
            </div>
          </div>
        </div>

        {/* Admin Primary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div
            onClick={() => onNavigateTab('users')}
            className="bubble-card p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300">
                Akun Terdaftar
              </span>
              <div className="w-9 h-9 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Akun Pengguna</p>
            <p className="text-3xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">{allUsers.length}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {activeAccountsCount} akun aktif • Role RBAC terjaga
            </p>
          </div>

          <div
            onClick={() => onNavigateTab('pengurus')}
            className="bubble-card p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                Struktur RW
              </span>
              <div className="w-9 h-9 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center">
                <UserCheck className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Pengurus RW</p>
            <p className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">{pengurusList.length}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {pengurusList.filter((p) => p.statusKeaktifan === 'Aktif').length} pengurus berstatus aktif
            </p>
          </div>

          <div
            onClick={() => onNavigateTab('warga')}
            className="bubble-card p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300">
                Kependudukan
              </span>
              <div className="w-9 h-9 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center">
                <HeartHandshake className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Warga Terdaftar</p>
            <p className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">{wargaList.length}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              Agregat wilayah: {totalJiwa.toLocaleString('id-ID')} jiwa
            </p>
          </div>

          <div
            onClick={() => onNavigateTab('data-rw')}
            className="bubble-card p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300">
                Unit Wilayah
              </span>
              <div className="w-9 h-9 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center">
                <Building className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Data RT & KK</p>
            <p className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">
              {rtUnitsList.length} RT • {keluargaList.length} KK
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              Monitoring lintas RT & Kartu Keluarga
            </p>
          </div>
        </div>

        {/* Admin Live Analytics Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <BarChartCard
              title="Distribusi Populasi Jiwa per Wilayah (RT 01 – RT 17)"
              subtitle="Dihitung langsung dari basis data Dasawisma & Kependudukan RW 08"
              data={allRTs.map((rt) => {
                const rtNum = rt.replace('RT ', '');
                const jiwa = dasawismaList
                  .filter((d) => d.rt === rt)
                  .reduce((sum, d) => sum + (d.jumlahJiwa || 0), 0);
                return { label: rtNum, value: jiwa, sublabel: rt };
              })}
              valueFormatter={(v) => `${v} jw`}
            />
          </div>
          <DonutChartCard
            title="Komposisi Akun RBAC"
            subtitle="Sebaran pengguna terotentikasi"
            centerLabel="Total Akun"
            stackedLegend
            segments={[
              {
                label: 'Admin Sistem',
                value: allUsers.filter((u) => (u.role || '').toLowerCase() === 'admin').length,
                color: '#7C3AED',
              },
              {
                label: 'Pengurus RW',
                value: allUsers.filter((u) => {
                  const r = (u.role || '').toLowerCase();
                  return r !== 'admin' && r !== 'warga';
                }).length,
                color: '#1D4ED8',
              },
              {
                label: 'Warga Terdaftar',
                value: allUsers.filter((u) => (u.role || '').toLowerCase() === 'warga').length,
                color: '#10B981',
              },
            ]}
          />
        </div>

        {/* Service & Monitoring Summary + Admin Shortcuts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bubble-glass p-5 sm:p-6 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  Ringkasan Pengajuan Layanan & Monitoring
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Statistik keseluruhan layanan administrasi surat, pembayaran iuran, dan pengaduan warga.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div
                onClick={() => onNavigateTab('surat')}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 cursor-pointer hover:border-[#3B82F6] dark:hover:border-sky-500"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                  <span>Pengajuan Surat</span>
                  <FileText className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                </div>
                <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">{pengajuanSuratList.length}</p>
                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1">
                  {suratPending} menunggu • {suratSelesai} disetujui
                </p>
              </div>

              <div
                onClick={() => onNavigateTab('pembayaran')}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 cursor-pointer hover:border-[#3B82F6] dark:hover:border-sky-500"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                  <span>Pembayaran Iuran</span>
                  <CreditCard className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                </div>
                <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">{pembayaranIuranList.length}</p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                  {iuranMenunggu} pending • {iuranLunas} lunas
                </p>
              </div>

              <div
                onClick={() => onNavigateTab('pengaduan')}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 cursor-pointer hover:border-[#3B82F6] dark:hover:border-sky-500"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                  <span>Laporan & Pengaduan</span>
                  <MessageSquareWarning className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                </div>
                <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">{pengaduanList.length}</p>
                <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
                  {aduanAktif} aktif ditangani
                </p>
              </div>
            </div>

            {/* Quick Admin Control Shortcuts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {[
                { id: 'users', title: 'Manajemen Pengguna', desc: 'Tambah, nonaktifkan, & kelola akun', icon: Users },
                { id: 'roles', title: 'Manajemen Role & Hak Akses', desc: 'Atur izin Admin, Pengurus RW, Warga', icon: ShieldCheck },
                { id: 'activity-logs', title: 'Log Aktivitas Sistem', desc: 'Audit trail seluruh perubahan data', icon: Activity },
                { id: 'system-settings', title: 'Pengaturan Sistem', desc: 'Konfigurasi wilayah & kebijakan modul', icon: Settings },
              ].map((sc) => {
                const Icon = sc.icon;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onNavigateTab(sc.id)}
                    className="p-3.5 rounded-2xl bg-[#EFF6FF]/70 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 hover:bg-[#DBEAFE]/50 dark:hover:bg-slate-800 text-left flex items-center justify-between gap-3 transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">{sc.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{sc.desc}</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Admin Recent Audit Activities */}
          <div className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Aktivitas Sistem Terbaru</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('activity-logs')}
                className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Lihat Semua
              </button>
            </div>
            <div className="space-y-2.5 flex-1">
              {activityLogsList.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300">
                      {log.action}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="font-bold text-slate-800 dark:text-slate-200 line-clamp-1">{log.actorName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{log.description}</p>
                </div>
              ))}
              {activityLogsList.length === 0 && (
                <p className="text-xs text-slate-400 py-8 text-center">Belum ada log aktivitas tercatat.</p>
              )}
            </div>
          </div>
        </div>

        {/* Admin Agenda & Pengumuman Monitoring Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                Kalender Kegiatan Terdekat
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('kegiatan')}
                className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Kelola Kegiatan
              </button>
            </div>
            <div className="space-y-2">
              {kegiatanList.slice(0, 3).map((ev) => (
                <div key={ev.id} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{ev.judul}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{ev.tanggal} • {ev.waktu} • {ev.lokasi}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 shrink-0">
                    {ev.status}
                  </span>
                </div>
              ))}
              {kegiatanList.length === 0 && <p className="text-xs text-slate-400 text-center py-4">Belum ada jadwal kegiatan.</p>}
            </div>
          </div>

          <div className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                Pengumuman Aktif RW
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('pengumuman')}
                className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Kelola Pengumuman
              </button>
            </div>
            <div className="space-y-2">
              {pengumumanList.slice(0, 3).map((ann) => (
                <div key={ann.id} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{ann.judul}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{ann.kategori} • {ann.tanggal}</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    ann.prioritas === 'Darurat'
                      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                      : ann.prioritas === 'Penting'
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                      : 'bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300'
                  }`}>
                    {ann.prioritas}
                  </span>
                </div>
              ))}
              {pengumumanList.length === 0 && <p className="text-xs text-slate-400 text-center py-4">Belum ada pengumuman aktif.</p>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ROLE 3: DASHBOARD WARGA (Layanan Mandiri & Informasi Wilayah)
  // =========================================================================
  if (isWarga) {
    const myKeluarga = keluargaList[0];
    const mySurat = pengajuanSuratList;
    const mySuratPending = mySurat.filter((s) => s.status === 'Menunggu Verifikasi' || s.status === 'Diproses').length;
    const myBillsUnpaid = pembayaranIuranList.filter(
      (b) => b.status === 'Belum Dibayar' || b.status === 'Belum Lunas' || b.status === 'Gagal' || b.status === 'Kedaluwarsa'
    );
    const myBillsPending = pembayaranIuranList.filter(
      (b) => b.status === 'Menunggu Pembayaran' || b.status === 'Sedang Diproses' || b.status === 'Menunggu Konfirmasi'
    );
    const myBillsPaid = pembayaranIuranList.filter((b) => b.status === 'Lunas');
    const myComplaints = pengaduanList.filter((p) => p.tipe === 'Pengaduan');
    const myAspirations = pengaduanList.filter((p) => p.tipe === 'Aspirasi');

    return (
      <div className="space-y-6">
        {/* Citizen Greeting Header */}
        <div className="p-4 sm:p-6 lg:p-7 rounded-3xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#2f6095] to-[#1E3A8A] text-white shadow-xl relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-white border border-white/20 text-xs font-bold tracking-wide">
                  <Home className="w-3.5 h-3.5 text-[#DBEAFE]" />
                  PORTAL WARGA • {currentUser?.rtNumber || 'RT 01'}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white text-xs font-mono font-bold border border-white/10">
                  {currentTime || 'LIVE WIB'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Selamat Datang, {currentUser?.name || 'Warga RW 08'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-100 max-w-2xl leading-relaxed">
                Akses layanan mandiri surat pengantar, tagihan & riwayat iuran keluarga, pengaduan lingkungan, pengumuman resmi, serta jadwal kegiatan RW {laporanConfig.nomorRW}.
              </p>
            </div>
            <div className="flex flex-col min-[420px]:flex-row flex-wrap items-stretch min-[420px]:items-center gap-2.5 shrink-0">
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  onNavigateTab('surat');
                }}
                className="px-4 py-2.5 min-h-[42px] rounded-full bg-white hover:bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200 text-xs font-bold shadow-md flex items-center justify-center gap-2 cursor-pointer bubble-interactive-btn"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Ajukan Surat</span>
              </button>
              <button
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  onNavigateTab('pembayaran');
                }}
                className="px-4 py-2.5 min-h-[42px] rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>Bayar Iuran</span>
              </button>
            </div>
          </div>
        </div>

        {/* Citizen Personal Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div
            onClick={() => onNavigateTab('keluarga')}
            className="bubble-card p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300">
                Data Keluarga Saya
              </span>
              <Home className="w-5 h-5 text-[#1D4ED8] dark:text-sky-400" />
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Kepala Keluarga</p>
            <p className="text-lg font-black text-slate-900 dark:text-slate-100 mt-1 truncate">
              {myKeluarga?.kepalaKeluarga || currentUser?.name}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {myKeluarga ? `${myKeluarga.jumlahAnggota} anggota • ${myKeluarga.rt}` : 'Lengkapi Kartu Keluarga Anda'}
            </p>
          </div>

          <div
            onClick={() => onNavigateTab('riwayat-surat')}
            className="bubble-card p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300">
                Layanan Surat
              </span>
              <FileText className="w-5 h-5 text-[#1D4ED8] dark:text-sky-400" />
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Pengajuan Surat Saya</p>
            <p className="text-3xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">{mySurat.length}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {mySuratPending} dalam proses • {mySurat.filter((s) => s.status === 'Disetujui').length} disetujui
            </p>
          </div>

          <div
            onClick={() => onNavigateTab('pembayaran')}
            className="bubble-card p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                myBillsUnpaid.length > 0
                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
              }`}>
                {myBillsUnpaid.length > 0 ? 'Ada Tagihan Aktif' : 'Iuran Terkendali'}
              </span>
              <CreditCard className="w-5 h-5 text-[#1D4ED8] dark:text-sky-400" />
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Tagihan Iuran Saya</p>
            <p className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">{myBillsUnpaid.length} Aktif</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {myBillsPending.length} menunggu bayar • {myBillsPaid.length} lunas
            </p>
          </div>

          <div
            onClick={() => onNavigateTab('pengaduan')}
            className="bubble-card p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300">
                Suara Warga
              </span>
              <MessageSquareWarning className="w-5 h-5 text-[#1D4ED8] dark:text-sky-400" />
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Pengaduan & Aspirasi</p>
            <p className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">
              {myComplaints.length + myAspirations.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {myComplaints.length} pengaduan • {myAspirations.length} aspirasi
            </p>
          </div>
        </div>

        {/* Citizen Actionable Billing CTA & Letter Progress */}
        {(() => {
          const totalNominalUnpaid = [...myBillsUnpaid, ...myBillsPending].reduce(
            (sum, b) => sum + Number(b.nominal || 0),
            0
          );
          return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bubble-glass p-5 rounded-3xl border border-[#DBEAFE] dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 text-[10px] font-bold">
                      <CreditCard className="w-3 h-3" />
                      PEMBAYARAN IURAN SIMULASI
                    </span>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 mt-1.5">
                      {myBillsUnpaid.length + myBillsPending.length > 0
                        ? `Total Tagihan Aktif: Rp ${totalNominalUnpaid.toLocaleString('id-ID')}`
                        : 'Seluruh Tagihan Iuran Sudah Lunas'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {myBillsUnpaid.length + myBillsPending.length > 0
                        ? `${myBillsUnpaid.length} tagihan belum dibayar • ${myBillsPending.length} menunggu konfirmasi simulasi.`
                        : `${myBillsPaid.length} tagihan tercatat lunas dan bukti kwitansi siap diunduh.`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col min-[400px]:flex-row flex-wrap items-stretch min-[400px]:items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('pembayaran')}
                    className="px-4 py-2.5 min-h-[40px] rounded-full bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {myBillsUnpaid.length + myBillsPending.length > 0 ? 'Bayar Sekarang (Simulasi)' : 'Lihat Riwayat Tagihan'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('riwayat-pembayaran')}
                    className="px-4 py-2.5 min-h-[40px] rounded-full border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold text-[#1D4ED8] dark:text-sky-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                  >
                    Kwitansi Simulasi
                  </button>
                </div>
              </div>

              <div className="bubble-glass p-5 rounded-3xl border border-[#DBEAFE] dark:border-slate-800 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                    Progres Surat Pengantar Terbaru
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('riwayat-surat')}
                    className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Lihat Semua
                  </button>
                </div>
                {mySurat.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">Belum ada pengajuan surat. Klik Ajukan Surat untuk memulai.</p>
                ) : (
                  <div className="space-y-2">
                    {mySurat.slice(0, 2).map((srt) => (
                      <div
                        key={srt.id}
                        className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{srt.jenisSurat}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {srt.tanggalPengajuan} • {srt.nomorSurat || 'Menunggu nomor surat'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              srt.status === 'Disetujui'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : srt.status === 'Ditolak'
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {srt.status}
                          </span>
                          {srt.status === 'Disetujui' && (
                            <button
                              type="button"
                              onClick={() => downloadOfficialSuratPdf(srt)}
                              className="p-1.5 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 cursor-pointer"
                              title="Unduh Surat Resmi (PDF)"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Announcements, Events & Notifications */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Pengumuman RW */}
          <div className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                Pengumuman RW Terbaru
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('pengumuman')}
                className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Semua
              </button>
            </div>
            <div className="space-y-2.5">
              {pengumumanList.slice(0, 3).map((ann) => (
                <div key={ann.id} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#1D4ED8] dark:text-sky-300">{ann.kategori}</span>
                    <span className="text-slate-500 dark:text-slate-400">{ann.tanggal}</span>
                  </div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{ann.judul}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{ann.isi}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Jadwal Kegiatan */}
          <div className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                Agenda Kegiatan RW
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('kegiatan')}
                className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Semua
              </button>
            </div>
            <div className="space-y-2.5">
              {kegiatanList.slice(0, 3).map((ev) => (
                <div key={ev.id} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{ev.status}</span>
                    <span className="text-slate-500 dark:text-slate-400">{ev.tanggal}</span>
                  </div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{ev.judul}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{ev.waktu} • {ev.lokasi}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Notifikasi Terbaru */}
          <div className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                Notifikasi Terbaru
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('notifikasi')}
                className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Buka Semua
              </button>
            </div>
            <div className="space-y-2.5">
              {notifications.slice(0, 3).map((n) => (
                <div key={n.id} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#1D4ED8] dark:text-sky-300">{n.kategori}</span>
                    <span className="text-slate-400">{n.waktu}</span>
                  </div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{n.judul}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{n.pesan}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ROLE 2: DASHBOARD PENGURUS RW (Operasional Layanan & Radar 17 RT)
  // =========================================================================
  const suratMenungguVerif = pengajuanSuratList.filter(
    (s) => s.status === 'Menunggu Verifikasi' || s.status === 'Diproses'
  ).length;
  const aduanBelumDitangani = pengaduanList.filter((p) => p.status === 'Baru').length;
  const iuranPerluKonfirmasi = pembayaranIuranList.filter(
    (p) => p.status === 'Menunggu Pembayaran' || p.status === 'Sedang Diproses' || p.status === 'Menunggu Konfirmasi'
  ).length;

  return (
    <div className="space-y-6">
      {/* 1. COMMAND CENTER HEADER BAR */}
      <div className="p-4 sm:p-6 lg:p-7 rounded-3xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] via-[#2f6095] to-[#1E3A8A] text-white shadow-xl relative z-30">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-white border border-white/20 text-xs font-bold tracking-wide shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                COMMAND CENTER LIVE
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white text-xs font-mono font-bold border border-white/10">
                {currentTime || 'LIVE WIB'}
              </span>
              <span className="text-xs text-[#DBEAFE]">
                • Wilayah RW {laporanConfig.nomorRW} {laporanConfig.kelurahan}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Pusat Kendali & Analitik Operasional Lingkungan
            </h1>
            <p className="text-xs sm:text-sm text-slate-100 max-w-2xl leading-relaxed">
              Pemantauan terpadu status sanitasi, radar risiko jentik DBD 17 RT, kependudukan Dasawisma PKK, kesiagaan portal Linmas 24 jam, serta pergerakan armada kebersihan.
            </p>
          </div>

          {/* Quick Actions & RT Focus Switcher */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            {/* RT Focus Selector */}
            <ModernSelectDropdown
              value={selectedRT}
              onChange={setSelectedRT}
              fullWidth={false}
              className="w-full sm:w-56"
              icon={<MapPin className="w-4 h-4 text-[#DBEAFE]" />}
              buttonClassName="!bg-white/15 hover:!bg-white/25 !border-white/25 !text-white !rounded-full !py-2 !px-3.5 !text-xs !font-bold backdrop-blur-xs shadow-2xs"
              ariaLabel="Fokus wilayah RT"
              options={[
                { value: 'Semua', label: 'Pantau Seluruh RW (17 RT)' },
                ...allRTs.map((rt) => ({ value: rt, label: `Fokus: ${rt}` })),
              ]}
            />

            {/* Broadcast Button */}
            <button
              onClick={(e) => {
                spawnBubbleRipple(e);
                setIsBroadcastModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-full bg-white hover:bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200 text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer bubble-interactive-btn"
            >
              <Zap className="w-4 h-4 fill-[#1D4ED8] text-[#1D4ED8]" />
              <span>Broadcast Komando WA</span>
            </button>
          </div>
        </div>
      </div>

      {/* OPERASIONAL LAYANAN RW QUICK SUMMARY STRIP (PENGURUS RW) */}
      <div className="grid grid-cols-1 min-[340px]:grid-cols-2 lg:grid-cols-6 gap-3">
        <div
          onClick={() => onNavigateTab('warga')}
          className="bubble-card p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 cursor-pointer"
        >
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Warga Terdata</p>
          <p className="text-xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-0.5">{wargaList.length}</p>
        </div>
        <div
          onClick={() => onNavigateTab('keluarga')}
          className="bubble-card p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 cursor-pointer"
        >
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Total KK</p>
          <p className="text-xl font-black text-slate-900 dark:text-slate-100 mt-0.5">{keluargaList.length}</p>
        </div>
        <div
          onClick={() => onNavigateTab('data-rw')}
          className="bubble-card p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 cursor-pointer"
        >
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Unit RT</p>
          <p className="text-xl font-black text-slate-900 dark:text-slate-100 mt-0.5">{rtUnitsList.length}</p>
        </div>
        <div
          onClick={() => onNavigateTab('verifikasi-surat')}
          className="bubble-card p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 cursor-pointer"
        >
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Surat Pending</p>
          <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-0.5">{suratMenungguVerif}</p>
        </div>
        <div
          onClick={() => onNavigateTab('pengaduan')}
          className="bubble-card p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 cursor-pointer"
        >
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Pengaduan Baru</p>
          <p className="text-xl font-black text-rose-600 dark:text-rose-400 mt-0.5">{aduanBelumDitangani}</p>
        </div>
        <div
          onClick={() => onNavigateTab('pembayaran')}
          className="bubble-card p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 cursor-pointer"
        >
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Iuran Pending</p>
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{iuranPerluKonfirmasi}</p>
        </div>
      </div>

      {/* 2. REAL-TIME MULTI-DIMENSIONAL OPERATIONAL TILES WITH BUBBLE ACCENTS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Metric 1: Radar Jentik & ABJ */}
        <div
          onClick={(e) => {
            spawnBubbleRipple(e);
            onNavigateTab('jumantik');
          }}
          className="bubble-card p-4 sm:p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer group relative overflow-hidden"
        >
          {/* Decorative Corner Bubble */}
          <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-gradient-to-br from-[#3B82F6]/20 to-transparent blur-[2px] pointer-events-none group-hover:scale-125 transition-transform duration-300" />

          <div className="flex items-center justify-between mb-2 relative z-10">
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full shadow-2xs ${
              isAbjSafe
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 animate-pulse'
            }`}>
              {isAbjSafe ? 'ABJ Memenuhi Target' : 'Peringatan Jentik!'}
            </span>
            <div className="w-9 h-9 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-2xs">
              <Bug className="w-5 h-5" />
            </div>
          </div>

          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 relative z-10">Angka Bebas Jentik (ABJ)</p>
          <div className="flex items-baseline gap-2 mt-1 relative z-10">
            <span className={`text-3xl font-black tracking-tight animate-in zoom-in-95 duration-300 ${
              isAbjSafe ? 'text-[#1D4ED8] dark:text-cyan-400' : 'text-rose-600'
            }`}>
              {abjTotal}%
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Batas: ≥95%</span>
          </div>

          {/* Progress Gauge */}
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 mt-3 overflow-hidden relative z-10">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                isAbjSafe ? 'bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#3B82F6]' : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, abjTotal)}%` }}
            />
          </div>

          <div className="flex items-center justify-between mt-3 text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 relative z-10">
            <span>{totalDiperiksa} Rumah sampel</span>
            <span className={rumahPositif > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600 dark:text-emerald-400 font-bold'}>
              {rumahPositif > 0 ? `${rumahPositif} Positif Jentik` : '0 Jentik'}
            </span>
          </div>
        </div>

        {/* Metric 2: Demografi & Perlindungan Warga */}
        <div
          onClick={(e) => {
            spawnBubbleRipple(e);
            onNavigateTab('dasawisma');
          }}
          className="bubble-card p-4 sm:p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer group relative overflow-hidden"
        >
          {/* Decorative Corner Bubble */}
          <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-gradient-to-br from-[#BFD8C0]/30 to-transparent blur-[2px] pointer-events-none group-hover:scale-125 transition-transform duration-300" />

          <div className="flex items-center justify-between mb-2 relative z-10">
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs">
              Keluarga Sejahtera
            </span>
            <div className="w-9 h-9 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-2xs">
              <HeartHandshake className="w-5 h-5" />
            </div>
          </div>

          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 relative z-10">Kependudukan Warga</p>
          <div className="flex items-baseline gap-2 mt-1 relative z-10">
            <span className="text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight animate-in zoom-in-95 duration-300">
              {totalJiwa.toLocaleString('id-ID')}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">Jiwa ({totalKK} KK)</span>
          </div>

          {/* Demographics Bar Breakdown */}
          <div className="grid grid-cols-3 gap-1.5 mt-3 text-center relative z-10">
            <div className="p-1.5 rounded-xl bg-[#EFF6FF]/80 dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Balita</span>
              <strong className="text-xs text-[#1D4ED8] dark:text-cyan-400 font-black">{totalBalita}</strong>
            </div>
            <div className="p-1.5 rounded-xl bg-[#EFF6FF]/80 dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Lansia</span>
              <strong className="text-xs text-[#1D4ED8] dark:text-cyan-400 font-black">{totalLansia}</strong>
            </div>
            <div className="p-1.5 rounded-xl bg-[#EFF6FF]/80 dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Bumil</span>
              <strong className="text-xs text-[#1D4ED8] dark:text-cyan-400 font-black">{totalIbuHamil}</strong>
            </div>
          </div>

          <div className="flex items-center justify-between mt-3 text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 relative z-10">
            <span>Stunting Monitor:</span>
            <span className={totalStuntingRisk > 0 ? 'text-amber-600 font-bold' : 'text-emerald-600 dark:text-emerald-400 font-bold'}>
              {totalStuntingRisk > 0 ? `${totalStuntingRisk} Dalam PMT` : 'Zero Stunting Alert'}
            </span>
          </div>
        </div>

        {/* Metric 3: Kesiagaan Siskamling Linmas */}
        <div
          onClick={(e) => {
            spawnBubbleRipple(e);
            onNavigateTab('keamanan');
          }}
          className="bubble-card p-4 sm:p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer group relative overflow-hidden"
        >
          {/* Decorative Corner Bubble */}
          <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-gradient-to-br from-[#1D4ED8]/15 to-transparent blur-[2px] pointer-events-none group-hover:scale-125 transition-transform duration-300" />

          <div className="flex items-center justify-between mb-2 relative z-10">
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs">
              Siskamling 24 Jam
            </span>
            <div className="w-9 h-9 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-2xs">
              <Shield className="w-5 h-5" />
            </div>
          </div>

          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 relative z-10">Kesiagaan Kamtibmas</p>
          <div className="flex items-baseline gap-2 mt-1 relative z-10">
            <span className="text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight animate-in zoom-in-95 duration-300">
              {tingkatKesiagaan}%
            </span>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">Kondusif</span>
          </div>

          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 mt-3 overflow-hidden relative z-10">
            <div
              className="h-full bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#3B82F6] rounded-full transition-all duration-700"
              style={{ width: `${tingkatKesiagaan}%` }}
            />
          </div>

          <div className="flex items-center justify-between mt-3 text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 relative z-10">
            <span>Portal Utama: Ditutup 23:00</span>
            <span className="text-[#1D4ED8] dark:text-cyan-400 font-bold">{securityActive} Pos Terjaga</span>
          </div>
        </div>

        {/* Metric 4: Sanitasi TPS & Aset Inventaris */}
        <div
          onClick={(e) => {
            spawnBubbleRipple(e);
            onNavigateTab('kebersihan');
          }}
          className="bubble-card p-4 sm:p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-[#DBEAFE] dark:border-slate-800 shadow-xs hover:shadow-lg transition-all cursor-pointer group relative overflow-hidden"
        >
          {/* Decorative Corner Bubble */}
          <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-gradient-to-br from-[#3B82F6]/20 to-transparent blur-[2px] pointer-events-none group-hover:scale-125 transition-transform duration-300" />

          <div className="flex items-center justify-between mb-2 relative z-10">
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs">
              Armada Kebersihan
            </span>
            <div className="w-9 h-9 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-2xs">
              <Trash2 className="w-5 h-5" />
            </div>
          </div>

          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 relative z-10">Volume Sampah Terangkut</p>
          <div className="flex items-baseline gap-2 mt-1 relative z-10">
            <span className="text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight animate-in zoom-in-95 duration-300">
              {totalSampah.toLocaleString('id-ID')}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">kg</span>
          </div>

          {/* Quick Sub-Metrics */}
          <div className="grid grid-cols-2 gap-2 mt-3 text-center relative z-10">
            <div className="p-1 rounded-xl bg-[#EFF6FF]/80 dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Kapasitas TPS</span>
              <strong className="text-xs text-[#1D4ED8] dark:text-cyan-400 font-bold">Terkontrol</strong>
            </div>
            <div className="p-1 rounded-xl bg-[#EFF6FF]/80 dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Aset Tersedia</span>
              <strong className="text-xs text-[#1D4ED8] dark:text-cyan-400 font-bold">{totalAsetTersedia} unit</strong>
            </div>
          </div>

          <div className="flex items-center justify-between mt-3 text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 relative z-10">
            <span>Rute Pengangkutan:</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">Sesuai Jadwal</span>
          </div>
        </div>
      </div>

      {/* ANTREAN LAYANAN PRIORITAS & GRAFIK IURAN PENGURUS RW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
              Antrean Verifikasi Surat
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('verifikasi-surat')}
              className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
            >
              Proses ({suratMenungguVerif})
            </button>
          </div>
          <div className="space-y-2">
            {pengajuanSuratList
              .filter((s) => s.status === 'Menunggu Verifikasi' || s.status === 'Diproses')
              .slice(0, 3)
              .map((s) => (
                <div
                  key={s.id}
                  onClick={() => onNavigateTab('verifikasi-surat')}
                  className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 hover:border-[#3B82F6] dark:hover:border-sky-500 cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{s.namaPemohon} ({s.rt})</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{s.jenisSurat}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0">
                    {s.status}
                  </span>
                </div>
              ))}
            {suratMenungguVerif === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">Tidak ada antrean surat menunggu verifikasi.</p>
            )}
          </div>
        </div>

        <div className="bubble-glass p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <MessageSquareWarning className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              Pengaduan Masuk Prioritas
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('pengaduan')}
              className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
            >
              Tindak Lanjut ({aduanBelumDitangani})
            </button>
          </div>
          <div className="space-y-2">
            {pengaduanList
              .filter((p) => p.status === 'Baru' || p.status === 'Ditindaklanjuti')
              .slice(0, 3)
              .map((p) => (
                <div
                  key={p.id}
                  onClick={() => onNavigateTab('pengaduan')}
                  className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 hover:border-[#3B82F6] dark:hover:border-sky-500 cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{p.judul}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{p.namaPelapor} • {p.rt}</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    p.status === 'Baru' ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300' : 'bg-blue-50 dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300'
                  }`}>
                    {p.status}
                  </span>
                </div>
              ))}
            {pengaduanList.filter((p) => p.status === 'Baru' || p.status === 'Ditindaklanjuti').length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">Seluruh pengaduan warga telah ditangani.</p>
            )}
          </div>
        </div>

        <DonutChartCard
          title="Status Pembayaran Iuran RW"
          subtitle="Rekap tagihan aktif & lunas"
          centerLabel="Tagihan"
          segments={[
            {
              label: 'Lunas',
              value: pembayaranIuranList.filter((b) => b.status === 'Lunas').length,
              color: '#10B981',
            },
            {
              label: 'Menunggu Bayar',
              value: pembayaranIuranList.filter(
                (b) => b.status === 'Menunggu Pembayaran' || b.status === 'Sedang Diproses' || b.status === 'Menunggu Konfirmasi'
              ).length,
              color: '#F59E0B',
            },
            {
              label: 'Belum Dibayar',
              value: pembayaranIuranList.filter(
                (b) => b.status === 'Belum Dibayar' || b.status === 'Belum Lunas'
              ).length,
              color: '#1D4ED8',
            },
          ]}
        />
      </div>

      {/* 3. VISUAL RADAR GRID MAP (PETA STATUS KESEHATAN & OPERASIONAL 17 RT) */}
      <div className="p-4 sm:p-6 lg:p-7 rounded-3xl bg-[#EFF6FF] dark:bg-slate-900/90 border border-[#DBEAFE] dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-white dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 shadow-2xs">
                <MapPin className="w-4 h-4" />
              </span>
              <h2 className="text-base sm:text-lg font-black text-[#1D4ED8] dark:text-white">
                Peta Radar Status Wilayah Operasional (RT 01 s/d RT 17)
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Klik pada salah satu blok RT untuk membuka kartu inspeksi cepat dan tindakan langsung
            </p>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-3 text-xs flex-wrap">
            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold">
              <span className="w-3 h-3 rounded-md bg-emerald-500" />
              Aman (ABJ ≥ 95%)
            </span>
            <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-bold">
              <span className="w-3 h-3 rounded-md bg-amber-500" />
              Perhatian (1 Jentik/Stunting)
            </span>
            <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-bold">
              <span className="w-3 h-3 rounded-md bg-rose-600" />
              Waspada DBD (&gt;1 Jentik)
            </span>
          </div>
        </div>

        {/* 17 RT Radar Matrix Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3 pt-2">
          {displayedRadar.map((radar) => {
            const isSelected = inspectedRT?.rt === radar.rt;
            const bgClass =
              radar.status === 'danger'
                ? 'bg-white dark:bg-slate-800 border-rose-300 dark:border-rose-800 hover:border-rose-500'
                : radar.status === 'warning'
                ? 'bg-white dark:bg-slate-800 border-amber-300 dark:border-amber-800 hover:border-amber-500'
                : 'bg-white dark:bg-slate-800 border-[#DBEAFE] dark:border-slate-700 hover:border-[#3B82F6]';

            const badgeColor =
              radar.status === 'danger'
                ? 'bg-rose-600 text-white'
                : radar.status === 'warning'
                ? 'bg-amber-500 text-white'
                : 'bg-emerald-600 text-white';

            return (
              <div
                key={radar.rt}
                onClick={() => setInspectedRTName(radar.rt)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative group flex flex-col justify-between ${bgClass} ${
                  isSelected ? 'ring-2 ring-[#1D4ED8] shadow-md scale-102' : 'shadow-2xs hover:shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-black text-[#1D4ED8] dark:text-white">{radar.rt}</span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${badgeColor}`}>
                      {radar.status === 'danger' ? 'SIAGA' : radar.status === 'warning' ? 'WASPADA' : 'AMAN'}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">ABJ:</span>
                      <strong className={radar.abj >= 95 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                        {radar.abj}%
                      </strong>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">Penduduk:</span>
                      <span className="text-[#1D4ED8] dark:text-blue-300 font-semibold">{radar.totalJiwa} Jiwa</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-[#EFF6FF] dark:border-slate-700 flex items-center justify-between gap-1 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 truncate min-w-0 flex-1">{radar.alertReason}</span>
                  <span className="text-[#1D4ED8] dark:text-blue-400 font-bold group-hover:translate-x-0.5 transition-transform shrink-0">→</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. VISUAL CHART & MONITORING ANALYTICS ROW (NON-STANDARD SVG CHARTS) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive ABJ Bar Radar Chart for all 17 RTs (2 Cols) */}
        <div className="lg:col-span-2 p-4 sm:p-6 lg:p-7 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-base text-[#1D4ED8] dark:text-white">
                Visualisasi Angka Bebas Jentik (ABJ) Lintas Wilayah RT
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Garis merah putus-putus merupakan ambang batas standar Kemenkes RI (95%)
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="text-slate-600 dark:text-slate-400">Capaian RW 08:</span>
              <span className={`px-2.5 py-0.5 rounded-full font-bold ${isAbjSafe ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'}`}>
                {abjTotal}%
              </span>
            </div>
          </div>

          {/* SVG Multi-Bar with Threshold Marker */}
          <div className="pt-2">
            <div className="overflow-x-auto pb-2">
              <div className="h-60 min-w-[480px] sm:min-w-0 w-full relative flex items-end justify-between gap-1 sm:gap-2 px-1 pt-6 pb-2 border-b border-[#DBEAFE] dark:border-slate-700">
              {/* Threshold 95% line */}
              <div
                className="absolute left-0 right-0 border-t-2 border-dashed border-rose-400/80 z-10 pointer-events-none flex items-center justify-end pr-1"
                style={{ bottom: '95%' }}
              >
                <span className="bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 text-[9px] font-bold px-1.5 py-0.5 rounded shadow-2xs">
                  Target 95%
                </span>
              </div>

              {/* 50% line */}
              <div
                className="absolute left-0 right-0 border-t border-[#DBEAFE] dark:border-slate-700 z-0 pointer-events-none"
                style={{ bottom: '50%' }}
              />

              {/* Bar items */}
              {rtRadarData.map((d) => {
                const isSafe = d.abj >= 95;
                return (
                  <div key={d.rt} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                    {/* Hover Floating Tooltip */}
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-12 bg-[#1D4ED8] text-white text-[10px] p-2 rounded-xl pointer-events-none z-30 shadow-xl whitespace-nowrap text-center">
                      <p className="font-bold">{d.rt}</p>
                      <p>ABJ: {d.abj}% • {d.totalRumah} rumah</p>
                      <p className={d.positifJentik > 0 ? 'text-amber-300 font-bold' : 'text-emerald-200'}>
                        {d.positifJentik > 0 ? `${d.positifJentik} Positif` : 'Bebas Jentik'}
                      </p>
                    </div>

                    <span className="text-[9px] font-bold text-[#1D4ED8] dark:text-sky-400 mb-1 hidden sm:block">
                      {d.abj}%
                    </span>
                    <div
                      className={`w-full max-w-[24px] rounded-t-lg transition-all duration-300 ${
                        isSafe
                          ? 'bg-[#1D4ED8] dark:bg-sky-500 hover:bg-[#1E3A8A] dark:hover:bg-sky-400 shadow-2xs'
                          : 'bg-rose-500 hover:bg-rose-600 shadow-2xs'
                      }`}
                      style={{ height: `${Math.max(8, d.abj)}%` }}
                    />
                    <span className="text-[9px] font-bold text-slate-600 dark:text-slate-300 mt-2 rotate-45 sm:rotate-0 origin-left">
                      {d.rt.replace('RT ', '')}
                    </span>
                  </div>
                );
              })}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600 dark:text-slate-400 px-1 pt-3">
              <span>Indikator Biru = Aman • Indikator Merah = Siaga Nyamuk DBD</span>
              <span>Periode: {laporanConfig.periodeBulan}</span>
            </div>
          </div>
        </div>

        {/* Operational Quick Controls & Demography Card */}
        <div className="p-4 sm:p-6 lg:p-7 rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-xs space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-extrabold text-base text-[#1D4ED8] dark:text-white">
                Pilar Pelayanan Lingkungan
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 border border-[#DBEAFE] dark:border-slate-700">
                6 Modul Aktif
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              Status kesiagaan unit pengurus dan posko pelayanan warga RW 08
            </p>

            <div className="space-y-3">
              {/* Seksi Jumantik */}
              <div
                onClick={() => onNavigateTab('jumantik')}
                className="p-3 rounded-2xl bg-[#EFF6FF]/70 dark:bg-slate-800/80 hover:bg-[#DBEAFE]/70 dark:hover:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 transition-colors flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-center">
                    <Bug className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1D4ED8] dark:text-slate-100">Kader Jumantik</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400">{totalDiperiksa} Rumah diperiksa</p>
                  </div>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isAbjSafe ? 'bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-300 border-[#DBEAFE] dark:border-slate-700' : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'}`}>
                  {abjTotal}% ABJ
                </span>
              </div>

              {/* Seksi Kamtibmas */}
              <div
                onClick={() => onNavigateTab('keamanan')}
                className="p-3 rounded-2xl bg-[#EFF6FF]/70 dark:bg-slate-800/80 hover:bg-[#DBEAFE]/70 dark:hover:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 transition-colors flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-center">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1D4ED8] dark:text-slate-100">Linmas Siskamling</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400">{securityActive} Personel jaga aktif</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-300 border border-[#DBEAFE] dark:border-slate-700">
                  {tingkatKesiagaan}% Siaga
                </span>
              </div>

              {/* Seksi Kebersihan */}
              <div
                onClick={() => onNavigateTab('kebersihan')}
                className="p-3 rounded-2xl bg-[#EFF6FF]/70 dark:bg-slate-800/80 hover:bg-[#DBEAFE]/70 dark:hover:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 transition-colors flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-center">
                    <Trash2 className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1D4ED8] dark:text-slate-100">TPS & Armada</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400">{kebersihanList.length} Armada operasional</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-300 border border-[#DBEAFE] dark:border-slate-700">
                  {totalSampah} kg
                </span>
              </div>

              {/* Seksi Aset */}
              <div
                onClick={() => onNavigateTab('aset')}
                className="p-3 rounded-2xl bg-[#EFF6FF]/70 dark:bg-slate-800/80 hover:bg-[#DBEAFE]/70 dark:hover:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 transition-colors flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-400 border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-center">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1D4ED8] dark:text-slate-100">Aset & Sarpras</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400">{totalAsetTersedia} unit siap pinjam</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-300 border border-[#DBEAFE] dark:border-slate-700">
                  {asetDipinjam} Dipinjam
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between">
            <button
              onClick={() => onNavigateTab('laporan')}
              className="text-xs font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Cetak Rekap Bulanan PDF →
            </button>
            <button
              onClick={onOpenWhatsApp}
              className="p-2 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title="Kirim pesan koordinasi WhatsApp"
            >
              <MessageCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 5. LIVE ACTIVITY FEED & LOG CATATAN (NON-TABEL STREAM) */}
      <div className="p-4 sm:p-6 lg:p-7 rounded-3xl bg-[#EFF6FF] dark:bg-slate-900/90 border border-[#DBEAFE] dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-white dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400 shadow-2xs">
              <Activity className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-extrabold text-base text-[#1D4ED8] dark:text-white">
                Log Catatan & Aktivitas Terkini Wilayah RW 08
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Aliran pembaruan real-time dari seluruh kader dan petugas lapangan
              </p>
            </div>
          </div>

          {/* Category Filter Pills with Bubble interactive styling */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(['semua', 'kesehatan', 'keamanan', 'kebersihan', 'aset'] as const).map((cat) => (
              <button
                key={cat}
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  setActiveTabCategory(cat);
                }}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold capitalize transition-all cursor-pointer bubble-interactive-btn ${
                  activeTabCategory === cat
                    ? 'sim-btn-primary bg-[#1D4ED8] text-white shadow-sm shadow-[#1D4ED8]/25'
                    : 'bg-white/90 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 border border-[#DBEAFE] dark:border-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Activity Stream Cards with Bubble-Card Hover */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          {paginatedLogs.map((log) => (
            <div
              key={log.id}
              className="bubble-card p-4 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border border-[#DBEAFE] dark:border-slate-800 hover:shadow-md transition-all flex flex-col justify-between space-y-2 group"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs ${log.badgeColor}`}>
                    {log.badge}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {log.time}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug group-hover:text-[#1D4ED8] dark:group-hover:text-cyan-400 transition-colors">
                  {log.title}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{log.desc}</p>
              </div>

              <div className="pt-2 border-t border-[#DBEAFE] dark:border-slate-800 flex items-center justify-between text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">Verifikasi: Terdata</span>
                <button
                  onClick={() => {
                    const text = `Halo, menanggapi aktivitas: ${log.title}. Mohon koordinasikan lebih lanjut.`;
                    broadcastWhatsApp(text);
                  }}
                  className="text-[#1D4ED8] dark:text-sky-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <MessageCircle className="w-3 h-3" />
                  Koordinasi
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Pagination (Max 3 per halaman) */}
        <Pagination
          currentPage={safeLogPage}
          totalPages={totalLogPages}
          totalItems={filteredLogs.length}
          pageSize={PAGE_SIZE_LOGS}
          onPageChange={setCurrentLogPage}
          itemLabel="log aktivitas"
        />
      </div>

      {/* INSPECTION POPOVER DRAWER / MODAL FOR SPECIFIC RT CLICKED */}
      {inspectedRT && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="w-full max-w-lg my-auto rounded-3xl bg-white dark:bg-slate-900 shadow-2xl border border-[#DBEAFE] dark:border-slate-800 overflow-hidden">
            <div className={`p-5 text-white flex items-center justify-between ${
              inspectedRT.status === 'danger'
                ? 'bg-[#1D4ED8]'
                : inspectedRT.status === 'warning'
                ? 'bg-[#2563EB]'
                : 'bg-[#1D4ED8]'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 text-white flex items-center justify-center font-black text-lg">
                  {inspectedRT.rt.replace('RT ', '')}
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-white">Inspeksi Cepat {inspectedRT.rt}</h3>
                  <p className="text-xs text-white/90">Status Wilayah: {inspectedRT.alertReason}</p>
                </div>
              </div>
              <button
                onClick={() => setInspectedRTName(null)}
                className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {/* Key Indicators of this RT */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-[#EFF6FF]/80 dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block font-semibold">Capaian ABJ</span>
                  <strong className={`text-xl font-black ${inspectedRT.abj >= 95 ? 'text-[#1D4ED8] dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {inspectedRT.abj}%
                  </strong>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block mt-0.5">
                    {inspectedRT.totalRumah} rumah ({inspectedRT.positifJentik} jentik)
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-[#EFF6FF]/80 dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block font-semibold">Kependudukan Warga</span>
                  <strong className="text-xl font-black text-[#1D4ED8] dark:text-sky-400">
                    {inspectedRT.totalJiwa} Jiwa
                  </strong>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 block mt-0.5">
                    {inspectedRT.totalKK} Kepala Keluarga
                  </span>
                </div>
              </div>

              {/* Demography breakdown */}
              <div className="p-3.5 rounded-2xl bg-[#EFF6FF]/80 dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-bold text-[#1D4ED8] dark:text-sky-300">
                  <span>Data Gizi & Kelompok Rentan:</span>
                  <span>{inspectedRT.totalBalita} Balita • {inspectedRT.totalLansia} Lansia</span>
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-300">
                  {inspectedRT.totalStuntingRisk > 0
                    ? `⚠️ ${inspectedRT.totalStuntingRisk} balita terpantau perlu pemantauan PMT intensif posyandu.`
                    : '✅ Seluruh balita terpantau dalam status gizi baik.'}
                </p>
              </div>

              {/* Cadres & Officers in this RT */}
              <div>
                <p className="text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1.5">Pengurus / Kader Bertugas:</p>
                <div className="space-y-1">
                  {inspectedRT.petugasKader.map((pk, idx) => (
                    <div key={idx} className="p-2 rounded-xl bg-[#EFF6FF]/80 dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                      <span>{pk}</span>
                      <span className="text-[10px] text-[#1D4ED8] dark:text-sky-400 font-bold">Siaga</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInspectedRTName(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const text = `Halo Ketua/Kader ${inspectedRT.rt}, berikut ringkasan status pantau wilayah: ABJ ${inspectedRT.abj}%, Penduduk ${inspectedRT.totalJiwa} Jiwa. Status: ${inspectedRT.alertReason}. Mohon koordinasikan warga.`;
                    broadcastWhatsApp(text);
                    setInspectedRTName(null);
                  }}
                  className="sim-btn-primary px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E3A8A] rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  Hubungi Ketua {inspectedRT.rt}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QUICK COMMAND BROADCAST MODAL */}
      {isBroadcastModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="w-full max-w-md my-auto rounded-3xl bg-white dark:bg-slate-900 shadow-2xl border border-[#DBEAFE] dark:border-slate-800 overflow-hidden">
            <div className="p-5 bg-[#1D4ED8] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-300" />
                <h3 className="font-extrabold text-base text-white">Broadcast Siaga Komando RW</h3>
              </div>
              <button
                onClick={() => setIsBroadcastModalOpen(false)}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-2">Pilih Topik Peringatan:</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBroadcastType('dbd')}
                    className={`p-2.5 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer ${
                      broadcastType === 'dbd'
                        ? 'border-[#1D4ED8] dark:border-sky-400 bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300'
                        : 'border-[#DBEAFE] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    🚨 Waspada DBD / PSN
                  </button>
                  <button
                    type="button"
                    onClick={() => setBroadcastType('ronda')}
                    className={`p-2.5 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer ${
                      broadcastType === 'ronda'
                        ? 'border-[#1D4ED8] dark:border-sky-400 bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300'
                        : 'border-[#DBEAFE] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    🛡️ Siskamling Malam
                  </button>
                  <button
                    type="button"
                    onClick={() => setBroadcastType('sampah')}
                    className={`p-2.5 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer ${
                      broadcastType === 'sampah'
                        ? 'border-[#1D4ED8] dark:border-sky-400 bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300'
                        : 'border-[#DBEAFE] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    🚛 Kerja Bakti / TPS
                  </button>
                  <button
                    type="button"
                    onClick={() => setBroadcastType('umum')}
                    className={`p-2.5 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer ${
                      broadcastType === 'umum'
                        ? 'border-[#1D4ED8] dark:border-sky-400 bg-[#EFF6FF] dark:bg-sky-950/60 text-[#1D4ED8] dark:text-sky-300'
                        : 'border-[#DBEAFE] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    📢 Pesan Kustom
                  </button>
                </div>
              </div>

              {broadcastType === 'umum' && (
                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Teks Pesan Siaga:</label>
                  <textarea
                    rows={3}
                    value={customBroadcastMsg}
                    onChange={(e) => setCustomBroadcastMsg(e.target.value)}
                    placeholder="Tulis instruksi komando pengurus..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                  />
                </div>
              )}

              <div className="p-3 rounded-xl bg-[#EFF6FF] dark:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                Pesan akan diformat otomatis dan dikirimkan ke grup koordinasi WhatsApp pengurus & warga RW {laporanConfig.nomorRW}.
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsBroadcastModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSendBroadcast}
                  className="sim-btn-primary px-5 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E3A8A] rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Kirim Sekarang
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
