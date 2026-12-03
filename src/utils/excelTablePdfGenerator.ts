import { jsPDF } from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';
import {
  LaporanConfig,
  PengurusRW,
  JumantikRecord,
  DasawismaRecord,
  KeamananRecord,
  KebersihanRecord,
  AsetRW,
  PeminjamanAset,
  EvaluasiKinerja,
} from '../types';

export interface GenerateExcelTablePDFOptions {
  laporanConfig: LaporanConfig;
  pengurusList: PengurusRW[];
  jumantikList: JumantikRecord[];
  dasawismaList: DasawismaRecord[];
  keamananList: KeamananRecord[];
  kebersihanList: KebersihanRecord[];
  asetList: AsetRW[];
  peminjamanList: PeminjamanAset[];
  evaluasiList: EvaluasiKinerja[];
  orientation?: 'landscape' | 'portrait';
  filename?: string;
  onProgress?: (step: string) => void;
}

/**
 * Generates an Excel-styled PDF report with vector gridlines, clean borders,
 * prominent Kop Surat, and multi-table data sheets in a professional SIM-RW 08 blue palette.
 */
export async function generateExcelTablePDF(
  options: GenerateExcelTablePDFOptions
): Promise<boolean> {
  const {
    laporanConfig: cfg,
    pengurusList,
    jumantikList,
    dasawismaList,
    keamananList,
    kebersihanList,
    asetList,
    peminjamanList,
    evaluasiList,
    orientation = 'landscape',
    onProgress,
  } = options;

  try {
    if (onProgress) onProgress('Membuat dokumen PDF berformat tabel...');

    // Initialize jsPDF with selected orientation (landscape recommended for Excel-like multi-column tables)
    const doc = new jsPDF({
      orientation,
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12; // 12mm margins

    // Calculate aggregated summary metrics
    const totalKK = dasawismaList.reduce((acc, c) => acc + (c.jumlahKK || 0), 0);
    const totalJiwa = dasawismaList.reduce((acc, c) => acc + (c.jumlahJiwa || 0), 0);
    const totalBalita = dasawismaList.reduce((acc, c) => acc + (c.jumlahBalita || 0), 0);
    const totalLansia = dasawismaList.reduce((acc, c) => acc + (c.jumlahLansia || 0), 0);
    const totalIbuHamil = dasawismaList.reduce((acc, c) => acc + (c.jumlahIbuHamil || 0), 0);

    const totalDiperiksa = jumantikList.length;
    const rumahBebas = jumantikList.filter((j) => !j.temuanJentik).length;
    const abjTotal = totalDiperiksa > 0 ? Number(((rumahBebas / totalDiperiksa) * 100).toFixed(1)) : 100;

    const totalSampah = kebersihanList.reduce((acc, c) => acc + (c.volumeSampahEst || 0), 0);
    const totalAset = asetList.reduce((acc, c) => acc + (c.jumlahTotal || 0), 0);
    const totalTersedia = asetList.reduce((acc, c) => acc + (c.jumlahTersedia || 0), 0);

    // ==========================================
    // 1. KOP SURAT RESMI DI BAGIAN ATAS
    // ==========================================
    if (onProgress) onProgress('Menyusun Kop Surat dan Kepala Dokumen...');

    let currentY = 12;

    const isTemplate = cfg.useTemplateVariables ?? true;
    const rwId = cfg.nomorRW || (isTemplate ? '[RW_ID]' : '08');
    const managementTitle = cfg.managementTitle || (isTemplate ? '[MANAGEMENT_TITLE]' : 'PENGURUS RUKUN WARGA');
    const locationText = cfg.locationText || (isTemplate ? '[LOCATION_TEXT]' : `${cfg.kelurahan.toUpperCase()} - ${cfg.kecamatan.toUpperCase()}`);
    const city = cfg.kota || (isTemplate ? '[CITY]' : 'Kota Depok');
    const addressDetail = cfg.alamatSekretariat || (isTemplate ? '[ADDRESS_DETAIL]' : 'Balai Pertemuan RW 08 Jl. Anggrek Raya No. 01');
    const contactInfo = cfg.kontakSekretariat || (isTemplate ? '[CONTACT_INFO]' : 'Telp/WA: 0812-3456-7801');
    const mainReportTitle = cfg.mainReportTitle || (isTemplate ? '[MAIN_REPORT_TITLE]' : 'LAPORAN REKAPITULASI DATA & KINERJA BULANAN');
    const reportNumberFull = cfg.reportNumberFull || (isTemplate ? '[REPORT_NUMBER_FULL]' : (cfg.nomorSurat?.startsWith('Nomor:') ? cfg.nomorSurat : `Nomor: ${cfg.nomorSurat}`));
    const periodFull = cfg.periodFull || (isTemplate ? '[PERIOD_FULL]' : (cfg.periodeBulan?.startsWith('Periode:') ? cfg.periodeBulan : `Periode: ${cfg.periodeBulan}`));

    // Logo / Badge Ikon Bulat Biru Utama (#1D4ED8)
    doc.setFillColor(29, 78, 216); // #1D4ED8
    doc.circle(margin + 9, currentY + 9, 8.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(rwId.length > 4 ? 7.5 : 12);
    doc.text(rwId, margin + 9, currentY + 11.5, { align: 'center' });

    // Kop Surat Texts
    const textCenterX = pageWidth / 2 + 5;
    doc.setTextColor(30, 58, 138); // #1E3A8A
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(`${managementTitle} ${rwId}`, textCenterX, currentY + 4, { align: 'center' });

    doc.setFontSize(9.5);
    doc.setTextColor(29, 78, 216); // #1D4ED8
    doc.text(locationText, textCenterX, currentY + 9, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(37, 99, 235); // #2563EB
    doc.text(
      `${city} • ${addressDetail} • ${contactInfo}`,
      textCenterX,
      currentY + 14,
      { align: 'center' }
    );

    // Garis Ganda Pembatas Kop Surat (Double Line Border) - Biru Utama
    currentY += 21;
    doc.setDrawColor(29, 78, 216);
    doc.setLineWidth(0.8);
    doc.line(margin, currentY, pageWidth - margin, currentY);
    doc.setLineWidth(0.2);
    doc.line(margin, currentY + 1.2, pageWidth - margin, currentY + 1.2);

    currentY += 5;

    // Judul & Nomor Dokumen Laporan
    doc.setTextColor(30, 58, 138);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(mainReportTitle, pageWidth / 2, currentY, { align: 'center' });

    currentY += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(37, 99, 235);
    doc.text(
      `${reportNumberFull}  |  ${periodFull}`,
      pageWidth / 2,
      currentY,
      { align: 'center' }
    );

    currentY += 6;

    // Excel-like table shared styling configuration with SIM-RW 08 blue palette
    const excelThemeOptions = {
      theme: 'grid' as const,
      styles: {
        fontSize: 7.5,
        cellPadding: 2,
        textColor: [30, 58, 138] as [number, number, number], // #1E3A8A teks biru tua terbaca jelas
        lineColor: [191, 219, 254] as [number, number, number], // #BFDBFE garis batas biru lembut
        lineWidth: 0.15,
        overflow: 'linebreak' as const,
        valign: 'middle' as const,
      },
      headStyles: {
        fillColor: [219, 234, 254] as [number, number, number], // #DBEAFE header biru lembut
        textColor: [30, 58, 138] as [number, number, number],   // #1E3A8A teks header biru tua tegas
        fontStyle: 'bold' as const,
        fontSize: 8,
        halign: 'center' as const,
        lineColor: [147, 197, 253] as [number, number, number], // #93C5FD
        lineWidth: 0.2,
      },
      alternateRowStyles: {
        fillColor: [239, 246, 255] as [number, number, number], // #EFF6FF selang-seling biru sangat lembut
      },
      margin: { left: margin, right: margin },
    };

    // ==========================================
    // 2. TABEL 1: RINGKASAN INDIKATOR KUNCI (KPI RW)
    // ==========================================
    if (onProgress) onProgress('Membuat Tabel Ringkasan Eksekutif...');

    const summaryRows: RowInput[] = [
      ['Kependudukan & Keluarga', 'Total Kepala Keluarga (KK)', `${totalKK} KK`, '100% Tercatat', 'Aktif & Terverifikasi Dasawisma'],
      ['Kependudukan & Penduduk', 'Total Penduduk (Jiwa)', `${totalJiwa} Jiwa`, '-', `Balita: ${totalBalita} | Lansia: ${totalLansia} | Bumil: ${totalIbuHamil}`],
      ['Kesehatan Lingkungan', 'Angka Bebas Jentik (ABJ)', `${abjTotal}%`, 'Standar Kemenkes >= 95%', abjTotal >= 95 ? 'Memenuhi Standar Nasional' : 'Perlu Peningkatan PSN 3M+'],
      ['Kamtibmas & Siskamling', 'Roster Penjagaan Linmas', `${keamananList.length} Petugas Terdaftar`, '24 Jam (3 Shift)', 'Situasi Terkendali & Kondusif'],
      ['Kebersihan & TPS', 'Volume Sampah Terangkut', `${totalSampah.toLocaleString('id-ID')} kg`, 'Terjadwal Rutin', 'Armada Angkut Berjalan Lancar'],
      ['Inventarisasi Aset', 'Total Sarana & Aset RW', `${totalAset} Unit`, `${totalTersedia} Unit Siap Pinjam`, `${peminjamanList.length} Transaksi Peminjaman Aktif`],
    ];

    autoTable(doc, {
      ...excelThemeOptions,
      startY: currentY,
      head: [['Bidang / Sektor', 'Indikator Kinerja', 'Capaian Terkini', 'Target / Standar', 'Catatan & Status Evaluasi']],
      body: summaryRows,
      headStyles: {
        ...excelThemeOptions.headStyles,
        fillColor: [191, 219, 254] as [number, number, number], // #BFDBFE soft blue header for summary
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 45 },
        1: { cellWidth: 55 },
        2: { halign: 'center', fontStyle: 'bold', cellWidth: 35 },
        3: { halign: 'center', cellWidth: 45 },
        4: { fontStyle: 'normal' },
      },
    });

    currentY = (doc as any).lastAutoTable.finalY + 7;

    // Helper to check if new table fits on page, else add page
    const checkPageFit = (neededHeight: number = 40) => {
      if (currentY + neededHeight > pageHeight - 20) {
        doc.addPage();
        currentY = 14;
        return true;
      }
      return false;
    };

    // ==========================================
    // 3. TABEL 2: KEPENDUDUKAN & DASAWISMA PKK PER RT
    // ==========================================
    if (dasawismaList.length > 0) {
      if (onProgress) onProgress('Membuat Tabel Kependudukan & Dasawisma...');
      checkPageFit(45);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.text('I. DATA REKAPITULASI DASAWISMA PKK & KEPENDUDUKAN PER RT', margin, currentY);
      currentY += 2.5;

      const dasawismaRows: RowInput[] = dasawismaList.map((d, index) => [
        index + 1,
        d.rt || '-',
        d.namaKelompok || '-',
        d.ketuaDasawisma || '-',
        d.jumlahKK || 0,
        d.jumlahJiwa || 0,
        d.jumlahBalita || 0,
        d.balitaStuntingRisk || 0,
        d.jumlahLansia || 0,
        d.jumlahIbuHamil || 0,
        d.bulanLaporan || '-',
      ]);

      // Add Total Summary row with pastel blue fill #DBEAFE
      dasawismaRows.push([
        { content: 'TOTAL KESELURUHAN', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
        { content: String(totalKK), styles: { halign: 'center', fontStyle: 'bold', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
        { content: String(totalJiwa), styles: { halign: 'center', fontStyle: 'bold', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
        { content: String(totalBalita), styles: { halign: 'center', fontStyle: 'bold', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
        { content: String(dasawismaList.reduce((acc, c) => acc + (c.balitaStuntingRisk || 0), 0)), styles: { halign: 'center', fontStyle: 'bold', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
        { content: String(totalLansia), styles: { halign: 'center', fontStyle: 'bold', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
        { content: String(totalIbuHamil), styles: { halign: 'center', fontStyle: 'bold', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
        { content: '-', styles: { halign: 'center', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
      ]);

      autoTable(doc, {
        ...excelThemeOptions,
        startY: currentY,
        head: [['No', 'RT', 'Kelompok Dasawisma', 'Ketua Kelompok', 'Jml KK', 'Jiwa', 'Balita', 'Risk Stunting', 'Lansia', 'Bumil', 'Bulan']],
        body: dasawismaRows,
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'center', cellWidth: 15, fontStyle: 'bold' },
          4: { halign: 'center' },
          5: { halign: 'center' },
          6: { halign: 'center' },
          7: { halign: 'center' },
          8: { halign: 'center' },
          9: { halign: 'center' },
          10: { halign: 'center' },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 7;
    }

    // ==========================================
    // 4. TABEL 3: PEMANTAUAN JUMANTIK & STATUS ABJ
    // ==========================================
    if (jumantikList.length > 0) {
      if (onProgress) onProgress('Membuat Tabel Pemantauan Jumantik...');
      checkPageFit(45);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.text(`II. HASIL PEMANTAUAN JENTIK NYAMUK (JUMANTIK) - ANGKA BEBAS JENTIK (ABJ): ${abjTotal}%`, margin, currentY);
      currentY += 2.5;

      const jumantikRows: RowInput[] = jumantikList.map((j, index) => [
        index + 1,
        j.tanggal || '-',
        j.rt || '-',
        j.petugasJumantik || '-',
        j.kepalaKeluarga || '-',
        j.alamat || '-',
        {
          content: j.temuanJentik ? 'POSITIF JENTIK' : 'BEBAS JENTIK',
          styles: {
            halign: 'center' as const,
            fontStyle: 'bold' as const,
            textColor: (j.temuanJentik ? [185, 28, 28] : [22, 101, 52]) as [number, number, number],
          },
        },
        j.tindakan || '-',
      ]);

      autoTable(doc, {
        ...excelThemeOptions,
        startY: currentY,
        head: [['No', 'Tanggal', 'RT', 'Petugas Kader', 'Kepala Keluarga', 'Alamat Rumah / Bangunan', 'Status Jentik', 'Tindakan 3M Plus']],
        body: jumantikRows,
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'center', cellWidth: 22 },
          2: { halign: 'center', cellWidth: 15, fontStyle: 'bold' },
          6: { halign: 'center', cellWidth: 32 },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 7;
    }

    // ==========================================
    // 5. TABEL 4: KEAMANAN & SISKAMLING (LINMAS)
    // ==========================================
    if (keamananList.length > 0) {
      if (onProgress) onProgress('Membuat Tabel Keamanan & Kamtibmas...');
      checkPageFit(40);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.text('III. ROSTER JAGA & KETENTERAMAN WARGA (LINMAS / SISKAMLING)', margin, currentY);
      currentY += 2.5;

      const keamananRows: RowInput[] = keamananList.map((k, index) => [
        index + 1,
        k.namaPetugas || '-',
        k.regu || '-',
        k.shift || '-',
        k.lokasiPos || '-',
        {
          content: k.statusKehadiran || '-',
          styles: { halign: 'center' as const, fontStyle: 'bold' as const, textColor: [30, 58, 138] as [number, number, number] },
        },
        k.kondisiKeamanan || '-',
        k.catatanPatroli || '-',
      ]);

      autoTable(doc, {
        ...excelThemeOptions,
        startY: currentY,
        head: [['No', 'Nama Petugas Linmas', 'Regu Jaga', 'Shift Waktu', 'Pos Pengamanan', 'Kehadiran', 'Kondisi Kamtibmas', 'Catatan Patroli']],
        body: keamananRows,
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          3: { halign: 'center' },
          5: { halign: 'center' },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 7;
    }

    // ==========================================
    // 6. TABEL 5: PENGELOLAAN KEBERSIHAN & SAMPAH TPS
    // ==========================================
    if (kebersihanList.length > 0) {
      if (onProgress) onProgress('Membuat Tabel Kebersihan & Pengangkutan Sampah...');
      checkPageFit(40);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.text('IV. DATA ARMADA KEBERSIHAN & PENGANGKUTAN SAMPAH TPS', margin, currentY);
      currentY += 2.5;

      const kebersihanRows: RowInput[] = kebersihanList.map((b, index) => [
        index + 1,
        b.ruteJalur || '-',
        b.namaPetugas || '-',
        b.armada || '-',
        `${(b.volumeSampahEst || 0).toLocaleString('id-ID')} kg`,
        b.kondisiTPS || '-',
        {
          content: b.statusPelaksanaan || '-',
          styles: { halign: 'center' as const, fontStyle: 'bold' as const, textColor: [30, 58, 138] as [number, number, number] },
        },
        b.catatan || '-',
      ]);

      // Add Total Row
      kebersihanRows.push([
        { content: 'TOTAL VOLUME SAMPAH', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
        { content: `${totalSampah.toLocaleString('id-ID')} kg`, styles: { halign: 'center', fontStyle: 'bold', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
        { content: '-', colSpan: 3, styles: { halign: 'center', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
      ]);

      autoTable(doc, {
        ...excelThemeOptions,
        startY: currentY,
        head: [['No', 'Rute / Wilayah Jalur', 'Petugas Pengangkut', 'Jenis Armada', 'Est. Volume', 'Kondisi TPS', 'Status Angkut', 'Keterangan']],
        body: kebersihanRows,
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          4: { halign: 'center', fontStyle: 'bold' },
          6: { halign: 'center' },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 7;
    }

    // ==========================================
    // 7. TABEL 6: INVENTARISASI ASET SARPRAS RW
    // ==========================================
    if (asetList.length > 0) {
      if (onProgress) onProgress('Membuat Tabel Inventaris Aset...');
      checkPageFit(40);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.text('V. INVENTARISASI ASET & FASILITAS SARPRAS RW', margin, currentY);
      currentY += 2.5;

      const asetRows: RowInput[] = asetList.map((a, index) => [
        index + 1,
        a.kodeAset || '-',
        a.namaBarang || '-',
        a.kategori || '-',
        a.jumlahTotal || 0,
        {
          content: String(a.jumlahTersedia || 0),
          styles: { halign: 'center' as const, fontStyle: 'bold' as const, textColor: [30, 58, 138] as [number, number, number] },
        },
        a.kondisi || '-',
        a.lokasiSimpan || '-',
        a.penanggungJawab || '-',
      ]);

      autoTable(doc, {
        ...excelThemeOptions,
        startY: currentY,
        head: [['No', 'Kode Aset', 'Nama Barang / Fasilitas', 'Kategori Aset', 'Total Unit', 'Siap Pinjam', 'Kondisi Fisik', 'Lokasi Simpan', 'Penanggung Jawab']],
        body: asetRows,
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'center', fontStyle: 'bold' },
          4: { halign: 'center' },
          5: { halign: 'center' },
          6: { halign: 'center' },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 7;
    }

    // ==========================================
    // 8. TABEL 7: EVALUASI KINERJA PENGURUS & KADER
    // ==========================================
    if (evaluasiList.length > 0) {
      if (onProgress) onProgress('Membuat Tabel Evaluasi Kinerja...');
      checkPageFit(38);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.text('VI. EVALUASI KINERJA PENGURUS, KADER & PETUGAS RW', margin, currentY);
      currentY += 2.5;

      const evaluasiRows: RowInput[] = evaluasiList.map((e, index) => [
        index + 1,
        e.nama || '-',
        e.roleTipe || '-',
        e.periodeBulan || '-',
        e.skorAkhir || 0,
        {
          content: e.predikat || '-',
          styles: { halign: 'center' as const, fontStyle: 'bold' as const },
        },
        e.catatanEvaluasi || '-',
        e.dievaluasiOleh || '-',
      ]);

      autoTable(doc, {
        ...excelThemeOptions,
        startY: currentY,
        head: [['No', 'Nama Personel', 'Divisi / Penugasan', 'Periode', 'Skor (0-100)', 'Predikat Kinerja', 'Catatan Evaluasi', 'Penilai']],
        body: evaluasiRows,
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          3: { halign: 'center' },
          4: { halign: 'center', fontStyle: 'bold' },
          5: { halign: 'center' },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 7;
    }

    // ==========================================
    // 9. BLOK PENGESAHAN & TANDA TANGAN RESMI
    // ==========================================
    if (onProgress) onProgress('Menyusun Tanda Tangan & Pengesahan Dokumen...');
    checkPageFit(42);

    const signBoxWidth = 80;
    const colLeftX = margin + 15;
    const colRightX = pageWidth - margin - signBoxWidth - 15;

    currentY += 4;

    // Kolom Kiri: Ketua RW
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(37, 99, 235);
    doc.text('Mengetahui & Menyetujui,', colLeftX + signBoxWidth / 2, currentY, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 58, 138);
    doc.text(`Ketua RW ${cfg.nomorRW}`, colLeftX + signBoxWidth / 2, currentY + 4.5, { align: 'center' });

    // Digital Stamp Graphic (Round Badge) - Primary Blue
    const stampY = currentY + 7.5;
    doc.setDrawColor(29, 78, 216);
    doc.setLineWidth(0.6);
    doc.circle(colLeftX + signBoxWidth / 2, stampY + 9, 8.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(29, 78, 216);
    doc.text(`PENGURUS RW ${cfg.nomorRW}`, colLeftX + signBoxWidth / 2, stampY + 8, { align: 'center' });
    doc.text('STEMPEL RESMI', colLeftX + signBoxWidth / 2, stampY + 11, { align: 'center' });

    // Nama Ketua RW
    const signBottomY = currentY + 28;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 58, 138);
    doc.text(cfg.namaKetuaRW, colLeftX + signBoxWidth / 2, signBottomY, { align: 'center' });
    // Underline
    const ketuaWidth = doc.getTextWidth(cfg.namaKetuaRW);
    doc.setLineWidth(0.3);
    doc.setDrawColor(29, 78, 216);
    doc.line(colLeftX + signBoxWidth / 2 - ketuaWidth / 2, signBottomY + 0.8, colLeftX + signBoxWidth / 2 + ketuaWidth / 2, signBottomY + 0.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(37, 99, 235);
    doc.text('Masa Bakti: 2024 - 2027', colLeftX + signBoxWidth / 2, signBottomY + 4.5, { align: 'center' });

    // Kolom Kanan: Sekretaris RW
    const cityClean = cfg.kelurahan.replace('Kelurahan ', '');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(37, 99, 235);
    doc.text(`${cityClean}, ${cfg.tanggalSurat}`, colRightX + signBoxWidth / 2, currentY, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 58, 138);
    doc.text(`Sekretaris RW ${cfg.nomorRW}`, colRightX + signBoxWidth / 2, currentY + 4.5, { align: 'center' });

    // Digital signature stroke
    doc.setFont('times', 'italic');
    doc.setFontSize(14);
    doc.setTextColor(37, 99, 235);
    doc.text(`~ ${cfg.namaSekretarisRW.split(',')[0]} ~`, colRightX + signBoxWidth / 2, stampY + 10, { align: 'center' });

    // Nama Sekretaris RW
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 58, 138);
    doc.text(cfg.namaSekretarisRW, colRightX + signBoxWidth / 2, signBottomY, { align: 'center' });
    const sekreWidth = doc.getTextWidth(cfg.namaSekretarisRW);
    doc.line(colRightX + signBoxWidth / 2 - sekreWidth / 2, signBottomY + 0.8, colRightX + signBoxWidth / 2 + sekreWidth / 2, signBottomY + 0.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(37, 99, 235);
    doc.text(`NIP / Reg: ${cfg.nipSekretaris}`, colRightX + signBoxWidth / 2, signBottomY + 4.5, { align: 'center' });

    // ==========================================
    // 10. PAGE FOOTERS (PAGE X OF Y)
    // ==========================================
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(37, 99, 235);

      // Footer divider
      doc.setDrawColor(191, 219, 254);
      doc.setLineWidth(0.2);
      doc.line(margin, pageHeight - 8, pageWidth - margin, pageHeight - 8);

      // Left footer
      doc.text(
        `SIM-RW Terpadu • Laporan Resmi RW ${cfg.nomorRW} (${cfg.periodeBulan})`,
        margin,
        pageHeight - 5
      );

      // Right footer
      doc.text(
        `Halaman ${p} dari ${totalPages}`,
        pageWidth - margin,
        pageHeight - 5,
        { align: 'right' }
      );
    }

    // Direct save / download to client device
    if (onProgress) onProgress('Menyelesaikan dan mengunduh berkas PDF...');
    const filename =
      options.filename ||
      `Laporan_Tabel_Excel_RW${cfg.nomorRW.replace(/[^a-zA-Z0-9]/g, '')}_${cfg.periodeBulan.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

    doc.save(filename);
    return true;
  } catch (err) {
    console.error('[generateExcelTablePDF] Gagal membuat PDF tabel:', err);
    throw err;
  }
}
