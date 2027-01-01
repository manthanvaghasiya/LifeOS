import React from 'react';
import { ArrowDownLeft, ArrowUpRight, AlertCircle, Scale } from 'lucide-react';
import { KpiCard } from '../../ui/ds';
import { formatCurrency } from '../../../utils/helpers';

const KhataSummaryBar = ({ stats }) => {
  const receivableSub =
    typeof stats.receivableCount === 'number'
      ? `${stats.receivableCount} ${stats.receivableCount === 1 ? 'party' : 'parties'} to collect`
      : 'Total receivables';
  const payableSub =
    typeof stats.payableCount === 'number'
      ? `${stats.payableCount} ${stats.payableCount === 1 ? 'party' : 'parties'} to pay`
      : 'Total payables';

  return (
    <>
      {/* Mobile 2-Column Flutter White Tiles (< lg) */}
      <div className="lg:hidden rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] shadow-[0_10px_28px_-8px_rgba(26,33,56,0.07)] overflow-hidden">
        <div className="grid grid-cols-2 divide-x divide-line">
          <div className="p-3 min-[380px]:p-4 flex flex-col gap-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] min-[380px]:text-[11px] font-bold uppercase tracking-wider text-positive">
              <span className="w-5 h-5 rounded-full bg-positive-soft inline-flex items-center justify-center shrink-0">
                <ArrowDownLeft className="w-3 h-3" strokeWidth={2.5} />
              </span>
              <span className="truncate">You&apos;ll Get</span>
            </div>
            <div className="num text-[19px] min-[380px]:text-[22px] font-bold tracking-[-0.025em] text-positive leading-tight truncate mt-0.5">
              {formatCurrency(stats.totalGet)}
            </div>
            <span className="text-[11px] text-ink-muted truncate">{receivableSub}</span>
          </div>

          <div className="p-3 min-[380px]:p-4 flex flex-col gap-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] min-[380px]:text-[11px] font-bold uppercase tracking-wider text-negative">
              <span className="w-5 h-5 rounded-full bg-negative-soft inline-flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-3 h-3" strokeWidth={2.5} />
              </span>
              <span className="truncate">You&apos;ll Give</span>
            </div>
            <div className="num text-[19px] min-[380px]:text-[22px] font-bold tracking-[-0.025em] text-negative leading-tight truncate mt-0.5">
              {formatCurrency(stats.totalGive)}
            </div>
            <span className="text-[11px] text-ink-muted truncate">{payableSub}</span>
          </div>
        </div>

        <div className="px-4 py-2.5 bg-subtle/60 border-t border-line flex items-center justify-between gap-2 text-[11.5px]">
          <span className="inline-flex items-center gap-1.5 text-ink-secondary font-medium truncate">
            <Scale className="w-3.5 h-3.5 text-accent shrink-0" />
            <span>Net</span>
            <strong className={`num font-bold ${stats.net > 0 ? 'text-positive' : stats.net < 0 ? 'text-negative' : 'text-ink'}`}>
              {stats.net > 0 ? '+' : stats.net < 0 ? '−' : ''}
              {formatCurrency(Math.abs(stats.net))}
            </strong>
          </span>
          {stats.overdueCount > 0 ? (
            <span className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-negative-soft text-negative font-bold shrink-0">
              <AlertCircle className="w-3 h-3" />
              {stats.overdueCount} overdue
            </span>
          ) : (
            <span className="text-positive font-semibold shrink-0">All current</span>
          )}
        </div>
      </div>

      {/* Desktop 4-Column KPI Strip (lg+) — UNTOUCHED */}
      <div className="hidden lg:grid lg:grid-cols-4 gap-4">
        <KpiCard
          label="You'll Get"
          value={formatCurrency(stats.totalGet)}
          icon={ArrowDownLeft}
          iconTone="positive"
          sublabel={receivableSub}
        />
        <KpiCard
          label="You'll Give"
          value={formatCurrency(stats.totalGive)}
          icon={ArrowUpRight}
          iconTone="negative"
          sublabel={payableSub}
        />
        <KpiCard
          label="Net Position"
          value={`${stats.net >= 0 ? '+' : '−'}${formatCurrency(Math.abs(stats.net))}`}
          icon={Scale}
          iconTone={stats.net >= 0 ? 'accent' : 'negative'}
          sublabel={stats.net === 0 ? 'All accounts balanced' : stats.net > 0 ? 'Net receivable' : 'Net payable'}
        />
        <KpiCard
          label="Overdue Parties"
          value={String(stats.overdueCount)}
          icon={AlertCircle}
          iconTone={stats.overdueCount > 0 ? 'warning' : 'neutral'}
          sublabel={stats.overdueCount > 0 ? 'Follow up needed' : 'All current'}
        />
      </div>
    </>
  );
};

export default KhataSummaryBar;
