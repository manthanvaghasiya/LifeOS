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
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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
  );
};

export default KhataSummaryBar;
