import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckSquare, Wallet, CalendarDays, Target,
  TrendingUp, BookOpen, Briefcase, Flame, Activity, StickyNote, BarChart3, Home
} from 'lucide-react';
import { Haptics } from '../../../../utils/haptics';

const MODULE_PILLS = [
  { label: 'Finance', to: '/transactions', icon: TrendingUp },
  { label: 'Khata', to: '/transactions?tab=khata', icon: BookOpen },
  { label: 'My Flat', to: '/projects', icon: Home },
  { label: 'Assets', to: '/assets', icon: Briefcase },
  { label: 'Habits', to: '/habits', icon: Flame },
  { label: 'Health', to: '/health', icon: Activity },
  { label: 'Notes', to: '/notes', icon: StickyNote },
  { label: 'Review', to: '/review', icon: BarChart3 },
];

const MobileQuickActions = ({ onOpenQuickAdd }) => {
  const navigate = useNavigate();

  const actions = [
    {
      label: 'Add Task',
      icon: CheckSquare,
      bg: 'bg-[#EEF2FF] dark:bg-[#5B67F1]/20',
      color: 'text-[#5B67F1] dark:text-[#98A0FB]',
      onClick: () => onOpenQuickAdd?.('task'),
    },
    {
      label: 'Expense',
      icon: Wallet,
      bg: 'bg-[#ECFDF5] dark:bg-emerald-500/15',
      color: 'text-emerald-600 dark:text-emerald-300',
      onClick: () => onOpenQuickAdd?.('expense'),
    },
    {
      label: 'Calendar',
      icon: CalendarDays,
      bg: 'bg-[#EFF6FF] dark:bg-sky-500/15',
      color: 'text-sky-600 dark:text-sky-300',
      onClick: () => navigate('/calendar'),
    },
    {
      label: 'Goals',
      icon: Target,
      bg: 'bg-[#F5F3FF] dark:bg-violet-500/18',
      color: 'text-violet-600 dark:text-violet-300',
      onClick: () => navigate('/routine?tab=goals'),
    },
  ];

  return (
    <section className="space-y-3">
      <h2 className="text-[15px] font-bold text-[#1A2138] dark:text-white tracking-[-0.015em] px-0.5">
        Quick Actions
      </h2>

      <div className="grid grid-cols-4 gap-2.5">
        {actions.map((act) => {
          const IconComp = act.icon;
          return (
            <button
              key={act.label}
              type="button"
              onClick={() => { Haptics.light(); act.onClick(); }}
              className="rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] py-3.5 px-1 shadow-[0_10px_28px_-8px_rgba(26,33,56,0.06)] flex flex-col items-center justify-center gap-2 tap-scale"
            >
              <span className={`w-10 h-10 rounded-[14px] inline-flex items-center justify-center ${act.bg} ${act.color}`}>
                <IconComp className="w-[19px] h-[19px]" strokeWidth={2.2} />
              </span>
              <span className="text-[11px] font-semibold text-[#1A2138] dark:text-[#E5E9F5] leading-none truncate max-w-full">
                {act.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Swipeable LifeOS Module Dock */}
      <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 w-max pb-0.5">
          {MODULE_PILLS.map((m) => {
            const IconComp = m.icon;
            return (
              <Link
                key={m.label}
                to={m.to}
                onClick={() => Haptics.light()}
                className="h-9 px-3.5 rounded-full bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] text-[12px] font-semibold text-[#5B6278] dark:text-[#A3ACC4] hover:text-[#5B67F1] inline-flex items-center gap-1.5 shadow-[0_4px_14px_-6px_rgba(26,33,56,0.06)] whitespace-nowrap tap-scale"
              >
                <IconComp className="w-3.5 h-3.5 text-[#5B67F1] dark:text-[#8189FA]" />
                <span>{m.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default MobileQuickActions;
