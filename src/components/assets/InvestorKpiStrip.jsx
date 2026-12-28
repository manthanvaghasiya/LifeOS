import React, { useMemo } from 'react';
import { Wallet, TrendingUp, TrendingDown, Repeat, Lock } from 'lucide-react';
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

    const monthlySip = sips
      .filter((s) => s.isActive !== false)
      .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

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
      activeSipCount: sips.filter((s) => s.isActive !== false).length,
      upiLockedAmount,
      lockedCount: lockedIpos.length,
    };
  }, [assets, sips, ipos]);

  const isPositive = stats.pnl >= 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Portfolio Value
          </span>
          <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
            <Wallet size={15} />
          </div>
        </div>
        <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          {formatCurrency(stats.totalValue)}
        </div>
        <div className="text-[11px] font-semibold text-slate-400 mt-1">
          {assets.length} active {assets.length === 1 ? 'holding' : 'holdings'}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Invested &amp; P&amp;L
          </span>
          <div
            className={`p-1.5 rounded-lg ${
              !stats.hasCostBasis
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                : isPositive
                ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400'
            }`}
          >
            {isPositive ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
          </div>
        </div>
        <div
          className={`text-xl sm:text-2xl font-black tracking-tight ${
            !stats.hasCostBasis
              ? 'text-slate-900 dark:text-white'
              : isPositive
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {stats.hasCostBasis
            ? `${isPositive ? '+' : '-'}${formatCurrency(Math.abs(stats.pnl))}`
            : '—'}
        </div>
        <div className="text-[11px] font-semibold text-slate-400 mt-1">
          {stats.hasCostBasis
            ? `Cost ${formatCurrency(stats.totalInvested)} (${isPositive ? '+' : ''}${stats.pnlPct.toFixed(1)}%)`
            : 'Add avg buy price to track P&L'}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Monthly SIP
          </span>
          <div className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400">
            <Repeat size={15} />
          </div>
        </div>
        <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          {formatCurrency(stats.monthlySip)}
        </div>
        <div className="text-[11px] font-semibold text-slate-400 mt-1">
          {stats.activeSipCount} active {stats.activeSipCount === 1 ? 'schedule' : 'schedules'}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            UPI Mandate Locked
          </span>
          <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
            <Lock size={15} />
          </div>
        </div>
        <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 tracking-tight">
          {formatCurrency(stats.upiLockedAmount)}
        </div>
        <div className="text-[11px] font-semibold text-slate-400 mt-1">
          {stats.lockedCount} applied {stats.lockedCount === 1 ? 'mandate' : 'mandates'} locked
        </div>
      </div>
    </div>
  );
};

export default InvestorKpiStrip;
