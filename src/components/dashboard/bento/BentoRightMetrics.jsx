import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Loader2, RotateCcw } from 'lucide-react';

const ProgressRing = ({ pct = 0, color = '#2DD4BF', size = 68, stroke = 6 }) => {
  const safePct = Math.max(0, Math.min(100, Number(pct) || 0));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (safePct / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-100 dark:text-slate-800"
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
          style={{ transition: 'stroke-dashoffset 450ms ease-out' }}
        />
      </svg>
      <span className="absolute text-[13px] font-bold text-[#141522] dark:text-white tabular">
        {safePct}%
      </span>
    </div>
  );
};

const BentoRightMetrics = ({ habitStats, budgetRing, nextCheckpoint, onConfirmCheckpoint }) => {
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
    <div className="col-span-12 sm:col-span-8 lg:col-span-4 flex flex-col gap-4 sm:gap-5 min-w-0">
      {/* Top 2-col Circular Ring Mini Cards */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bento-card p-4 flex flex-col items-center text-center justify-between gap-2.5">
          <ProgressRing pct={habitStats.pct} color="#2DD4BF" />
          <div className="min-w-0">
            <div className="text-[12.5px] font-bold text-[#141522] dark:text-white truncate">Habits</div>
            <div className="text-[10.5px] text-slate-400 tabular truncate">
              {habitStats.doneToday}/{habitStats.total} done
            </div>
          </div>
          <Link
            to="/habits"
            className="w-full py-1.5 rounded-full bento-tint text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-semibold hover:opacity-85 transition-opacity"
          >
            Log
          </Link>
        </div>

        <div className="bento-card p-4 flex flex-col items-center text-center justify-between gap-2.5">
          <ProgressRing pct={budgetRing.pct} color="#FB7185" />
          <div className="min-w-0 w-full">
            <div className="text-[12.5px] font-bold text-[#141522] dark:text-white truncate">
              {budgetRing.label}
            </div>
            <div className="text-[10.5px] text-slate-400 tabular truncate">
              {budgetRing.sublabel}
            </div>
          </div>
          <Link
            to={budgetRing.path}
            className="w-full py-1.5 rounded-full bento-tint text-[#E11D48] dark:text-[#FB7185] text-[11px] font-semibold hover:opacity-85 transition-opacity"
          >
            View
          </Link>
        </div>
      </div>

      {/* Bottom Next Checkpoint Card */}
      <div className="bento-card p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bento-tint text-[#2563EB] flex items-center justify-center shrink-0">
              <CalendarClock size={16} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {visibleCheckpoint ? visibleCheckpoint.badge : 'Next Checkpoint'}
              </div>
              <h3 className="text-[13.5px] font-bold text-[#141522] dark:text-white truncate">
                {visibleCheckpoint ? visibleCheckpoint.title : 'All caught up!'}
              </h3>
            </div>
          </div>
        </div>

        {visibleCheckpoint ? (
          <>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {visibleCheckpoint.subtitle}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSnoozedIds((prev) => [...prev, visibleCheckpoint.id])}
                className="flex-1 py-2 rounded-full bento-tint text-slate-600 dark:text-slate-300 text-[12px] font-semibold hover:bg-[#E2EAF8] dark:hover:bg-[#25324A] transition-colors"
              >
                Snooze
              </button>
              {visibleCheckpoint.kind === 'ipo' ? (
                <Link
                  to="/assets?tab=ipos"
                  className="flex-1 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-semibold text-center transition-colors"
                >
                  Open IPO
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={confirming}
                  className="flex-1 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  {confirming ? <Loader2 size={13} className="animate-spin" /> : 'Confirm'}
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-[12px] text-slate-400">
              <CheckCircle2 size={15} className="text-[#2DD4BF]" />
              <span>No urgent SIP, IPO, or block left.</span>
            </div>
            {snoozedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSnoozedIds([])}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] shrink-0"
              >
                <RotateCcw size={11} /> Restore
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default BentoRightMetrics;
