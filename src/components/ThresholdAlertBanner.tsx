import React from 'react';
import { AlertTriangle, MessageCircle, ArrowRight, X, ShieldAlert } from 'lucide-react';
import { useRW } from '../context/RWContext';

interface ThresholdAlertBannerProps {
  onNavigateTab: (tab: string) => void;
  onSendWhatsAppAlert: (phone: string, text: string) => void;
}

export const ThresholdAlertBanner: React.FC<ThresholdAlertBannerProps> = ({
  onNavigateTab,
  onSendWhatsAppAlert,
}) => {
  const { jumantikList, kebersihanList, peminjamanList } = useRW();
  const [dismissed, setDismissed] = React.useState(false);

  if (dismissed) return null;

  // 1. Calculate ABJ for each RT
  const rtStats: { [key: string]: { total: number; negative: number; positive: number } } = {};
  jumantikList.forEach((j) => {
    if (!rtStats[j.rt]) rtStats[j.rt] = { total: 0, negative: 0, positive: 0 };
    rtStats[j.rt].total += 1;
    if (j.temuanJentik) rtStats[j.rt].positive += 1;
    else rtStats[j.rt].negative += 1;
  });

  // Find RT with ABJ < 95%
  const criticalRTs: { rt: string; abj: number; positive: number }[] = [];
  Object.keys(rtStats).forEach((rt) => {
    const s = rtStats[rt];
    const abj = s.total > 0 ? (s.negative / s.total) * 100 : 100;
    if (abj < 95) {
      criticalRTs.push({ rt, abj: Number(abj.toFixed(1)), positive: s.positive });
    }
  });

  // 2. Check TPS Overload
  const overloadTPS = kebersihanList.find((k) => k.kondisiTPS.includes('Overload') || k.kondisiTPS.includes('Padat'));

  // 3. Pending Loans
  const pendingLoans = peminjamanList.filter((p) => p.statusPeminjaman === 'Menunggu Persetujuan');

  // If no thresholds breached, return null
  if (criticalRTs.length === 0 && !overloadTPS && pendingLoans.length === 0) {
    return null;
  }

  return (
    <div className="mb-6 rounded-2xl bg-rose-50 dark:bg-rose-950/50 bg-gradient-to-r from-rose-50 via-rose-50/80 to-amber-50 dark:from-rose-950/60 dark:via-rose-950/40 dark:to-amber-950/40 border border-rose-200 dark:border-rose-800/70 p-4 shadow-sm relative no-print">
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3 sm:gap-3.5 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
            <ShieldAlert className="w-5 h-5 animate-pulse" />
          </div>

          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-rose-600 text-white">
                Peringatan Ambang Batas
              </span>
              <span className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                Data kritis terpantau di lingkungan RW 08
              </span>
            </div>

            {criticalRTs.length > 0 && (
              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                <strong>Waspada Demam Berdarah (DBD):</strong>{' '}
                {criticalRTs.map((c) => (
                  <span key={c.rt} className="text-rose-700 dark:text-rose-300 font-bold">
                    {c.rt} memiliki ABJ {c.abj}% ({c.positive} rumah positif jentik nyamuk)! Target Kemenkes minimal 95%.
                  </span>
                ))}
              </p>
            )}

            {overloadTPS && (
              <p className="text-xs text-slate-800 dark:text-slate-200">
                <strong>Status Kebersihan:</strong> TPS Sentral berada pada status{' '}
                <span className="text-amber-800 dark:text-amber-300 font-bold">{overloadTPS.kondisiTPS}</span>. Perlu pengangkutan armada DLH.
              </p>
            )}

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2 pt-2 flex-wrap">
              {criticalRTs.length > 0 && (
                <button
                  onClick={() => {
                    const rtName = criticalRTs[0].rt;
                    const text = `🚨 *PERINGATAN DINI KESEHATAN RW 08*\n\nKepada Yth. Koordinator & Warga ${rtName},\n\nBerdasarkan hasil pemantauan berkala Tim Jumantik, ditemukan jentik nyamuk Aedes aegypti dengan *Angka Bebas Jentik (ABJ) ${criticalRTs[0].abj}%* (di bawah batas aman 95%).\n\nDimohon seluruh warga ${rtName} melakukan kerja bakti serentak *Pemberantasan Sarang Nyamuk (PSN 3M Plus)*:\n1. Menguras tempat penampungan air\n2. Menutup rapat wadah air\n3. Memanfaatkan/mendaur ulang barang bekas\n\nTerima kasih atas kepedulian bersama.\n_Pengurus RW 08 Sukamaju_`;
                    onSendWhatsAppAlert('', text);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5 fill-white" />
                  Kirim Broadcast WhatsApp ke {criticalRTs[0]?.rt}
                </button>
              )}

              <button
                onClick={() => onNavigateTab('jumantik')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-semibold transition-colors cursor-pointer"
              >
                Lihat Detail Jumantik <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        <button
          onClick={() => setDismissed(true)}
          className="p-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="Tutup Peringatan"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
