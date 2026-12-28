import React from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList, AlertCircle, Droplets, Smartphone,
  BarChart3, ArrowRight, CheckCircle2
} from 'lucide-react';
import {
  getHabitDailySummary,
  formatHabitValue
} from '../../utils/habitUtils';

const CommandCenterBar = ({
  routines = [],
  leads = [],
  tasks = [],
  waterHabit = null,
  screenTimeHabit = null,
  todayStr,
  onOpenHabitLog
}) => {
  // 1. Business Routine %
  const dailyRoutines = routines.filter((r) => r.kind === 'daily');
  const dailyDone = dailyRoutines.filter((r) => r.completedDates?.includes(todayStr)).length;
  const routinePct = dailyRoutines.length > 0 ? Math.round((dailyDone / dailyRoutines.length) * 100) : 0;

  // 2. Overdue follow-ups (leads + general business tasks + standard tasks)
  const getLocalKey = (d) => {
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return '';
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };

  const overdueLeads = leads.filter((l) => {
    if (l.stage === 'Won' || l.stage === 'Lost' || !l.nextFollowUpDate) return false;
    return getLocalKey(l.nextFollowUpDate) < todayStr;
  }).length;

  const dueTodayLeads = leads.filter((l) => {
    if (l.stage === 'Won' || l.stage === 'Lost' || !l.nextFollowUpDate) return false;
    return getLocalKey(l.nextFollowUpDate) === todayStr;
  }).length;

  const overdueBizTasks = routines.filter((r) => {
    if (r.kind !== 'general' || r.isCompleted || !r.dueDate) return false;
    return getLocalKey(r.dueDate) < todayStr;
  }).length;

  const overdueGeneralTasks = tasks.filter((t) => {
    if (t.isCompleted || !t.dueDate) return false;
    return getLocalKey(t.dueDate) < todayStr;
  }).length;

  const totalOverdue = overdueLeads + overdueBizTasks + overdueGeneralTasks;

  // 3. Water & Screen-time summaries
  const waterSummary = waterHabit ? getHabitDailySummary(waterHabit, todayStr) : null;
  const screenSummary = screenTimeHabit ? getHabitDailySummary(screenTimeHabit, todayStr) : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
          Command Center
        </span>
        <Link
          to="/review"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Weekly Review &amp; Reports</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Business Routine % */}
        <Link
          to="/routine"
          className="group bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
              <ClipboardList className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-indigo-500 transition">
              Routine
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-900 dark:text-white">{routinePct}%</span>
            <span className="text-[11px] font-semibold text-slate-400">
              {dailyDone}/{dailyRoutines.length}
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all duration-500"
              style={{ width: `${routinePct}%` }}
            />
          </div>
        </Link>

        {/* Card 2: Overdue Follow-ups */}
        <Link
          to="/routine"
          className={`group bg-white dark:bg-slate-900/60 border rounded-2xl p-4 shadow-sm hover:shadow-md transition-all ${
            totalOverdue > 0
              ? 'border-rose-300 dark:border-rose-800/70 hover:border-rose-400'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`p-2 rounded-xl ${
              totalOverdue > 0
                ? 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400'
                : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'
            }`}>
              {totalOverdue > 0 ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Follow-ups
            </span>
          </div>
          <div className={`text-2xl font-black ${
            totalOverdue > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
          }`}>
            {totalOverdue}
          </div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {totalOverdue > 0
              ? `${overdueLeads} lead${overdueLeads === 1 ? '' : 's'} · ${overdueBizTasks + overdueGeneralTasks} task${overdueBizTasks + overdueGeneralTasks === 1 ? '' : 's'} overdue`
              : dueTodayLeads > 0
                ? `${dueTodayLeads} lead follow-up due today`
                : 'All follow-ups on track'}
          </p>
        </Link>

        {/* Card 3: Water Intake */}
        <button
          type="button"
          onClick={() => waterHabit && onOpenHabitLog && onOpenHabitLog(waterHabit)}
          className="text-left group bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-sky-300 dark:hover:border-sky-700 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="p-2 rounded-xl bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400">
              <Droplets className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-sky-500 transition">
              Water
            </span>
          </div>
          {waterHabit ? (
            <>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-black text-slate-900 dark:text-white truncate">
                  {waterSummary?.value !== null && waterSummary?.value !== undefined
                    ? formatHabitValue(waterHabit, waterSummary.value)
                    : '0'}
                </span>
                {waterHabit.dailyTarget > 0 && (
                  <span className="text-[10px] font-semibold text-slate-400 truncate">
                    / {formatHabitValue(waterHabit, waterHabit.dailyTarget)}
                  </span>
                )}
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    waterSummary?.status === 'completed' ? 'bg-emerald-500' : 'bg-sky-500'
                  }`}
                  style={{ width: `${waterSummary?.progressPercent || 0}%` }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="text-sm font-bold text-slate-500 dark:text-slate-400">Not set</div>
              <p className="text-[10px] text-slate-400 mt-1">Add a &ldquo;Drink Water&rdquo; target habit</p>
            </>
          )}
        </button>

        {/* Card 4: Screen-Time / IG Limit */}
        <button
          type="button"
          onClick={() => screenTimeHabit && onOpenHabitLog && onOpenHabitLog(screenTimeHabit)}
          className={`text-left group bg-white dark:bg-slate-900/60 border rounded-2xl p-4 shadow-sm hover:shadow-md transition-all ${
            screenSummary?.status === 'over'
              ? 'border-rose-300 dark:border-rose-800/70'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`p-2 rounded-xl ${
              screenSummary?.status === 'over'
                ? 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400'
                : 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'
            }`}>
              <Smartphone className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-amber-500 transition">
              Screen Time
            </span>
          </div>
          {screenTimeHabit ? (
            <>
              <div className="flex items-baseline gap-1.5">
                <span className={`text-xl font-black truncate ${
                  screenSummary?.status === 'over'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-white'
                }`}>
                  {screenSummary?.value !== null && screenSummary?.value !== undefined
                    ? formatHabitValue(screenTimeHabit, screenSummary.value)
                    : 'Tap to log'}
                </span>
              </div>
              <p className="text-[10px] font-semibold text-slate-400 truncate mt-1">
                {screenTimeHabit.dailyTarget !== null && screenTimeHabit.dailyTarget !== undefined
                  ? `Limit: ≤ ${formatHabitValue(screenTimeHabit, screenTimeHabit.dailyTarget)}`
                  : screenTimeHabit.title}
              </p>
            </>
          ) : (
            <>
              <div className="text-sm font-bold text-slate-500 dark:text-slate-400">Not set</div>
              <p className="text-[10px] text-slate-400 mt-1">Add an IG / Screen Time limit habit</p>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default CommandCenterBar;
