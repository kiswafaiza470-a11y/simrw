import jsPDF from 'jspdf';
import { PaymentReceiptData } from '../types';

export function downloadPaymentReceiptPdf(receipt: PaymentReceiptData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const isSimulation =
    receipt.isSimulation !== undefined
      ? Boolean(receipt.isSimulation)
      : receipt.gatewayProvider === 'simulasi' || receipt.gatewayProvider === 'SIMULASI DIGITAL';

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const margin = 18;
  const contentWidth = pageWidth - margin * 2; // 174mm

  // =========================================================================
  // 1. HEADER SIM-RW BANNER
  // =========================================================================
  const bannerY = 13;
  const bannerHeight = 34;
  doc.setFillColor(29, 78, 216); // #1D4ED8 (SIM-RW primary blue)
  doc.roundedRect(margin, bannerY, contentWidth, bannerHeight, 4, 4, 'F');

  // SIM-RW Emblem Box on left inside banner
  const emblemX = margin + 7;
  const emblemY = bannerY + 8;
  const emblemSize = 18;
  doc.setFillColor(37, 99, 235);
  doc.setDrawColor(147, 197, 253);
  doc.setLineWidth(0.35);
  doc.roundedRect(emblemX, emblemY, emblemSize, emblemSize, 3, 3, 'FD');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('SIM-RW', emblemX + emblemSize / 2, emblemY + 7.5, { align: 'center' });
  doc.setFontSize(10);
  doc.text(String(receipt.systemIdentity.rwCode || '08'), emblemX + emblemSize / 2, emblemY + 13.5, {
    align: 'center',
  });

  // Identity text to the right of emblem
  const headerTextX = emblemX + emblemSize + 6;
  const headerTextMaxW = contentWidth - (headerTextX - margin) - 7;

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  const appTitleLines = doc.splitTextToSize(receipt.systemIdentity.appName.toUpperCase(), headerTextMaxW);
  doc.text(appTitleLines[0] || 'SIM-RW 08 TERPADU', headerTextX, bannerY + 11.5);

  doc.setTextColor(239, 246, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  const locText = `Rukun Warga ${receipt.systemIdentity.rwCode}  •  ${receipt.systemIdentity.kelurahan}, ${receipt.systemIdentity.kecamatan}, ${receipt.systemIdentity.kota}`;
  const locLines = doc.splitTextToSize(locText, headerTextMaxW);
  doc.text(locLines[0] || locText, headerTextX, bannerY + 19);

  doc.setTextColor(219, 234, 254);
  doc.setFontSize(8.4);
  const subText = isSimulation
    ? 'Sistem Informasi Manajemen RW  •  Bukti Pembayaran Iuran Digital (Mode Simulasi)'
    : 'Sistem Informasi Manajemen RW & Pembayaran Iuran Digital Terverifikasi';
  doc.text(subText, headerTextX, bannerY + 25.8);

  // =========================================================================
  // 2. SIMULATION NOTICE RIBBON
  // =========================================================================
  let cursorY = bannerY + bannerHeight + 5.5; // 52.5mm

  if (isSimulation) {
    const ribbonHeight = 11;
    doc.setFillColor(239, 246, 255); // #EFF6FF
    doc.setDrawColor(147, 197, 253);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, cursorY, contentWidth, ribbonHeight, 2.5, 2.5, 'FD');

    doc.setTextColor(29, 78, 216);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    const simNote =
      receipt.simulationNote ||
      'PEMBAYARAN SIMULASI — Dokumen ini merupakan bukti simulasi sistem dan bukan transaksi uang sungguhan.';
    const simNoteLines = doc.splitTextToSize(simNote, contentWidth - 10);
    doc.text(simNoteLines[0] || simNote, pageWidth / 2, cursorY + 6.8, { align: 'center' });

    cursorY += ribbonHeight + 7; // 70.5mm
  } else {
    cursorY += 2;
  }

  // =========================================================================
  // 3. TITLE, RECEIPT NUMBER & STATUS BADGE
  // =========================================================================
  const badgeW = 58;
  const badgeH = 14.5;
  const badgeX = pageWidth - margin - badgeW;
  const titleMaxW = contentWidth - badgeW - 8;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  const titleText = isSimulation
    ? 'BUKTI PEMBAYARAN SIMULASI (KWITANSI)'
    : 'BUKTI PEMBAYARAN DIGITAL (KWITANSI RESMI)';
  const titleLines = doc.splitTextToSize(titleText, titleMaxW);
  doc.text(titleLines, margin, cursorY + 4.5);

  const titleBottomY = cursorY + 4.5 + (titleLines.length - 1) * 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.3);
  doc.setTextColor(71, 85, 105);
  doc.text(`No. Kwitansi: ${receipt.receiptNumber}`, margin, titleBottomY + 6);

  // Status Badge aligned neatly on the right
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.35);
  doc.roundedRect(badgeX, cursorY - 0.5, badgeW, badgeH, 3, 3, 'FD');

  doc.setTextColor(4, 120, 87);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.text('BERHASIL', badgeX + badgeW / 2, cursorY + 5.2, { align: 'center' });
  doc.setFontSize(7.4);
  doc.text(
    isSimulation ? 'PEMBAYARAN SIMULASI' : 'TERVERIFIKASI OTOMATIS',
    badgeX + badgeW / 2,
    cursorY + 10.6,
    { align: 'center' }
  );

  // Section Divider
  const dividerY = Math.max(titleBottomY + 11.5, cursorY + badgeH + 3.5);
  doc.setDrawColor(219, 234, 254);
  doc.setLineWidth(0.35);
  doc.line(margin, dividerY, pageWidth - margin, dividerY);

  // =========================================================================
  // 4. NOMINAL PEMBAYARAN SUMMARY BOX
  // =========================================================================
  const summaryY = dividerY + 6;
  const summaryH = 27.5;
  doc.setFillColor(239, 246, 255); // #EFF6FF
  doc.setDrawColor(191, 219, 254);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, summaryY, contentWidth, summaryH, 3.5, 3.5, 'FD');

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(
    isSimulation ? 'TOTAL NOMINAL (SIMULASI)' : 'TOTAL NOMINAL DIBAYAR',
    margin + 8,
    summaryY + 8.5
  );

  doc.setTextColor(29, 78, 216);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18.5);
  doc.text(`Rp ${Number(receipt.nominal || 0).toLocaleString('id-ID')}`, margin + 8, summaryY + 20.5);

  const methodDisplay =
    receipt.metodePembayaran === 'QRIS' &&
    (!receipt.channelPembayaran || receipt.channelPembayaran.toUpperCase() === 'QRIS')
      ? isSimulation
        ? 'QRIS Simulasi'
        : 'QRIS'
      : `${receipt.metodePembayaran}${
          receipt.channelPembayaran ? ` (${receipt.channelPembayaran.toUpperCase()})` : ''
        }${isSimulation ? ' [Simulasi]' : ''}`;

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text(`Metode: ${methodDisplay}`, pageWidth - margin - 8, summaryY + 10.5, { align: 'right' });

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.text(
    isSimulation ? 'Mode: Simulasi Sistem SIM-RW' : `Provider Gateway: ${receipt.gatewayProvider}`,
    pageWidth - margin - 8,
    summaryY + 18,
    { align: 'right' }
  );

  // =========================================================================
  // 5. PAYMENT DETAILS TABLE (DYNAMIC ROW HEIGHTS, ZERO CLIPPING)
  // =========================================================================
  let formattedPaidAt = receipt.paidAt;
  try {
    const dt = new Date(receipt.paidAt);
    if (!Number.isNaN(dt.getTime())) {
      formattedPaidAt =
        dt.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        }) +
        ', ' +
        dt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
        ' WIB';
    }
  } catch {}

  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Nomor Kwitansi', value: receipt.receiptNumber },
    { label: 'Nomor Transaksi', value: receipt.transactionCode },
    { label: 'ID Referensi Sistem', value: receipt.gatewayTransactionId || '-' },
    { label: 'Nama Warga', value: receipt.namaWarga },
    { label: 'Nomor KK / Identitas', value: receipt.noKK || '-' },
    { label: 'Wilayah RT', value: receipt.rt },
    { label: 'Jenis Iuran', value: `${receipt.jenisIuran} (${receipt.judulTagihan})` },
    { label: 'Periode Pembayaran', value: receipt.periode },
    { label: 'Nominal Pembayaran', value: `Rp ${Number(receipt.nominal || 0).toLocaleString('id-ID')}` },
    { label: 'Metode Pembayaran', value: methodDisplay },
    { label: 'Tanggal Pembayaran', value: formattedPaidAt },
    {
      label: 'Status Pembayaran',
      value: isSimulation ? 'BERHASIL — PEMBAYARAN SIMULASI' : receipt.statusLabel,
      highlight: true,
    },
  ];

  let tableCursorY = summaryY + summaryH + 7.5; // 7.5mm gap below nominal box
  const labelPaddingLeft = 5;
  const valueOffsetX = 63; // 63mm from left edge -> generous gutter after label
  const valueMaxWidth = contentWidth - valueOffsetX - 5;
  const lineHeight = 4.2;
  const baseRowHeight = 8.8;

  // Top hairline border of table
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(margin, tableCursorY, pageWidth - margin, tableCursorY);

  rows.forEach((row, index) => {
    doc.setFont('helvetica', row.highlight ? 'bold' : 'normal');
    doc.setFontSize(8.8);
    const wrappedValue = doc.splitTextToSize(String(row.value || '-'), valueMaxWidth);
    const lineCount = Math.max(1, wrappedValue.length);
    const rowHeight = baseRowHeight + (lineCount - 1) * lineHeight;

    // Alternating subtle row tint
    if (index % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, tableCursorY, contentWidth, rowHeight, 'F');
    }

    // Bottom divider
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, tableCursorY + rowHeight, pageWidth - margin, tableCursorY + rowHeight);

    // Label text (vertically balanced inside first line)
    const textBaselineY = tableCursorY + 5.7;
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.text(row.label, margin + labelPaddingLeft, textBaselineY);

    // Value text (all lines rendered cleanly without clipping)
    doc.setTextColor(row.highlight ? 4 : 15, row.highlight ? 120 : 23, row.highlight ? 87 : 42);
    doc.setFont('helvetica', row.highlight ? 'bold' : 'normal');
    doc.setFontSize(8.8);
    wrappedValue.forEach((line: string, lineIdx: number) => {
      doc.text(line, margin + valueOffsetX, textBaselineY + lineIdx * lineHeight);
    });

    tableCursorY += rowHeight;
  });

  // =========================================================================
  // 6. KETERANGAN PEMBAYARAN SIMULASI BOX
  // =========================================================================
  const footerNoteText = isSimulation
    ? `PEMBAYARAN SIMULASI: Bukti pembayaran ini dihasilkan oleh sistem simulasi ${receipt.systemIdentity.appName} sebagai dokumentasi pelunasan iuran warga untuk keperluan demonstrasi akademik. Tidak ada dana riil yang berpindah pada transaksi ini.`
    : `Bukti pembayaran ini diterbitkan secara otomatis oleh ${receipt.systemIdentity.appName} setelah menerima konfirmasi penyelesaian transaksi terverifikasi dari Payment Gateway (${receipt.gatewayProvider}).`;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  const noteLines = doc.splitTextToSize(footerNoteText, contentWidth - 14);
  const noteLineHeight = 4.3;
  const noteBoxHeight = 14 + noteLines.length * noteLineHeight + 4;

  // Keep comfortable gap between table and keterangan box, staying cleanly above bottom footer
  const maxFooterBoxBottom = 276;
  const desiredFooterY = tableCursorY + 8;
  const footerY = Math.min(desiredFooterY, maxFooterBoxBottom - noteBoxHeight);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, footerY, contentWidth, noteBoxHeight, 3, 3, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(
    isSimulation ? 'Keterangan Pembayaran Simulasi:' : 'Keterangan Verifikasi Digital:',
    margin + 7,
    footerY + 7.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(71, 85, 105);
  noteLines.forEach((line: string, idx: number) => {
    doc.text(line, margin + 7, footerY + 13.5 + idx * noteLineHeight);
  });

  // =========================================================================
  // 7. PAGE PRINT FOOTER WITH GENEROUS BOTTOM BREATHING ROOM
  // =========================================================================
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Dicetak pada ${new Date().toLocaleString('id-ID')}  •  ${receipt.systemIdentity.appName}${
      isSimulation ? ' (Mode Simulasi)' : ''
    }`,
    pageWidth / 2,
    286,
    { align: 'center' }
  );

  const safeFilename = receipt.receiptNumber.replace(/[^A-Za-z0-9_-]/g, '_');
  doc.save(`Bukti_Pembayaran_${safeFilename}.pdf`);
}

