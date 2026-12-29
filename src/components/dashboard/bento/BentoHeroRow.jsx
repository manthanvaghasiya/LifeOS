import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Wallet, Briefcase, Flame, ArrowUpRight, Sparkles } from 'lucide-react';
import { formatCurrency } from '../../../utils/helpers';

const getIstGreeting = () => {
  const hour = Number(
    new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false })
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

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
      to: '/habits',
    },
  ];

  return (
    <div className="grid grid-cols-12 gap-5 items-stretch">
      {/* Executive Greeting Strip */}
      <div className="col-span-12 lg:col-span-4 flex flex-col justify-center gap-2.5 pr-2 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="num text-[11.5px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
            {istDate}
          </span>
          {habitStats.bestStreak > 0 && (
            <span className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-soft text-warning text-[10.5px] font-semibold">
              <Flame className="w-3 h-3" /> {habitStats.bestStreak}d
            </span>
          )}
          {isSyncing && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-soft text-accent text-[10.5px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
              Syncing
            </span>
          )}
        </div>

        <h1 className="text-[28px] xl:text-[31px] font-bold tracking-[-0.03em] leading-[1.15] text-ink truncate" title={`${getIstGreeting()}, ${firstName}`}>
          {getIstGreeting()}, {firstName}
        </h1>

        <p className="num text-[13px] text-ink-secondary leading-snug">
          <span className="font-semibold text-ink">{pendingCount}</span> pending {pendingCount === 1 ? 'task' : 'tasks'} ·{' '}
          <span className="font-semibold text-ink">{routinePct}%</span> routine done today
        </p>
      </div>

      {/* Tactile Quick-Add Tile */}
      <button
        type="button"
        onClick={onQuickAdd}
        className="col-span-12 sm:col-span-4 lg:col-span-2 h-full min-h-[144px] bento-tint rounded-3xl border border-line/80 hover:border-accent/40 flex sm:flex-col items-center justify-center gap-2.5 p-5 group hover:bg-[#E2EAF8] dark:hover:bg-[#25324A] transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        title="Quick Add (Expense, Task, Habit, Note, or AI)"
      >
        <div className="w-11 h-11 rounded-2xl bg-accent text-white flex items-center justify-center shadow-[0_8px_20px_rgba(37,99,235,0.3)] group-hover:scale-105 transition-transform duration-150">
          <Plus size={21} strokeWidth={2.5} />
        </div>
        <div className="text-center">
          <span className="block text-[12.5px] font-semibold text-ink">Quick Add</span>
          <span className="inline-flex items-center gap-1 text-[10.5px] text-ink-muted mt-0.5">
            <Sparkles size={10} className="text-accent" /> or press ⌘K
          </span>
        </div>
      </button>

      {/* 3 Equal-Height Executive Stat Cards */}
      <div className="col-span-12 sm:col-span-8 lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
        {tiles.map((t) => (
          <Link
            key={t.label}
            to={t.to}
            className="bento-card h-full min-h-[144px] p-4 xl:p-5 flex flex-col justify-between group hover:border-accent/40 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(15,23,42,0.07)] transition-all duration-150 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className="flex items-start justify-between gap-2">
              <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${t.iconBg}`}>
                {React.createElement(t.icon, { size: 17, strokeWidth: 2 })}
              </div>
              <ArrowUpRight
                size={15}
                className="text-ink-muted/60 group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-150 shrink-0"
              />
            </div>

            <div className="mt-3 min-w-0">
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
                title={t.value}
                className="num text-[20px] xl:text-[22px] font-bold text-ink tracking-[-0.02em] mt-1 truncate leading-tight"
              >
                {t.value}
              </div>
              <div title={t.sub} className="num text-[11px] font-medium text-ink-secondary mt-0.5 truncate">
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
