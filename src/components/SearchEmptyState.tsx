import React from 'react';
import { SearchX, RotateCcw } from 'lucide-react';

interface SearchEmptyStateProps {
  keyword?: string;
  onReset: () => void;
  message?: string;
  className?: string;
}

export const SearchEmptyState: React.FC<SearchEmptyStateProps> = ({
  keyword = '',
  onReset,
  message = 'Tidak ada data yang sesuai dengan kriteria pencarian atau filter yang diterapkan.',
  className = '',
}) => {
  return (
    <div
      className={`p-8 text-center rounded-2xl border border-dashed border-[#DBEAFE] dark:border-slate-800 bg-[#EFF6FF]/40 dark:bg-slate-900/40 flex flex-col items-center justify-center my-4 ${className}`}
    >
      <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3 shadow-2xs border border-[#DBEAFE] dark:border-slate-700">
        <SearchX className="w-6 h-6" />
      </div>
      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">
        Data Tidak Ditemukan
      </h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4 leading-relaxed">
        {keyword ? (
          <>
            Tidak ada catatan yang cocok dengan kata kunci{' '}
            <strong className="text-slate-700 dark:text-slate-200">"{keyword}"</strong>.
          </>
        ) : (
          message
        )}
      </p>
      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-[#3B82F6] text-xs font-semibold shadow-2xs transition-all cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Reset Filter & Pencarian</span>
      </button>
    </div>
  );
};
