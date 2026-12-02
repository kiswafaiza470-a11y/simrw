import React, { useState } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
  color?: string;
}

interface BarChartCardProps {
  title: string;
  subtitle?: string;
  data: BarDatum[];
  height?: number;
  valueFormatter?: (v: number) => string;
  threshold?: number;
  thresholdLabel?: string;
  emptyText?: string;
}

export const BarChartCard: React.FC<BarChartCardProps> = ({
  title,
  subtitle,
  data,
  height = 220,
  valueFormatter = (v) => String(v),
  threshold,
  thresholdLabel,
  emptyText = 'Belum ada data grafik.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = Math.max(
    1,
    threshold || 0,
    ...data.map((d) => (Number.isFinite(d.value) ? d.value : 0))
  );
  const niceMax = maxVal <= 5 ? 5 : Math.ceil(maxVal * 1.15);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#DBEAFE] dark:border-slate-800 p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-bold text-[#1D4ED8] dark:text-white">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 text-[11px] font-bold text-[#1D4ED8] dark:text-blue-300">
            {data[hoveredIdx].label}: {valueFormatter(data[hoveredIdx].value)}
            {data[hoveredIdx].sublabel ? ` • ${data[hoveredIdx].sublabel}` : ''}
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div className="h-40 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
          {emptyText}
        </div>
      ) : (
        <div className="relative" style={{ height }}>
          {/* Grid lines */}
          <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-7">
            {[1, 0.75, 0.5, 0.25, 0].map((ratio, idx) => (
              <div key={idx} className="flex items-center gap-2 w-full">
                <span className="text-[10px] text-slate-400 dark:text-slate-500 w-8 text-right tabular-nums">
                  {Math.round(niceMax * ratio)}
                </span>
                <div className="flex-1 border-b border-dashed border-[#EFF6FF] dark:border-slate-800" />
              </div>
            ))}
          </div>

          {/* Threshold line */}
          {typeof threshold === 'number' && threshold > 0 && (
            <div
              className="absolute left-10 right-0 border-t-2 border-dashed border-rose-400/80 pointer-events-none z-10"
              style={{
                bottom: `calc(28px + ${(Math.min(threshold, niceMax) / niceMax) * (height - 28)}px)`,
              }}
            >
              {thresholdLabel && (
                <span className="absolute -top-5 right-0 text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-white/90 dark:bg-slate-900/90 px-1.5 rounded">
                  {thresholdLabel}
                </span>
              )}
            </div>
          )}

          {/* Bars */}
          <div className="relative z-10 h-full pl-10 pb-7 flex items-end justify-between gap-1.5 sm:gap-2">
            {data.map((item, idx) => {
              const pct = Math.max(3, Math.min(100, (item.value / niceMax) * 100));
              const isHovered = hoveredIdx === idx;
              const barColor = item.color || (isHovered ? '#1E3A8A' : '#1D4ED8');

              return (
                <div
                  key={item.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="flex-1 min-w-0 h-full flex flex-col items-center justify-end group cursor-pointer"
                >
                  <span
                    className={`text-[10px] font-bold mb-1 transition-opacity tabular-nums ${
                      isHovered
                        ? 'opacity-100 text-[#1D4ED8] dark:text-blue-300'
                        : 'opacity-70 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.value > 0 ? valueFormatter(item.value) : '0'}
                  </span>
                  <div
                    className="w-full max-w-[34px] rounded-t-lg transition-all duration-300 shadow-xs"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: barColor,
                      opacity: hoveredIdx !== null && !isHovered ? 0.65 : 1,
                    }}
                  />
                  <span className="absolute bottom-0 text-[10px] font-semibold text-slate-600 dark:text-slate-400 truncate max-w-[44px] text-center translate-y-0">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartCardProps {
  title: string;
  subtitle?: string;
  segments: DonutSegment[];
  centerLabel?: string;
  valueFormatter?: (v: number) => string;
  stackedLegend?: boolean;
}

export const DonutChartCard: React.FC<DonutChartCardProps> = ({
  title,
  subtitle,
  segments,
  centerLabel = 'Total',
  valueFormatter = (v) => String(v),
  stackedLegend = false,
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const total = segments.reduce((sum, s) => sum + (s.value > 0 ? s.value : 0), 0);

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#DBEAFE] dark:border-slate-800 p-5 shadow-xs flex flex-col min-w-0 overflow-hidden">
      <div className={stackedLegend ? 'mb-3' : 'mb-4'}>
        <h3 className="text-sm font-bold text-[#1D4ED8] dark:text-white">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
      </div>

      <div
        className={
          stackedLegend
            ? 'flex flex-col items-center justify-center gap-3.5 flex-1 min-w-0'
            : 'flex flex-col sm:flex-row items-center gap-5 flex-1 min-w-0'
        }
      >
        <div
          className={`relative shrink-0 flex items-center justify-center ${
            stackedLegend ? 'w-32 h-32' : 'w-36 h-36'
          }`}
        >
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="18"
              className="text-[#EFF6FF] dark:text-slate-800"
            />
            {total > 0 &&
              segments.map((seg, idx) => {
                if (seg.value <= 0) return null;
                const dashLength = (seg.value / total) * circumference;
                const dashOffset = -cumulative;
                cumulative += dashLength;
                const isActive = activeIdx === idx;
                return (
                  <circle
                    key={seg.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isActive ? 22 : 18}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-300 cursor-pointer"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseLeave={() => setActiveIdx(null)}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
            <span className="text-xl font-extrabold text-[#1D4ED8] dark:text-white leading-none tabular-nums">
              {activeIdx !== null && segments[activeIdx]
                ? valueFormatter(segments[activeIdx].value)
                : valueFormatter(total)}
            </span>
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate max-w-[90px]">
              {activeIdx !== null && segments[activeIdx] ? segments[activeIdx].label : centerLabel}
            </span>
          </div>
        </div>

        <div className={`w-full min-w-0 ${stackedLegend ? 'space-y-1.5' : 'flex-1 space-y-2'}`}>
          {segments.map((seg, idx) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
            const isActive = activeIdx === idx;
            return (
              <div
                key={seg.label}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                className={`flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer min-w-0 ${
                  isActive
                    ? 'bg-[#EFF6FF] dark:bg-slate-800 border-[#93C5FD] dark:border-slate-600'
                    : 'border-transparent hover:bg-[#EFF6FF]/60 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {seg.label}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-xs font-bold text-[#1D4ED8] dark:text-blue-300 tabular-nums text-right min-w-[1.25rem]">
                    {valueFormatter(seg.value)}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 w-9 text-right tabular-nums">
                    {pct}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
