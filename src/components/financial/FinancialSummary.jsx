import React, { useState } from 'react';
import { Wallet, TrendingUp, TrendingDown, Landmark, Banknote, PiggyBank, ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Home } from 'lucide-react';
import { Card } from '../ui/ds';
import InkWell from '../ui/InkWell';
import { Haptics } from '../../utils/haptics';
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

  const [hideAmounts, setHideAmounts] = useState(false);
  const netCashflow = monthlyIncome - monthlyExpenses;
  const savingsRate = monthlyIncome > 0 ? Math.round((netCashflow / monthlyIncome) * 100) : null;
  const maskVal = (val) => (hideAmounts ? '••••••' : formatCurrency(val));

  return (
    <>
      {/* Mobile Deep Midnight Navy Wallet Card (< lg) — Flutter style */}
      <div className="lg:hidden space-y-3">
        <div className="rounded-[26px] bg-gradient-to-br from-[#1A2138] via-[#212A48] to-[#263154] md:bg-[#2563EB] md:from-[#2563EB] md:to-[#2563EB] text-white p-5 shadow-[0_14px_34px_-10px_rgba(26,33,56,0.45)] md:shadow-[0_14px_32px_rgba(37,99,235,0.28)] relative overflow-hidden">
          <div className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-[#5B67F1]/25 blur-xl" />
          <div className="pointer-events-none absolute -bottom-14 -left-10 w-32 h-32 rounded-full bg-sky-300/15" />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white/75">
                Available Balance · {monthLabel}
              </div>
              <div className="num text-[28px] md:text-[30px] font-extrabold tracking-[-0.03em] leading-tight mt-1 truncate">
                {maskVal(totalAvailable)}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="num inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold">
                  Net {hideAmounts ? '••••' : `${netCashflow >= 0 ? '+' : '−'}${formatCurrency(Math.abs(netCashflow))}`}
                </span>
                {savingsRate !== null && !hideAmounts && (
                  <span
                    className={`num inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      savingsRate >= 0
                        ? 'bg-[#2DD4BF]/25 text-[#99F6E4]'
                        : 'bg-[#FB7185]/25 text-[#FECDD3]'
                    }`}
                  >
                    {savingsRate}% saved
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => { Haptics.light(); setHideAmounts((v) => !v); }}
                aria-label={hideAmounts ? 'Show balances' : 'Hide balances'}
                className="md:hidden w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 inline-flex items-center justify-center tap-scale"
              >
                {hideAmounts ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
              <span className="w-10 h-10 rounded-2xl bg-white/15 inline-flex items-center justify-center">
                <Wallet className="w-[18px] h-[18px]" />
              </span>
            </div>
          </div>

          {/* Side-by-side Inflow & Outflow Sub-Pills */}
          <div className="relative z-10 grid grid-cols-2 gap-2.5 mt-4">
            <div className="rounded-2xl bg-white/12 backdrop-blur-sm border border-white/15 px-3.5 py-2.5 flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#2DD4BF]/20 text-[#5EEAD4] inline-flex items-center justify-center shrink-0">
                <ArrowDownLeft className="w-4 h-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <div className="text-[10.5px] font-medium text-white/75">Income</div>
                <div className="num text-[14.5px] font-bold truncate">
                  {maskVal(monthlyIncome)}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white/12 backdrop-blur-sm border border-white/15 px-3.5 py-2.5 flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#FB7185]/20 text-[#FDA4AF] inline-flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-4 h-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <div className="text-[10.5px] font-medium text-white/75">Expense</div>
                <div className="num text-[14.5px] font-bold truncate">
                  {maskVal(monthlyExpenses)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Wallet Source Chips */}
        <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
          <div className="inline-flex items-center gap-2 min-w-max pb-0.5">
            {bankList.length > 0 ? (
              bankList.map((b) => {
                const isHomeCash = /^home(\s*cash)?$/i.test(String(b.name || '').trim());
                return (
                <InkWell
                  key={b.name}
                  haptic="light"
                  onClick={() => onSelectSource?.(`bank:${b.name}`)}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-surface border border-line shadow-xs inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink"
                >
                  {isHomeCash ? (
                    <Home className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  ) : (
                    <Landmark className="w-3.5 h-3.5 text-accent shrink-0" />
                  )}
                  <span>{b.name}</span>
                  <span className="num text-ink-secondary">{formatCurrency(b.amount)}</span>
                </InkWell>
                );
              })
            ) : (
              <InkWell
                haptic="light"
                onClick={() => onSelectSource?.('mode:Bank')}
                className="min-h-[44px] px-3.5 rounded-2xl bg-surface border border-line shadow-xs inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink"
              >
                <Landmark className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>Bank</span>
                <span className="num text-ink-secondary">{formatCurrency(bankBalance)}</span>
              </InkWell>
            )}

            <InkWell
              haptic="light"
              onClick={() => onSelectSource?.('mode:Cash')}
              className="min-h-[44px] px-3.5 rounded-2xl bg-surface border border-line shadow-xs inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink"
            >
              <Banknote className="w-3.5 h-3.5 text-positive shrink-0" />
              <span>Cash</span>
              <span className="num text-ink-secondary">{formatCurrency(cashBalance)}</span>
            </InkWell>

            {investmentBalance > 0 && (
              <div className="min-h-[44px] px-3.5 rounded-2xl bg-subtle border border-line inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink-secondary">
                <PiggyBank className="w-3.5 h-3.5 text-warning shrink-0" />
                <span>Invested</span>
                <span className="num text-ink">{formatCurrency(investmentBalance)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Desktop 4-Column Glass Executive KPI Strip (lg+) */}
      <div className="hidden lg:grid lg:grid-cols-4 gap-4 items-stretch">
      {/* 1. Balance & Savings */}
      <Card padding="md" className="relative overflow-hidden h-full flex flex-col justify-between gap-3">
        <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-amber-500/[0.11] via-transparent to-transparent dark:from-amber-400/[0.14]" />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-warning-soft text-warning inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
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

        <div className="relative z-10">
          <div
            title={`Net worth: ${formatCurrency(totalNetWorth)}`}
            className="num text-[24px] xl:text-[26px] font-bold tracking-[-0.025em] text-ink leading-none"
          >
            {formatCurrency(totalAvailable)}
          </div>
          <div className="flex flex-wrap items-center gap-1 mt-2">
            {bankList.length > 0 ? (
              bankList.map((b) => {
                const isHomeCash = /^home(\s*cash)?$/i.test(String(b.name || '').trim());
                return (
                  <button
                    key={b.name}
                    type="button"
                    onClick={() => onSelectSource?.(`bank:${b.name}`)}
                    className="num inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-subtle hover:bg-accent-soft hover:text-accent text-[10.5px] font-medium text-ink-secondary transition-colors"
                  >
                    {isHomeCash ? (
                      <Home className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                    ) : (
                      <Landmark className="w-2.5 h-2.5 shrink-0" />
                    )}
                    <span>{b.name}: {formatCurrency(b.amount)}</span>
                  </button>
                );
              })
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

      {/* 2. Income */}
      <Card padding="md" className="relative overflow-hidden h-full flex flex-col justify-between gap-3">
        <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-emerald-500/[0.11] via-transparent to-transparent dark:from-teal-400/[0.15]" />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-positive-soft text-positive inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
              <TrendingUp className="w-4 h-4" />
            </span>
            <span className="text-[12px] font-medium text-ink-secondary">Income</span>
          </div>
          <span className="text-[10.5px] font-medium text-ink-muted truncate">{monthLabel}</span>
        </div>
        <div className="relative z-10">
          <div className="num text-[24px] xl:text-[26px] font-bold tracking-[-0.025em] text-positive leading-none">
            {formatCurrency(monthlyIncome)}
          </div>
          <p className="num text-[11px] text-ink-muted mt-2 truncate">
            Bank {formatCurrency(monthlyIncomeBank)} · Cash {formatCurrency(monthlyIncomeCash)}
          </p>
        </div>
      </Card>

      {/* 3. Expense */}
      <Card padding="md" className="relative overflow-hidden h-full flex flex-col justify-between gap-3">
        <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-rose-500/[0.10] via-transparent to-transparent dark:from-rose-400/[0.14]" />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-negative-soft text-negative inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
              <TrendingDown className="w-4 h-4" />
            </span>
            <span className="text-[12px] font-medium text-ink-secondary">Expense</span>
          </div>
          <span className="text-[10.5px] font-medium text-ink-muted truncate">{monthLabel}</span>
        </div>
        <div className="relative z-10">
          <div className="num text-[24px] xl:text-[26px] font-bold tracking-[-0.025em] text-ink leading-none">
            {formatCurrency(monthlyExpenses)}
          </div>
          <p className="num text-[11px] text-ink-muted mt-2 truncate">
            Bank {formatCurrency(monthlyExpensesBank)} · Cash {formatCurrency(monthlyExpensesCash)}
          </p>
        </div>
      </Card>

      {/* 4. Investments */}
      <Card padding="md" className="relative overflow-hidden h-full flex flex-col justify-between gap-3">
        <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-blue-500/[0.11] via-transparent to-transparent dark:from-blue-400/[0.15]" />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
              <PiggyBank className="w-4 h-4" />
            </span>
            <span className="text-[12px] font-medium text-ink-secondary">Investments</span>
          </div>
          <span className="text-[10.5px] font-medium text-ink-muted truncate">{monthLabel}</span>
        </div>
        <div className="relative z-10">
          <div className="num text-[24px] xl:text-[26px] font-bold tracking-[-0.025em] text-ink leading-none">
            {formatCurrency(investmentBalance)}
          </div>
          <div className="flex flex-wrap items-center gap-1 mt-2">
            {customBreakdown && typeof customBreakdown === 'object' && Object.entries(customBreakdown).filter(([, v]) => Number(v) > 0).length > 0 ? (
              Object.entries(customBreakdown)
                .filter(([, v]) => Number(v) > 0)
                .sort((a, b) => Number(b[1]) - Number(a[1]))
                .slice(0, 3)
                .map(([k, v]) => (
                  <span
                    key={k}
                    className="num inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-subtle text-[10.5px] font-medium text-ink-secondary"
                  >
                    {k}: {formatCurrency(v)}
                  </span>
                ))
            ) : (
              <p className="num text-[11px] text-ink-muted truncate">
                {formatBreakdown(customBreakdown)} · {monthLabel}
              </p>
            )}
          </div>
        </div>
      </Card>
    </div>
    </>
  );
};

export default FinancialSummary;
