import React from 'react';
import { Wallet, TrendingUp, TrendingDown, Landmark, Banknote, Coins } from 'lucide-react';
import { Card } from '../ui/ds';
import { formatCurrency } from '../../utils/helpers';

const formatBreakdown = (breakdown) => {
  if (!breakdown) return '₹0';
  if (typeof breakdown === 'string') return breakdown;
  if (typeof breakdown === 'object') {
    const entries = Object.entries(breakdown).filter(([, v]) => Number(v) > 0);
    if (entries.length === 0) return '₹0';
    return entries.map(([k, v]) => `${k}: ${formatCurrency(v)}`).join(' · ');
  }
  return String(breakdown);
};

const FinancialSummary = ({
  totalNetWorth,
  bankBalance,
  bankBalances = [],
  cashBalance,
  monthlyIncome,
  monthlyIncomeCash,
  monthlyIncomeBank,
  monthlyExpenses,
  monthlyExpensesCash,
  monthlyExpensesBank,
  investmentBalance,
  monthLabel,
  customBreakdown,
  onSelectSource,
}) => {
  const bankList = Array.isArray(bankBalances)
    ? bankBalances
    : Object.entries(bankBalances || {}).map(([name, amount]) => ({ name, amount }));

  const totalAvailable =
    (bankList.length > 0
      ? bankList.reduce((sum, b) => sum + (Number(b.amount) || 0), 0)
      : Number(bankBalance) || 0) + (Number(cashBalance) || 0);

  const tiles = [
    {
      label: 'Income',
      amount: monthlyIncome,
      icon: TrendingUp,
      iconBg: 'bg-positive-soft text-positive',
      sub: `Bank ${formatCurrency(monthlyIncomeBank)} · Cash ${formatCurrency(monthlyIncomeCash)}`,
    },
    {
      label: 'Expenses',
      amount: monthlyExpenses,
      icon: TrendingDown,
      iconBg: 'bg-negative-soft text-negative',
      sub: `Bank ${formatCurrency(monthlyExpensesBank)} · Cash ${formatCurrency(monthlyExpensesCash)}`,
    },
    {
      label: 'Total Invested',
      amount: investmentBalance,
      icon: Coins,
      iconBg: 'bg-warning-soft text-warning',
      sub: `${monthLabel}: ${formatBreakdown(customBreakdown)}`,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* 1. Net Worth */}
      <Card padding="md" className="flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <div className="w-8 h-8 rounded-[10px] bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <span className="text-[12px] font-medium text-ink-secondary">Net Worth</span>
          </div>
          <span className="num text-[10.5px] font-medium px-2 py-0.5 rounded-md bg-subtle text-ink-secondary whitespace-nowrap">
            Avail {formatCurrency(totalAvailable)}
          </span>
        </div>

        <div>
          <div className="num text-[24px] font-semibold tracking-[-0.025em] text-ink leading-none">
            {formatCurrency(totalNetWorth)}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
            {bankList.length > 0 ? (
              bankList.map((b) => (
                <button
                  key={b.name}
                  type="button"
                  onClick={() => onSelectSource?.(`bank:${b.name}`)}
                  className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-subtle hover:bg-accent-soft hover:text-accent text-[11px] font-medium text-ink-secondary transition-colors"
                >
                  <Landmark className="w-3 h-3 shrink-0" />
                  <span>{b.name}: {formatCurrency(b.amount)}</span>
                </button>
              ))
            ) : (
              <button
                type="button"
                onClick={() => onSelectSource?.('mode:Bank')}
                className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-subtle hover:bg-accent-soft hover:text-accent text-[11px] font-medium text-ink-secondary transition-colors"
              >
                <Landmark className="w-3 h-3 shrink-0" />
                <span>Bank: {formatCurrency(bankBalance)}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectSource?.('mode:Cash')}
              className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-subtle hover:bg-accent-soft hover:text-accent text-[11px] font-medium text-ink-secondary transition-colors"
            >
              <Banknote className="w-3 h-3 shrink-0" />
              <span>Cash: {formatCurrency(cashBalance)}</span>
            </button>
          </div>
        </div>
      </Card>

      {/* 2–4. Income / Expenses / Total Invested */}
      {tiles.map(({ label, amount, icon, iconBg, sub }) => (
        <Card key={label} padding="md" className="flex flex-col justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${iconBg}`}>
              {React.createElement(icon, { className: 'w-4 h-4' })}
            </div>
            <span className="text-[12px] font-medium text-ink-secondary">{label}</span>
          </div>
          <div>
            <div className="num text-[24px] font-semibold tracking-[-0.025em] text-ink leading-none">
              {formatCurrency(amount)}
            </div>
            <p className="num text-[11px] text-ink-muted mt-2 leading-snug break-words">
              {sub}
            </p>
          </div>
        </Card>
      ))}
    </div>
  );
};

export default FinancialSummary;
