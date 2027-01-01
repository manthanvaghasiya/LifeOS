import React from 'react';
import { Flame, ClipboardList, Users, Send, Wallet, PieChart, ArrowUp, ArrowDown, Minus } from 'lucide-react';
import { Card, Badge } from '../ui/ds';
import { formatCurrency } from '../../utils/helpers';

const ScoreRing = ({ value = 0, strokeColor, size = 128, stroke = 11, trackColor = 'var(--bg-subtle)', showLabel = true, textClass = 'text-[30px]' }) => {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={`num ${textClass} font-bold tracking-[-0.03em] text-ink leading-none`}>
          {clamped}%
        </span>
        {showLabel && (
          <span className="text-[10.5px] font-medium uppercase tracking-wider text-ink-muted mt-1">
            Score
          </span>
        )}
      </div>
    </div>
  );
};

/**
 * HeadlineScoreCard — Editorial Apple/Linear weekly digest hero card.
 */
const HeadlineScoreCard = ({ metrics, previousScore = null, weekRangeLabel }) => {
  const strokeColor =
    metrics.overallScore >= 80
      ? 'var(--positive)'
      : metrics.overallScore >= 50
      ? 'var(--accent)'
      : 'var(--warning)';

  const badgeTone =
    metrics.overallScore >= 80 ? 'success' : metrics.overallScore >= 50 ? 'accent' : 'warning';

  const summaryLine =
    metrics.overallScore >= 80
      ? 'Strong, disciplined execution across routines, habits, and finances.'
      : metrics.overallScore >= 50
      ? 'Steady momentum this week. Tighten one habit to cross 80%.'
      : 'Light week logged. Start tomorrow with one high-signal block.';

  const mobileDelta =
    typeof previousScore === 'number' ? metrics.overallScore - previousScore : null;
  const mobileInsight =
    metrics.overallScore >= 75
      ? "You're on the right track!"
      : metrics.overallScore >= 45
      ? 'Keep building momentum!'
      : 'One habit at a time.';

  return (
    <Card className="overflow-hidden rounded-[24px] md:rounded-2xl lg:rounded-[24px] border-[#EEF0F6] dark:border-[#28324E] md:border-line/80 bg-white dark:bg-[#1A2138] m-card-shadow md:shadow-bento">
      {/* FLAGSHIP FLUTTER MOBILE PRODUCTIVITY SCORE CARD (< 768px) */}
      <div className="md:hidden p-5 space-y-4">
        <h2 className="text-[15.5px] font-bold text-[#1A2138] dark:text-white tracking-[-0.015em]">
          Productivity Score
        </h2>
        <div className="flex items-center gap-5">
          <ScoreRing
            value={metrics.overallScore}
            strokeColor="#5B67F1"
            trackColor="#EEF0F8"
            size={96}
            stroke={10}
            showLabel={false}
            textClass="text-[24px] text-[#1A2138] dark:text-white"
          />
          <div className="min-w-0 space-y-1.5">
            {mobileDelta !== null ? (
              <div
                className={`inline-flex items-center gap-1 text-[14px] font-bold num ${
                  mobileDelta > 0
                    ? 'text-[#10B981]'
                    : mobileDelta < 0
                    ? 'text-[#EF4444]'
                    : 'text-ink-muted'
                }`}
              >
                {mobileDelta > 0 ? (
                  <ArrowUp className="w-3.5 h-3.5" strokeWidth={2.6} />
                ) : mobileDelta < 0 ? (
                  <ArrowDown className="w-3.5 h-3.5" strokeWidth={2.6} />
                ) : (
                  <Minus className="w-3.5 h-3.5" strokeWidth={2.6} />
                )}
                <span>{Math.abs(mobileDelta)}%</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 text-[13px] font-bold text-[#5B67F1]">
                Weekly Score
              </div>
            )}
            <p className="text-[12px] font-medium text-ink-muted">
              {mobileDelta !== null ? 'vs last week' : weekRangeLabel}
            </p>
            <p className="text-[13px] font-medium text-[#4B5563] dark:text-[#CBD5E1] leading-snug">
              {mobileInsight}
            </p>
          </div>
        </div>
      </div>

      {/* TABLET CENTERED SCORE CARD (768px–1023px) — UNTOUCHED */}
      <div className="hidden md:flex lg:hidden p-5 flex-col items-center text-center gap-4">
        <Badge tone={badgeTone}>Weekly Digest</Badge>
        <ScoreRing value={metrics.overallScore} strokeColor={strokeColor} />
        <div className="space-y-1 max-w-xs">
          <p className="num text-[11.5px] font-semibold text-ink-muted">{weekRangeLabel}</p>
          <p className="text-[13.5px] text-ink-secondary leading-snug">{summaryLine}</p>
        </div>

        {/* 3 Compact Highlight Chips */}
        <div className="w-full grid grid-cols-3 gap-2 pt-2 border-t border-line">
          <div className="rounded-2xl bg-subtle/70 border border-line/70 py-2.5 px-2">
            <div className="text-[10px] font-semibold uppercase text-ink-muted">Routine</div>
            <div className="num text-[16px] font-bold text-ink mt-0.5">{metrics.routineConsistency}%</div>
          </div>
          <div className="rounded-2xl bg-subtle/70 border border-line/70 py-2.5 px-2">
            <div className="text-[10px] font-semibold uppercase text-ink-muted">Habits</div>
            <div className="num text-[16px] font-bold text-ink mt-0.5">{metrics.habitConsistency}%</div>
          </div>
          <div className="rounded-2xl bg-subtle/70 border border-line/70 py-2.5 px-2">
            <div className="text-[10px] font-semibold uppercase text-ink-muted">Net</div>
            <div className={`num text-[13.5px] font-bold mt-1 truncate ${metrics.net >= 0 ? 'text-positive' : 'text-negative'}`}>
              {metrics.net >= 0 ? '+' : '−'}{formatCurrency(Math.abs(metrics.net))}
            </div>
          </div>
        </div>
      </div>

      {/* DESKTOP EDITORIAL HERO CARD (lg+) — UNTOUCHED */}
      <div className="hidden lg:grid p-7 grid-cols-12 gap-8 items-center">
        {/* Left: Balanced Score Ring + Editorial Summary */}
        <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-row items-start sm:items-center gap-5 lg:pr-6 lg:border-r lg:border-line">
          <ScoreRing value={metrics.overallScore} strokeColor={strokeColor} />
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge tone={badgeTone}>Weekly Digest</Badge>
            </div>
            <p className="num text-[12px] font-medium text-ink-muted">{weekRangeLabel}</p>
            <p className="text-[13.5px] text-ink-secondary leading-relaxed">
              {summaryLine}
            </p>
          </div>
        </div>

        {/* Right: Crisp Key Wins & Deltas Grid */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-subtle/60 border border-line/70 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <ClipboardList className="w-3.5 h-3.5 text-accent" />
              Routine
            </div>
            <div className="num text-[22px] font-semibold text-ink leading-tight">
              {metrics.routineConsistency}%
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-subtle/60 border border-line/70 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <Flame className="w-3.5 h-3.5 text-warning" />
              Habits
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="num text-[22px] font-semibold text-ink leading-tight">
                {metrics.habitConsistency}%
              </span>
              {metrics.bestHabitStreak > 0 && (
                <span className="num text-[11px] font-medium text-warning">
                  {metrics.bestHabitStreak}d
                </span>
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-subtle/60 border border-line/70 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <Users className="w-3.5 h-3.5 text-positive" />
              Leads / Bids
            </div>
            <div className="num text-[22px] font-semibold text-ink leading-tight">
              {metrics.leadsContacted}
              <span className="text-[13px] font-medium text-ink-muted inline-flex items-center gap-0.5 ml-1">
                / {metrics.proposalsSent} <Send className="w-2.5 h-2.5" />
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-subtle/60 border border-line/70 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <Wallet className="w-3.5 h-3.5 text-accent" />
              Weekly Net
            </div>
            <div
              className={`num text-[18px] sm:text-[20px] font-semibold leading-tight ${
                metrics.net >= 0 ? 'text-positive' : 'text-negative'
              }`}
            >
              {metrics.net >= 0 ? '+' : '−'}
              {formatCurrency(Math.abs(metrics.net))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-subtle/60 border border-line/70 space-y-1">
            <div className="text-[11px] font-medium text-ink-secondary">Savings Rate</div>
            <div className="num text-[22px] font-semibold text-ink leading-tight">
              {metrics.savingsRate !== null ? `${metrics.savingsRate}%` : '—'}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-subtle/60 border border-line/70 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <PieChart className="w-3.5 h-3.5 text-negative" />
              Top Spend
            </div>
            <div className="text-[14px] font-semibold text-ink truncate leading-tight">
              {metrics.topCategory ? metrics.topCategory.name : '—'}
            </div>
            {metrics.topCategory && (
              <div className="num text-[11px] text-ink-muted">
                {formatCurrency(metrics.topCategory.amount)}
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
};

export default HeadlineScoreCard;
