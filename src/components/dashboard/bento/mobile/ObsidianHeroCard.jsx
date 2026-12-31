import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Flame, TrendingUp, TrendingDown } from 'lucide-react';
import { formatCurrency } from '../../../../utils/helpers';
import { isHabitCompletedOnDate } from '../../../../utils/habitUtils';
import { Haptics } from '../../../../utils/haptics';

const toLocalKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const LuminousRing = ({ pct = 0 }) => {
  const size = 76;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = c - (clamped / 100) * c;
  const isStrong = clamped >= 75;
  const color = isStrong ? '#34D399' : '#818CF8';

  return (
    <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
      <span
        aria-hidden="true"
        className="absolute inset-1 rounded-full blur-xl opacity-35"
        style={{ backgroundColor: color }}
      />
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 relative z-10">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute z-10 flex flex-col items-center leading-none">
        <span className="num text-[17px] font-extrabold text-white tracking-[-0.03em]">{clamped}%</span>
      </div>
    </div>
  );
};

const ObsidianHeroCard = ({
  user,
  progress,
  habits = [],
  bestStreak = 0,
  openTasksCount = 0,
  financialStats = {},
  portfolioStats = {},
  privacyBlur = false,
}) => {
  const blurCls = privacyBlur
    ? 'blur-[5px] select-none transition-[filter] duration-200'
    : 'transition-[filter] duration-200';

  const netWorth = Number(financialStats.totalNetWorth) || 0;
  const monthlyNet = (Number(financialStats.monthlyIncome) || 0) - (Number(financialStats.monthlyExpenses) || 0);
  const portfolioValue = Number(portfolioStats.totalValue) || 0;
  const portfolioInvested = Number(portfolioStats.totalInvested) || 0;
  const portfolioPct = portfolioInvested > 0
    ? Math.round(((portfolioValue - portfolioInvested) / portfolioInvested) * 100)
    : null;

  const level = Number(user?.level) || 1;
  const currentXP = Number(user?.currentXP) || 0;
  const requiredXP = Math.max(1, Number(user?.requiredXP) || 100);
  const xpPct = Math.min(100, Math.round((currentXP / requiredXP) * 100));

  // Real last-7-days habit completion strip (Whoop / Streaks feel)
  const last7Days = useMemo(() => {
    const totalHabits = habits.length;
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      const key = toLocalKey(d);
      const done = totalHabits > 0 ? habits.filter((h) => isHabitCompletedOnDate(h, key)).length : 0;
      const ratio = totalHabits > 0 ? done / totalHabits : 0;
      return {
        key,
        letter: d.toLocaleDateString('en-IN', { weekday: 'narrow' }),
        isToday: i === 6,
        level: ratio === 0 ? 0 : ratio < 0.5 ? 1 : ratio < 1 ? 2 : 3,
      };
    });
  }, [habits]);

  return (
    <section
      aria-label="Daily command summary"
      className="relative overflow-hidden mx-5 mt-1.5 bg-[linear-gradient(150deg,#1B233A_0%,#0B0F19_58%,#131A2C_100%)] rounded-[28px] p-5 text-white border border-white/[0.09] shadow-[0_20px_44px_-16px_rgba(11,15,25,0.52),0_2px_6px_rgba(11,15,25,0.2)]"
    >
      {/* Subtle dual ambient light */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-14 w-56 h-56 rounded-full bg-[#6366F1]/22 blur-3xl"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-12 w-48 h-48 rounded-full bg-[#10B981]/14 blur-3xl"
      />

      {/* Top row: Completion + 7-day dots + Luminous Ring */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[10.5px] font-semibold tracking-[0.11em] uppercase text-white/50">
            Today · Command
          </div>

          <div className="flex items-baseline gap-2 mt-1.5">
            <span className="num text-[34px] font-extrabold tracking-[-0.04em] leading-none">
              {progress.done}
              <span className="text-white/35 text-[22px] font-bold">/{progress.total}</span>
            </span>
            <span className="text-[12.5px] font-medium text-white/60">done</span>
          </div>

          <div className="flex items-center gap-2 mt-2 text-[12px] text-white/70 font-medium">
            <span className="inline-flex items-center gap-1 num">
              <Flame className="w-3.5 h-3.5 text-amber-400" strokeWidth={2.25} />
              {bestStreak}d streak
            </span>
            <span className="text-white/25">·</span>
            <span className="num">{openTasksCount} open</span>
          </div>

          {/* Live 7-day consistency micro-dots */}
          <div className="flex items-center gap-1.5 mt-3">
            {last7Days.map((day) => {
              const dotBg =
                day.level === 3
                  ? 'bg-emerald-400 text-[#0B0F19]'
                  : day.level === 2
                  ? 'bg-indigo-400/90 text-white'
                  : day.level === 1
                  ? 'bg-white/25 text-white'
                  : 'bg-white/[0.07] text-white/45';
              return (
                <span
                  key={day.key}
                  className={`w-[22px] h-[22px] rounded-full text-[9.5px] font-bold inline-flex items-center justify-center ${dotBg} ${
                    day.isToday ? 'ring-[1.5px] ring-white/80' : ''
                  }`}
                >
                  {day.letter}
                </span>
              );
            })}
          </div>
        </div>

        <LuminousRing pct={progress.pct} />
      </div>

      <div className="relative z-10 border-t border-white/[0.09] my-4" />

      {/* 3-Column Wealth Pulse (Privacy-Blur Aware) */}
      <div className="relative z-10 grid grid-cols-3 gap-2.5">
        <Link
          to="/transactions"
          onClick={() => Haptics.light()}
          className="min-w-0 transition-transform duration-150 ease-out active:scale-[0.96]"
        >
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-white/45">
            Net Worth
          </div>
          <div className={`num text-[14.5px] font-bold text-white mt-0.5 truncate ${blurCls}`}>
            {formatCurrency(netWorth)}
          </div>
        </Link>

        <Link
          to="/transactions"
          onClick={() => Haptics.light()}
          className="min-w-0 transition-transform duration-150 ease-out active:scale-[0.96]"
        >
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-white/45">
            Month Net
          </div>
          <div
            className={`num text-[14.5px] font-bold mt-0.5 truncate ${
              monthlyNet >= 0 ? 'text-emerald-400' : 'text-rose-400'
            } ${blurCls}`}
          >
            {monthlyNet >= 0 ? '+' : '−'}{formatCurrency(Math.abs(monthlyNet))}
          </div>
        </Link>

        <Link
          to="/assets"
          onClick={() => Haptics.light()}
          className="min-w-0 transition-transform duration-150 ease-out active:scale-[0.96]"
        >
          <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.06em] text-white/45">
            <span>Portfolio</span>
            {portfolioPct !== null && (
              <span
                className={`num inline-flex items-center text-[9.5px] font-bold ${
                  portfolioPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {portfolioPct >= 0 ? <TrendingUp className="w-2.5 h-2.5 mr-0.5" /> : <TrendingDown className="w-2.5 h-2.5 mr-0.5" />}
                {Math.abs(portfolioPct)}%
              </span>
            )}
          </div>
          <div className={`num text-[14.5px] font-bold text-white mt-0.5 truncate ${blurCls}`}>
            {formatCurrency(portfolioValue)}
          </div>
        </Link>
      </div>

      {/* Whisper-thin embedded XP / Level Bar */}
      <Link
        to="/review"
        onClick={() => Haptics.light()}
        className="relative z-10 block mt-4 pt-3 border-t border-white/[0.07]"
      >
        <div className="flex items-center justify-between text-[10.5px] font-medium text-white/55 mb-1.5">
          <span>Level {level} Momentum</span>
          <span className="num text-white/75 font-semibold">{currentXP} / {requiredXP} XP</span>
        </div>
        <div className="h-[3.5px] rounded-full bg-white/[0.1] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#818CF8] to-[#34D399] transition-all duration-700"
            style={{ width: `${Math.max(xpPct, 3)}%` }}
          />
        </div>
      </Link>
    </section>
  );
};

export default ObsidianHeroCard;
