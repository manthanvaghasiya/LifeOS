import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ArrowUpRight, Check, RotateCcw } from 'lucide-react';
import usePrivacyBlur from '../../../hooks/usePrivacyBlur';

const SmartAlertsCard = ({ alerts = [] }) => {
  const { blurCls } = usePrivacyBlur();
  const [dismissedIds, setDismissedIds] = useState([]);
  const visible = alerts.filter((a) => !dismissedIds.includes(a.id));

  const clearAll = () => setDismissedIds(alerts.map((a) => a.id));
  const dismissOne = (id) => setDismissedIds((prev) => [...prev, id]);

  return (
    <div className="col-span-12 md:col-span-6 lg:col-span-4 h-full bento-card p-5 sm:p-6 flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-[15.5px] font-bold text-ink tracking-tight truncate">Smart Alerts</h2>
          {visible.length > 0 && (
            <span className="num px-2 py-0.5 rounded-full bg-negative-soft text-negative text-[10.5px] font-semibold">
              {visible.length}
            </span>
          )}
        </div>
        {visible.length > 0 ? (
          <button
            type="button"
            onClick={clearAll}
            className="text-[12px] font-semibold text-ink-muted hover:text-accent transition-colors shrink-0"
          >
            Clear
          </button>
        ) : alerts.length > 0 ? (
          <button
            type="button"
            onClick={() => setDismissedIds([])}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-accent hover:underline shrink-0"
          >
            <RotateCcw size={12} /> Restore
          </button>
        ) : null}
      </div>

      {visible.length > 0 ? (
        <div className="flex-1 overflow-y-auto max-h-[268px] pr-1 space-y-2.5">
          {visible.map((item, idx) => (
            <div
              key={item.id}
              className={`group rounded-2xl border p-3.5 space-y-2 transition-all duration-150 ${
                idx === 0
                  ? 'bg-white/95 dark:bg-white/[0.06] border-white/90 dark:border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_12px_28px_-8px_rgba(30,58,138,0.12)] dark:shadow-[0_12px_28px_-8px_rgba(0,0,0,0.42)]'
                  : 'glass-well hover:bg-white/85 dark:hover:bg-white/[0.06]'
              }`}
            >
              {/* Row 1: Priority dot + Tag pill | Dismiss button */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      item.urgent ? 'bg-negative' : 'bg-accent'
                    }`}
                  />
                  <span className="px-2 py-0.5 rounded-full bg-accent-soft text-accent text-[10px] font-semibold uppercase tracking-[0.04em] truncate">
                    {item.tag}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => dismissOne(item.id)}
                  className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-positive hover:bg-positive-soft transition-colors shrink-0"
                  title="Dismiss alert"
                  aria-label={`Dismiss ${item.title}`}
                >
                  <Check size={13} strokeWidth={2.5} />
                </button>
              </div>

              {/* Row 2: Full readable Title & Description (zero awkward clipping) */}
              <div className="space-y-1">
                <h3 className="text-[13.5px] font-bold text-ink leading-snug break-words">
                  {item.title}
                </h3>
                <p className={`text-[12px] text-ink-secondary leading-relaxed break-words ${String(item.subtitle || '').includes('₹') ? blurCls : ''}`}>
                  {item.subtitle}
                </p>
              </div>

              {/* Row 3: Clean Action Pill */}
              <div className="flex items-center justify-end pt-0.5">
                <Link
                  to={item.linkTo}
                  className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-surface border border-line text-[11.5px] font-semibold text-ink-secondary hover:text-accent hover:border-accent/45 whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>Open</span>
                  <ArrowUpRight size={12} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
          <div className="w-10 h-10 rounded-2xl bg-subtle border border-line text-accent flex items-center justify-center mb-2.5">
            <Bell size={18} />
          </div>
          <div className="text-[13.5px] font-semibold text-ink">All clear</div>
          <div className="text-[12px] text-ink-muted mt-0.5 max-w-[210px]">
            No due SIPs, locked IPO mandates, or overdue alerts.
          </div>
        </div>
      )}
    </div>
  );
};

export default SmartAlertsCard;
