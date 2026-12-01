import React, { useEffect, useRef, useState } from 'react';
import { Search, X, ChevronDown, Check, RotateCcw } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
}

interface ModernSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

export const ModernSearchInput: React.FC<ModernSearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Cari data...',
  className = '',
  ariaLabel,
}) => {
  return (
    <div className={`relative group ${className}`}>
      <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 group-focus-within:text-[#1D4ED8] dark:group-focus-within:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors duration-200" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800/95 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6] dark:focus:border-sky-500 focus:ring-4 focus:ring-[#3B82F6]/15 dark:focus:ring-sky-500/20 shadow-2xs transition-all duration-200"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Hapus kata kunci pencarian"
          title="Bersihkan pencarian"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all duration-150 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

interface ModernSelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  ariaLabel?: string;
  disabled?: boolean;
  fullWidth?: boolean;
}

export const ModernSelectDropdown: React.FC<ModernSelectDropdownProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Pilih opsi...',
  icon,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  ariaLabel,
  disabled = false,
  fullWidth = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const computePosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceRight = window.innerWidth - rect.left;
    setOpenUpward(spaceBelow < 240 && rect.top > 240);
    setAlignRight(spaceRight < 220 && rect.right > 220);
  };

  useEffect(() => {
    if (!isOpen) return;
    computePosition();
    const activeIdx = options.findIndex((o) => o.value === value);
    setHighlightedIndex(activeIdx >= 0 ? activeIdx : 0);

    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % Math.max(1, options.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev - 1 + options.length) % Math.max(1, options.length));
      } else if (e.key === 'Enter' && highlightedIndex >= 0 && options[highlightedIndex]) {
        e.preventDefault();
        onChange(options[highlightedIndex].value);
        setIsOpen(false);
      }
    };
    window.addEventListener('resize', computePosition);
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', computePosition);
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, options, value, highlightedIndex, onChange]);

  return (
    <div
      ref={containerRef}
      className={`relative ${fullWidth ? 'w-full' : 'inline-block'} ${className}`}
    >
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || placeholder}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-semibold transition-all duration-200 shadow-2xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          isOpen
            ? 'border-[#3B82F6] dark:border-sky-500 bg-white dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 ring-4 ring-[#3B82F6]/15 dark:ring-sky-500/20'
            : 'border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-800/95 hover:border-[#93C5FD] dark:hover:border-slate-600 text-slate-700 dark:text-slate-200'
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {icon && (
            <span className={`shrink-0 transition-colors ${isOpen ? 'text-[#1D4ED8] dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'}`}>
              {icon}
            </span>
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#1D4ED8] dark:text-sky-400' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          role="listbox"
          className={`absolute z-50 ${openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${
            alignRight ? 'right-0' : 'left-0'
          } min-w-full w-max max-w-[min(320px,calc(100vw-2rem))] max-h-64 overflow-y-auto rounded-2xl bg-white/98 dark:bg-slate-900/98 backdrop-blur-xl border border-[#DBEAFE] dark:border-slate-700 shadow-xl shadow-slate-900/10 dark:shadow-black/40 p-1.5 animate-in fade-in zoom-in-95 duration-150 ${menuClassName}`}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                  isSelected
                    ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-300 font-bold'
                    : isHighlighted
                    ? 'bg-slate-100/80 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0 flex-1">
                  {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                  <span className="truncate">{opt.label}</span>
                  {opt.hint && (
                    <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate">
                      {opt.hint}
                    </span>
                  )}
                </span>
                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface FilterResetBarProps {
  activeCount: number;
  totalCount: number;
  filteredCount: number;
  onReset: () => void;
  itemLabel?: string;
}

export const FilterResetBar: React.FC<FilterResetBarProps> = ({
  activeCount,
  totalCount,
  filteredCount,
  onReset,
  itemLabel = 'data',
}) => {
  if (activeCount <= 0 && filteredCount === totalCount) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 mt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-xs animate-in fade-in duration-200">
      <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
        <span>
          Menampilkan <strong className="text-slate-800 dark:text-slate-100">{filteredCount}</strong> dari{' '}
          <strong className="text-slate-800 dark:text-slate-100">{totalCount}</strong> {itemLabel}
        </span>
        {activeCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-300 border border-[#DBEAFE] dark:border-blue-800/60 text-[10px] font-bold">
            {activeCount} filter aktif
          </span>
        )}
      </div>
      {activeCount > 0 && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-[#1D4ED8] dark:hover:text-sky-300 text-[11px] font-bold transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset Filter</span>
        </button>
      )}
    </div>
  );
};
