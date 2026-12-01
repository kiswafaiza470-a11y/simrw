import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PengajuanSuratRecord } from '../types';

interface KopSettings {
  appName?: string;
  rwCode?: string;
  kelurahan?: string;
  kecamatan?: string;
  kota?: string;
}

function formatTanggalID(isoOrDate?: string): string {
  if (!isoOrDate) return '-';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function downloadOfficialSuratPdf(
  surat: PengajuanSuratRecord,
  settings?: KopSettings
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const rwCode = settings?.rwCode || '08';
  const kelurahan = (settings?.kelurahan || 'Kelurahan Sukamaju').toUpperCase();
  const kecamatan = (settings?.kecamatan || 'Kecamatan Cimahi Tengah').toUpperCase();
  const kota = (settings?.kota || 'Kota Cimahi').toUpperCase();

  // Official Blue Top Accent Bar
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, pageWidth, 6, 'F');

  // Kop Surat Header
  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`RUKUN WARGA ${rwCode} • ${kelurahan}`, pageWidth / 2, 18, { align: 'center' });

  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`${kecamatan} • ${kota}`, pageWidth / 2, 24, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Sekretariat: Balai Warga RW ${rwCode} Sukamaju • Layanan Administrasi Kependudukan Terpadu`,
    pageWidth / 2,
    30,
    { align: 'center' }
  );

  // Double horizontal border
  doc.setDrawColor(29, 78, 216);
  doc.setLineWidth(0.9);
  doc.line(18, 34, pageWidth - 18, 34);
  doc.setLineWidth(0.3);
  doc.line(18, 35.5, pageWidth - 18, 35.5);

  // Title & Document Number
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('SURAT PENGANTAR RESMI', pageWidth / 2, 47, { align: 'center' });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.line(pageWidth / 2 - 35, 48.8, pageWidth / 2 + 35, 48.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(29, 78, 216);
  doc.text(
    `Nomor: ${surat.nomorSurat || `DRAFT/RW${rwCode}/${new Date().getFullYear()}`}`,
    pageWidth / 2,
    55,
    { align: 'center' }
  );

  // Opening paragraph
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  const introText = `Yang bertanda tangan di bawah ini, Pengurus Rukun Warga ${rwCode} ${settings?.kelurahan || 'Kelurahan Sukamaju'}, ${settings?.kecamatan || 'Kecamatan Cimahi Tengah'}, ${settings?.kota || 'Kota Cimahi'}, dengan ini menerangkan bahwa warga tersebut di bawah ini adalah benar penduduk yang berdomisili di lingkungan kami:`;
  const splitIntro = doc.splitTextToSize(introText, pageWidth - 36);
  doc.text(splitIntro, 18, 66);

  // Structured applicant details table
  autoTable(doc, {
    startY: 66 + splitIntro.length * 5.2 + 4,
    margin: { left: 18, right: 18 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 10,
      cellPadding: { top: 3.5, bottom: 3.5, left: 4, right: 4 },
      textColor: [30, 41, 59],
      lineColor: [219, 234, 254],
      lineWidth: 0.3,
    },
    columnStyles: {
      0: { cellWidth: 52, fontStyle: 'bold', fillColor: [239, 246, 255], textColor: [30, 58, 138] },
      1: { cellWidth: 'auto' },
    },
    body: [
      ['Nama Lengkap Pemohon', surat.namaPemohon || '-'],
      ['Nomor Induk Kependudukan', surat.nikPemohon || '-'],
      ['Wilayah Domisili', `${surat.rt || '-'} / RW ${rwCode}`],
      ['Nomor Telepon / WhatsApp', surat.noHpPemohon || '-'],
      ['Jenis Surat Pengantar', surat.jenisSurat || '-'],
      ['Keperluan / Keterangan', surat.keperluan || '-'],
      ['Tanggal Pengajuan', formatTanggalID(surat.tanggalPengajuan)],
      ['Tanggal Verifikasi', formatTanggalID(surat.tanggalVerifikasi || surat.tanggalPengajuan)],
      ['Status Administrasi', `${surat.status} (Terverifikasi Digital)`],
    ],
  });

  const afterTableY = (doc as any).lastAutoTable?.finalY || 175;

  // Closing note
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  const closingText =
    'Demikian Surat Pengantar ini diterbitkan agar dapat dipergunakan sebagaimana mestinya oleh yang bersangkutan untuk pengurusan administrasi lebih lanjut.';
  const splitClosing = doc.splitTextToSize(closingText, pageWidth - 36);
  doc.text(splitClosing, 18, afterTableY + 10);

  if (surat.catatanVerifikator) {
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(191, 219, 254);
    doc.roundedRect(18, afterTableY + 23, pageWidth - 36, 16, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(29, 78, 216);
    doc.text('Catatan Verifikator:', 22, afterTableY + 28.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(doc.splitTextToSize(surat.catatanVerifikator, pageWidth - 44), 22, afterTableY + 34);
  }

  // Signature block on bottom right
  const sigY = afterTableY + (surat.catatanVerifikator ? 50 : 34);
  const sigX = pageWidth - 78;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `${settings?.kota?.replace(/^Kota\s+/i, '') || 'Cimahi'}, ${formatTanggalID(surat.tanggalVerifikasi || surat.tanggalPengajuan)}`,
    sigX,
    sigY
  );
  doc.setFont('helvetica', 'bold');
  doc.text(`Pengurus RW ${rwCode} Sukamaju`, sigX, sigY + 6);

  // Digital verification stamp badge
  doc.setDrawColor(29, 78, 216);
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(sigX, sigY + 10, 56, 14, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(29, 78, 216);
  doc.text('TERVERIFIKASI DIGITAL', sigX + 28, sigY + 16, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Ref: ${surat.id}`, sigX + 28, sigY + 21, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(surat.verifikatorNama || `Ketua RW ${rwCode}`, sigX, sigY + 32);

  // Footer
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Dokumen diterbitkan secara resmi melalui ${settings?.appName || 'SIM-RW 08 Terpadu'}`,
    pageWidth / 2,
    doc.internal.pageSize.getHeight() - 10,
    { align: 'center' }
  );

  const safeNomor = (surat.nomorSurat || surat.id).replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Surat_Pengantar_${safeNomor}.pdf`);
}
