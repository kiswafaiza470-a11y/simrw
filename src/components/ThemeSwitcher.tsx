import React, { useEffect, useRef, useState } from 'react';
import { Sun, Moon, Monitor, Check, ChevronDown } from 'lucide-react';
import { useRW } from '../context/RWContext';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeSwitcherProps {
  variant?: 'dropdown' | 'segmented';
  showLabel?: boolean;
  align?: 'left' | 'right';
  className?: string;
  mobileTopClass?: string;
  compactMobile?: boolean;
}

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'light',
    label: 'Mode Terang',
    shortLabel: 'Terang',
    description: 'Tampilan cerah & bersih',
    icon: Sun,
  },
  {
    id: 'dark',
    label: 'Mode Gelap',
    shortLabel: 'Gelap',
    description: 'Nyaman di kondisi redup',
    icon: Moon,
  },
  {
    id: 'system',
    label: 'Ikuti Sistem Perangkat',
    shortLabel: 'Sistem',
    description: 'Otomatis sesuai perangkat',
    icon: Monitor,
  },
];

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  variant = 'dropdown',
  showLabel = false,
  align = 'right',
  className = '',
  mobileTopClass = 'top-[4.5rem]',
  compactMobile = false,
}) => {
  const { theme, resolvedTheme, setTheme } = useRW();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Pengaturan Tema Tampilan"
        className={`inline-flex items-center p-1 rounded-xl bg-white/95 dark:bg-slate-800/95 border border-blue-200 dark:border-slate-700 shadow-2xs gap-1 ${className}`}
      >
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              title={opt.label}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-700/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {showLabel && <span>{opt.shortLabel}</span>}
            </button>
          );
        })}
      </div>
    );
  }

  const activeOption = THEME_OPTIONS.find((o) => o.id === theme) || THEME_OPTIONS[2];
  const ActiveIcon = activeOption.icon;

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Pilih Tema Tampilan"
        title={`Tema aktif: ${activeOption.label}`}
        className={`inline-flex items-center rounded-xl border transition-all duration-200 cursor-pointer shadow-2xs ${
          compactMobile
            ? 'gap-1 sm:gap-2 px-2 sm:px-2.5 py-1.5 sm:py-2 min-h-[36px] sm:min-h-[38px]'
            : 'gap-2 px-2.5 py-2 sm:py-2 min-h-[38px]'
        } ${
          isOpen
            ? 'border-[#3B82F6] bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 ring-2 ring-[#3B82F6]/20'
            : 'border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
        }`}
      >
        <span className="flex items-center justify-center w-4 h-4 shrink-0">
          {theme === 'light' ? (
            <Sun className="w-4 h-4 text-amber-500 transition-transform duration-200" />
          ) : theme === 'dark' ? (
            <Moon className="w-4 h-4 text-sky-400 transition-transform duration-200" />
          ) : (
            <ActiveIcon className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 transition-transform duration-200" />
          )}
        </span>
        {showLabel && (
          <span className="text-xs font-bold whitespace-nowrap hidden sm:inline">
            {activeOption.shortLabel}
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#1D4ED8] dark:text-sky-400' : ''
          }`}
        />
      </button>

      <div
        role="menu"
        aria-label="Opsi Tema"
        className={`fixed inset-x-3 ${mobileTopClass} sm:inset-x-auto sm:top-full sm:absolute ${
          align === 'left' ? 'sm:left-0' : 'sm:right-0'
        } sm:mt-2 sm:w-64 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-8.5rem)] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-slate-700 shadow-2xl shadow-slate-900/15 dark:shadow-black/50 p-2 z-[70] transition-all duration-200 ${
          isOpen
            ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 scale-95 -translate-y-1.5 pointer-events-none'
        }`}
      >
        <div className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800 mb-1 flex items-center justify-between">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Tema Tampilan
          </span>
          <span className="text-[10px] font-semibold text-[#1D4ED8] dark:text-sky-400">
            {resolvedTheme === 'dark' ? 'Gelap Aktif' : 'Terang Aktif'}
          </span>
        </div>

        <div className="space-y-0.5">
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => {
                  setTheme(opt.id);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-300'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                    isSelected
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 border-slate-200/70 dark:border-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold leading-tight truncate">{opt.label}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {opt.id === 'system'
                      ? `Perangkat (${resolvedTheme === 'dark' ? 'Gelap' : 'Terang'})`
                      : opt.description}
                  </p>
                </div>
                {isSelected && (
                  <Check className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
