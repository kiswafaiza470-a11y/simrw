import React from 'react';
import { X, Download, Printer, Shield, CheckCircle2 } from 'lucide-react';
import { PaymentReceiptData } from '../types';
import { downloadPaymentReceiptPdf } from '../utils/paymentReceiptPdf';

interface PaymentReceiptModalProps {
  receipt: PaymentReceiptData | null;
  onClose: () => void;
}

function formatReceiptPaidAt(iso: string): string {
  try {
    const dt = new Date(iso);
    if (!Number.isNaN(dt.getTime())) {
      return (
        dt.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        }) +
        ', ' +
        dt.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }) +
        ' WIB'
      );
    }
  } catch {}
  return iso || '-';
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({ receipt, onClose }) => {
  if (!receipt) return null;

  const isSimulation =
    receipt.isSimulation !== undefined
      ? Boolean(receipt.isSimulation)
      : receipt.gatewayProvider === 'simulasi' || receipt.gatewayProvider === 'SIMULASI DIGITAL';

  const methodDisplay =
    receipt.metodePembayaran === 'QRIS' &&
    (!receipt.channelPembayaran || receipt.channelPembayaran.toUpperCase() === 'QRIS')
      ? isSimulation
        ? 'QRIS Simulasi'
        : 'QRIS'
      : `${receipt.metodePembayaran}${
          receipt.channelPembayaran ? ` (${receipt.channelPembayaran.toUpperCase()})` : ''
        }${isSimulation ? ' [Simulasi]' : ''}`;

  const formattedPaidAt = formatReceiptPaidAt(receipt.paidAt);

  const detailRows: Array<{ label: string; value: string; mono?: boolean; highlightStatus?: boolean }> = [
    { label: 'Nomor Kwitansi', value: receipt.receiptNumber, mono: true },
    { label: 'Nomor Transaksi', value: receipt.transactionCode, mono: true },
    { label: 'ID Referensi Sistem', value: receipt.gatewayTransactionId || '-', mono: true },
    { label: 'Nama Warga', value: receipt.namaWarga },
    { label: 'Nomor KK / Identitas', value: receipt.noKK || '-', mono: true },
    { label: 'Wilayah RT', value: receipt.rt },
    { label: 'Jenis Iuran', value: `${receipt.jenisIuran} (${receipt.judulTagihan})` },
    { label: 'Periode Pembayaran', value: receipt.periode },
    { label: 'Nominal Pembayaran', value: `Rp ${Number(receipt.nominal || 0).toLocaleString('id-ID')}` },
    { label: 'Metode Pembayaran', value: methodDisplay },
    { label: 'Tanggal Pembayaran', value: formattedPaidAt },
    {
      label: 'Status Pembayaran',
      value: isSimulation ? 'BERHASIL — PEMBAYARAN SIMULASI' : receipt.statusLabel,
      highlightStatus: true,
    },
  ];

  const handlePrint = () => {
    document.body.classList.add('printing-receipt');
    const cleanup = () => {
      document.body.classList.remove('printing-receipt');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
    }, 60);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-xs overflow-y-auto receipt-modal-backdrop">
      <div className="w-full max-w-3xl my-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 shadow-2xl overflow-hidden receipt-modal-shell">
        {/* Modal Top Toolbar (Hidden when printing) */}
        <div className="px-5 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-[#DBEAFE] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 no-print">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
              Pratinjau Bukti Pembayaran (Kwitansi A4)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              No. Kwitansi: <span className="font-mono font-semibold">{receipt.receiptNumber}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-cyan-300 text-xs font-bold hover:bg-[#DBEAFE] dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak A4</span>
            </button>
            <button
              type="button"
              onClick={() => downloadPaymentReceiptPdf(receipt)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Unduh PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Tutup Kwitansi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Crisp A4 Document Canvas */}
        <div className="p-4 sm:p-8 bg-slate-100/90 dark:bg-slate-950/60 receipt-modal-canvas">
          <article
            id="receipt-print-area"
            className="mx-auto max-w-[760px] bg-white text-slate-900 rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-10 space-y-6"
          >
            {/* 1. Header SIM-RW */}
            <header className="rounded-2xl bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white px-6 py-6 sm:px-7 sm:py-6 flex items-center gap-4 sm:gap-5">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Shield className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </div>
              <div className="min-w-0 space-y-1">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight uppercase">
                  {receipt.systemIdentity.appName}
                </h1>
                <p className="text-xs sm:text-[13px] text-blue-100 font-medium">
                  Rukun Warga {receipt.systemIdentity.rwCode} &bull; {receipt.systemIdentity.kelurahan},{' '}
                  {receipt.systemIdentity.kecamatan}, {receipt.systemIdentity.kota}
                </p>
                <p className="text-[11px] sm:text-xs text-blue-200/90">
                  {isSimulation
                    ? 'Sistem Informasi Manajemen RW \u2022 Bukti Pembayaran Iuran Digital (Mode Simulasi)'
                    : 'Sistem Informasi Manajemen RW & Pembayaran Iuran Digital Terverifikasi'}
                </p>
              </div>
            </header>

            {/* 2. Simulation Disclosure Notice */}
            {isSimulation && (
              <div className="rounded-xl bg-[#EFF6FF] border border-[#93C5FD] px-5 py-3.5 text-center">
                <p className="text-xs sm:text-[13px] font-bold text-[#1D4ED8] leading-snug">
                  {receipt.simulationNote ||
                    'PEMBAYARAN SIMULASI — Dokumen ini merupakan bukti simulasi sistem dan bukan transaksi uang sungguhan.'}
                </p>
              </div>
            )}

            {/* 3. Receipt Title, Receipt Number & Status */}
            <div className="pt-1 pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                  {isSimulation ? 'BUKTI PEMBAYARAN SIMULASI (KWITANSI)' : 'BUKTI PEMBAYARAN DIGITAL (KWITANSI RESMI)'}
                </h2>
                <p className="text-xs sm:text-[13px] text-slate-600">
                  No. Kwitansi:{' '}
                  <span className="font-mono font-semibold text-slate-800">{receipt.receiptNumber}</span>
                </p>
              </div>
              <div className="shrink-0 rounded-xl bg-emerald-50 border border-emerald-500/70 px-4 py-2.5 text-center sm:min-w-[205px]">
                <div className="inline-flex items-center justify-center gap-1.5 text-emerald-700 font-extrabold text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>BERHASIL</span>
                </div>
                <p className="text-[10.5px] font-bold text-emerald-700 mt-0.5 tracking-wide">
                  {isSimulation ? 'PEMBAYARAN SIMULASI' : 'TERVERIFIKASI OTOMATIS'}
                </p>
              </div>
            </div>

            {/* 4. Nominal Summary Box */}
            <section className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  {isSimulation ? 'Total Nominal (Simulasi)' : 'Total Nominal Dibayar'}
                </p>
                <p className="text-2xl sm:text-3xl font-black text-[#1D4ED8] tabular-nums tracking-tight">
                  Rp {Number(receipt.nominal || 0).toLocaleString('id-ID')}
                </p>
              </div>
              <div className="sm:text-right space-y-1.5 border-t sm:border-t-0 pt-3 sm:pt-0 border-[#DBEAFE]">
                <p className="text-xs sm:text-[13px] font-bold text-slate-800">Metode: {methodDisplay}</p>
                <p className="text-xs text-slate-600">
                  {isSimulation ? 'Mode: Simulasi Sistem SIM-RW' : `Provider Gateway: ${receipt.gatewayProvider}`}
                </p>
              </div>
            </section>

            {/* 5. Structured Payment Details Table */}
            <section className="rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full min-w-[420px] sm:min-w-full text-left border-collapse">
                <tbody className="divide-y divide-slate-200 text-xs sm:text-[13px]">
                  {detailRows.map((row, idx) => (
                    <tr key={row.label} className={idx % 2 === 0 ? 'bg-slate-50/80' : 'bg-white'}>
                      <th
                        scope="row"
                        className="w-[40%] sm:w-[225px] py-3 px-4 sm:px-5 font-semibold text-slate-600 align-top"
                      >
                        {row.label}
                      </th>
                      <td
                        className={`py-3 px-4 sm:px-5 align-top break-words ${
                          row.highlightStatus
                            ? 'font-bold text-emerald-700'
                            : row.mono
                            ? 'font-mono text-[12px] text-slate-900 tabular-nums'
                            : 'text-slate-900 font-medium'
                        }`}
                      >
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* 6. Explanatory Verification Box */}
            <section className="pt-2">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 sm:p-6 space-y-2">
                <h3 className="text-xs sm:text-[13px] font-bold text-slate-800">
                  {isSimulation ? 'Keterangan Pembayaran Simulasi:' : 'Keterangan Verifikasi Digital:'}
                </h3>
                <p className="text-xs sm:text-[12.5px] text-slate-600 leading-relaxed">
                  {isSimulation
                    ? `PEMBAYARAN SIMULASI: Bukti pembayaran ini dihasilkan oleh sistem simulasi ${receipt.systemIdentity.appName} sebagai dokumentasi pelunasan iuran warga untuk keperluan demonstrasi akademik. Tidak ada dana riil yang berpindah pada transaksi ini.`
                    : `Bukti pembayaran ini diterbitkan secara otomatis oleh ${receipt.systemIdentity.appName} setelah menerima konfirmasi penyelesaian transaksi terverifikasi dari Payment Gateway (${receipt.gatewayProvider}).`}
                </p>
              </div>
            </section>

            {/* 7. Bottom Print Whitespace & Timestamp */}
            <footer className="pt-4 pb-2 border-t border-slate-100 text-center">
              <p className="text-[11px] text-slate-400">
                Dicetak pada {new Date().toLocaleString('id-ID')} &bull; {receipt.systemIdentity.appName}
                {isSimulation ? ' (Mode Simulasi)' : ''}
              </p>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
};
