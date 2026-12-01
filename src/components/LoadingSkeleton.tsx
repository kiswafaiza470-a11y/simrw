import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSkeletonProps {
  type?: 'card' | 'table' | 'profile' | 'spinner';
  rows?: number;
  message?: string;
  className?: string;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  type = 'card',
  rows = 4,
  message = 'Memuat data...',
  className = '',
}) => {
  if (type === 'spinner') {
    return (
      <div className={`flex flex-col items-center justify-center p-8 text-center ${className}`}>
        <Loader2 className="w-8 h-8 text-[#1D4ED8] dark:text-[#3B82F6] animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{message}</p>
      </div>
    );
  }

  if (type === 'table') {
    return (
      <div className={`w-full overflow-hidden rounded-2xl border border-[#DBEAFE] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 animate-pulse ${className}`}>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded-md" />
          <div className="h-8 w-24 bg-slate-200 dark:bg-slate-800 rounded-lg" />
        </div>
        <div className="space-y-2.5">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 py-2">
              <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-1/3 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-2.5 w-1/4 bg-slate-100 dark:bg-slate-800/60 rounded" />
              </div>
              <div className="h-6 w-16 bg-slate-200 dark:bg-slate-800 rounded-full shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'profile') {
    return (
      <div className={`p-6 rounded-3xl border border-[#DBEAFE] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-6 animate-pulse ${className}`}>
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="h-5 w-48 bg-slate-200 dark:bg-slate-800 rounded-md" />
            <div className="h-3.5 w-32 bg-slate-100 dark:bg-slate-800/60 rounded" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="h-10 bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
          <div className="h-10 bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
        </div>
      </div>
    );
  }

  // Default: card skeleton
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse ${className}`}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="p-4 rounded-2xl border border-[#DBEAFE] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-6 w-6 rounded-lg bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="h-7 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-3 w-36 bg-slate-100 dark:bg-slate-800/60 rounded" />
        </div>
      ))}
    </div>
  );
};
