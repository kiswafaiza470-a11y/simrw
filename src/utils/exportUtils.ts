import * as XLSX from 'xlsx-js-style';
import {
  PengurusRW,
  JumantikRecord,
  DasawismaRecord,
  KeamananRecord,
  KebersihanRecord,
  AsetRW,
  PeminjamanAset,
  EvaluasiKinerja,
} from '../types';

// Palette Soft Green / Hijau Pastel
const COLORS = {
  headerBg: 'BFD8C0',     // Hijau pastel untuk header tabel kolom
  headerText: '1E3F20',   // Hijau tua kontras untuk teks header
  titleBg: 'DDEBDD',      // Hijau soft lembut untuk judul banner & ringkasan
  titleText: '1E3F20',    // Hijau tua gelap untuk judul
  subTitleBg: 'F3F8F3',   // Hijau sangat lembut untuk subjudul
  subTitleText: '4A7C59', // Hijau medium untuk teks pelengkap
  borderHeader: '9BBDA0', // Garis batas hijau pastel
  borderData: 'DDEBDD',   // Garis batas sel data lembut
  rowEven: 'FFFFFF',      // Putih bersih
  rowOdd: 'F7FAF7',       // Hijau mint sangat lembut berselang-seling
  dataText: '1F2937',     // Teks data gelap terbaca jelas
  summaryBg: 'DDEBDD',    // Baris total / ringkasan
  summaryText: '1E3F20',  // Teks baris total tebal
};

const titleStyle = {
  fill: { fgColor: { rgb: COLORS.titleBg } },
  font: { name: 'Arial', sz: 12, bold: true, color: { rgb: COLORS.titleText } },
  alignment: { horizontal: 'center', vertical: 'center' },
};

const subTitleStyle = {
  fill: { fgColor: { rgb: COLORS.subTitleBg } },
  font: { name: 'Arial', sz: 9, italic: true, color: { rgb: COLORS.subTitleText } },
  alignment: { horizontal: 'center', vertical: 'center' },
};

const headerStyle = {
  fill: { fgColor: { rgb: COLORS.headerBg } },
  font: { name: 'Arial', sz: 10, bold: true, color: { rgb: COLORS.headerText } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: {
    top: { style: 'thin', color: { rgb: COLORS.borderHeader } },
    bottom: { style: 'medium', color: { rgb: COLORS.borderHeader } },
    left: { style: 'thin', color: { rgb: COLORS.borderHeader } },
    right: { style: 'thin', color: { rgb: COLORS.borderHeader } },
  },
};

const summaryRowStyle = {
  fill: { fgColor: { rgb: COLORS.summaryBg } },
  font: { name: 'Arial', sz: 10, bold: true, color: { rgb: COLORS.summaryText } },
  alignment: { vertical: 'center' },
  border: {
    top: { style: 'thin', color: { rgb: COLORS.borderHeader } },
    bottom: { style: 'double', color: { rgb: COLORS.borderHeader } },
    left: { style: 'thin', color: { rgb: COLORS.borderHeader } },
    right: { style: 'thin', color: { rgb: COLORS.borderHeader } },
  },
};

function createStyledSheet(
  sheetTitle: string,
  subTitle: string,
  headers: string[],
  rows: (string | number)[][],
  colWidths: number[],
  summaryRow?: (string | number)[]
) {
  const wsData: any[][] = [
    [sheetTitle],
    [subTitle],
    [], // Spacer row
    headers,
    ...rows,
  ];

  if (summaryRow) {
    wsData.push(summaryRow);
  }

  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Set merged title & subtitle
  const lastColIdx = Math.max(0, headers.length - 1);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastColIdx } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastColIdx } },
  ];

  // Apply Title & Subtitle Style
  ws['A1'].s = titleStyle;
  ws['A2'].s = subTitleStyle;

  // Header row styling (row index 3)
  for (let c = 0; c < headers.length; c++) {
    const cellRef = XLSX.utils.encode_cell({ r: 3, c });
    if (ws[cellRef]) ws[cellRef].s = headerStyle;
  }

  // Data rows styling (starting row index 4)
  const dataRowCount = rows.length;
  for (let r = 4; r < 4 + dataRowCount; r++) {
    const isOdd = (r - 4) % 2 === 1;
    const rowBg = isOdd ? COLORS.rowOdd : COLORS.rowEven;

    for (let c = 0; c < headers.length; c++) {
      const cellRef = XLSX.utils.encode_cell({ r, c });
      if (ws[cellRef]) {
        const val = ws[cellRef].v;
        const isNum = typeof val === 'number';
        const isNoCol = c === 0;

        ws[cellRef].s = {
          fill: { fgColor: { rgb: rowBg } },
          font: { name: 'Arial', sz: 9.5, color: { rgb: COLORS.dataText } },
          alignment: {
            vertical: 'center',
            horizontal: isNoCol || isNum ? 'center' : 'left',
          },
          border: {
            top: { style: 'thin', color: { rgb: COLORS.borderData } },
            bottom: { style: 'thin', color: { rgb: COLORS.borderData } },
            left: { style: 'thin', color: { rgb: COLORS.borderData } },
            right: { style: 'thin', color: { rgb: COLORS.borderData } },
          },
        };
      }
    }
  }

  // Summary Row styling if exists
  if (summaryRow) {
    const sumRowIdx = 4 + dataRowCount;
    for (let c = 0; c < headers.length; c++) {
      const cellRef = XLSX.utils.encode_cell({ r: sumRowIdx, c });
      if (ws[cellRef]) {
        ws[cellRef].s = {
          ...summaryRowStyle,
          alignment: {
            vertical: 'center',
            horizontal: c === 0 || c >= headers.length - 2 ? 'center' : 'left',
          },
        };
      }
    }
  }

  // Column widths
  ws['!cols'] = colWidths.map((wch) => ({ wch }));

  return ws;
}

