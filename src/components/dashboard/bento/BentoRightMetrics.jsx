import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Loader2, RotateCcw, ArrowUpRight } from 'lucide-react';
import usePrivacyBlur from '../../../hooks/usePrivacyBlur';

const ProgressRing = ({ pct = 0, color = '#2DD4BF', size = 72, stroke = 6.5 }) => {
  const safePct = Math.max(0, Math.min(100, Number(pct) || 0));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (safePct / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span className="num absolute text-[14px] font-bold text-ink">
        {safePct}%
      </span>
    </div>
  );
};

const BentoRightMetrics = ({ habitStats, budgetRing, nextCheckpoint, onConfirmCheckpoint }) => {
  const { blurCls } = usePrivacyBlur();
  const [snoozedIds, setSnoozedIds] = useState([]);
  const [confirming, setConfirming] = useState(false);

  const visibleCheckpoint =
    nextCheckpoint && !snoozedIds.includes(nextCheckpoint.id) ? nextCheckpoint : null;

  const handleConfirm = async () => {
    if (!visibleCheckpoint || confirming) return;
    setConfirming(true);
    try {
      await onConfirmCheckpoint?.(visibleCheckpoint);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="col-span-12 sm:col-span-8 lg:col-span-4 h-full flex flex-col gap-4 sm:gap-5 min-w-0">
      {/* Top 2-col Circular Ring Mini Cards */}
      <div className="grid grid-cols-2 gap-4 shrink-0">
        <Link
          to="/habits"
          className="bento-card relative overflow-hidden p-4 flex flex-col items-center text-center justify-between gap-2.5 group hover:border-[#2DD4BF]/50 hover:-translate-y-0.5 transition-all duration-200"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -top-8 -right-8 w-24 h-24 rounded-full bg-gradient-to-br from-teal-400/[0.15] via-transparent to-transparent" />
          <ProgressRing pct={habitStats.pct} color="#2DD4BF" />
          <div className="min-w-0 w-full">
            <div className="text-[12.5px] font-bold text-ink truncate">Habits</div>
            <div className="num text-[11px] text-ink-muted truncate mt-0.5">
              {habitStats.doneToday}/{habitStats.total} done
            </div>
          </div>
          <span className="w-full py-1.5 rounded-full glass-well group-hover:bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors">
            Log <ArrowUpRight size={11} />
          </span>
        </Link>

        <Link
          to={budgetRing.path}
          className="bento-card relative overflow-hidden p-4 flex flex-col items-center text-center justify-between gap-2.5 group hover:border-[#FB7185]/50 hover:-translate-y-0.5 transition-all duration-200"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -top-8 -right-8 w-24 h-24 rounded-full bg-gradient-to-br from-rose-400/[0.14] via-transparent to-transparent" />
          <ProgressRing pct={budgetRing.pct} color="#FB7185" />
          <div className="min-w-0 w-full">
            <div title={budgetRing.label} className="text-[12.5px] font-bold text-ink truncate">
              {budgetRing.label}
            </div>
            <div title={budgetRing.sublabel} className="num text-[11px] text-ink-muted truncate mt-0.5">
              {budgetRing.sublabel}
            </div>
          </div>
          <span className="w-full py-1.5 rounded-full glass-well group-hover:bg-negative-soft text-negative text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors">
            View <ArrowUpRight size={11} />
          </span>
        </Link>
      </div>

      {/* Bottom Next Checkpoint Card */}
      <div className="bento-card p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <CalendarClock size={17} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                {visibleCheckpoint ? visibleCheckpoint.badge : 'Next Checkpoint'}
              </div>
              <h3 title={visibleCheckpoint?.title} className="text-[14px] font-bold text-ink truncate">
                {visibleCheckpoint ? visibleCheckpoint.title : 'All caught up'}
              </h3>
            </div>
          </div>
        </div>

        {visibleCheckpoint ? (
          <>
            <p className={`num text-[12px] text-ink-secondary leading-relaxed line-clamp-2 ${String(visibleCheckpoint.subtitle || '').includes('₹') ? blurCls : ''}`}>
              {visibleCheckpoint.subtitle}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSnoozedIds((prev) => [...prev, visibleCheckpoint.id])}
                className="flex-1 h-9 rounded-full bg-subtle hover:bg-[#E2EAF8] dark:hover:bg-[#25324A] text-ink-secondary hover:text-ink text-[12px] font-semibold transition-colors"
              >
                Snooze
              </button>
              {visibleCheckpoint.kind === 'ipo' ? (
                <Link
                  to="/assets?tab=ipos"
                  className="flex-1 h-9 rounded-full bg-accent hover:bg-accent-hover text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                >
                  Open IPO <ArrowUpRight size={13} />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={confirming}
                  className="flex-1 h-9 rounded-full bg-accent hover:bg-accent-hover text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  {confirming ? <Loader2 size={13} className="animate-spin" /> : 'Confirm'}
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-[12px] text-ink-muted">
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-[#2DD4BF] shrink-0" />
              <span>No urgent SIP, IPO, or block left.</span>
            </div>
            {snoozedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSnoozedIds([])}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-accent hover:underline shrink-0"
              >
                <RotateCcw size={12} /> Restore
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default BentoRightMetrics;
