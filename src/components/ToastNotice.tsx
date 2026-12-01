import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

interface ToastNoticeProps {
  toast: {
    message: string;
    type: 'success' | 'error' | 'info';
    id: number;
  } | null;
  onClose: () => void;
}

export const ToastNotice: React.FC<ToastNoticeProps> = ({ toast, onClose }) => {
  if (!toast) return null;

  const config = {
    success: {
      icon: CheckCircle2,
      bg: 'bg-emerald-600 dark:bg-emerald-700 text-white',
      border: 'border-emerald-500',
    },
    error: {
      icon: AlertCircle,
      bg: 'bg-rose-600 dark:bg-rose-700 text-white',
      border: 'border-rose-500',
    },
    info: {
      icon: Info,
      bg: 'bg-[#1D4ED8] dark:bg-slate-800 text-white',
      border: 'border-[#3B82F6]',
    },
  }[toast.type];

  const Icon = config.icon;

  return (
    <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-5 sm:right-5 z-50 sm:max-w-sm sm:w-full no-print animate-in slide-in-from-bottom-5 fade-in duration-200">
      <div
        className={`flex items-start gap-3 p-3.5 rounded-2xl shadow-xl border ${config.bg} ${config.border}`}
      >
        <Icon className="w-5 h-5 shrink-0 mt-0.5" />
        <div className="flex-1 text-xs font-semibold leading-relaxed">
          {toast.message}
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
