import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Flame, ArrowUpRight, CalendarDays, BarChart3 } from 'lucide-react';

const SpotlightXpCard = ({ user, bestStreak = 0 }) => {
  const level = Number(user?.level) || 1;
  const currentXP = Number(user?.currentXP) || 0;
  const requiredXP = Math.max(1, Number(user?.requiredXP) || 100);
  const xpPct = Math.min(100, Math.round((currentXP / requiredXP) * 100));

  const ringSize = 84;
  const stroke = 7;
  const r = (ringSize - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (xpPct / 100) * circ;

  return (
    <div className="col-span-12 sm:col-span-4 lg:col-span-2 rounded-[26px] bg-gradient-to-br from-[#3B82F6] via-[#2563EB] to-[#1E40AF] border border-white/25 text-white p-4 xl:p-5 flex flex-col justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_22px_46px_-12px_rgba(37,99,235,0.5)] relative overflow-hidden min-w-0">
      <div className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-white/15 blur-[4px]" />
      <div className="pointer-events-none absolute -bottom-14 -left-10 w-32 h-32 rounded-full bg-cyan-300/20 blur-[6px]" />

      {/* Top: Level & XP Arc */}
      <div className="relative z-10 flex flex-col items-center text-center gap-2">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[10.5px] font-bold tracking-wide uppercase">
          <Sparkles size={11} />
          <span>Level {level}</span>
        </div>

        {/* Circular SVG XP Progress Arc */}
        <div className="relative inline-flex items-center justify-center my-0.5" style={{ width: ringSize, height: ringSize }}>
          <svg width={ringSize} height={ringSize} className="-rotate-90" aria-hidden="true">
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={r}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={stroke}
            />
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={r}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              style={{ transition: 'stroke-dashoffset 550ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </svg>
          <div className="absolute flex flex-col items-center leading-none">
            <span className="num text-[18px] font-bold">{xpPct}%</span>
            <span className="text-[9.5px] font-medium text-white/75 mt-0.5">XP</span>
          </div>
        </div>

        <div className="num text-[12px] font-semibold text-white/85">
          {currentXP} <span className="text-white/60">/ {requiredXP}</span>
        </div>
      </div>

      {/* Middle: Calendar & Weekly Review Quick Launchers (moved from sidebar) */}
      <div className="relative z-10 space-y-1.5 my-3">
        <Link
          to="/calendar"
          className="w-full h-9 px-3 rounded-xl bg-white/16 hover:bg-white/25 border border-white/20 text-white text-[12px] font-semibold inline-flex items-center justify-between gap-1.5 transition-all active:scale-[0.98]"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <CalendarDays size={14} className="shrink-0" />
            <span className="truncate">Calendar</span>
          </span>
          <ArrowUpRight size={13} className="opacity-75 shrink-0" />
        </Link>
        <Link
          to="/review"
          className="w-full h-9 px-3 rounded-xl bg-white/16 hover:bg-white/25 border border-white/20 text-white text-[12px] font-semibold inline-flex items-center justify-between gap-1.5 transition-all active:scale-[0.98]"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <BarChart3 size={14} className="shrink-0" />
            <span className="truncate">Weekly Review</span>
          </span>
          <ArrowUpRight size={13} className="opacity-75 shrink-0" />
        </Link>
      </div>

      {/* Bottom: Best Streak + Open Review */}
      <div className="relative z-10 pt-3 border-t border-white/15 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-medium text-white/75">Best Streak</div>
            <div className="num text-[19px] font-bold leading-tight mt-0.5">{bestStreak}d</div>
          </div>
          <div className="w-9 h-9 rounded-2xl bg-white/15 flex items-center justify-center">
            <Flame size={17} className="text-[#2DD4BF]" />
          </div>
        </div>

        <Link
          to="/review"
          className="w-full py-2.5 px-3 rounded-full bg-[#141522] hover:bg-[#1E2235] text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1 transition-all active:scale-[0.98] shadow-[0_6px_16px_rgba(15,23,42,0.22)]"
        >
          <span>Open Review</span>
          <ArrowUpRight size={13} />
        </Link>
      </div>
    </div>
  );
};

export default SpotlightXpCard;
