import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Wallet, Briefcase, Flame, ArrowUpRight, Sparkles } from 'lucide-react';
import { formatCurrency } from '../../../utils/helpers';
import usePrivacyBlur from '../../../hooks/usePrivacyBlur';

const BentoHeroRow = ({
  user,
  financialStats,
  portfolioStats,
  habitStats,
  pendingCount,
  routinePct,
  isSyncing = false,
  onQuickAdd,
}) => {
  const { hideAmounts, blurCls } = usePrivacyBlur();
  const firstName = user?.name && user.name !== 'User' ? user.name.trim().split(' ')[0] : 'there';
  const istDate = new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  const netCashflow = (financialStats.monthlyIncome || 0) - (financialStats.monthlyExpenses || 0);
  const availableBalance = (financialStats.bankBalance || 0) + (financialStats.cashBalance || 0);
  const portfolioPnlPct = portfolioStats.totalInvested > 0
    ? ((portfolioStats.pnl / portfolioStats.totalInvested) * 100).toFixed(1)
    : null;

  const tiles = [
    {
      label: 'Net Cashflow',
      value: formatCurrency(netCashflow),
      sub: `Bal ${formatCurrency(availableBalance)}`,
      badge: netCashflow >= 0 ? 'Positive' : 'Deficit',
      badgeTone: netCashflow >= 0 ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative',
      icon: Wallet,
      iconBg: 'bg-accent-soft text-accent',
      glow: 'from-blue-500/[0.11] via-transparent to-transparent dark:from-blue-400/[0.15]',
      to: '/transactions',
    },
    {
      label: 'Portfolio & IPOs',
      value: formatCurrency(portfolioStats.totalValue),
      sub: portfolioStats.lockedCount > 0
        ? `${portfolioStats.lockedCount} IPO locked`
        : `${portfolioStats.count} holdings`,
      badge: portfolioPnlPct !== null ? `${Number(portfolioPnlPct) >= 0 ? '+' : ''}${portfolioPnlPct}%` : null,
      badgeTone: Number(portfolioPnlPct) >= 0 ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative',
      icon: Briefcase,
      iconBg: 'bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF]',
      glow: 'from-teal-400/[0.14] via-transparent to-transparent dark:from-teal-400/[0.14]',
      to: '/assets',
    },
    {
      label: 'Habits Today',
      value: `${habitStats.doneToday}/${habitStats.total}`,
      sub: `${habitStats.bestStreak}d best streak`,
      badge: `${habitStats.pct}%`,
      badgeTone: habitStats.pct >= 75 ? 'bg-positive-soft text-positive' : 'bg-warning-soft text-warning',
      icon: Flame,
      iconBg: 'bg-negative-soft text-negative',
      glow: 'from-rose-500/[0.10] via-transparent to-transparent dark:from-rose-400/[0.13]',
      to: '/habits',
    },
  ];

  return (
    <div className="grid grid-cols-12 gap-5 items-stretch">
      {/* Executive Greeting Strip */}
      <div className="col-span-12 lg:col-span-4 flex flex-col justify-center gap-2.5 pr-2 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="num text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
            {istDate}
          </span>
          {habitStats.bestStreak > 0 && (
            <span className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-soft text-accent text-[10.5px] font-semibold">
              <Flame className="w-3 h-3" /> {habitStats.bestStreak}d streak
            </span>
          )}
          {isSyncing && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-soft text-accent text-[10.5px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
              Syncing
            </span>
          )}
        </div>

        <h1 className="text-[28px] xl:text-[32px] font-bold tracking-[-0.035em] leading-[1.14] text-ink">
          Hi, {firstName}!
          <span className="block font-semibold text-ink/90 mt-0.5">What are your plans for today?</span>
        </h1>

        <p className="num text-[13px] text-ink-secondary leading-snug">
          <span className="font-semibold text-ink">{pendingCount}</span> pending {pendingCount === 1 ? 'task' : 'tasks'} ·{' '}
          <span className="font-semibold text-ink">{routinePct}%</span> routine done today
        </p>
      </div>

      {/* Tactile Glass Quick-Add Tile */}
      <button
        type="button"
        onClick={onQuickAdd}
        className="col-span-12 sm:col-span-4 lg:col-span-2 h-full min-h-[144px] bento-tint rounded-[24px] border border-white/80 dark:border-white/[0.08] hover:border-accent/45 flex sm:flex-col items-center justify-center gap-2.5 p-5 group transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        title="Quick Add (Expense, Task, Habit, Note, or AI)"
      >
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-white flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_10px_24px_rgba(37,99,235,0.34)] group-hover:scale-105 transition-transform duration-150">
          <Plus size={22} strokeWidth={2.5} />
        </div>
        <div className="text-center">
          <span className="block text-[12.5px] font-semibold text-ink">Quick Add</span>
          <span className="inline-flex items-center gap-1 text-[10.5px] text-ink-muted mt-0.5">
            <Sparkles size={10} className="text-accent" /> or press ⌘K
          </span>
        </div>
      </button>

      {/* 3 Equal-Height Glass Stat Cards */}
      <div className="col-span-12 sm:col-span-8 lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
        {tiles.map((t) => (
          <Link
            key={t.label}
            to={t.to}
            className="bento-card relative overflow-hidden h-full min-h-[144px] p-4 xl:p-5 flex flex-col justify-between group hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${t.glow}`}
            />
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] ${t.iconBg}`}>
                {React.createElement(t.icon, { size: 17, strokeWidth: 2 })}
              </div>
              <ArrowUpRight
                size={15}
                className="text-ink-muted/60 group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-150 shrink-0"
              />
            </div>

            <div className="relative z-10 mt-3 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-[0.04em] truncate">
                  {t.label}
                </span>
                {t.badge && (
                  <span className={`num px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none shrink-0 ${t.badgeTone}`}>
                    {t.badge}
                  </span>
                )}
              </div>
              <div
                title={hideAmounts ? 'Hidden' : t.value}
                className={`num text-[20px] xl:text-[22px] font-bold text-ink tracking-[-0.02em] mt-1 truncate leading-tight ${t.label === 'Habits Today' ? '' : blurCls}`}
              >
                {t.value}
              </div>
              <div title={hideAmounts && t.label !== 'Habits Today' ? 'Hidden' : t.sub} className={`num text-[11px] font-medium text-ink-secondary mt-0.5 truncate ${t.label === 'Habits Today' ? '' : blurCls}`}>
                {t.sub}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default BentoHeroRow;
