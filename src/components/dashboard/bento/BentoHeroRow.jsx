import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Wallet, Briefcase, Flame, ArrowUpRight } from 'lucide-react';
import { formatCurrency } from '../../../utils/helpers';

const BentoHeroRow = ({ user, financialStats, portfolioStats, habitStats, pendingCount, routinePct, onQuickAdd }) => {
  const fullName = user?.name && user.name !== 'User' ? user.name.trim() : 'there';

  const tiles = [
    {
      label: 'Cashflow',
      value: formatCurrency(financialStats.monthlyIncome - financialStats.monthlyExpenses),
      sub: `Bal ${formatCurrency(financialStats.bankBalance + financialStats.cashBalance)}`,
      icon: Wallet,
      iconBg: 'bg-[#EEF3FB] dark:bg-[#1D2638] text-[#2563EB]',
      to: '/transactions',
    },
    {
      label: 'Portfolio & IPOs',
      value: formatCurrency(portfolioStats.totalValue),
      sub: portfolioStats.lockedCount > 0 ? `${portfolioStats.lockedCount} IPO locked` : `${portfolioStats.count} holdings`,
      icon: Briefcase,
      iconBg: 'bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF]',
      to: '/assets',
    },
    {
      label: 'Habits Streak',
      value: `${habitStats.bestStreak}d`,
      sub: `${habitStats.doneToday}/${habitStats.total} done today`,
      icon: Flame,
      iconBg: 'bg-[#FB7185]/15 text-[#E11D48] dark:text-[#FB7185]',
      to: '/habits',
    },
  ];

  return (
    <div className="grid grid-cols-12 gap-4 lg:gap-5 items-stretch">
      {/* Greeting (col-span-4 on lg) */}
      <div className="col-span-12 lg:col-span-4 flex flex-col justify-center pr-0 lg:pr-2">
        <h1 className="text-[26px] sm:text-[28px] xl:text-[32px] font-bold tracking-[-0.03em] leading-[1.15] text-[#141522] dark:text-white">
          Hi, {fullName}!
          <br />
          <span className="text-slate-500 dark:text-slate-400 font-semibold text-[20px] sm:text-[22px] xl:text-[24px]">
            What are your plans for today?
          </span>
        </h1>
        <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-2.5 lg:mt-3">
          {pendingCount} pending {pendingCount === 1 ? 'task' : 'tasks'} · {routinePct}% daily routine completed
        </p>
      </div>

      {/* Soft Tint Quick-Add Tile (col-span-2 on lg) */}
      <button
        type="button"
        onClick={onQuickAdd}
        className="col-span-12 sm:col-span-4 lg:col-span-2 bento-tint rounded-3xl border border-slate-200/50 dark:border-slate-800/60 flex sm:flex-col items-center justify-center gap-3 sm:gap-2.5 p-4 sm:p-5 group hover:bg-[#E2EAF8] dark:hover:bg-[#25324A] transition-colors active:scale-[0.98]"
        title="Quick Spend / Quick Add"
      >
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(37,99,235,0.35)] group-hover:scale-105 transition-transform shrink-0">
          <Plus size={22} strokeWidth={2.5} />
        </div>
        <span className="text-[13px] sm:text-[12px] font-semibold text-[#141522] dark:text-slate-200">
          Quick Add
        </span>
      </button>

      {/* 3 Square Shortcut / Stat Cards (col-span-6 on lg) */}
      <div className="col-span-12 sm:col-span-8 lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {tiles.map((t) => (
          <Link
            key={t.label}
            to={t.to}
            className="bento-card p-5 flex flex-col justify-between group hover:border-[#2563EB]/40 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(15,23,42,0.07)] transition-all duration-150 active:translate-y-0"
          >
            <div className="flex items-start justify-between">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${t.iconBg}`}>
                {React.createElement(t.icon, { size: 18, strokeWidth: 2 })}
              </div>
              <ArrowUpRight size={15} className="text-slate-300 dark:text-slate-600 group-hover:text-[#2563EB] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-150" />
            </div>
            <div className="mt-4">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{t.label}</div>
              <div className="text-[20px] xl:text-[22px] font-bold text-[#141522] dark:text-white tracking-tight tabular mt-0.5 truncate">
                {t.value}
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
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
