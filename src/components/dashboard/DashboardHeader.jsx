import React from 'react';
import { Plus, SlidersHorizontal, Calendar, Sparkles } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const DashboardHeader = ({ user, onQuickSpend, onCustomize }) => {
  const { uiStyle } = useTheme() || { uiStyle: 'minimal' };
  const isClassic = uiStyle === 'classic';

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const firstName = user?.name ? user.name.trim().split(' ')[0] : 'there';

  if (isClassic) {
    return (
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-5 animate-fade-in mb-2">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5" />
            {currentDate}
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            {getGreeting()},{' '}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400">
              {firstName}
            </span>
          </h1>
          <p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            Your financial overview is ready.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {onCustomize && (
            <button
              type="button"
              onClick={onCustomize}
              className="px-4 py-3 bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-sm hover:bg-white transition"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Customize</span>
            </button>
          )}
          <button
            type="button"
            onClick={onQuickSpend}
            className="flex items-center gap-2.5 px-6 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-2xl font-bold text-sm shadow-xl hover:scale-[1.02] active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4 stroke-[3px]" />
            <span>Quick Spend</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
      <div>
        <p className="text-[12px] font-medium text-muted mb-1">{currentDate}</p>
        <h1 className="ds-page-title">
          {getGreeting()}, {firstName}
        </h1>
        <p className="text-[13.5px] text-muted mt-1">
          Here&apos;s your personal and business overview for today.
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onCustomize && (
          <button type="button" onClick={onCustomize} className="ds-btn-secondary" title="Customize dashboard widgets">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Customize</span>
          </button>
        )}
        <button type="button" onClick={onQuickSpend} className="ds-btn-primary">
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          <span>Quick Add</span>
        </button>
      </div>
    </div>
  );
};

export default DashboardHeader;