export const exportToExcel = (data: {
  pengurus: PengurusRW[];
  jumantik: JumantikRecord[];
  dasawisma: DasawismaRecord[];
  keamanan: KeamananRecord[];
  kebersihan: KebersihanRecord[];
  aset: AsetRW[];
  peminjaman: PeminjamanAset[];
  evaluasi: EvaluasiKinerja[];
}) => {
  const wb = XLSX.utils.book_new();
  const dateStr = new Date().toISOString().split('T')[0];
  const subTitleText = `SIM-RW 08 Sukamaju • Dokumen Laporan Rekapitulasi Resmi | Tanggal Ekspor: ${dateStr}`;

  // 1. Ringkasan Eksekutif (Executive Summary Sheet)
  const totalKK = data.dasawisma.reduce((acc, c) => acc + (c.jumlahKK || 0), 0);
  const totalJiwa = data.dasawisma.reduce((acc, c) => acc + (c.jumlahJiwa || 0), 0);
  const totalBalita = data.dasawisma.reduce((acc, c) => acc + (c.jumlahBalita || 0), 0);
  const totalDiperiksa = data.jumantik.length;
  const rumahBebas = data.jumantik.filter((j) => !j.temuanJentik).length;
  const abjTotal = totalDiperiksa > 0 ? ((rumahBebas / totalDiperiksa) * 100).toFixed(1) : '100';
  const totalSampah = data.kebersihan.reduce((acc, c) => acc + (c.volumeSampahEst || 0), 0);
  const totalAset = data.aset.reduce((acc, c) => acc + (c.jumlahTotal || 0), 0);
  const totalTersedia = data.aset.reduce((acc, c) => acc + (c.jumlahTersedia || 0), 0);

  const ringkasanHeaders = ['No', 'Bidang / Sektor', 'Indikator Utama', 'Capaian Terkini', 'Standar / Target', 'Status Evaluasi'];
  const ringkasanRows = [
    [1, 'Kependudukan & Keluarga', 'Total Kepala Keluarga (KK)', `${totalKK} KK`, '100% Tercatat', 'Terdata di Dasawisma PKK'],
    [2, 'Kependudukan & Penduduk', 'Total Penduduk (Jiwa)', `${totalJiwa} Jiwa`, '-', `Balita: ${totalBalita} Anak`],
    [3, 'Kesehatan Lingkungan', 'Angka Bebas Jentik (ABJ)', `${abjTotal}%`, '>= 95% (Kemenkes)', Number(abjTotal) >= 95 ? 'Memenuhi Standar' : 'Perlu Peningkatan PSN'],
    [4, 'Kamtibmas & Siskamling', 'Roster Linmas Aktif', `${data.keamanan.length} Personel`, '24 Jam (3 Shift)', 'Situasi Terkendali & Kondusif'],
    [5, 'Kebersihan & TPS', 'Volume Sampah Terangkut', `${totalSampah.toLocaleString('id-ID')} kg`, 'Terjadwal Rutin', 'Armada Berjalan Lancar'],
    [6, 'Sarana & Aset Fasilitas', 'Total Inventaris RW', `${totalAset} Unit`, `${totalTersedia} Unit Siap Pinjam`, `${data.peminjaman.length} Peminjaman Aktif`],
  ];
  const wsRingkasan = createStyledSheet(
    'RINGKASAN EKSEKUTIF INDIKATOR KUNCI RW 08',
    subTitleText,
    ringkasanHeaders,
    ringkasanRows,
    [8, 26, 28, 22, 22, 30]
  );
  XLSX.utils.book_append_sheet(wb, wsRingkasan, 'Ringkasan Eksekutif');

  // 2. Pengurus Sheet
  const pengurusHeaders = [
    'No',
    'Nama Lengkap',
    'Jabatan',
    'Wilayah RT',
    'No. WhatsApp',
    'Email',
    'Masa Bakti',
    'Status',
    'Kehadiran Rapat',
    'Tupoksi Utama',
  ];
  const pengurusRows = data.pengurus.map((p, idx) => [
    idx + 1,
    p.nama,
    p.jabatan,
    p.rt,
    p.noHp,
    p.email,
    p.periode,
    p.statusKeaktifan,
    `${p.kehadiranRapatPersen}%`,
    p.tugasUtama,
  ]);
  const wsPengurus = createStyledSheet(
    'DAFTAR PENGURUS & STRUKTUR ORGANISASI RW 08',
    subTitleText,
    pengurusHeaders,
    pengurusRows,
    [8, 25, 20, 14, 18, 25, 16, 12, 16, 35]
  );
  XLSX.utils.book_append_sheet(wb, wsPengurus, 'Pengurus RW');

  // 3. Jumantik Sheet
  const jumantikHeaders = [
    'No',
    'Tanggal',
    'Wilayah RT',
    'Kader Jumantik',
    'Kepala Keluarga',
    'Alamat Rumah',
    'Status Jentik',
    'Lokasi Positif Jentik',
    'Tindakan 3M Plus',
    'Catatan',
  ];
  const jumantikRows = data.jumantik.map((j, idx) => [
    idx + 1,
    j.tanggal,
    j.rt,
    j.petugasJumantik,
    j.kepalaKeluarga,
    j.alamat,
    j.statusRumah,
    j.lokasiJentik.join(', ') || '-',
    j.tindakan,
    j.catatan,
  ]);
  const jumantikSummary = [
    'TOTAL',
    `${data.jumantik.length} Rumah Diperiksa`,
    '-',
    '-',
    '-',
    '-',
    `ABJ: ${abjTotal}%`,
    `${data.jumantik.filter((j) => j.temuanJentik).length} Positif`,
    '-',
    '-',
  ];
  const wsJumantik = createStyledSheet(
    'LAPORAN PEMANTAUAN JUMANTIK & ANGKA BEBAS JENTIK (ABJ)',
    subTitleText,
    jumantikHeaders,
    jumantikRows,
    [8, 14, 14, 22, 22, 30, 18, 22, 25, 25],
    jumantikSummary
  );
  XLSX.utils.book_append_sheet(wb, wsJumantik, 'Pemantauan Jumantik');

  // 4. Dasawisma & PKK Sheet
  const dasawismaHeaders = [
    'No',
    'Nama Kelompok',
    'Wilayah RT',
    'Ketua Dasawisma',
    'Kontak WA',
    'Jumlah KK',
    'Total Jiwa',
    'Jumlah Balita',
    'Risiko Stunting',
    'Jumlah Lansia',
    'Ibu Hamil',
    'Jamban Sehat',
    'Sampah Terpilah',
    'Kegiatan PKK Aktif',
  ];
  const dasawismaRows = data.dasawisma.map((d, idx) => [
    idx + 1,
    d.namaKelompok,
    d.rt,
    d.ketuaDasawisma,
    d.noHpKetua,
    d.jumlahKK,
    d.jumlahJiwa,
    d.jumlahBalita,
    d.balitaStuntingRisk,
    d.jumlahLansia,
    d.jumlahIbuHamil,
    d.pemilikanJambanSehat,
    d.tempatSampahTerpilah,
    d.kegiatanAktif.join(', '),
  ]);
  const dasawismaSummary = [
    'TOTAL',
    `${data.dasawisma.length} Kelompok`,
    '-',
    '-',
    '-',
    totalKK,
    totalJiwa,
    totalBalita,
    data.dasawisma.reduce((acc, c) => acc + (c.balitaStuntingRisk || 0), 0),
    data.dasawisma.reduce((acc, c) => acc + (c.jumlahLansia || 0), 0),
    data.dasawisma.reduce((acc, c) => acc + (c.jumlahIbuHamil || 0), 0),
    '-',
    '-',
    '-',
  ];
  const wsDasawisma = createStyledSheet(
    'DATA KEPENDUDUKAN, GIZI BALITA & DASAWISMA PKK',
    subTitleText,
    dasawismaHeaders,
    dasawismaRows,
    [8, 24, 14, 22, 18, 14, 14, 14, 16, 14, 14, 16, 16, 30],
    dasawismaSummary
  );
  XLSX.utils.book_append_sheet(wb, wsDasawisma, 'Dasawisma & PKK');

  // 5. Keamanan Linmas Sheet
  const keamananHeaders = [
    'No',
    'Tanggal',
    'Nama Petugas',
    'Regu',
    'Shift',
    'Pos Penjagaan',
    'Status Kehadiran',
    'Kondisi Kamtibmas',
    'Catatan Patroli',
    'No. HP',
  ];
  const keamananRows = data.keamanan.map((k, idx) => [
    idx + 1,
    k.tanggal,
    k.namaPetugas,
    k.regu,
    k.shift,
    k.lokasiPos,
    k.statusKehadiran,
    k.kondisiKeamanan,
    k.catatanPatroli,
    k.noHp,
  ]);
  const wsKeamanan = createStyledSheet(
    'BUKU LOG PATROLI, SHIFT SISKAMLING & LINMAS',
    subTitleText,
    keamananHeaders,
    keamananRows,
    [8, 14, 22, 14, 18, 22, 18, 20, 30, 18]
  );
  XLSX.utils.book_append_sheet(wb, wsKeamanan, 'Log Keamanan Linmas');

  // 6. Kebersihan Sheet
  const kebersihanHeaders = [
    'No',
    'Tanggal',
    'Petugas / Koord',
    'Jenis Armada',
    'Rute Pelayanan',
    'Status Pengangkutan',
    'Volume Sampah (kg)',
    'Kondisi TPS',
    'Catatan Operasional',
  ];
  const kebersihanRows = data.kebersihan.map((kb, idx) => [
    idx + 1,
    kb.tanggal,
    kb.namaPetugas,
    kb.armada,
    kb.ruteJalur,
    kb.statusPelaksanaan,
    kb.volumeSampahEst,
    kb.kondisiTPS,
    kb.catatan,
  ]);
  const kebersihanSummary = [
    'TOTAL',
    '-',
    '-',
    '-',
    '-',
    '-',
    `${totalSampah.toLocaleString('id-ID')} kg`,
    '-',
    '-',
  ];
  const wsKebersihan = createStyledSheet(
    'DATA OPERASIONAL PENGANGKUTAN SAMPAH & STATUS TPS',
    subTitleText,
    kebersihanHeaders,
    kebersihanRows,
    [8, 14, 22, 20, 24, 22, 20, 20, 30],
    kebersihanSummary
  );
  XLSX.utils.book_append_sheet(wb, wsKebersihan, 'Kebersihan & TPS');

  // 7. Inventaris Aset Sheet
  const asetHeaders = [
    'No',
    'Kode Aset',
    'Nama Barang',
    'Kategori',
    'Total Unit',
    'Tersedia (Ready)',
    'Kondisi Fisik',
    'Lokasi Simpan',
    'Penanggung Jawab',
  ];
  const asetRows = data.aset.map((a, idx) => [
    idx + 1,
    a.kodeAset,
    a.namaBarang,
    a.kategori,
    a.jumlahTotal,
    a.jumlahTersedia,
    a.kondisi,
    a.lokasiSimpan,
    a.penanggungJawab,
  ]);
  const asetSummary = [
    'TOTAL',
    '-',
    `${data.aset.length} Jenis Barang`,
    '-',
    totalAset,
    totalTersedia,
    '-',
    '-',
    '-',
  ];
  const wsAset = createStyledSheet(
    'INVENTARISASI ASET & FASILITAS SARPRAS RW',
    subTitleText,
    asetHeaders,
    asetRows,
    [8, 16, 26, 18, 14, 16, 16, 22, 22],
    asetSummary
  );
  XLSX.utils.book_append_sheet(wb, wsAset, 'Inventaris Aset RW');

  // 8. Evaluasi Kinerja Sheet
  const evaluasiHeaders = [
    'No',
    'Nama Personel',
    'Divisi Penugasan',
    'Periode',
    'Disiplin (25%)',
    'Kualitas (35%)',
    'Inisiatif (20%)',
    'Kepuasan (20%)',
    'Skor Akhir',
    'Predikat',
    'Catatan Evaluasi',
    'Penilai',
  ];
  const evaluasiRows = data.evaluasi.map((e, idx) => [
    idx + 1,
    e.nama,
    e.roleTipe,
    e.periodeBulan,
    e.nilaiKedisiplinan,
    e.nilaiKualitasKerja,
    e.nilaiInisiatifRespon,
    e.nilaiKepuasanWarga,
    e.skorAkhir,
    e.predikat,
    e.catatanEvaluasi,
    e.dievaluasiOleh,
  ]);
  const wsEvaluasi = createStyledSheet(
    'EVALUASI KINERJA & PENILAIAN OBJEKTIF PENGURUS/KADER',
    subTitleText,
    evaluasiHeaders,
    evaluasiRows,
    [8, 24, 20, 16, 14, 14, 14, 14, 14, 16, 30, 20]
  );
  XLSX.utils.book_append_sheet(wb, wsEvaluasi, 'Evaluasi Kinerja');

  // Write file
  XLSX.writeFile(wb, `Laporan_SIM-RW08_Terpadu_${dateStr}.xlsx`);
};
