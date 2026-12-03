import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { spawnBubbleRipple } from '../utils/bubbleEffect';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize = 3,
  onPageChange,
  itemLabel = 'data',
  className = '',
}) => {
  if (totalItems === 0) {
    return null;
  }

  const effectiveTotalPages = Math.max(1, totalPages);
  const safeCurrentPage = Math.min(Math.max(1, currentPage), effectiveTotalPages);
  const startItem = (safeCurrentPage - 1) * pageSize + 1;
  const endItem = Math.min(safeCurrentPage * pageSize, totalItems);

  // Generate at most 3 page numbers dynamically based on current page
  const getPageNumbers = (): number[] => {
    if (effectiveTotalPages <= 3) {
      const pages: number[] = [];
      for (let i = 1; i <= effectiveTotalPages; i++) {
        pages.push(i);
      }
      return pages;
    }

    // When total pages > 3, display exactly 3 relevant page numbers
    let start = safeCurrentPage - 1;
    if (start < 1) {
      start = 1;
    } else if (start + 2 > effectiveTotalPages) {
      start = effectiveTotalPages - 2;
    }

    return [start, start + 1, start + 2];
  };

  const pages = getPageNumbers();

  return (
    <div
      className={`bubble-glass flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border border-[#BFDBFE] dark:border-slate-800 shadow-sm backdrop-blur-md relative overflow-hidden ${className}`}
      aria-label="Navigasi Halaman"
    >
      {/* Information text */}
      <div className="text-xs text-slate-600 dark:text-slate-400 font-medium text-center sm:text-left relative z-10">
        Menampilkan{' '}
        <span className="font-bold text-slate-900 dark:text-slate-100">{startItem}</span>
        {' '}-{' '}
        <span className="font-bold text-slate-900 dark:text-slate-100">{endItem}</span>
        {' '}dari{' '}
        <span className="font-bold text-slate-900 dark:text-slate-100">{totalItems}</span>
        {' '}{itemLabel}
        <span className="text-slate-400 mx-2 hidden sm:inline">•</span>
        <span className="block sm:inline mt-0.5 sm:mt-0 font-medium text-slate-500 dark:text-slate-400">
          Halaman <strong className="text-[#1D4ED8] dark:text-[#3B82F6] font-extrabold">{safeCurrentPage}</strong> dari{' '}
          <strong className="text-slate-800 dark:text-slate-200">{effectiveTotalPages}</strong>
        </span>
      </div>

      {/* Pagination Controls */}
      <div className="flex items-center gap-1.5 flex-wrap justify-center relative z-10">
        {/* Previous page button */}
        <button
          type="button"
          onClick={(e) => {
            spawnBubbleRipple(e);
            onPageChange(Math.max(1, safeCurrentPage - 1));
          }}
          disabled={safeCurrentPage <= 1}
          className="bubble-interactive-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 hover:border-[#3B82F6] disabled:opacity-40 disabled:hover:bg-white dark:disabled:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-[#1D4ED8] dark:hover:text-sky-300 text-xs font-semibold transition-all shadow-2xs cursor-pointer disabled:cursor-not-allowed select-none"
          title="Halaman Sebelumnya"
          aria-label="Previous"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>

        {/* Dynamic Page Numbers (Maksimal 3 nomor halaman terlihat) */}
        <div className="flex items-center gap-1 p-1 bg-slate-100/70 dark:bg-slate-800/70 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
          {pages.map((pageNum) => {
            const isActive = pageNum === safeCurrentPage;

            return (
              <button
                key={`page-${pageNum}`}
                type="button"
                onClick={(e) => {
                  spawnBubbleRipple(e);
                  onPageChange(pageNum);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`bubble-interactive-btn min-w-8 h-8 px-2.5 text-xs font-extrabold rounded-xl transition-all shadow-2xs flex items-center justify-center cursor-pointer select-none relative overflow-hidden ${
                  isActive
                    ? 'sim-btn-primary bg-[#1D4ED8] text-white shadow-md shadow-[#1D4ED8]/30 ring-2 ring-[#3B82F6]/50'
                    : 'bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-[#1D4ED8] dark:hover:text-sky-300 border border-blue-200 dark:border-slate-700'
                }`}
              >
                {isActive && (
                  <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-white/70 animate-pulse pointer-events-none" />
                )}
                {pageNum}
              </button>
            );
          })}
        </div>

        {/* Next page button */}
        <button
          type="button"
          onClick={(e) => {
            spawnBubbleRipple(e);
            onPageChange(Math.min(effectiveTotalPages, safeCurrentPage + 1));
          }}
          disabled={safeCurrentPage >= effectiveTotalPages}
          className="bubble-interactive-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 hover:border-[#3B82F6] disabled:opacity-40 disabled:hover:bg-white dark:disabled:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-[#1D4ED8] dark:hover:text-sky-300 text-xs font-semibold transition-all shadow-2xs cursor-pointer disabled:cursor-not-allowed select-none"
          title="Halaman Berikutnya"
          aria-label="Next"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
