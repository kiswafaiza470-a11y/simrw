import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title?: string;
  message?: string;
  itemCount?: number;
  itemName?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  title = 'Konfirmasi Hapus Data',
  message,
  itemCount = 1,
  itemName,
  onConfirm,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-start sm:items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-150 no-print">
      <div
        className="bubble-glass w-full max-w-md my-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-[#BFDBFE] dark:border-slate-700/60 overflow-hidden transform transition-all animate-in zoom-in-95 duration-150 relative"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-rose-50 dark:bg-rose-950/40 bg-gradient-to-r from-rose-50/80 to-rose-100/40 dark:from-rose-950/40 dark:to-slate-900/40 border-b border-rose-100 dark:border-rose-900/30 flex items-start justify-between gap-3 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-600/30 ring-4 ring-rose-200/50 dark:ring-rose-900/40">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-rose-950 dark:text-rose-100 leading-tight">
                {title}
              </h3>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                {itemCount > 1
                  ? `Menghapus ${itemCount} data secara massal`
                  : 'Tindakan ini tidak dapat dibatalkan'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-xl text-rose-400 hover:text-rose-700 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 relative z-10">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {message ? (
              message
            ) : itemName ? (
              <>
                Apakah Anda yakin ingin menghapus data{' '}
                <strong className="text-slate-900 dark:text-white font-bold">"{itemName}"</strong> dari
                sistem database RW?
              </>
            ) : (
              <>
                Apakah Anda yakin ingin menghapus{' '}
                <strong className="text-slate-900 dark:text-white font-bold">{itemCount} data</strong> yang
                dipilih dari sistem database RW?
              </>
            )}
          </p>

          <div className="p-3 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/50 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 backdrop-blur-xs">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              Data yang telah dihapus akan segera disinkronisasikan ke penyimpanan lokal dan server.
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 px-4 sm:px-6 bg-slate-50/80 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800/60 flex flex-wrap items-center justify-end gap-2.5 relative z-10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={(e) => {
              spawnBubbleRipple(e);
              onConfirm();
              onClose();
            }}
            className="bubble-interactive-btn flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 rounded-xl shadow-md shadow-rose-600/30 transition-all cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Ya, Hapus Sekarang
          </button>
        </div>
      </div>
    </div>
  );
};
