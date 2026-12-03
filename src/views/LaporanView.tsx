import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  FileText,
  FileSpreadsheet,
  MessageCircle,
  Download,
  Shield,
  CheckCircle,
  AlertTriangle,
  Building,
  Settings2,
  X,
  RotateCcw,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Loader2,
  ExternalLink,
  Eye,
  Calendar,
  Search,
  Filter,
  SlidersHorizontal,
  Layers,
  Clock,
} from 'lucide-react';
import { useRW, INITIAL_LAPORAN_CONFIG } from '../context/RWContext';
import { exportToExcel } from '../utils/exportUtils';
import { downloadElementAsPDF, triggerBrowserPrint } from '../utils/pdfGenerator';
import { generateExcelTablePDF } from '../utils/excelTablePdfGenerator';
import { LaporanConfig } from '../types';
import { SearchEmptyState } from '../components/SearchEmptyState';
import { ModernSearchInput, ModernSelectDropdown } from '../components/FilterControls';
import { BarChartCard, DonutChartCard } from '../components/LiveCharts';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

interface LaporanViewProps {
  initialMode?: 'laporan' | 'statistik';
}

export const LaporanView: React.FC<LaporanViewProps> = ({ initialMode = 'laporan' }) => {
  const {
    pengurusList,
    jumantikList,
    dasawismaList,
    keamananList,
    kebersihanList,
    asetList,
    peminjamanList,
    evaluasiList,
    wargaList,
    keluargaList,
    pengajuanSuratList,
    pembayaranIuranList,
    laporanConfig,
    updateLaporanConfig,
    broadcastWhatsApp,
  } = useRW();

  const reportPrintRef = useRef<HTMLDivElement>(null);

  // Settings State: inline collapsible editor and modal
  const [showInlineForm, setShowInlineForm] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [tempConfig, setTempConfig] = useState<LaporanConfig>(laporanConfig);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isConfigModalOpen) {
      setTempConfig(laporanConfig);
    }
  }, [laporanConfig, isConfigModalOpen]);

  // PDF Generation State
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [pdfProgressText, setPdfProgressText] = useState('');
  const [pdfOrientation, setPdfOrientation] = useState<'landscape' | 'portrait'>('landscape');

  // Table Detail View Mode: 'ringkas' or 'lengkap'
  const [reportDetailMode, setReportDetailMode] = useState<'ringkas' | 'lengkap'>('lengkap');

  // Filter & Search Staged State (inputs before applying)
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [filterSearch, setFilterSearch] = useState('');
  const [filterSector, setFilterSector] = useState<'all' | 'dasawisma' | 'jumantik' | 'keamanan' | 'kebersihan' | 'aset' | 'pengurus' | 'evaluasi'>('all');

  // Active Applied Filters
  const [appliedFilters, setAppliedFilters] = useState({
    startDate: '',
    endDate: '',
    month: 'all',
    year: 'all',
    search: '',
    sector: 'all' as 'all' | 'dasawisma' | 'jumantik' | 'keamanan' | 'kebersihan' | 'aset' | 'pengurus' | 'evaluasi',
  });

  // Table Pagination States (5 items per page)
  const PAGE_SIZE = 5;
  const [pageDasawisma, setPageDasawisma] = useState(1);
  const [pageJumantik, setPageJumantik] = useState(1);
  const [pageKeamanan, setPageKeamanan] = useState(1);
  const [pageKebersihan, setPageKebersihan] = useState(1);
  const [pageAset, setPageAset] = useState(1);

  // Helper date and month matcher
  const checkDateAndMonth = (dateStr?: string, periodStr?: string) => {
    if (appliedFilters.startDate && dateStr) {
      if (dateStr < appliedFilters.startDate) return false;
    }
    if (appliedFilters.endDate && dateStr) {
      if (dateStr > appliedFilters.endDate) return false;
    }

    if (appliedFilters.month !== 'all') {
      const mNum = parseInt(appliedFilters.month, 10);
      const monthNames = [
        'januari', 'februari', 'maret', 'april', 'mei', 'juni',
        'juli', 'agustus', 'september', 'oktober', 'november', 'desember'
      ];
      const targetMonthName = monthNames[mNum - 1];
      let matched = false;
      if (dateStr) {
        const parts = dateStr.split('-');
        if (parts.length >= 2 && parseInt(parts[1], 10) === mNum) {
          matched = true;
        }
      }
      if (!matched && periodStr) {
        if (periodStr.toLowerCase().includes(targetMonthName)) {
          matched = true;
        }
      }
      if (!matched) return false;
    }

    if (appliedFilters.year !== 'all') {
      let yMatched = false;
      if (dateStr && dateStr.startsWith(appliedFilters.year)) {
        yMatched = true;
      }
      if (!yMatched && periodStr && periodStr.includes(appliedFilters.year)) {
        yMatched = true;
      }
      if (!yMatched) return false;
    }

    return true;
  };

  const checkKeyword = (item: Record<string, any>) => {
    if (!appliedFilters.search) return true;
    const q = appliedFilters.search.toLowerCase();
    return Object.values(item).some((val) => {
      if (typeof val === 'string') return val.toLowerCase().includes(q);
      if (typeof val === 'number') return val.toString().includes(q);
      if (Array.isArray(val)) return val.some((v) => typeof v === 'string' && v.toLowerCase().includes(q));
      return false;
    });
  };

  // Filtered Datasets
  const filteredDasawisma = useMemo(() => {
    return dasawismaList.filter((d) => {
      if (appliedFilters.sector !== 'all' && appliedFilters.sector !== 'dasawisma') return false;
      if (!checkDateAndMonth(undefined, d.bulanLaporan)) return false;
      return checkKeyword(d);
    });
  }, [dasawismaList, appliedFilters]);

  const filteredJumantik = useMemo(() => {
    return jumantikList.filter((j) => {
      if (appliedFilters.sector !== 'all' && appliedFilters.sector !== 'jumantik') return false;
      if (!checkDateAndMonth(j.tanggal, undefined)) return false;
      return checkKeyword(j);
    });
  }, [jumantikList, appliedFilters]);

  const filteredKeamanan = useMemo(() => {
    return keamananList.filter((k) => {
      if (appliedFilters.sector !== 'all' && appliedFilters.sector !== 'keamanan') return false;
      if (!checkDateAndMonth(k.tanggal, undefined)) return false;
      return checkKeyword(k);
    });
  }, [keamananList, appliedFilters]);

  const filteredKebersihan = useMemo(() => {
    return kebersihanList.filter((k) => {
      if (appliedFilters.sector !== 'all' && appliedFilters.sector !== 'kebersihan') return false;
      if (!checkDateAndMonth(k.tanggal, undefined)) return false;
      return checkKeyword(k);
    });
  }, [kebersihanList, appliedFilters]);

  const filteredAset = useMemo(() => {
    return asetList.filter((a) => {
      if (appliedFilters.sector !== 'all' && appliedFilters.sector !== 'aset') return false;
      return checkKeyword(a);
    });
  }, [asetList, appliedFilters]);

  const filteredPeminjaman = useMemo(() => {
    return peminjamanList.filter((p) => {
      if (appliedFilters.sector !== 'all' && appliedFilters.sector !== 'aset') return false;
      if (!checkDateAndMonth(p.tanggalPinjam, undefined)) return false;
      return checkKeyword(p);
    });
  }, [peminjamanList, appliedFilters]);

  const filteredPengurus = useMemo(() => {
    return pengurusList.filter((p) => {
      if (appliedFilters.sector !== 'all' && appliedFilters.sector !== 'pengurus') return false;
      return checkKeyword(p);
    });
  }, [pengurusList, appliedFilters]);

  const filteredEvaluasi = useMemo(() => {
    return evaluasiList.filter((e) => {
      if (appliedFilters.sector !== 'all' && appliedFilters.sector !== 'evaluasi') return false;
      if (!checkDateAndMonth(undefined, e.periodeBulan)) return false;
      return checkKeyword(e);
    });
  }, [evaluasiList, appliedFilters]);

  // Aggregate item count
  const totalFilteredCount =
    filteredDasawisma.length +
    filteredJumantik.length +
    filteredKeamanan.length +
    filteredKebersihan.length +
    filteredAset.length +
    filteredPeminjaman.length +
    filteredPengurus.length +
    filteredEvaluasi.length;

  const totalRawCount =
    dasawismaList.length +
    jumantikList.length +
    keamananList.length +
    kebersihanList.length +
    asetList.length +
    peminjamanList.length +
    pengurusList.length +
    evaluasiList.length;

  const isFilterActive =
    appliedFilters.startDate !== '' ||
    appliedFilters.endDate !== '' ||
    appliedFilters.month !== 'all' ||
    appliedFilters.year !== 'all' ||
    appliedFilters.search !== '' ||
    appliedFilters.sector !== 'all';

  // Apply & Reset Handlers
  const handleApplyFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      startDate: filterStartDate,
      endDate: filterEndDate,
      month: filterMonth,
      year: filterYear,
      search: filterSearch.trim(),
      sector: filterSector,
    });
    setPageDasawisma(1);
    setPageJumantik(1);
    setPageKeamanan(1);
    setPageKebersihan(1);
    setPageAset(1);
    showNotice('Filter data laporan berhasil diterapkan.');
  };

  const handleResetFilters = () => {
    setFilterStartDate('');
    setFilterEndDate('');
    setFilterMonth('all');
    setFilterYear('all');
    setFilterSearch('');
    setFilterSector('all');
    setAppliedFilters({
      startDate: '',
      endDate: '',
      month: 'all',
      year: 'all',
      search: '',
      sector: 'all',
    });
    setPageDasawisma(1);
    setPageJumantik(1);
    setPageKeamanan(1);
    setPageKebersihan(1);
    setPageAset(1);
    showNotice('Filter data laporan berhasil dikembalikan ke seluruh data.');
  };

  // Recalculated KPI Metrics based on filtered data
  const totalKK = filteredDasawisma.reduce((acc, c) => acc + c.jumlahKK, 0);
  const totalJiwa = filteredDasawisma.reduce((acc, c) => acc + c.jumlahJiwa, 0);
  const totalBalita = filteredDasawisma.reduce((acc, c) => acc + c.jumlahBalita, 0);
  const totalLansia = filteredDasawisma.reduce((acc, c) => acc + c.jumlahLansia, 0);
  const totalIbuHamil = filteredDasawisma.reduce((acc, c) => acc + c.jumlahIbuHamil, 0);

  const totalDiperiksa = filteredJumantik.length;
  const rumahBebas = filteredJumantik.filter((j) => !j.temuanJentik).length;
  const abjTotal = totalDiperiksa > 0 ? Number(((rumahBebas / totalDiperiksa) * 100).toFixed(1)) : 100;

  const totalSampah = filteredKebersihan.reduce((acc, c) => acc + c.volumeSampahEst, 0);
  const totalAset = filteredAset.reduce((acc, c) => acc + c.jumlahTotal, 0);
  const totalTersedia = filteredAset.reduce((acc, c) => acc + c.jumlahTersedia, 0);

  // Template Variable Getters (Referensi Kop Surat RW 08)
  const isTemplateMode = laporanConfig.useTemplateVariables ?? true;

  // 1. BAGIAN LOGO & JUDUL UTAMA
  const rwId = laporanConfig.nomorRW || (isTemplateMode ? '[RW_ID]' : '08');
  const managementTitle = laporanConfig.managementTitle || (isTemplateMode ? '[MANAGEMENT_TITLE]' : 'PENGURUS RUKUN WARGA');

  // 2. BAGIAN LOKASI & KONTAK
  const locationText = laporanConfig.locationText || (isTemplateMode ? '[LOCATION_TEXT]' : `${laporanConfig.kelurahan.toUpperCase()} - ${laporanConfig.kecamatan.toUpperCase()}`);
  const city = laporanConfig.kota || (isTemplateMode ? '[CITY]' : 'Kota Depok');
  const addressDetail = laporanConfig.alamatSekretariat || (isTemplateMode ? '[ADDRESS_DETAIL]' : 'Balai Pertemuan RW 08 Jl. Anggrek Raya No. 01');
  const contactInfo = laporanConfig.kontakSekretariat || (isTemplateMode ? '[CONTACT_INFO]' : 'Telp/WA: 0812-3456-7801');

  // 3. BAGIAN JUDUL LAPORAN & PERIODE
  const mainReportTitle = laporanConfig.mainReportTitle || (isTemplateMode ? '[MAIN_REPORT_TITLE]' : 'LAPORAN REKAPITULASI DATA & KINERJA BULANAN');
  const reportNumberFull = laporanConfig.reportNumberFull || (isTemplateMode ? '[REPORT_NUMBER_FULL]' : (laporanConfig.nomorSurat?.startsWith('Nomor:') ? laporanConfig.nomorSurat : `Nomor: ${laporanConfig.nomorSurat}`));
  const periodFull = laporanConfig.periodFull || (isTemplateMode ? '[PERIOD_FULL]' : (laporanConfig.periodeBulan?.startsWith('Periode:') ? laporanConfig.periodeBulan : `Periode: ${laporanConfig.periodeBulan}`));

  // Direct Download PDF (Format Tabel Excel dengan AutoTable) - strictly uses filtered data
  const handleDownloadExcelTablePDF = async () => {
    setIsGeneratingPDF(true);
    setPdfProgressText('Menyusun PDF tabel berformat Excel...');

    try {
      const sanitizedRW = (rwId || '08').replace(/[^a-zA-Z0-9]/g, '') || '08';
      const sanitizedPeriode = (periodFull || 'September_2026').replace(/[^a-zA-Z0-9]/g, '_') || 'September_2026';
      const filename = `Laporan_Tabel_Excel_RW${sanitizedRW}_${sanitizedPeriode}.pdf`;

      await generateExcelTablePDF({
        laporanConfig,
        pengurusList: filteredPengurus,
        jumantikList: filteredJumantik,
        dasawismaList: filteredDasawisma,
        keamananList: filteredKeamanan,
        kebersihanList: filteredKebersihan,
        asetList: filteredAset,
        peminjamanList: filteredPeminjaman,
        evaluasiList: filteredEvaluasi,
        orientation: pdfOrientation,
        filename,
        onProgress: (step) => setPdfProgressText(step),
      });

      showNotice(`Berkas PDF Tabel Excel (${filename}) berhasil diunduh langsung!`);
    } catch (err) {
      console.error('Gagal membuat PDF tabel:', err);
      showNotice('Mengalihkan ke pembuatan PDF alternatif...');
      handleDownloadVisualPDF();
    } finally {
      setIsGeneratingPDF(false);
      setPdfProgressText('');
    }
  };

  // Download Visual DOM PDF Action
  const handleDownloadVisualPDF = async () => {
    if (!reportPrintRef.current) return;
    setIsGeneratingPDF(true);
    setPdfProgressText('Menyiapkan tata letak dokumen...');

    try {
      const sanitizedRW = (rwId || '08').replace(/[^a-zA-Z0-9]/g, '') || '08';
      const sanitizedPeriode = (periodFull || 'September_2026').replace(/[^a-zA-Z0-9]/g, '_') || 'September_2026';
      const filename = `Laporan_Visual_RW${sanitizedRW}_${sanitizedPeriode}.pdf`;

      await downloadElementAsPDF(reportPrintRef.current, {
        filename,
        marginMm: 8,
        onProgress: (step) => setPdfProgressText(step),
      });

      showNotice(`Berkas PDF (${filename}) berhasil diunduh ke perangkat Anda!`);
    } catch (err) {
      console.error('Gagal membuat PDF visual:', err);
      triggerBrowserPrint('laporan-print-area');
      showNotice('Mengalihkan ke dialog cetak / Simpan sebagai PDF browser...');
    } finally {
      setIsGeneratingPDF(false);
      setPdfProgressText('');
    }
  };

  // Export to Excel - strictly uses filtered data
  const handleExportExcel = () => {
    exportToExcel({
      pengurus: filteredPengurus,
      jumantik: filteredJumantik,
      dasawisma: filteredDasawisma,
      keamanan: filteredKeamanan,
      kebersihan: filteredKebersihan,
      aset: filteredAset,
      peminjaman: filteredPeminjaman,
      evaluasi: filteredEvaluasi,
    });
    showNotice(`Berkas Excel (.xlsx) berhasil diekspor (${totalFilteredCount} data tercakup).`);
  };

  const handleFieldChange = (field: keyof LaporanConfig, value: string) => {
    const updated = { ...laporanConfig, [field]: value };
    updateLaporanConfig(updated);
    setTempConfig(updated);
  };

  const handleOpenModal = () => {
    setTempConfig({ ...laporanConfig });
    setIsConfigModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    updateLaporanConfig(tempConfig);
    setIsConfigModalOpen(false);
    showNotice('Konfigurasi kop surat dan identitas RW berhasil diterapkan!');
  };

  const handleResetToDefault = () => {
    updateLaporanConfig(INITIAL_LAPORAN_CONFIG);
    setTempConfig(INITIAL_LAPORAN_CONFIG);
    showNotice('Format kop surat dan nama RW berhasil dikembalikan ke standar awal.');
  };

  const handleApplyTemplateVariables = () => {
    const updated: LaporanConfig = {
      ...laporanConfig,
      nomorRW: '[RW_ID]',
      managementTitle: '[MANAGEMENT_TITLE]',
      locationText: '[LOCATION_TEXT]',
      kota: '[CITY]',
      alamatSekretariat: '[ADDRESS_DETAIL]',
      kontakSekretariat: '[CONTACT_INFO]',
      mainReportTitle: '[MAIN_REPORT_TITLE]',
      reportNumberFull: '[REPORT_NUMBER_FULL]',
      periodFull: '[PERIOD_FULL]',
      nomorSurat: '[REPORT_NUMBER_FULL]',
      periodeBulan: '[PERIOD_FULL]',
      useTemplateVariables: true,
    };
    updateLaporanConfig(updated);
    setTempConfig(updated);
    showNotice('Berhasil menerapkan variabel template: [RW_ID], [MANAGEMENT_TITLE], [LOCATION_TEXT], dsb.');
  };

  const handleApplyRealData = () => {
    const updated: LaporanConfig = {
      ...laporanConfig,
      nomorRW: '08',
      managementTitle: 'PENGURUS RUKUN WARGA',
      locationText: 'KELURAHAN SUKAMAJU - KECAMATAN CILODONG',
      kelurahan: 'Kelurahan Sukamaju',
      kecamatan: 'Kecamatan Cilodong',
      kota: 'Kota Depok',
      alamatSekretariat: 'Balai Pertemuan RW 08 Jl. Anggrek Raya No. 01',
      kontakSekretariat: 'Telp/WA: 0812-3456-7801',
      mainReportTitle: 'LAPORAN REKAPITULASI DATA & KINERJA BULANAN',
      reportNumberFull: 'Nomor: 08/LAP-RW08/IX/2026',
      periodFull: 'Periode: Bulan September 2026',
      nomorSurat: '08/LAP-RW08/IX/2026',
      periodeBulan: 'Bulan September 2026',
      useTemplateVariables: false,
    };
    updateLaporanConfig(updated);
    setTempConfig(updated);
    showNotice('Berhasil memuat contoh data asli RW 08 Sukamaju');
  };

  const showNotice = (msg: string) => {
    setSaveSuccessMessage(msg);
    setTimeout(() => {
      setSaveSuccessMessage(null);
    }, 4500);
  };

  const handleShareWA = () => {
    const text = `📑 *${mainReportTitle.toUpperCase()}*\n*${managementTitle} ${rwId}*\n*${locationText}*\n\n1. Kependudukan: ${totalKK} KK (${totalJiwa} Jiwa)\n2. Kesehatan & ABJ Jumantik: *${abjTotal}%* (${totalDiperiksa} Rumah sampel)\n3. Balita: ${totalBalita} Anak • Lansia: ${totalLansia} Orang\n4. Kamtibmas: Linmas Berjalan Tertib 24 Jam\n5. Kebersihan: ${totalSampah.toLocaleString('id-ID')} kg sampah terangkut\n6. Inventaris: ${totalAset} unit aset terpelihara aman\n\n${reportNumberFull}\n${periodFull}\nDisahkan oleh: ${laporanConfig.namaKetuaRW}\n_${addressDetail} • ${contactInfo}_`;
    broadcastWhatsApp(text);
  };

  const renderPagination = (
    currentPage: number,
    totalItems: number,
    onPageChange: (newPage: number) => void
  ) => {
    const totalPages = Math.ceil(totalItems / PAGE_SIZE) || 1;
    if (totalItems <= PAGE_SIZE) return null;

    return (
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 px-1 text-[11px] text-[#1D4ED8] dark:text-blue-400 no-print">
        <span>
          Menampilkan {(currentPage - 1) * PAGE_SIZE + 1} - {Math.min(currentPage * PAGE_SIZE, totalItems)} dari {totalItems} data
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="px-2.5 py-1 rounded-lg border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed font-bold transition-colors cursor-pointer text-[#1D4ED8] dark:text-blue-300"
          >
            Sebelumnya
          </button>
          <span className="font-semibold text-xs px-1">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="px-2.5 py-1 rounded-lg border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed font-bold transition-colors cursor-pointer text-[#1D4ED8] dark:text-blue-300"
          >
            Berikutnya
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header (Laporan Rekapitulasi / Statistik Wilayah) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-black text-[#1D4ED8] dark:text-cyan-400 tracking-tight">
              {initialMode === 'statistik' ? 'Statistik Wilayah & Kependudukan RW' : 'Laporan Rekapitulasi'}
            </h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-400 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs">
              RW {rwId}
            </span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#3B82F6] dark:bg-cyan-950/60 text-white dark:text-cyan-300 border border-[#DBEAFE] dark:border-cyan-800 shadow-2xs">
              {initialMode === 'statistik' ? 'Analitik Data Realtime' : 'Format Resmi Siap Cetak'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {initialMode === 'statistik'
              ? 'Ringkasan statistik warga, Kartu Keluarga, layanan surat, iuran warga, serta capaian program RW secara langsung.'
              : 'Rekapitulasi resmi bulanan data kependudukan, kesehatan lingkungan (ABJ), ketertiban linmas, kebersihan, dan inventaris fasilitas RW'}
          </p>
        </div>

        {/* Filter Periode / Bulan Cepat */}
        <div className="relative z-30 flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">Periode Surat:</span>
            <div className="w-44">
              <ModernSelectDropdown
                value={laporanConfig.periodeBulan ?? 'September 2026'}
                onChange={(val) => handleFieldChange('periodeBulan', val)}
                icon={<Calendar className="w-3.5 h-3.5" />}
                ariaLabel="Pilih periode bulan laporan rekapitulasi"
                options={[
                  { value: 'Oktober 2026', label: 'Oktober 2026' },
                  { value: 'September 2026', label: 'September 2026' },
                  { value: 'Agustus 2026', label: 'Agustus 2026' },
                  { value: 'Juli 2026', label: 'Juli 2026' },
                  { value: 'Juni 2026', label: 'Juni 2026' },
                  { value: 'Mei 2026', label: 'Mei 2026' },
                ]}
              />
            </div>
          </div>
        </div>
      </div>

      {initialMode === 'statistik' && (
        <div className="space-y-4 no-print">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Warga Terdata (NIK)</p>
              <p className="text-2xl font-black text-[#1D4ED8] dark:text-cyan-400 mt-1">{wargaList.length}</p>
              <p className="text-[10px] text-slate-400 mt-1">Agregat Dasawisma: {totalJiwa.toLocaleString('id-ID')} jiwa</p>
            </div>
            <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Kartu Keluarga</p>
              <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">{keluargaList.length}</p>
              <p className="text-[10px] text-slate-400 mt-1">Agregat KK: {totalKK.toLocaleString('id-ID')} KK</p>
            </div>
            <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Pengajuan Surat</p>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{pengajuanSuratList.length}</p>
              <p className="text-[10px] text-slate-400 mt-1">
                {pengajuanSuratList.filter((s) => s.status === 'Disetujui').length} disetujui resmi
              </p>
            </div>
            <div className="bubble-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Tagihan Iuran Lunas</p>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                {pembayaranIuranList.filter((p) => p.status === 'Lunas').length} / {pembayaranIuranList.length}
              </p>
              <p className="text-[10px] text-slate-400 mt-1">ABJ Wilayah: {abjTotal}%</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <BarChartCard
              title="Populasi Jiwa per RT (RT 01 – RT 17)"
              subtitle="Sumber data langsung Dasawisma PKK RW 08"
              data={Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`).map((rt) => ({
                label: rt.replace('RT ', ''),
                value: dasawismaList
                  .filter((d) => d.rt === rt)
                  .reduce((sum, d) => sum + (d.jumlahJiwa || 0), 0),
                sublabel: rt,
              }))}
              valueFormatter={(v) => `${v} jw`}
            />
            <BarChartCard
              title="Angka Bebas Jentik (ABJ %) per RT"
              subtitle="Standar sehat Kemenkes RI ≥ 95%"
              threshold={95}
              thresholdLabel="Target 95%"
              data={Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`).map((rt) => {
                const list = jumantikList.filter((j) => j.rt === rt);
                const bebas = list.filter((j) => !j.temuanJentik).length;
                const abj = list.length > 0 ? Math.round((bebas / list.length) * 100) : 100;
                return {
                  label: rt.replace('RT ', ''),
                  value: abj,
                  sublabel: `${list.length} rumah`,
                  color: abj >= 95 ? '#1D4ED8' : '#E11D48',
                };
              })}
              valueFormatter={(v) => `${v}%`}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <DonutChartCard
              title="Status Pengajuan Surat Warga"
              subtitle="Distribusi layanan administrasi surat"
              centerLabel="Surat"
              segments={[
                {
                  label: 'Disetujui',
                  value: pengajuanSuratList.filter((s) => s.status === 'Disetujui').length,
                  color: '#10B981',
                },
                {
                  label: 'Diproses / Menunggu',
                  value: pengajuanSuratList.filter(
                    (s) => s.status === 'Menunggu Verifikasi' || s.status === 'Diproses'
                  ).length,
                  color: '#F59E0B',
                },
                {
                  label: 'Ditolak',
                  value: pengajuanSuratList.filter((s) => s.status === 'Ditolak').length,
                  color: '#E11D48',
                },
              ]}
            />
            <DonutChartCard
              title="Realisasi Pembayaran Iuran Digital"
              subtitle="Status pelunasan tagihan warga"
              centerLabel="Tagihan"
              segments={[
                {
                  label: 'Lunas',
                  value: pembayaranIuranList.filter((p) => p.status === 'Lunas').length,
                  color: '#10B981',
                },
                {
                  label: 'Menunggu Pembayaran',
                  value: pembayaranIuranList.filter(
                    (p) => p.status === 'Menunggu Pembayaran' || p.status === 'Sedang Diproses' || p.status === 'Menunggu Konfirmasi'
                  ).length,
                  color: '#F59E0B',
                },
                {
                  label: 'Belum Dibayar',
                  value: pembayaranIuranList.filter(
                    (p) => p.status === 'Belum Dibayar' || p.status === 'Belum Lunas'
                  ).length,
                  color: '#1D4ED8',
                },
              ]}
            />
          </div>
        </div>
      )}

      {/* FITUR FILTER & PENCARIAN LAPORAN BULANAN DENGAN BUBBLE GLASSMORPHISM */}
      <div className="bubble-glass p-4 sm:p-5 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm space-y-4 no-print backdrop-blur-md relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 relative z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#1D4ED8]/10 dark:bg-cyan-950/50 flex items-center justify-center text-[#1D4ED8] dark:text-cyan-400 ring-2 ring-[#DBEAFE]/40 shadow-2xs">
              <Filter className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Filter & Pencarian Laporan Bulanan
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Saring data laporan berdasarkan rentang tanggal, periode bulan, kategori sektor, atau kata kunci
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isFilterActive && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 animate-in fade-in">
                <Check className="w-3 h-3" />
                Filter Aktif ({totalFilteredCount} data)
              </span>
            )}
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Database: <strong className="text-slate-800 dark:text-slate-200">{totalRawCount}</strong> data
            </span>
          </div>
        </div>

        <form onSubmit={handleApplyFilters} className="space-y-3.5 relative z-20">
          {/* Row 1: Keyword search and Sector category */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 relative z-30">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Pencarian Kata Kunci
              </label>
              <ModernSearchInput
                value={filterSearch}
                onChange={setFilterSearch}
                placeholder="Cari kepala keluarga, petugas, nama aset, rute sampah, pos linmas, catatan..."
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Kategori / Sektor Laporan
              </label>
              <ModernSelectDropdown
                value={filterSector}
                onChange={(val) => setFilterSector(val as any)}
                icon={<Layers className="w-3.5 h-3.5" />}
                ariaLabel="Kategori Sektor Laporan"
                options={[
                  { value: 'all', label: 'Semua Sektor (Lengkap)' },
                  { value: 'dasawisma', label: 'I. Kependudukan & Dasawisma' },
                  { value: 'jumantik', label: 'II. Pemantauan Jumantik & ABJ' },
                  { value: 'keamanan', label: 'III. Ketertiban & Keamanan Linmas' },
                  { value: 'kebersihan', label: 'IV. Pengelolaan Sampah & TPS' },
                  { value: 'aset', label: 'V. Inventaris Aset RW' },
                  { value: 'pengurus', label: 'Pengurus RW' },
                  { value: 'evaluasi', label: 'Evaluasi Kinerja Pengurus' },
                ]}
              />
            </div>
          </div>

          {/* Row 2: Date range & Month/Year */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 relative z-20">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Mulai
              </label>
              <input
                type="date"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-medium rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800/95 text-slate-800 dark:text-slate-100 focus:outline-hidden focus:border-[#3B82F6] focus:ring-4 focus:ring-[#3B82F6]/15 cursor-pointer transition-all"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Akhir
              </label>
              <input
                type="date"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-medium rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800/95 text-slate-800 dark:text-slate-100 focus:outline-hidden focus:border-[#3B82F6] focus:ring-4 focus:ring-[#3B82F6]/15 cursor-pointer transition-all"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Bulan
              </label>
              <ModernSelectDropdown
                value={filterMonth}
                onChange={setFilterMonth}
                icon={<Calendar className="w-3.5 h-3.5" />}
                ariaLabel="Filter Bulan"
                options={[
                  { value: 'all', label: 'Semua Bulan' },
                  { value: '1', label: 'Januari' },
                  { value: '2', label: 'Februari' },
                  { value: '3', label: 'Maret' },
                  { value: '4', label: 'April' },
                  { value: '5', label: 'Mei' },
                  { value: '6', label: 'Juni' },
                  { value: '7', label: 'Juli' },
                  { value: '8', label: 'Agustus' },
                  { value: '9', label: 'September' },
                  { value: '10', label: 'Oktober' },
                  { value: '11', label: 'November' },
                  { value: '12', label: 'Desember' },
                ]}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tahun
              </label>
              <ModernSelectDropdown
                value={filterYear}
                onChange={setFilterYear}
                icon={<Clock className="w-3.5 h-3.5" />}
                ariaLabel="Filter Tahun"
                options={[
                  { value: 'all', label: 'Semua Tahun' },
                  { value: '2026', label: '2026' },
                  { value: '2025', label: '2025' },
                  { value: '2024', label: '2024' },
                  { value: '2027', label: '2027' },
                ]}
              />
            </div>
          </div>

          {/* Row 3: Buttons and status info */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="submit"
                onClick={(e) => spawnBubbleRipple(e)}
                className="sim-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold transition-all shadow-sm shadow-[#1D4ED8]/25 cursor-pointer bubble-interactive-btn"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Terapkan Filter</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  handleResetFilters();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-all cursor-pointer bubble-interactive-btn"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filter</span>
              </button>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <span>
                Hasil Saringan: <strong className="text-[#1D4ED8] dark:text-cyan-400 font-bold">{totalFilteredCount} data ditemukan</strong>
              </span>
              {isFilterActive && (
                <span className="text-[10px] text-[#1D4ED8] dark:text-blue-300 bg-[#EFF6FF] dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 px-2.5 py-0.5 rounded-full font-semibold">
                  Ekspor PDF & Excel mengikuti saringan ini
                </span>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* Toolbar & Action Controls */}
      <div className="bubble-glass p-4 rounded-3xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm backdrop-blur-md flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Toggle Detail Mode */}
          <div className="flex items-center rounded-xl bg-white dark:bg-slate-800 p-1 border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold">
            <button
              onClick={() => setReportDetailMode('ringkas')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                reportDetailMode === 'ringkas'
                  ? 'bg-[#1D4ED8] text-white shadow-2xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#1D4ED8]'
              }`}
            >
              Ringkas
            </button>
            <button
              onClick={() => setReportDetailMode('lengkap')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                reportDetailMode === 'lengkap'
                  ? 'bg-[#1D4ED8] text-white shadow-2xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#1D4ED8]'
              }`}
            >
              Tabel Lengkap
            </button>
          </div>

          {/* Form Edit Kop & RW Toggle */}
          <button
            onClick={() => setShowInlineForm((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all shadow-2xs cursor-pointer ${
              showInlineForm
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                : 'bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 border-[#DBEAFE] dark:border-slate-700 hover:bg-[#DBEAFE] dark:hover:bg-slate-700'
            }`}
            title="Tampilkan / Sembunyikan formulir edit kop surat, nomor RW, dan nama RW"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Edit Kop & RW</span>
            {showInlineForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {/* Toggle Mode: Template [VARIABLE] vs Data Terisi */}
          <button
            type="button"
            onClick={() => {
              const nextMode = !laporanConfig.useTemplateVariables;
              updateLaporanConfig({ useTemplateVariables: nextMode });
              showNotice(nextMode ? 'Beralih ke format Variabel Template ([RW_ID], [MANAGEMENT_TITLE], dsb)' : 'Beralih ke format Data Contoh RW 08');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all shadow-2xs cursor-pointer ${
              isTemplateMode
                ? 'bg-[#DBEAFE] dark:bg-sky-900/50 text-[#1D4ED8] dark:text-sky-300 border-[#93C5FD] dark:border-sky-700 hover:bg-[#BFDBFE] dark:hover:bg-sky-900/70'
                : 'bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 border-[#DBEAFE] dark:border-slate-700 hover:bg-[#DBEAFE] dark:hover:bg-slate-700'
            }`}
            title="Klik untuk berganti antara mode variabel template dan data terisi"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
            <span>{isTemplateMode ? 'Mode: [VARIABEL]' : 'Mode: Data Terisi'}</span>
          </button>

          {/* PDF Orientation Selector */}
          <div className="flex items-center rounded-xl bg-[#EFF6FF] dark:bg-slate-800 p-1 border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPdfOrientation('landscape')}
              className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                pdfOrientation === 'landscape'
                  ? 'bg-[#1D4ED8] text-white shadow-2xs font-bold'
                  : 'text-[#3B82F6] dark:text-slate-300 hover:text-[#1D4ED8] dark:hover:text-sky-300'
              }`}
              title="Cetak format mendatar (Landscape) - ideal untuk tabel multi-kolom"
            >
              Landscape
            </button>
            <button
              type="button"
              onClick={() => setPdfOrientation('portrait')}
              className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                pdfOrientation === 'portrait'
                  ? 'bg-[#1D4ED8] text-white shadow-2xs font-bold'
                  : 'text-[#3B82F6] dark:text-slate-300 hover:text-[#1D4ED8] dark:hover:text-sky-300'
              }`}
              title="Cetak format tegak (Portrait)"
            >
              Portrait
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Download Excel */}
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleExportExcel();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-sky-300 text-xs font-bold shadow-2xs transition-all cursor-pointer bubble-interactive-btn"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
            <span className="hidden sm:inline">Excel</span> (.xlsx)
          </button>

          {/* CETAK / SIMPAN PDF (DOWNLOAD LANGSUNG) */}
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleDownloadExcelTablePDF();
            }}
            disabled={isGeneratingPDF}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#1c3857] active:bg-[#1b3857] disabled:opacity-70 text-white text-xs font-bold shadow-sm shadow-[#1D4ED8]/25 transition-all cursor-pointer bubble-interactive-btn"
            title="Download langsung file PDF tabel rapi & resmi ke perangkat"
          >
            {isGeneratingPDF ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>{pdfProgressText || 'Memproses PDF...'}</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Cetak / Simpan PDF</span>
              </>
            )}
          </button>

          {/* Share WhatsApp */}
          <button
            onClick={(e) => {
              spawnBubbleRipple(e);
              handleShareWA();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-bold transition-all shadow-xs cursor-pointer bubble-interactive-btn"
            title="Kirim ringkasan laporan ke WhatsApp"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span className="hidden md:inline">Kirim WA</span>
          </button>
        </div>
      </div>

      {/* Progress & Notification Banner */}
      {isGeneratingPDF && (
        <div className="p-3.5 px-4 rounded-xl bg-[#EFF6FF] dark:bg-sky-950/60 border border-[#DBEAFE] dark:border-sky-800 text-xs text-[#1D4ED8] dark:text-sky-300 font-semibold flex items-center gap-3 no-print animate-pulse">
          <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8] dark:text-sky-400" />
          <span>Sedang menyusun dan merender dokumen PDF A4 resmi: <strong>{pdfProgressText}</strong></span>
        </div>
      )}

      {saveSuccessMessage && (
        <div className="p-3 px-4 rounded-xl bg-[#EFF6FF] dark:bg-sky-950/60 border border-[#DBEAFE] dark:border-sky-800 text-xs text-[#1D4ED8] dark:text-sky-300 font-semibold flex items-center justify-between no-print animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
            <span>{saveSuccessMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccessMessage(null)}
            className="text-[#1D4ED8] dark:text-sky-300 hover:text-[#1E3A8A] dark:hover:text-white ml-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* INLINE FORM PENGATURAN KOP SURAT, NOMOR RW, DAN NAMA RW (SEBELUM DICETAK) */}
      {showInlineForm && (
        <div className="p-4 sm:p-6 rounded-3xl bg-[#EFF6FF] dark:bg-slate-900/95 border border-[#DBEAFE] dark:border-slate-800 shadow-sm space-y-5 no-print animate-in slide-in-from-top-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DBEAFE] dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-white dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-400">
                <Settings2 className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-extrabold text-sm sm:text-base text-[#1D4ED8] dark:text-white leading-tight">
                  Pengaturan Kop Surat & Variabel Laporan RW
                </h3>
                <p className="text-xs text-[#3B82F6] dark:text-slate-400">
                  Sesuaikan variabel kop surat [RW_ID], [MANAGEMENT_TITLE], [LOCATION_TEXT], dsb.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleApplyTemplateVariables}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#DBEAFE] dark:bg-sky-900/50 text-[#1D4ED8] dark:text-sky-300 hover:bg-[#BFDBFE] dark:hover:bg-sky-900/70 border border-[#93C5FD] dark:border-sky-700 rounded-xl transition-colors shadow-2xs cursor-pointer"
                title="Terapkan variabel template [RW_ID], [MANAGEMENT_TITLE], dsb"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                Format Variabel [VARIABLE]
              </button>
              <button
                type="button"
                onClick={handleApplyRealData}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 border border-[#DBEAFE] dark:border-slate-700 rounded-xl transition-colors shadow-2xs cursor-pointer"
                title="Isi contoh data riil RW 08"
              >
                <Check className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                Isi Data Asli RW 08
              </button>
              <button
                type="button"
                onClick={handleResetToDefault}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#3B82F6] dark:text-slate-300 hover:text-[#1D4ED8] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                title="Kembalikan ke pengaturan awal"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1. BAGIAN LOGO & JUDUL UTAMA */}
            <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase text-[#1D4ED8] dark:text-sky-300 flex items-center gap-1.5">
                  <Building className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                  1. Logo & Judul Utama
                </h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-300">
                  Logo & Judul
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                  Nomor di Ikon Bulat: [RW_ID]
                </label>
                <input
                  type="text"
                  value={laporanConfig.nomorRW ?? ''}
                  onChange={(e) => handleFieldChange('nomorRW', e.target.value)}
                  placeholder="[RW_ID] atau 08"
                  className="w-full px-3 py-2 text-xs font-black rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 shadow-2xs"
                />
                <p className="text-[10px] text-[#3B82F6] dark:text-slate-400 mt-1">
                  Tampil pada Ikon Bulat dan berdampingan di baris judul manajemen.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                  Teks Judul Manajemen: [MANAGEMENT_TITLE]
                </label>
                <input
                  type="text"
                  value={laporanConfig.managementTitle || ''}
                  onChange={(e) => handleFieldChange('managementTitle', e.target.value)}
                  placeholder="[MANAGEMENT_TITLE] atau PENGURUS RUKUN WARGA"
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                />
                <p className="text-[10px] text-[#3B82F6] dark:text-slate-400 mt-1">
                  Misal: PENGURUS RUKUN WARGA
                </p>
              </div>
            </div>

            {/* 2. BAGIAN LOKASI & KONTAK */}
            <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase text-[#1D4ED8] dark:text-sky-300 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                  2. Lokasi & Kontak
                </h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-slate-900 text-[#1D4ED8] dark:text-sky-300">
                  Wilayah & Alamat
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                  Teks Lokasi: [LOCATION_TEXT]
                </label>
                <input
                  type="text"
                  value={laporanConfig.locationText || ''}
                  onChange={(e) => handleFieldChange('locationText', e.target.value)}
                  placeholder="[LOCATION_TEXT] atau KELURAHAN SUKAMAJU - KECAMATAN CILODONG"
                  className="w-full px-2.5 py-1.5 text-xs font-bold rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Nama Kota: [CITY]</label>
                  <input
                    type="text"
                    value={laporanConfig.kota ?? ''}
                    onChange={(e) => handleFieldChange('kota', e.target.value)}
                    placeholder="[CITY] atau Kota Depok"
                    className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Informasi Kontak/WA: [CONTACT_INFO]</label>
                  <input
                    type="text"
                    value={laporanConfig.kontakSekretariat ?? ''}
                    onChange={(e) => handleFieldChange('kontakSekretariat', e.target.value)}
                    placeholder="[CONTACT_INFO] atau Telp/WA: 0812-3456-7801"
                    className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Detail Alamat: [ADDRESS_DETAIL]</label>
                <input
                  type="text"
                  value={laporanConfig.alamatSekretariat ?? ''}
                  onChange={(e) => handleFieldChange('alamatSekretariat', e.target.value)}
                  placeholder="[ADDRESS_DETAIL] atau Balai Pertemuan RW 08..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                />
              </div>
            </div>

            {/* 3. BAGIAN JUDUL LAPORAN & PERIODE */}
            <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase text-[#1D4ED8] dark:text-sky-300 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                  3. Judul Laporan & Periode
                </h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DBEAFE] dark:bg-sky-900/50 text-[#1D4ED8] dark:text-sky-300">
                  Judul & Dokumen
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                  Judul Laporan Tebal: [MAIN_REPORT_TITLE]
                </label>
                <input
                  type="text"
                  value={laporanConfig.mainReportTitle || ''}
                  onChange={(e) => handleFieldChange('mainReportTitle', e.target.value)}
                  placeholder="[MAIN_REPORT_TITLE] atau LAPORAN REKAPITULASI DATA..."
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500 shadow-2xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Nomor Lengkap: [REPORT_NUMBER_FULL]</label>
                  <input
                    type="text"
                    value={laporanConfig.reportNumberFull || ''}
                    onChange={(e) => handleFieldChange('reportNumberFull', e.target.value)}
                    placeholder="[REPORT_NUMBER_FULL] atau Nomor: 08/LAP-RW08/IX/2026"
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">Teks Periode: [PERIOD_FULL]</label>
                  <input
                    type="text"
                    value={laporanConfig.periodFull || ''}
                    onChange={(e) => handleFieldChange('periodFull', e.target.value)}
                    placeholder="[PERIOD_FULL] atau Periode: Bulan September 2026"
                    className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8] dark:focus:outline-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[#DBEAFE] dark:border-slate-700">
                <div>
                  <label className="block text-[10px] font-bold text-[#3B82F6] dark:text-slate-300 mb-0.5">Nama Ketua RW</label>
                  <input
                    type="text"
                    value={laporanConfig.namaKetuaRW ?? ''}
                    onChange={(e) => handleFieldChange('namaKetuaRW', e.target.value)}
                    placeholder="H. Bambang Sutrisno, M.Si"
                    className="w-full px-2 py-1 text-xs rounded-lg border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#3B82F6] dark:text-slate-300 mb-0.5">Tanggal Surat</label>
                  <input
                    type="text"
                    value={laporanConfig.tanggalSurat ?? ''}
                    onChange={(e) => handleFieldChange('tanggalSurat', e.target.value)}
                    placeholder="30 September 2026"
                    className="w-full px-2 py-1 text-xs rounded-lg border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[#3B82F6] dark:text-slate-300">
            <span className="flex items-center gap-1.5 font-medium">
              <Sparkles className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
              Perubahan langsung diterapkan secara <em>live</em> pada kop surat dan tanda tangan lembar dokumen di bawah.
            </span>
            <button
              type="button"
              onClick={() => showNotice('Format kop surat dan nama RW berhasil disimpan!')}
              className="px-4 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold transition-colors shadow-2xs cursor-pointer"
            >
              Simpan Format
            </button>
          </div>
        </div>
      )}

      {/* OFFICIAL DOCUMENT WRAPPER (Target for HTML2Canvas, jsPDF & @media print) */}
      <div
        id="laporan-print-area"
        ref={reportPrintRef}
        className="bg-white text-slate-900 p-3.5 sm:p-8 lg:p-10 rounded-3xl border border-[#BFDBFE] shadow-sm max-w-4xl mx-auto space-y-6 print:p-0 print:border-none print:shadow-none print:m-0"
        style={{ boxSizing: 'border-box' }}
      >
        {/* KOP SURAT RESMI: TATA LETAK VISUAL & GAYA FONT REFERENSI KOP SURAT RW 08 */}
        <div className="text-center pb-4 border-b-4 border-double border-[#1D4ED8] space-y-1">
          <div className="flex flex-col sm:flex-row print:flex-row items-center justify-center gap-3 sm:gap-4">
            {/* 1. BAGIAN LOGO: Nomor di Ikon Bulat */}
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#1D4ED8] flex items-center justify-center text-white font-black text-xs sm:text-sm print:border-2 print:border-[#1D4ED8] shrink-0 shadow-md ring-4 ring-[#BFDBFE]">
              {rwId}
            </div>

            {/* 1 & 2. JUDUL UTAMA & LOKASI & KONTAK */}
            <div className="text-center">
              {/* Teks Judul Manajemen + Nomor RW di Baris Pertama (harus sama dengan Ikon) */}
              <h2 className="text-base sm:text-lg md:text-xl font-black tracking-wider uppercase text-[#1E3A8A] leading-tight">
                {managementTitle} {rwId}
              </h2>
              {/* Teks Lokasi */}
              <h3 className="text-xs sm:text-sm font-extrabold tracking-wide uppercase text-[#1D4ED8] mt-0.5">
                {locationText}
              </h3>
              {/* Nama Kota • Detail Alamat Sekretariat • Informasi Kontak/WA */}
              <p className="text-[11px] sm:text-xs text-[#2563EB] font-medium mt-0.5">
                {city} • {addressDetail} • {contactInfo}
              </p>
            </div>
          </div>
        </div>

        {/* 3. BAGIAN JUDUL LAPORAN & PERIODE */}
        <div className="text-center space-y-1 pt-1.5">
          {/* Judul Laporan Tebal */}
          <h1 className="text-base sm:text-lg font-black text-[#1E3A8A] underline uppercase tracking-tight">
            {mainReportTitle}
          </h1>
          {/* Nomor Laporan Lengkap & Teks Periode Lengkap */}
          <p className="text-xs font-mono text-[#2563EB] font-semibold">
            {reportNumberFull} • {periodFull}
          </p>
        </div>

        {/* Zero Results Empty State */}
        {totalFilteredCount === 0 && (
          <div className="py-6 px-4 bg-[#EFF6FF] rounded-2xl border border-[#BFDBFE] text-center my-4">
            <SearchEmptyState
              keyword={appliedFilters.search || 'Kriteria Filter Laporan'}
              onReset={handleResetFilters}
            />
          </div>
        )}

        {/* Bagian 1: Kependudukan & Dasawisma PKK */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-[#1E3A8A] uppercase tracking-wider bg-[#DBEAFE] p-2 rounded-lg border-l-4 border-[#1D4ED8]">
            I. Kependudukan, Gizi Balita & Program Dasawisma PKK
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 print:grid-cols-5 gap-2 text-center text-xs">
            <div className="p-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]">
              <span className="text-[10px] text-[#2563EB] block">Total KK</span>
              <strong className="text-[#1E3A8A] font-black">{totalKK} KK</strong>
            </div>
            <div className="p-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]">
              <span className="text-[10px] text-[#2563EB] block">Total Jiwa</span>
              <strong className="text-[#1E3A8A] font-black">{totalJiwa} Jiwa</strong>
            </div>
            <div className="p-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]">
              <span className="text-[10px] text-[#2563EB] block">Balita</span>
              <strong className="text-[#1E3A8A] font-black">{totalBalita} Anak</strong>
            </div>
            <div className="p-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]">
              <span className="text-[10px] text-[#2563EB] block">Lansia</span>
              <strong className="text-[#1E3A8A] font-black">{totalLansia} Orang</strong>
            </div>
            <div className="p-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]">
              <span className="text-[10px] text-[#2563EB] block">Ibu Hamil</span>
              <strong className="text-[#1E3A8A] font-black">{totalIbuHamil} Orang</strong>
            </div>
          </div>

          {/* TABEL DATA DETAIL DASAWISMA */}
          {reportDetailMode === 'lengkap' && filteredDasawisma.length > 0 && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[580px] print:min-w-full text-[11px] border-collapse border border-[#BFDBFE]">
                <thead>
                  <tr className="bg-[#DBEAFE] text-[#1E3A8A] font-bold text-left">
                    <th className="border border-[#BFDBFE] p-1.5 w-12 text-center">No</th>
                    <th className="border border-[#BFDBFE] p-1.5">Kelompok / RT</th>
                    <th className="border border-[#BFDBFE] p-1.5">Ketua Kelompok</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Jumlah KK</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Jiwa</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Balita</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Lansia</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDasawisma
                    .slice((pageDasawisma - 1) * PAGE_SIZE, pageDasawisma * PAGE_SIZE)
                    .map((item, idx) => (
                      <tr key={item.id} className="hover:bg-[#EFF6FF]">
                        <td className="border border-[#BFDBFE] p-1 text-center font-mono">
                          {(pageDasawisma - 1) * PAGE_SIZE + idx + 1}
                        </td>
                        <td className="border border-[#BFDBFE] p-1 font-semibold">{item.namaKelompok} ({item.rt})</td>
                        <td className="border border-[#BFDBFE] p-1">{item.ketuaDasawisma}</td>
                        <td className="border border-[#BFDBFE] p-1 text-center">{item.jumlahKK}</td>
                        <td className="border border-[#BFDBFE] p-1 text-center">{item.jumlahJiwa}</td>
                        <td className="border border-[#BFDBFE] p-1 text-center">{item.jumlahBalita}</td>
                        <td className="border border-[#BFDBFE] p-1 text-center">{item.jumlahLansia}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {renderPagination(pageDasawisma, filteredDasawisma.length, setPageDasawisma)}
            </div>
          )}
        </div>

        {/* Bagian 2: Hasil Pemantauan Jumantik */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-[#1E3A8A] uppercase tracking-wider bg-[#DBEAFE] p-2 rounded-lg border-l-4 border-[#1D4ED8]">
            II. Hasil Pemantauan Jentik (Jumantik) & Sanitasi Lingkungan
          </h4>
          <div className="p-3 rounded-xl border border-[#BFDBFE] text-xs space-y-2 bg-[#EFF6FF]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-[#1E3A8A] font-semibold">Angka Bebas Jentik (ABJ) RW {laporanConfig.nomorRW}:</span>
              <strong className={`font-black text-sm ${abjTotal >= 95 ? 'text-[#2D5A27]' : 'text-amber-700'}`}>
                {abjTotal}% ({abjTotal >= 95 ? 'Memenuhi Standar Kemenkes ≥ 95%' : 'Waspada DBD di bawah 95%'})
              </strong>
            </div>
            <p className="text-[#2563EB]">
              Total bangunan/rumah yang diperiksa berkala: <strong>{totalDiperiksa} rumah</strong> dengan <strong>{rumahBebas} rumah bebas jentik</strong> dan <strong>{filteredJumantik.filter((j) => j.temuanJentik).length} rumah positif jentik</strong>.
            </p>
          </div>

          {/* TABEL DATA DETAIL JUMANTIK */}
          {reportDetailMode === 'lengkap' && filteredJumantik.length > 0 && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[580px] print:min-w-full text-[11px] border-collapse border border-[#BFDBFE]">
                <thead>
                  <tr className="bg-[#DBEAFE] text-[#1E3A8A] font-bold text-left">
                    <th className="border border-[#BFDBFE] p-1.5 w-12 text-center">No</th>
                    <th className="border border-[#BFDBFE] p-1.5">Wilayah</th>
                    <th className="border border-[#BFDBFE] p-1.5">Kepala Keluarga</th>
                    <th className="border border-[#BFDBFE] p-1.5">Petugas Jumantik</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Temuan Jentik</th>
                    <th className="border border-[#BFDBFE] p-1.5">Tindakan PSN 3M</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJumantik
                    .slice((pageJumantik - 1) * PAGE_SIZE, pageJumantik * PAGE_SIZE)
                    .map((item, idx) => (
                      <tr key={item.id} className="hover:bg-[#EFF6FF]">
                        <td className="border border-[#BFDBFE] p-1 text-center font-mono">
                          {(pageJumantik - 1) * PAGE_SIZE + idx + 1}
                        </td>
                        <td className="border border-[#BFDBFE] p-1 font-semibold">{item.rt}</td>
                        <td className="border border-[#BFDBFE] p-1">{item.kepalaKeluarga}</td>
                        <td className="border border-[#BFDBFE] p-1">{item.petugasJumantik}</td>
                        <td className="border border-[#BFDBFE] p-1 text-center font-bold">
                          <span className={item.temuanJentik ? 'text-rose-700 font-bold' : 'text-[#2D5A27]'}>
                            {item.temuanJentik ? 'POSITIF' : 'BEBAS'}
                          </span>
                        </td>
                        <td className="border border-[#BFDBFE] p-1 text-[10px] text-[#2563EB]">{item.tindakan}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {renderPagination(pageJumantik, filteredJumantik.length, setPageJumantik)}
            </div>
          )}
        </div>

        {/* Bagian 3: Keamanan & Kamtibmas */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-[#1E3A8A] uppercase tracking-wider bg-[#DBEAFE] p-2 rounded-lg border-l-4 border-[#1D4ED8]">
            III. Ketenteraman, Ketertiban & Keamanan Warga (Linmas)
          </h4>
          <div className="p-3 rounded-xl border border-[#BFDBFE] text-xs space-y-1.5 bg-[#EFF6FF] text-slate-700">
            <p>• Pelaksanaan Siskamling 24 Jam terbagi dalam 3 Regu Shift: Pagi, Sore, dan Malam di seluruh Pos RW {laporanConfig.nomorRW}.</p>
            <p>• Portal gerbang utama ditutup pukul 23:00 WIB untuk sterilisasi tamu asing dan pemeriksaan identitas tertib.</p>
            <p>• Catatan Kamtibmas: Situasi lingkungan terpantau aman, tertib, dan kondusif.</p>
          </div>

          {/* TABEL DATA DETAIL KEAMANAN */}
          {reportDetailMode === 'lengkap' && filteredKeamanan.length > 0 && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[580px] print:min-w-full text-[11px] border-collapse border border-[#BFDBFE]">
                <thead>
                  <tr className="bg-[#DBEAFE] text-[#1E3A8A] font-bold text-left">
                    <th className="border border-[#BFDBFE] p-1.5 w-12 text-center">No</th>
                    <th className="border border-[#BFDBFE] p-1.5">Nama Petugas Linmas</th>
                    <th className="border border-[#BFDBFE] p-1.5">Regu / Shift</th>
                    <th className="border border-[#BFDBFE] p-1.5">Pos Penjagaan</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Kehadiran</th>
                    <th className="border border-[#BFDBFE] p-1.5">Kondisi Kamtibmas</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredKeamanan
                    .slice((pageKeamanan - 1) * PAGE_SIZE, pageKeamanan * PAGE_SIZE)
                    .map((item, idx) => (
                      <tr key={item.id} className="hover:bg-[#EFF6FF]">
                        <td className="border border-[#BFDBFE] p-1 text-center font-mono">
                          {(pageKeamanan - 1) * PAGE_SIZE + idx + 1}
                        </td>
                        <td className="border border-[#BFDBFE] p-1 font-semibold">{item.namaPetugas}</td>
                        <td className="border border-[#BFDBFE] p-1">{item.regu}</td>
                        <td className="border border-[#BFDBFE] p-1">{item.lokasiPos}</td>
                        <td className="border border-[#BFDBFE] p-1 text-center font-semibold text-[#1E3A8A]">{item.statusKehadiran}</td>
                        <td className="border border-[#BFDBFE] p-1">{item.kondisiKeamanan}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {renderPagination(pageKeamanan, filteredKeamanan.length, setPageKeamanan)}
            </div>
          )}
        </div>

        {/* Bagian 4: Kebersihan & TPS */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-[#1E3A8A] uppercase tracking-wider bg-[#DBEAFE] p-2 rounded-lg border-l-4 border-[#1D4ED8]">
            IV. Pengelolaan Sampah & Kebersihan Lingkungan
          </h4>
          <div className="p-3 rounded-xl border border-[#BFDBFE] text-xs space-y-1.5 bg-[#EFF6FF] text-slate-700">
            <p>• Total sampah warga terangkut: <strong>{totalSampah.toLocaleString('id-ID')} kg</strong> melalui armada angkutan kebersihan warga.</p>
            <p>• Pengangkutan rutin terjadwal di wilayah RW {laporanConfig.nomorRW} berjalan lancar tanpa kendala armada.</p>
            <p>• Koordinasi truk kontainer Dinas Lingkungan Hidup dilakukan berkala untuk daya tampung TPS sentral.</p>
          </div>

          {/* TABEL DATA DETAIL KEBERSIHAN */}
          {reportDetailMode === 'lengkap' && filteredKebersihan.length > 0 && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[580px] print:min-w-full text-[11px] border-collapse border border-[#BFDBFE]">
                <thead>
                  <tr className="bg-[#DBEAFE] text-[#1E3A8A] font-bold text-left">
                    <th className="border border-[#BFDBFE] p-1.5 w-12 text-center">No</th>
                    <th className="border border-[#BFDBFE] p-1.5">Rute Jalur / Wilayah</th>
                    <th className="border border-[#BFDBFE] p-1.5">Petugas</th>
                    <th className="border border-[#BFDBFE] p-1.5">Armada</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Volume Sampah</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Status Angkut</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredKebersihan
                    .slice((pageKebersihan - 1) * PAGE_SIZE, pageKebersihan * PAGE_SIZE)
                    .map((item, idx) => (
                      <tr key={item.id} className="hover:bg-[#EFF6FF]">
                        <td className="border border-[#BFDBFE] p-1 text-center font-mono">
                          {(pageKebersihan - 1) * PAGE_SIZE + idx + 1}
                        </td>
                        <td className="border border-[#BFDBFE] p-1 font-semibold">{item.ruteJalur}</td>
                        <td className="border border-[#BFDBFE] p-1">{item.namaPetugas}</td>
                        <td className="border border-[#BFDBFE] p-1">{item.armada}</td>
                        <td className="border border-[#BFDBFE] p-1 text-center font-mono">{item.volumeSampahEst} kg</td>
                        <td className="border border-[#BFDBFE] p-1 text-center font-semibold text-[#1E3A8A]">{item.statusPelaksanaan}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {renderPagination(pageKebersihan, filteredKebersihan.length, setPageKebersihan)}
            </div>
          )}
        </div>

        {/* Bagian 5: Inventaris Aset RW */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-[#1E3A8A] uppercase tracking-wider bg-[#DBEAFE] p-2 rounded-lg border-l-4 border-[#1D4ED8]">
            V. Inventarisasi Aset & Sarana Prasarana RW
          </h4>
          <div className="p-3 rounded-xl border border-[#BFDBFE] text-xs space-y-1.5 bg-[#EFF6FF] text-slate-700">
            <p>• Total aset tercatat: <strong>{totalAset} unit</strong> ({totalTersedia} unit siap pinjam di balai warga).</p>
            <p>• Peminjaman aktif warga: {filteredPeminjaman.length} transaksi peminjaman (tenda, kursi, sound system) untuk kegiatan syukuran & kemasyarakatan.</p>
          </div>

          {/* TABEL DATA DETAIL ASET */}
          {reportDetailMode === 'lengkap' && filteredAset.length > 0 && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[580px] print:min-w-full text-[11px] border-collapse border border-[#BFDBFE]">
                <thead>
                  <tr className="bg-[#DBEAFE] text-[#1E3A8A] font-bold text-left">
                    <th className="border border-[#BFDBFE] p-1.5 w-12 text-center">No</th>
                    <th className="border border-[#BFDBFE] p-1.5">Nama Aset / Inventaris</th>
                    <th className="border border-[#BFDBFE] p-1.5">Kategori</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Total Unit</th>
                    <th className="border border-[#BFDBFE] p-1.5 text-center">Siap Pinjam</th>
                    <th className="border border-[#BFDBFE] p-1.5">Kondisi Fisik</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAset
                    .slice((pageAset - 1) * PAGE_SIZE, pageAset * PAGE_SIZE)
                    .map((item, idx) => (
                      <tr key={item.id} className="hover:bg-[#EFF6FF]">
                        <td className="border border-[#BFDBFE] p-1 text-center font-mono">
                          {(pageAset - 1) * PAGE_SIZE + idx + 1}
                        </td>
                        <td className="border border-[#BFDBFE] p-1 font-semibold">{item.namaBarang}</td>
                        <td className="border border-[#BFDBFE] p-1">{item.kategori}</td>
                        <td className="border border-[#BFDBFE] p-1 text-center font-mono font-bold">{item.jumlahTotal}</td>
                        <td className="border border-[#BFDBFE] p-1 text-center font-mono text-[#1E3A8A] font-bold">{item.jumlahTersedia}</td>
                        <td className="border border-[#BFDBFE] p-1">{item.kondisi}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {renderPagination(pageAset, filteredAset.length, setPageAset)}
            </div>
          )}
        </div>

        {/* Tanda Tangan & Pengesahan Resmi (EDIT NAMA RW & KETUA/SEKRETARIS) */}
        <div className="pt-8 grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-6 sm:gap-4 text-center text-xs">
          <div>
            <p className="text-[#2563EB] font-medium">Mengetahui & Menyetujui,</p>
            <p className="font-bold text-[#1E3A8A] mt-1">Ketua RW {rwId}</p>
            <div className="my-6 relative flex items-center justify-center">
              {/* Digital stamp */}
              <div className="w-22 h-22 rounded-full border-2 border-[#1D4ED8] text-[#1D4ED8] text-[9px] font-bold flex items-center justify-center rotate-12 uppercase opacity-85 shadow-2xs">
                STEMPEL RESMI<br/>RW {rwId}
              </div>
            </div>
            <p className="font-extrabold text-[#1E3A8A] underline text-sm">{laporanConfig.namaKetuaRW}</p>
            <p className="text-[11px] text-[#2563EB] mt-0.5">Masa Bakti: 2024 - 2027</p>
          </div>

          <div>
            <p className="text-[#2563EB] font-medium">{laporanConfig.kelurahan.replace('Kelurahan ', '')}, {laporanConfig.tanggalSurat}</p>
            <p className="font-bold text-[#1E3A8A] mt-1">Sekretaris RW {rwId}</p>
            <div className="my-6 flex items-center justify-center h-22">
              <p className="italic text-[#2563EB] font-serif text-sm">~ {laporanConfig.namaSekretarisRW.split(',')[0]} ~</p>
            </div>
            <p className="font-extrabold text-[#1E3A8A] underline text-sm">{laporanConfig.namaSekretarisRW}</p>
            <p className="text-[11px] text-[#2563EB] mt-0.5">NIP / Registrasi: {laporanConfig.nipSekretaris}</p>
          </div>
        </div>
      </div>

      {/* MODAL PENGATURAN (KONFIGURASI) CETAK LAPORAN */}
      {isConfigModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/70 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto no-print">
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-[#DBEAFE] dark:border-slate-800 overflow-hidden my-auto">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1D4ED8] text-white flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <Settings2 className="w-5 h-5 text-white shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base text-white">Pengaturan (Konfigurasi) Cetak Laporan</h3>
                  <p className="text-xs text-white/90">Sesuaikan Nomor RW, Kop Surat Resmi, dan Nama Pengurus RW</p>
                </div>
              </div>
              <button
                onClick={() => setIsConfigModalOpen(false)}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-4 sm:p-6 space-y-5">
              {/* BAGIAN 1: LOGO & JUDUL UTAMA */}
              <div className="p-4 rounded-xl bg-[#EFF6FF]/60 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-[#1D4ED8] dark:text-sky-300 flex items-center gap-1.5">
                    <Building className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                    1. Bagian Logo & Judul Utama
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-sky-300">
                    Logo & Judul
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                      Nomor di Ikon Bulat: [RW_ID]
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="[RW_ID] atau 08"
                      value={tempConfig.nomorRW ?? ''}
                      onChange={(e) => setTempConfig({ ...tempConfig, nomorRW: e.target.value })}
                      className="w-full px-3 py-2 text-xs font-black rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                      Teks Judul Manajemen: [MANAGEMENT_TITLE]
                    </label>
                    <input
                      type="text"
                      placeholder="[MANAGEMENT_TITLE] atau PENGURUS RUKUN WARGA"
                      value={tempConfig.managementTitle || ''}
                      onChange={(e) => setTempConfig({ ...tempConfig, managementTitle: e.target.value })}
                      className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                    />
                  </div>
                </div>
              </div>

              {/* BAGIAN 2: LOKASI & KONTAK */}
              <div className="p-4 rounded-xl bg-[#EFF6FF]/60 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-[#1D4ED8] dark:text-sky-300 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                    2. Bagian Lokasi & Kontak
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-sky-300">
                    Wilayah & Alamat
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                    Teks Lokasi: [LOCATION_TEXT]
                  </label>
                  <input
                    type="text"
                    placeholder="[LOCATION_TEXT] atau KELURAHAN SUKAMAJU - KECAMATAN CILODONG"
                    value={tempConfig.locationText || ''}
                    onChange={(e) => setTempConfig({ ...tempConfig, locationText: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                      Nama Kota: [CITY]
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="[CITY] atau Kota Depok"
                      value={tempConfig.kota ?? ''}
                      onChange={(e) => setTempConfig({ ...tempConfig, kota: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                      Informasi Kontak/WA: [CONTACT_INFO]
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="[CONTACT_INFO] atau Telp/WA: 0812-3456-7801"
                      value={tempConfig.kontakSekretariat ?? ''}
                      onChange={(e) => setTempConfig({ ...tempConfig, kontakSekretariat: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                    Detail Alamat Sekretariat: [ADDRESS_DETAIL]
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="[ADDRESS_DETAIL] atau Balai Pertemuan RW 08..."
                    value={tempConfig.alamatSekretariat ?? ''}
                    onChange={(e) => setTempConfig({ ...tempConfig, alamatSekretariat: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                  />
                </div>
              </div>

              {/* BAGIAN 3: JUDUL LAPORAN & PERIODE */}
              <div className="p-4 rounded-xl bg-[#EFF6FF]/60 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-[#1D4ED8] dark:text-sky-300 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                    3. Bagian Judul Laporan & Periode
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-sky-300">
                    Judul & Nomor
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                    Judul Laporan Tebal: [MAIN_REPORT_TITLE]
                  </label>
                  <input
                    type="text"
                    placeholder="[MAIN_REPORT_TITLE] atau LAPORAN REKAPITULASI DATA..."
                    value={tempConfig.mainReportTitle || ''}
                    onChange={(e) => setTempConfig({ ...tempConfig, mainReportTitle: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                      Nomor Laporan Lengkap: [REPORT_NUMBER_FULL]
                    </label>
                    <input
                      type="text"
                      placeholder="[REPORT_NUMBER_FULL] atau Nomor: 08/LAP-RW08/IX/2026"
                      value={tempConfig.reportNumberFull || ''}
                      onChange={(e) => setTempConfig({ ...tempConfig, reportNumberFull: e.target.value, nomorSurat: e.target.value })}
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                      Teks Periode Lengkap: [PERIOD_FULL]
                    </label>
                    <input
                      type="text"
                      placeholder="[PERIOD_FULL] atau Periode: Bulan September 2026"
                      value={tempConfig.periodFull || ''}
                      onChange={(e) => setTempConfig({ ...tempConfig, periodFull: e.target.value, periodeBulan: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                    />
                  </div>
                </div>
              </div>

              {/* BAGIAN 4: EDIT NAMA RW (MENGUBAH NAMA KETUA RW & PENANDATANGAN) */}
              <div className="p-4 rounded-xl bg-[#EFF6FF]/60 dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-[#1D4ED8] dark:text-sky-300 flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                    4. Pengesahan & Tanda Tangan
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[#1D4ED8] dark:text-sky-300">
                    Edit Nama RW
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                      Nama Ketua RW Lengkap & Gelar
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="H. Bambang Sutrisno, M.Si"
                      value={tempConfig.namaKetuaRW ?? ''}
                      onChange={(e) => setTempConfig({ ...tempConfig, namaKetuaRW: e.target.value })}
                      className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                      Nama Sekretaris RW Lengkap & Gelar
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Siti Nurhaliza, S.AP"
                      value={tempConfig.namaSekretarisRW ?? ''}
                      onChange={(e) => setTempConfig({ ...tempConfig, namaSekretarisRW: e.target.value })}
                      className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1D4ED8] dark:text-sky-300 mb-1">
                    NIP / Kode Registrasi Sekretaris
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="RW08-003"
                    value={tempConfig.nipSekretaris ?? ''}
                    onChange={(e) => setTempConfig({ ...tempConfig, nipSekretaris: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-[#DBEAFE] dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-[#1D4ED8]"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleResetToDefault}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset ke Default
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsConfigModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="sim-btn-primary flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E3A8A] rounded-xl shadow-md shadow-[#1D4ED8]/25 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    Terapkan Konfigurasi Laporan
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
