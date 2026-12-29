import React from 'react';
import { Wallet, TrendingUp, TrendingDown, Landmark, Banknote, Scale, PiggyBank } from 'lucide-react';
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
  monthlyIncome = 0,
  monthlyIncomeCash = 0,
  monthlyIncomeBank = 0,
  monthlyExpenses = 0,
  monthlyExpensesCash = 0,
  monthlyExpensesBank = 0,
  investmentBalance = 0,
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

  const netCashflow = monthlyIncome - monthlyExpenses;
  const savingsRate = monthlyIncome > 0 ? Math.round((netCashflow / monthlyIncome) * 100) : null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
      {/* 1. Income */}
      <Card padding="md" className="h-full flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-8 h-8 rounded-[10px] bg-positive-soft text-positive inline-flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
            <span className="text-[12px] font-medium text-ink-secondary">Income</span>
          </div>
          <span className="text-[10.5px] font-medium text-ink-muted truncate">{monthLabel}</span>
        </div>
        <div>
          <div className="num text-[24px] xl:text-[26px] font-bold tracking-[-0.025em] text-positive leading-none">
            {formatCurrency(monthlyIncome)}
          </div>
          <p className="num text-[11px] text-ink-muted mt-2 truncate">
            Bank {formatCurrency(monthlyIncomeBank)} · Cash {formatCurrency(monthlyIncomeCash)}
          </p>
        </div>
      </Card>

      {/* 2. Expense */}
      <Card padding="md" className="h-full flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-8 h-8 rounded-[10px] bg-negative-soft text-negative inline-flex items-center justify-center shrink-0">
              <TrendingDown className="w-4 h-4" />
            </span>
            <span className="text-[12px] font-medium text-ink-secondary">Expense</span>
          </div>
          <span className="text-[10.5px] font-medium text-ink-muted truncate">{monthLabel}</span>
        </div>
        <div>
          <div className="num text-[24px] xl:text-[26px] font-bold tracking-[-0.025em] text-ink leading-none">
            {formatCurrency(monthlyExpenses)}
          </div>
          <p className="num text-[11px] text-ink-muted mt-2 truncate">
            Bank {formatCurrency(monthlyExpensesBank)} · Cash {formatCurrency(monthlyExpensesCash)}
          </p>
        </div>
      </Card>

      {/* 3. Net Cashflow */}
      <Card padding="md" className="h-full flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span className={`w-8 h-8 rounded-[10px] inline-flex items-center justify-center shrink-0 ${netCashflow >= 0 ? 'bg-accent-soft text-accent' : 'bg-negative-soft text-negative'}`}>
              <Scale className="w-4 h-4" />
            </span>
            <span className="text-[12px] font-medium text-ink-secondary">Net Cashflow</span>
          </div>
          <span
            className={`num px-2 py-0.5 rounded-md text-[10.5px] font-semibold leading-none ${
              netCashflow >= 0 ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative'
            }`}
          >
            {netCashflow >= 0 ? 'Surplus' : 'Deficit'}
          </span>
        </div>
        <div>
          <div
            className={`num text-[24px] xl:text-[26px] font-bold tracking-[-0.025em] leading-none ${
              netCashflow >= 0 ? 'text-ink' : 'text-negative'
            }`}
          >
            {netCashflow >= 0 ? '+' : '−'}
            {formatCurrency(Math.abs(netCashflow))}
          </div>
          <p className="num text-[11px] text-ink-muted mt-2 truncate" title={`Invested: ${formatBreakdown(customBreakdown)}`}>
            Invested {formatCurrency(investmentBalance)} · {monthLabel}
          </p>
        </div>
      </Card>

      {/* 4. Savings Rate / Balance */}
      <Card padding="md" className="h-full flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-8 h-8 rounded-[10px] bg-warning-soft text-warning inline-flex items-center justify-center shrink-0">
              {savingsRate !== null ? <PiggyBank className="w-4 h-4" /> : <Wallet className="w-4 h-4" />}
            </span>
            <span className="text-[12px] font-medium text-ink-secondary">Balance &amp; Savings</span>
          </div>
          {savingsRate !== null && (
            <span
              className={`num px-2 py-0.5 rounded-md text-[10.5px] font-semibold leading-none ${
                savingsRate >= 20
                  ? 'bg-positive-soft text-positive'
                  : savingsRate >= 0
                  ? 'bg-warning-soft text-warning'
                  : 'bg-negative-soft text-negative'
              }`}
            >
              {savingsRate}% saved
            </span>
          )}
        </div>

        <div>
          <div
            title={`Net worth: ${formatCurrency(totalNetWorth)}`}
            className="num text-[24px] xl:text-[26px] font-bold tracking-[-0.025em] text-ink leading-none"
          >
            {formatCurrency(totalAvailable)}
          </div>
          <div className="flex flex-wrap items-center gap-1 mt-2">
            {bankList.length > 0 ? (
              bankList.slice(0, 3).map((b) => (
                <button
                  key={b.name}
                  type="button"
                  onClick={() => onSelectSource?.(`bank:${b.name}`)}
                  className="num inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-subtle hover:bg-accent-soft hover:text-accent text-[10.5px] font-medium text-ink-secondary transition-colors"
                >
                  <Landmark className="w-2.5 h-2.5 shrink-0" />
                  <span>{b.name}: {formatCurrency(b.amount)}</span>
                </button>
              ))
            ) : (
              <button
                type="button"
                onClick={() => onSelectSource?.('mode:Bank')}
                className="num inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-subtle hover:bg-accent-soft hover:text-accent text-[10.5px] font-medium text-ink-secondary transition-colors"
              >
                <Landmark className="w-2.5 h-2.5 shrink-0" />
                <span>Bank: {formatCurrency(bankBalance)}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectSource?.('mode:Cash')}
              className="num inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-subtle hover:bg-accent-soft hover:text-accent text-[10.5px] font-medium text-ink-secondary transition-colors"
            >
              <Banknote className="w-2.5 h-2.5 shrink-0" />
              <span>Cash: {formatCurrency(cashBalance)}</span>
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default FinancialSummary;
