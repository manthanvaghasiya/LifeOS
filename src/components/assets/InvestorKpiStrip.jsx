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
    <>
      {/* Mobile Deep Midnight Navy Portfolio Hero Card (< lg) */}
      <div className="lg:hidden rounded-[26px] bg-gradient-to-br from-[#1A2138] via-[#212A48] to-[#263154] md:bg-[#2563EB] md:from-[#2563EB] md:to-[#2563EB] text-white p-5 shadow-[0_14px_34px_-10px_rgba(26,33,56,0.45)] md:shadow-[0_14px_32px_rgba(37,99,235,0.28)] relative overflow-hidden space-y-4">
        <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#5B67F1]/25 blur-xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-8 w-28 h-28 rounded-full bg-sky-300/15" />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white/75">
              Portfolio Value · {assets.length} {assets.length === 1 ? 'holding' : 'holdings'}
            </div>
            <div className="num text-[32px] font-bold tracking-[-0.03em] leading-tight mt-1 truncate">
              {formatCurrency(stats.totalValue)}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {stats.hasCostBasis ? (
                <>
                  <span className="num text-[12px] text-white/80">
                    Invested {formatCurrency(stats.totalInvested)}
                  </span>
                  <span
                    className={`num inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      isPositive
                        ? 'bg-[#2DD4BF]/25 text-[#99F6E4]'
                        : 'bg-[#FB7185]/25 text-[#FECDD3]'
                    }`}
                  >
                    {isPositive ? '+' : '−'}{formatCurrency(Math.abs(stats.pnl))} ({isPositive ? '+' : ''}{stats.pnlPct.toFixed(1)}%)
                  </span>
                </>
              ) : (
                <span className="text-[12px] text-white/75">Add avg buy price to track P&amp;L</span>
              )}
            </div>
          </div>
          <span className="w-10 h-10 rounded-2xl bg-white/15 inline-flex items-center justify-center shrink-0">
            <Wallet className="w-[18px] h-[18px]" />
          </span>
        </div>

        {/* Compact 2-Pill Footer */}
        <div className="relative z-10 grid grid-cols-2 gap-2.5 pt-3 border-t border-white/15">
          <div className="rounded-2xl bg-white/14 border border-white/15 px-3 py-2 flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
              <Repeat className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] text-white/75">Monthly SIP</div>
              <div className="num text-[13.5px] font-bold truncate">
                {formatCurrency(stats.monthlySip)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/14 border border-white/15 px-3 py-2 flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
              <Lock className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] text-white/75">
                UPI Locked {stats.lockedCount > 0 ? `(${stats.lockedCount})` : ''}
              </div>
              <div className="num text-[13.5px] font-bold truncate">
                {formatCurrency(stats.upiLockedAmount)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop 4-Column KPI Strip (lg+) — UNTOUCHED */}
      <div className="hidden lg:grid lg:grid-cols-4 gap-4">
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
    </>
  );
};

export default InvestorKpiStrip;
