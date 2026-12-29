import React, { useMemo } from 'react';
import { Wallet, TrendingUp, TrendingDown, Repeat, Lock } from 'lucide-react';
import { KpiCard } from '../ui/ds';
import { formatCurrency } from '../../utils/helpers';
import { getHoldingMetrics } from './assetConstants';

const InvestorKpiStrip = ({ assets = [], sips = [], ipos = [] }) => {
  const stats = useMemo(() => {
    let totalValue = 0;
    let totalInvested = 0;

    assets.forEach((asset) => {
      const m = getHoldingMetrics(asset);
      totalValue += m.currentValue;
      totalInvested += m.invested;
    });

    const hasCostBasis = totalInvested > 0;
    const pnl = hasCostBasis ? totalValue - totalInvested : 0;
    const pnlPct = hasCostBasis ? (pnl / totalInvested) * 100 : 0;

    const activeSips = sips.filter((s) => s.isActive !== false);
    const monthlySip = activeSips.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

    // Strict UPI Mandate Locked KPI: only Applied + Approved / Locked
    const lockedIpos = ipos.filter(
      (i) => i.status === 'Applied' && i.mandateStatus === 'Approved / Locked'
    );
    const upiLockedAmount = lockedIpos.reduce(
      (sum, i) => sum + (Number(i.amountBlocked) || 0),
      0
    );

    return {
      totalValue,
      totalInvested,
      hasCostBasis,
      pnl,
      pnlPct,
      monthlySip,
      activeSipCount: activeSips.length,
      upiLockedAmount,
      lockedCount: lockedIpos.length,
    };
  }, [assets, sips, ipos]);

  const isPositive = stats.pnl >= 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <KpiCard
        label="Portfolio Value"
        value={formatCurrency(stats.totalValue)}
        icon={Wallet}
        iconTone="accent"
        sublabel={`${assets.length} active ${assets.length === 1 ? 'holding' : 'holdings'}`}
      />

      <KpiCard
        label="Invested & Overall P&L"
        value={
          stats.hasCostBasis
            ? `${isPositive ? '+' : '−'}${formatCurrency(Math.abs(stats.pnl))}`
            : '—'
        }
        icon={isPositive ? TrendingUp : TrendingDown}
        iconTone={!stats.hasCostBasis ? 'neutral' : isPositive ? 'positive' : 'negative'}
        delta={
          stats.hasCostBasis
            ? {
                value: `${isPositive ? '+' : ''}${stats.pnlPct.toFixed(2)}%`,
                tone: isPositive ? 'positive' : 'negative',
              }
            : undefined
        }
        sublabel={
          stats.hasCostBasis ? `Invested ${formatCurrency(stats.totalInvested)}` : 'Add avg buy price'
        }
      />

      <KpiCard
        label="Monthly SIP Commitment"
        value={formatCurrency(stats.monthlySip)}
        icon={Repeat}
        iconTone="accent"
        sublabel={`${stats.activeSipCount} active ${stats.activeSipCount === 1 ? 'schedule' : 'schedules'}`}
      />

      <KpiCard
        label="UPI Mandate Locked"
        value={formatCurrency(stats.upiLockedAmount)}
        icon={Lock}
        iconTone={stats.lockedCount > 0 ? 'warning' : 'neutral'}
        sublabel={
          stats.lockedCount > 0
            ? `${stats.lockedCount} applied ${stats.lockedCount === 1 ? 'mandate' : 'mandates'}`
            : 'No blocked capital'
        }
      />
    </div>
  );
};

export default InvestorKpiStrip;
