import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { formatCurrency } from '../../../../utils/helpers';
import { isInvestmentTransaction } from '../../../../utils/transactionFilters';
import { Haptics } from '../../../../utils/haptics';

const toLocalKey = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const ExpenseSparkline = ({ values = [] }) => {
  const w = 96;
  const h = 38;
  const max = Math.max(...values, 1);
  const stepX = values.length > 1 ? w / (values.length - 1) : w;

  const points = values.map((v, i) => ({
    x: i * stepX,
    y: h - 4 - (v / max) * (h - 10),
  }));

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`;
  const last = points[points.length - 1];

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0 overflow-visible">
      <defs>
        <linearGradient id="mCashSpark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5B67F1" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#5B67F1" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#mCashSpark)" />
      <path d={linePath} fill="none" stroke="#5B67F1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {last && (
        <circle cx={last.x} cy={last.y} r="3" fill="#5B67F1" stroke="#FFFFFF" strokeWidth="1.5" />
      )}
    </svg>
  );
};

const CashflowSparkCard = ({
  transactions = [],
  financialStats = {},
  budgetRing = {},
  privacyBlur = false,
}) => {
  const monthlyIncome = Number(financialStats.monthlyIncome) || 0;
  const monthlyExpenses = Number(financialStats.monthlyExpenses) || 0;
  const monthlyInvested = Number(financialStats.monthlyInvested) || 0;
  const monthlyNet = monthlyIncome - monthlyExpenses;
  const savingsRate = monthlyIncome > 0 ? Math.round((monthlyNet / monthlyIncome) * 100) : null;

  const spendPct = monthlyIncome > 0
    ? Math.min(100, Math.round((monthlyExpenses / monthlyIncome) * 100))
    : (Number(budgetRing?.pct) || 0);
  const spendBarColor =
    spendPct >= 95 ? 'bg-[#EF4444]' : spendPct >= 75 ? 'bg-[#F59E0B]' : 'bg-[#0B0F19] dark:bg-white';

  const blurCls = privacyBlur
    ? 'blur-[5px] select-none transition-[filter] duration-200'
    : 'transition-[filter] duration-200';

  // Real last-7-days daily expense totals
  const sparkValues = useMemo(() => {
    const today = new Date();
    const map = {};
    transactions.forEach((t) => {
      if (
        t.type !== 'expense' ||
        t.excludeFromBalance ||
        t.isCapex ||
        t.projectId ||
        isInvestmentTransaction(t)
      ) {
        return;
      }
      const key = toLocalKey(t.date);
      if (key) map[key] = (map[key] || 0) + (Number(t.amount) || 0);
    });
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      return map[toLocalKey(d)] || 0;
    });
  }, [transactions]);

  return (
    <Link
      to="/transactions"
      onClick={() => Haptics.light()}
      className="block mx-5 bg-white dark:bg-[#141926] rounded-[24px] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] shadow-[0_1px_2px_rgba(11,15,25,0.03),0_12px_28px_-12px_rgba(11,15,25,0.08)] p-5 transition-transform duration-150 ease-out active:scale-[0.98]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#7C859B]">
          Monthly Cashflow
        </span>
        <span className="inline-flex items-center gap-1.5 shrink-0">
          {savingsRate !== null && (
            <span
              className={`num px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                savingsRate >= 0
                  ? 'bg-[#059669]/10 text-[#059669] dark:text-emerald-400'
                  : 'bg-[#EF4444]/10 text-[#EF4444] dark:text-rose-400'
              }`}
            >
              {savingsRate >= 0 ? `${savingsRate}% saved` : `${Math.abs(savingsRate)}% over`}
            </span>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF]" />
        </span>
      </div>

      <div className="flex items-end justify-between gap-3 mt-2.5">
        <div className="min-w-0">
          <div className={`num text-[25px] font-bold tracking-[-0.035em] text-[#0B0F19] dark:text-white leading-none truncate ${blurCls}`}>
            {formatCurrency(monthlyExpenses)}
          </div>
          <div className={`num text-[12px] font-medium text-[#7C859B] mt-1 ${blurCls}`}>
            of {formatCurrency(monthlyIncome)} in · 7d trend
          </div>
        </div>

        <div className={privacyBlur ? 'blur-[4px] opacity-60 transition-all' : 'transition-all'}>
          <ExpenseSparkline values={sparkValues} />
        </div>
      </div>

      <div className="h-[4.5px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] overflow-hidden mt-3.5">
        <div
          className={`h-full rounded-full ${spendBarColor} transition-all duration-500`}
          style={{ width: `${Math.max(spendPct, monthlyExpenses > 0 ? 4 : 0)}%` }}
        />
      </div>

      <div className="grid grid-cols-3 divide-x divide-[#0B0F19]/[0.05] dark:divide-white/[0.06] mt-4 pt-3 border-t border-[#0B0F19]/[0.05] dark:border-white/[0.06]">
        <div className="pr-2.5 min-w-0">
          <div className="text-[10.5px] font-medium text-[#7C859B]">Inflow</div>
          <div className={`num text-[13.5px] font-bold text-[#059669] dark:text-emerald-400 mt-0.5 truncate ${blurCls}`}>
            +{formatCurrency(monthlyIncome)}
          </div>
        </div>
        <div className="px-2.5 min-w-0">
          <div className="text-[10.5px] font-medium text-[#7C859B]">Invested</div>
          <div className={`num text-[13.5px] font-bold text-[#0B0F19] dark:text-white mt-0.5 truncate ${blurCls}`}>
            {formatCurrency(monthlyInvested)}
          </div>
        </div>
        <div className="pl-2.5 min-w-0">
          <div className="text-[10.5px] font-medium text-[#7C859B]">Left</div>
          <div
            className={`num text-[13.5px] font-bold mt-0.5 truncate ${
              monthlyNet >= 0 ? 'text-[#0B0F19] dark:text-white' : 'text-[#EF4444] dark:text-rose-400'
            } ${blurCls}`}
          >
            {monthlyNet >= 0 ? '' : '−'}{formatCurrency(Math.abs(monthlyNet))}
          </div>
        </div>
      </div>
    </Link>
  );
};

export default CashflowSparkCard;
