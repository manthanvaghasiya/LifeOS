import React from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Flame, TrendingUp, AlertCircle } from 'lucide-react';
import { formatCurrency } from '../../../../utils/helpers';
import { Haptics } from '../../../../utils/haptics';

const MobileKpiGrid = ({
  totalTasks = 0,
  habitsDone = 0,
  habitsTotal = 0,
  bestStreak = 0,
  netSavings = 0,
  overdueCount = 0,
}) => {
  const tiles = [
    {
      label: 'Total Tasks',
      value: String(totalTasks),
      to: '/routine?tab=tasks',
      icon: CheckSquare,
      iconBg: 'bg-[#EEF2FF] dark:bg-[#5B67F1]/20',
      iconColor: 'text-[#5B67F1] dark:text-[#98A0FB]',
    },
    {
      label: bestStreak > 0 ? `Habits · ${bestStreak}d` : 'Habits',
      value: `${habitsDone}/${habitsTotal}`,
      to: '/habits',
      icon: Flame,
      iconBg: 'bg-[#F5F3FF] dark:bg-violet-500/18',
      iconColor: 'text-violet-600 dark:text-violet-300',
    },
    {
      label: 'Net Savings',
      value: `${netSavings < 0 ? '−' : ''}${formatCurrency(Math.abs(netSavings))}`,
      to: '/transactions',
      icon: TrendingUp,
      iconBg: 'bg-[#ECFDF5] dark:bg-emerald-500/15',
      iconColor: netSavings < 0 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-300',
    },
    {
      label: 'Overdue',
      value: String(overdueCount),
      to: '/routine?tab=tasks',
      icon: AlertCircle,
      iconBg: 'bg-[#FEF2F2] dark:bg-rose-500/18',
      iconColor: 'text-rose-500 dark:text-rose-300',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {tiles.map((t) => {
        const IconComp = t.icon;
        return (
          <Link
            key={t.label}
            to={t.to}
            onClick={() => Haptics.light()}
            className="rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-4 shadow-[0_10px_28px_-8px_rgba(26,33,56,0.07)] flex items-center gap-3 min-w-0 tap-scale"
          >
            <span className={`w-[38px] h-[38px] rounded-2xl inline-flex items-center justify-center shrink-0 ${t.iconBg} ${t.iconColor}`}>
              <IconComp className="w-[18px] h-[18px]" strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[#8E95A9] dark:text-[#7C86A2] truncate">
                {t.label}
              </div>
              <div className="num text-[18px] font-extrabold text-[#1A2138] dark:text-white leading-tight truncate mt-0.5">
                {t.value}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
};

export default MobileKpiGrid;
