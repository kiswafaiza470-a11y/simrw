import React from 'react';
import { LucideIcon, Inbox } from 'lucide-react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = Inbox,
  title = 'Belum Ada Data yang Tersedia',
  description = 'Saat ini belum ada data yang tersimpan. Silakan tambahkan data baru melalui tombol di atas.',
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div
      className={`p-8 sm:p-12 text-center rounded-3xl border border-dashed border-[#DBEAFE] dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 flex flex-col items-center justify-center max-w-lg mx-auto ${className}`}
    >
      <div className="w-16 h-16 rounded-2xl bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#3B82F6] flex items-center justify-center mb-4 shadow-xs ring-4 ring-[#DBEAFE]/40 dark:ring-slate-800/80">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1.5">{title}</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed mb-5">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#275380] text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
