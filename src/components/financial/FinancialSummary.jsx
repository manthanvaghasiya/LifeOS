import React from 'react';
import { Wallet, TrendingUp, TrendingDown, Landmark, Banknote, PiggyBank, ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Home } from 'lucide-react';
import { Card } from '../ui/ds';
import InkWell from '../ui/InkWell';
import { Haptics } from '../../utils/haptics';
import { formatCurrency } from '../../utils/helpers';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';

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

  const { hideAmounts, toggleHideAmounts, blurCls } = usePrivacyBlur();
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
                onClick={() => { Haptics.light(); toggleHideAmounts(); }}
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

      {/* Desktop 4-Column Glass Executive KPI Strip + Dedicated Wallets Bar (lg+) */}
      {(() => {
        const isHomeWallet = (name) => /^home(\s*cash)?$/i.test(String(name || '').trim());
        const homeWalletTotal = bankList
          .filter((b) => isHomeWallet(b.name))
          .reduce((s, b) => s + (Number(b.amount) || 0), 0);
        const bankOnlyTotal = bankList
          .filter((b) => !isHomeWallet(b.name))
          .reduce((s, b) => s + (Number(b.amount) || 0), 0);
        const hasHomeWallet = bankList.some((b) => isHomeWallet(b.name));
        const safeTotal = Math.max(1, totalAvailable);
        const invTopEntries =
          customBreakdown && typeof customBreakdown === 'object'
            ? Object.entries(customBreakdown)
                .filter(([, v]) => Number(v) > 0)
                .sort((a, b) => Number(b[1]) - Number(a[1]))
            : [];
        const monthlyInvestedTotal = invTopEntries.reduce((s, [, v]) => s + (Number(v) || 0), 0);

        return (
          <div className="hidden lg:block space-y-3">
            {/* Row 1: 4 Equal-Height Aligned KPI Cards */}
            <div className="grid grid-cols-4 gap-4 items-stretch">
              {/* 1. Balance & Savings */}
              <Card padding="md" className="relative overflow-hidden h-full flex flex-col justify-between gap-4">
                <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-amber-500/[0.11] via-transparent to-transparent dark:from-amber-400/[0.14]" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-warning-soft text-warning inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
                      {savingsRate !== null ? <PiggyBank className="w-4 h-4" /> : <Wallet className="w-4 h-4" />}
                    </span>
                    <span className="text-[12px] font-medium text-ink-secondary truncate">Balance &amp; Savings</span>
                  </div>
                  {savingsRate !== null ? (
                    <span
                      className={`num px-2 py-0.5 rounded-md text-[10.5px] font-semibold leading-none shrink-0 ${
                        savingsRate >= 20
                          ? 'bg-positive-soft text-positive'
                          : savingsRate >= 0
                          ? 'bg-warning-soft text-warning'
                          : 'bg-negative-soft text-negative'
                      }`}
                    >
                      {savingsRate}% saved
                    </span>
                  ) : (
                    <span className="text-[10.5px] font-medium text-ink-muted shrink-0">Liquid</span>
                  )}
                </div>

                <div className="relative z-10 space-y-1.5">
                  <div
                    title={`Net worth: ${hideAmounts ? 'Hidden' : formatCurrency(totalNetWorth)}`}
                    className={`num text-[26px] xl:text-[28px] font-bold tracking-[-0.03em] text-ink leading-none ${blurCls}`}
                  >
                    {formatCurrency(totalAvailable)}
                  </div>
                  <p className={`num text-[11px] text-ink-muted truncate ${blurCls}`}>
                    {hasHomeWallet
                      ? `Bank ${formatCurrency(bankOnlyTotal)} · Home ${formatCurrency(homeWalletTotal)} · Cash ${formatCurrency(cashBalance)}`
                      : `Bank ${formatCurrency(bankList.length > 0 ? bankOnlyTotal : bankBalance)} · Cash ${formatCurrency(cashBalance)}`}
                  </p>
                </div>
              </Card>

              {/* 2. Income */}
              <Card padding="md" className="relative overflow-hidden h-full flex flex-col justify-between gap-4">
                <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-emerald-500/[0.11] via-transparent to-transparent dark:from-teal-400/[0.15]" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-positive-soft text-positive inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
                      <TrendingUp className="w-4 h-4" />
                    </span>
                    <span className="text-[12px] font-medium text-ink-secondary truncate">Income</span>
                  </div>
                  <span className="text-[10.5px] font-medium text-ink-muted shrink-0">{monthLabel}</span>
                </div>
                <div className="relative z-10 space-y-1.5">
                  <div className={`num text-[26px] xl:text-[28px] font-bold tracking-[-0.03em] text-positive leading-none ${blurCls}`}>
                    {formatCurrency(monthlyIncome)}
                  </div>
                  <p className={`num text-[11px] text-ink-muted truncate ${blurCls}`}>
                    Bank {formatCurrency(monthlyIncomeBank)} · Cash {formatCurrency(monthlyIncomeCash)}
                  </p>
                </div>
              </Card>

              {/* 3. Expense */}
              <Card padding="md" className="relative overflow-hidden h-full flex flex-col justify-between gap-4">
                <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-rose-500/[0.10] via-transparent to-transparent dark:from-rose-400/[0.14]" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-negative-soft text-negative inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
                      <TrendingDown className="w-4 h-4" />
                    </span>
                    <span className="text-[12px] font-medium text-ink-secondary truncate">Expense</span>
                  </div>
                  <span className="text-[10.5px] font-medium text-ink-muted shrink-0">{monthLabel}</span>
                </div>
                <div className="relative z-10 space-y-1.5">
                  <div className={`num text-[26px] xl:text-[28px] font-bold tracking-[-0.03em] text-ink leading-none ${blurCls}`}>
                    {formatCurrency(monthlyExpenses)}
                  </div>
                  <p className={`num text-[11px] text-ink-muted truncate ${blurCls}`}>
                    Bank {formatCurrency(monthlyExpensesBank)} · Cash {formatCurrency(monthlyExpensesCash)}
                  </p>
                </div>
              </Card>

              {/* 4. Investments */}
              <Card padding="md" className="relative overflow-hidden h-full flex flex-col justify-between gap-4">
                <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-blue-500/[0.11] via-transparent to-transparent dark:from-blue-400/[0.15]" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
                      <PiggyBank className="w-4 h-4" />
                    </span>
                    <span className="text-[12px] font-medium text-ink-secondary truncate">Investments</span>
                  </div>
                  <span className="text-[10.5px] font-medium text-ink-muted shrink-0">{monthLabel}</span>
                </div>
                <div className="relative z-10 space-y-1.5">
                  <div
                    title={`All-time invested: ${hideAmounts ? 'Hidden' : formatCurrency(investmentBalance)}`}
                    className={`num text-[26px] xl:text-[28px] font-bold tracking-[-0.03em] text-ink leading-none ${blurCls}`}
                  >
                    {formatCurrency(monthlyInvestedTotal)}
                  </div>
                  <p className={`num text-[11px] text-ink-muted truncate ${blurCls}`}>
                    {invTopEntries.length > 0
                      ? invTopEntries.slice(0, 2).map(([k, v]) => `${k} ${formatCurrency(v)}`).join(' · ')
                      : `All-time ${formatCurrency(investmentBalance)}`}
                  </p>
                </div>
              </Card>
            </div>

            {/* Row 2: Dedicated Sleek Wallets & Cash Distribution Strip */}
            <div className="bento-card px-4 py-2.5 flex items-center gap-3 overflow-x-auto no-scrollbar">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink-muted shrink-0 pr-2 border-r border-line">
                Wallets &amp; Cash
              </span>
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {(bankList.length > 0 ? bankList : [{ name: 'Bank', amount: bankBalance, fallback: true }]).map((b) => {
                  const isHome = isHomeWallet(b.name);
                  const pct = totalAvailable > 0 ? Math.max(0, Math.round(((Number(b.amount) || 0) / safeTotal) * 100)) : 0;
                  return (
                    <button
                      key={b.name}
                      type="button"
                      onClick={() => onSelectSource?.(b.fallback ? 'mode:Bank' : `bank:${b.name}`)}
                      className="group shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-subtle/70 hover:bg-accent-soft border border-line/80 hover:border-accent/40 transition-all"
                    >
                      {isHome ? (
                        <Home className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      ) : (
                        <Landmark className="w-3.5 h-3.5 text-accent shrink-0" />
                      )}
                      <span className="text-[12px] font-semibold text-ink group-hover:text-accent transition-colors">
                        {isHome ? 'Home Cash' : b.name}
                      </span>
                      <span className={`num text-[12px] font-bold text-ink ${blurCls}`}>
                        {formatCurrency(b.amount)}
                      </span>
                      <span className="num text-[10px] font-semibold text-ink-muted">
                        {pct}%
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onSelectSource?.('mode:Cash')}
                  className="group shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-subtle/70 hover:bg-positive-soft border border-line/80 hover:border-positive/40 transition-all"
                >
                  <Banknote className="w-3.5 h-3.5 text-positive shrink-0" />
                  <span className="text-[12px] font-semibold text-ink group-hover:text-positive transition-colors">
                    Cash
                  </span>
                  <span className={`num text-[12px] font-bold text-ink ${blurCls}`}>
                    {formatCurrency(cashBalance)}
                  </span>
                  <span className="num text-[10px] font-semibold text-ink-muted">
                    {totalAvailable > 0 ? Math.max(0, Math.round(((Number(cashBalance) || 0) / safeTotal) * 100)) : 0}%
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};

export default FinancialSummary;
