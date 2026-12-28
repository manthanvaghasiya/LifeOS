import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Lightbulb, AlertTriangle, Sparkles, TrendingUp, X,
  ChevronLeft, ChevronRight, ArrowUpRight, CalendarDays
} from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';

const SmartInsight = ({ insight, insights, weeklySnapshot, onDismiss }) => {
  const feed = Array.isArray(insights) && insights.length > 0
    ? insights
    : (insight ? [insight] : []);

  const [index, setIndex] = useState(0);
  const [showSnapshot, setShowSnapshot] = useState(Boolean(weeklySnapshot?.isSunday));

  if (feed.length === 0) return null;

  const safeIdx = index % feed.length;
  const active = feed[safeIdx];

  const config = {
    danger: {
      icon: AlertTriangle,
      gradient: 'from-red-500/10 to-rose-500/10 border-red-500/20',
      iconColor: 'text-red-500',
      iconBg: 'bg-red-500/10',
      textColor: 'text-red-900 dark:text-red-100',
      badge: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
      pulse: 'shadow-red-500/20',
    },
    warning: {
      icon: Lightbulb,
      gradient: 'from-amber-500/10 to-orange-500/10 border-amber-500/20',
      iconColor: 'text-amber-500',
      iconBg: 'bg-amber-500/10',
      textColor: 'text-amber-900 dark:text-amber-100',
      badge: 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300',
      pulse: 'shadow-amber-500/20',
    },
    success: {
      icon: Sparkles,
      gradient: 'from-emerald-500/10 to-teal-500/10 border-emerald-500/20',
      iconColor: 'text-emerald-500',
      iconBg: 'bg-emerald-500/10',
      textColor: 'text-emerald-900 dark:text-emerald-100',
      badge: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300',
      pulse: 'shadow-emerald-500/20',
    },
    info: {
      icon: TrendingUp,
      gradient: 'from-blue-500/10 to-indigo-500/10 border-blue-500/20',
      iconColor: 'text-blue-500',
      iconBg: 'bg-blue-500/10',
      textColor: 'text-blue-900 dark:text-blue-100',
      badge: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300',
      pulse: 'shadow-blue-500/20',
    },
  };

  const theme = config[active.type] || config.info;
  const Icon = theme.icon;

  return (
    <div className={`relative overflow-hidden rounded-[1.5rem] border ${theme.gradient} bg-white dark:bg-gray-900/60 backdrop-blur-xl shadow-lg transition-all duration-300`}>
      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-white/20 to-transparent opacity-50 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />

      <div className="relative z-10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className={`p-3 rounded-2xl ${theme.iconBg} ${theme.pulse} shadow-md shrink-0`}>
            <Icon className={`w-6 h-6 ${theme.iconColor}`} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h3 className={`font-black text-sm sm:text-base uppercase tracking-wider ${theme.textColor}`}>
                {active.title}
              </h3>
              {active.tag && (
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${theme.badge}`}>
                  {active.tag}
                </span>
              )}
              {active.type === 'danger' && (
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                </span>
              )}
            </div>

            <p className="text-sm font-medium leading-relaxed text-slate-600 dark:text-slate-300">
              {active.message}
            </p>

            {active.linkTo && (
              <Link
                to={active.linkTo}
                className="inline-flex items-center gap-1 mt-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <span>{active.linkLabel || 'Open'}</span>
                <ArrowUpRight size={13} />
              </Link>
            )}
          </div>

          {/* Right Controls: Weekly Snapshot toggle + Carousel switcher */}
          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            {weeklySnapshot && (
              <button
                type="button"
                onClick={() => setShowSnapshot((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                  showSnapshot
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                }`}
              >
                <CalendarDays size={13} />
                <span>7-Day</span>
              </button>
            )}

            {feed.length > 1 && (
              <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-slate-800/80 rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setIndex((prev) => (prev - 1 + feed.length) % feed.length)}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg"
                  aria-label="Previous insight"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="text-[10px] font-bold text-slate-500 tabular-nums px-1">
                  {safeIdx + 1}/{feed.length}
                </span>
                <button
                  type="button"
                  onClick={() => setIndex((prev) => (prev + 1) % feed.length)}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg"
                  aria-label="Next insight"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-400"
                aria-label="Dismiss insight"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Toggleable Sunday / 7-Day Cross-Module Snapshot */}
        {showSnapshot && weeklySnapshot && (
          <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                {weeklySnapshot.isSunday ? 'Sunday Weekly Review Snapshot' : 'Last 7 Days Cross-Module Snapshot'}
              </span>
              <span className="text-[10px] font-semibold text-slate-400">{weeklySnapshot.rangeLabel}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-[9px] font-bold uppercase text-slate-400">Net Flow</div>
                <div className={`text-xs font-black mt-0.5 ${weeklySnapshot.netFlow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {weeklySnapshot.netFlow >= 0 ? '+' : '-'}{formatCurrency(Math.abs(weeklySnapshot.netFlow))}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-[9px] font-bold uppercase text-slate-400">Tasks Done</div>
                <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5">{weeklySnapshot.tasksCompleted}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-[9px] font-bold uppercase text-slate-400">Habits</div>
                <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5">
                  {weeklySnapshot.habitRate !== null ? `${weeklySnapshot.habitRate}%` : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-[9px] font-bold uppercase text-slate-400">Routine</div>
                <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5">
                  {weeklySnapshot.routineRate !== null ? `${weeklySnapshot.routineRate}%` : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-[9px] font-bold uppercase text-slate-400">Workout</div>
                <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5">
                  {weeklySnapshot.workoutMins > 0 ? `${weeklySnapshot.workoutMins} min` : (weeklySnapshot.avgSteps !== null ? `${weeklySnapshot.avgSteps.toLocaleString()} steps` : '—')}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-[9px] font-bold uppercase text-slate-400">Top Spend Day</div>
                <div className="text-[11px] font-black text-slate-900 dark:text-white mt-0.5 truncate">
                  {weeklySnapshot.topSpendDay || '—'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={`h-1 w-full bg-gradient-to-r ${theme.gradient.split(' ')[0]} opacity-30`} />
    </div>
  );
};

export default SmartInsight;
