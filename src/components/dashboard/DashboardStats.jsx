import React from 'react';
import { Wallet, TrendingUp, TrendingDown, Landmark, Banknote, ShieldCheck, PieChart } from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';

const StatCard = ({ label, value, icon, iconTone, sublabel, footer }) => (
  <div className="ds-card p-5 flex flex-col justify-between gap-4 transition-colors duration-150 hover:border-accent/30">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[12px] font-medium text-muted">{label}</span>
      <div className={`w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0 ${iconTone}`}>
        {React.createElement(icon, { className: 'w-4 h-4', strokeWidth: 1.9 })}
      </div>
    </div>
    <div>
      <div className="ds-stat-value">{formatCurrency(value)}</div>
      {sublabel && <p className="text-[11.5px] text-muted mt-1.5">{sublabel}</p>}
    </div>
    {footer && (
      <div className="pt-3 border-t border-line flex items-center justify-between gap-2 text-[11.5px] text-muted">
        {footer}
      </div>
    )}
  </div>
);

const DashboardStats = ({
  totalNetWorth = 0,
  bankBalance = 0,
  cashBalance = 0,
  monthlyIncome = 0,
  monthlyExpenses = 0,
  monthlyInvested = 0,
}) => {
  const { uiStyle } = useTheme() || { uiStyle: 'minimal' };
  const isClassic = uiStyle === 'classic';
  const totalLiquidity = bankBalance + cashBalance;
  const savingsRate = monthlyIncome > 0
    ? Math.round(((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100)
    : null;

  if (isClassic) {
    return (
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,250px),1fr))] gap-4 sm:gap-5">
        <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 to-indigo-700 p-6 rounded-[2rem] text-white shadow-xl shadow-blue-500/20">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white rounded-full blur-3xl opacity-10 -mr-16 -mt-16" />
          <div className="relative z-10 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="p-1.5 bg-white/20 rounded-lg"><Wallet className="w-4 h-4 text-blue-50" /></div>
                <p className="text-blue-100 text-xs font-bold uppercase tracking-widest">Total Balance</p>
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-white tabular">{formatCurrency(totalLiquidity)}</h2>
            </div>
            <div className="mt-6 pt-4 border-t border-white/15 flex justify-between text-xs font-medium text-blue-50 tabular">
              <span className="inline-flex items-center gap-1"><Landmark className="w-3.5 h-3.5 opacity-80" /> {formatCurrency(bankBalance)}</span>
              <span className="inline-flex items-center gap-1"><Banknote className="w-3.5 h-3.5 opacity-80" /> {formatCurrency(cashBalance)}</span>
            </div>
          </div>
        </div>

        <StatCard label="Income (Month)" value={monthlyIncome} icon={TrendingUp} iconTone="bg-emerald-50 dark:bg-emerald-900/25 text-emerald-600 dark:text-emerald-400" sublabel="Inflow" />
        <StatCard label="Expenses (Month)" value={monthlyExpenses} icon={TrendingDown} iconTone="bg-rose-50 dark:bg-rose-900/25 text-rose-600 dark:text-rose-400" sublabel="Outflow" />
        <StatCard label="Invested (Month)" value={monthlyInvested} icon={PieChart} iconTone="bg-purple-50 dark:bg-purple-900/25 text-purple-600 dark:text-purple-400" sublabel={`Net Worth: ${formatCurrency(totalNetWorth)}`} />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <StatCard
        label="Total Balance"
        value={totalLiquidity}
        icon={Wallet}
        iconTone="bg-accent-soft text-accent"
        footer={
          <>
            <span className="inline-flex items-center gap-1 tabular"><Landmark className="w-3.5 h-3.5" /> {formatCurrency(bankBalance)}</span>
            <span className="inline-flex items-center gap-1 tabular"><Banknote className="w-3.5 h-3.5" /> {formatCurrency(cashBalance)}</span>
          </>
        }
      />
      <StatCard label="Monthly Income" value={monthlyIncome} icon={TrendingUp} iconTone="bg-success-soft text-success" sublabel="Current month inflows" />
      <StatCard
        label="Monthly Expenses"
        value={monthlyExpenses}
        icon={TrendingDown}
        iconTone="bg-danger-soft text-danger"
        sublabel={savingsRate !== null ? `${savingsRate >= 0 ? savingsRate : 0}% of income retained` : 'Current month outflows'}
      />
      <StatCard label="Net Worth" value={totalNetWorth} icon={ShieldCheck} iconTone="bg-subtle text-ink" sublabel={`Invested this month: ${formatCurrency(monthlyInvested)}`} />
    </div>
  );
};

export default DashboardStats;
