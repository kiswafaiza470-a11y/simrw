import React from 'react';
import { AlertTriangle, Info, CheckCircle2, X } from 'lucide-react';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
  isLoading?: boolean;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'warning',
  isLoading = false,
}) => {
  if (!isOpen) return null;

  const variantStyles = {
    danger: {
      icon: AlertTriangle,
      iconBg: 'bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400',
      btn: 'bg-rose-600 hover:bg-rose-700 text-white',
    },
    warning: {
      icon: AlertTriangle,
      iconBg: 'bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400',
      btn: 'bg-amber-600 hover:bg-amber-700 text-white',
    },
    info: {
      icon: Info,
      iconBg: 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400',
      btn: 'bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white',
    },
  }[variant];

  const Icon = variantStyles.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto no-print animate-in fade-in">
      <div className="bubble-glass relative w-full max-w-md my-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#BFDBFE] dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95 backdrop-blur-xl">
        <div className="relative p-4 sm:p-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-2xl ${variantStyles.iconBg} flex items-center justify-center shrink-0 shadow-xs border border-slate-200/70 dark:border-white/10`}>
              <Icon className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isLoading}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                {message}
              </p>
            </div>
          </div>
        </div>

        <div className="relative px-4 sm:px-6 py-4 bg-slate-50/70 dark:bg-slate-800/60 border-t border-slate-100/80 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2.5 backdrop-blur-xs">
          <button
            type="button"
            onClick={(e) => {
              spawnBubbleRipple(e);
              onClose();
            }}
            disabled={isLoading}
            className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer bubble-interactive-btn"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={(e) => {
              spawnBubbleRipple(e);
              onConfirm();
            }}
            disabled={isLoading}
            className={`px-5 py-2 rounded-full text-xs font-bold transition-all shadow-sm cursor-pointer bubble-interactive-btn ${variantStyles.btn} disabled:opacity-50`}
          >
            {isLoading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
