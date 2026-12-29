import React from 'react';

/**
 * ChartTooltip — unified flagship tooltip for all LifeOS Recharts views.
 * Crisp translucent surface, hairline border, strict tabular numerals.
 */
export const ChartTooltip = ({ active, payload, label, valueFormatter, subtitle }) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-surface/95 backdrop-blur-md border border-line rounded-2xl px-3.5 py-2.5 shadow-elevated min-w-[148px]">
      {label && (
        <div className="text-[11px] font-semibold text-ink-muted mb-2 pb-1.5 border-b border-line/70">
          {label}
        </div>
      )}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => {
          const color = entry.color || entry.stroke || entry.payload?.fill || '#2563EB';
          const formatted = valueFormatter ? valueFormatter(entry.value, entry) : entry.value;
          return (
            <div key={entry.dataKey || entry.name || idx} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-secondary capitalize truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />
                {entry.name}
              </span>
              <span className="num text-[12.5px] font-semibold text-ink whitespace-nowrap">
                {formatted}
              </span>
            </div>
          );
        })}
      </div>
      {subtitle && (
        <div className="num text-[10.5px] font-medium text-ink-muted mt-1.5 pt-1.5 border-t border-line/60">
          {subtitle}
        </div>
      )}
    </div>
  );
};
