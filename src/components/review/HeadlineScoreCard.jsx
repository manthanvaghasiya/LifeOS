import React from 'react';
import { Flame, ClipboardList, Users, Send, Wallet, PieChart } from 'lucide-react';
import { Card, Badge, ProgressBar } from '../ui/ds';
import { formatCurrency } from '../../utils/helpers';

/**
 * HeadlineScoreCard — Editorial Apple/Linear weekly digest hero card.
 */
const HeadlineScoreCard = ({ metrics, weekRangeLabel }) => {
  const scoreTone =
    metrics.overallScore >= 80 ? 'positive' : metrics.overallScore >= 50 ? 'accent' : 'warning';

  const summaryLine =
    metrics.overallScore >= 80
      ? 'Strong, disciplined execution across your daily system.'
      : metrics.overallScore >= 50
      ? 'Steady momentum. Tighten one habit to push higher.'
      : 'Light week logged. Start with one small win tomorrow.';

  return (
    <Card className="overflow-hidden">
      <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Editorial Hero Score */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge tone="accent">Weekly Digest</Badge>
            <span className="text-[12px] text-ink-muted">{weekRangeLabel}</span>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span className="num text-[44px] sm:text-[52px] font-semibold tracking-[-0.04em] leading-none text-ink">
              {metrics.overallScore}%
            </span>
            <span className="text-[13px] font-medium text-ink-secondary">
              consistency
            </span>
          </div>

          <p className="text-[13px] text-ink-secondary leading-relaxed max-w-sm">
            {summaryLine}
          </p>

          <ProgressBar value={metrics.overallScore} tone={scoreTone} label="Weekly consistency score" />
        </div>

        {/* Hairline Sub-Metrics Grid */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-subtle/65 border border-line/60 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <ClipboardList className="w-3.5 h-3.5 text-accent" />
              Routine
            </div>
            <div className="num text-[22px] font-semibold text-ink leading-tight">
              {metrics.routineConsistency}%
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-subtle/65 border border-line/60 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <Flame className="w-3.5 h-3.5 text-warning" />
              Habits
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="num text-[22px] font-semibold text-ink leading-tight">
                {metrics.habitConsistency}%
              </span>
              {metrics.bestHabitStreak > 0 && (
                <span className="num text-[10.5px] font-medium text-warning">
                  {metrics.bestHabitStreak}d
                </span>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-subtle/65 border border-line/60 space-y-1">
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

          <div className="p-3.5 rounded-xl bg-subtle/65 border border-line/60 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <Wallet className="w-3.5 h-3.5 text-accent" />
              Weekly Net
            </div>
            <div
              className={`num text-[18px] sm:text-[20px] font-semibold leading-tight ${
                metrics.net >= 0 ? 'text-positive' : 'text-negative'
              }`}
            >
              {metrics.net >= 0 ? '+' : '-'}
              {formatCurrency(Math.abs(metrics.net))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-subtle/65 border border-line/60 space-y-1">
            <div className="text-[11px] font-medium text-ink-secondary">Savings Rate</div>
            <div className="num text-[22px] font-semibold text-ink leading-tight">
              {metrics.savingsRate !== null ? `${metrics.savingsRate}%` : '—'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-subtle/65 border border-line/60 space-y-1">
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
