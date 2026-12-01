import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white shadow-sm hover:bg-[#1E3A8A] transition-colors cursor-pointer"
        title="Pasang Aplikasi di Perangkat"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Install iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#1D4ED8]/80 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto">
            <div className="w-full max-w-sm my-auto rounded-2xl bg-[#EFF6FF] p-5 sm:p-6 shadow-2xl border border-[#DBEAFE]">
              <div className="flex items-center justify-between pb-3 border-b border-[#DBEAFE]">
                <h3 className="text-base font-bold text-[#1D4ED8]">Pasang di iPhone / iPad</h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-md text-[#3B82F6] hover:text-[#3B82F6] hover:bg-[#EFF6FF]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-4 space-y-3 text-sm text-[#3B82F6]">
                <div className="flex items-start gap-3">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold shrink-0">1</span>
                  <p>Buka menu <strong>Share</strong> (ikon kotak berpanah ke atas) di bilah bawah browser Safari.</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold shrink-0">2</span>
                  <p>Gulir ke bawah lalu pilih <strong>Add to Home Screen</strong> (Tambah ke Layar Utama).</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold shrink-0">3</span>
                  <p>Aplikasi SIM-RW dapat dibuka offline langsung dari layar utama layaknya aplikasi native!</p>
                </div>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full rounded-xl bg-[#1D4ED8] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A] transition-colors cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
