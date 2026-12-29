import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, Flame, Check, ArrowUpRight, Wallet, BookOpen,
  Briefcase, CheckSquare, TrendingUp, TrendingDown,
  CalendarClock, Loader2, Bell
} from 'lucide-react';
import { formatCurrency } from '../../../utils/helpers';
import {
  getHabitTrackingType,
  getHabitDailySummary,
  formatHabitValue,
} from '../../../utils/habitUtils';
import { Haptics } from '../../../utils/haptics';

/**
 * MobileDashboard — Dedicated native-feeling thumb-first home screen for phones & Capacitor Android (< lg).
 * Desktop (lg+) renders the full 3-row Soft Blue Bento workspace independently.
 */
const MobileDashboard = ({
  user,
  data,
  routinePct,
  onOpenQuickAdd,
  onOpenHabitLog,
}) => {
  const [activeTab, setActiveTab] = useState('habits');
  const [confirmingCp, setConfirmingCp] = useState(false);

  const firstName = user?.name && user.name !== 'User' ? user.name.trim().split(' ')[0] : 'there';
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const {
    financialStats,
    portfolioStats,
    habitStats,
    habits,
    pendingTasks,
    dailyRoutines,
    todayStr,
    smartAlerts,
    nextCheckpoint,
    isSyncing,
  } = data;

  const availableBalance = (financialStats.bankBalance || 0) + (financialStats.cashBalance || 0);
  const netCashflow = (financialStats.monthlyIncome || 0) - (financialStats.monthlyExpenses || 0);
  const topAlert = smartAlerts[0] || null;

  const habitRows = useMemo(() => {
    const mapped = habits.map((habit) => {
      const type = getHabitTrackingType(habit);
      const summary = getHabitDailySummary(habit, todayStr);
      const isDone = summary.status === 'completed';
      let meta = isDone ? 'Completed' : 'Tap to check in';
      if (type === 'target') {
        const cur = summary.value !== null ? formatHabitValue(habit, summary.value) : '0';
        meta = habit.dailyTarget ? `${cur} / ${formatHabitValue(habit, habit.dailyTarget)}` : cur;
      } else if (type === 'limit') {
        const cur = summary.value !== null ? formatHabitValue(habit, summary.value) : 'Not logged';
        meta = habit.dailyTarget !== null && habit.dailyTarget !== undefined
          ? `${cur} · ≤ ${formatHabitValue(habit, habit.dailyTarget)}`
          : cur;
      } else if (type === 'text') {
        meta = summary.text || 'Add note';
      }
      return { id: habit._id, habit, type, isDone, status: summary.status, meta, pct: summary.progressPercent || (isDone ? 100 : 0) };
    });
    return [...mapped.filter((r) => !r.isDone), ...mapped.filter((r) => r.isDone)].slice(0, 6);
  }, [habits, todayStr]);

  const handleConfirmCp = async () => {
    if (!nextCheckpoint || confirmingCp) return;
    setConfirmingCp(true);
    try {
      await data.handleConfirmCheckpoint(nextCheckpoint);
    } finally {
      setConfirmingCp(false);
    }
  };

  return (
    <div className="lg:hidden px-4 pt-4 pb-24 space-y-4 max-w-lg mx-auto animate-fade-in">
      {/* Compact Greeting + Live Sync Dot + Streak */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="num text-[11.5px] font-medium text-ink-muted">{todayLabel}</span>
            {isSyncing && (
              <span
                aria-label="Syncing latest data"
                className="inline-flex items-center gap-1 text-[10px] font-medium text-accent"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                Syncing
              </span>
            )}
          </div>
          <h1 className="text-[22px] font-bold tracking-[-0.025em] text-ink leading-tight truncate">
            Hi, {firstName}
          </h1>
        </div>

        {habitStats.bestStreak > 0 && (
          <Link
            to="/habits"
            className="num inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-warning-soft text-warning text-[12px] font-semibold shrink-0 active:scale-95 transition-transform"
          >
            <Flame className="w-3.5 h-3.5" />
            {habitStats.bestStreak}d
          </Link>
        )}
      </div>

      {/* Hero Balance Card (Solid Soft Blue Bento) */}
      <Link
        to="/transactions"
        className="block rounded-3xl bg-[#2563EB] text-white p-5 shadow-[0_14px_32px_rgba(37,99,235,0.28)] relative overflow-hidden active:scale-[0.99] transition-transform"
      >
        <div className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-12 -left-8 w-28 h-28 rounded-full bg-sky-300/15" />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
              Available Balance
            </div>
            <div className="num text-[30px] font-bold tracking-[-0.03em] leading-tight mt-1 truncate">
              {formatCurrency(availableBalance)}
            </div>
          </div>
          <span className="w-9 h-9 rounded-2xl bg-white/15 inline-flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </span>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-2.5 mt-4 pt-3.5 border-t border-white/15">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
              <TrendingUp className="w-3.5 h-3.5 text-[#2DD4BF]" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] text-white/70">Income</div>
              <div className="num text-[13px] font-semibold truncate">
                {formatCurrency(financialStats.monthlyIncome)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
              <TrendingDown className="w-3.5 h-3.5 text-[#FDA4AF]" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] text-white/70">Spent</div>
              <div className="num text-[13px] font-semibold truncate">
                {formatCurrency(financialStats.monthlyExpenses)}
              </div>
            </div>
          </div>
        </div>
      </Link>

      {/* Thumb-Friendly Quick Actions Strip (44px+ targets) */}
      <div className="grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => { Haptics.light(); onOpenQuickAdd('expense'); }}
          className="min-h-[60px] rounded-2xl bg-surface border border-line shadow-card flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <span className="w-7 h-7 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center">
            <Plus className="w-4 h-4" strokeWidth={2.5} />
          </span>
          <span className="text-[10.5px] font-semibold text-ink">Expense</span>
        </button>

        <button
          type="button"
          onClick={() => { Haptics.light(); onOpenQuickAdd('task'); }}
          className="min-h-[60px] rounded-2xl bg-surface border border-line shadow-card flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <span className="w-7 h-7 rounded-xl bg-positive-soft text-positive inline-flex items-center justify-center">
            <CheckSquare className="w-3.5 h-3.5" />
          </span>
          <span className="text-[10.5px] font-semibold text-ink">Task</span>
        </button>

        <Link
          to="/transactions?tab=khata"
          onClick={() => Haptics.light()}
          className="min-h-[60px] rounded-2xl bg-surface border border-line shadow-card flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <span className="w-7 h-7 rounded-xl bg-warning-soft text-warning inline-flex items-center justify-center">
            <BookOpen className="w-3.5 h-3.5" />
          </span>
          <span className="text-[10.5px] font-semibold text-ink">Khata</span>
        </Link>

        <Link
          to="/assets"
          onClick={() => Haptics.light()}
          className="min-h-[60px] rounded-2xl bg-surface border border-line shadow-card flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <span className="w-7 h-7 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 inline-flex items-center justify-center">
            <Briefcase className="w-3.5 h-3.5" />
          </span>
          <span className="text-[10.5px] font-semibold text-ink">Invest</span>
        </Link>
      </div>

      {/* Compact 3-Stat Pulse Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <Link to="/habits" className="bento-card p-3 rounded-2xl min-w-0">
          <div className="text-[10.5px] font-medium text-ink-muted">Habits</div>
          <div className="num text-[17px] font-bold text-ink mt-0.5 leading-none">
            {habitStats.doneToday}/{habitStats.total}
          </div>
          <div className="w-full h-1 bg-subtle rounded-full overflow-hidden mt-2">
            <div className="h-full bg-[#2DD4BF] rounded-full transition-all duration-300" style={{ width: `${habitStats.pct}%` }} />
          </div>
        </Link>

        <Link to="/routine" className="bento-card p-3 rounded-2xl min-w-0">
          <div className="text-[10.5px] font-medium text-ink-muted">Routine</div>
          <div className="num text-[17px] font-bold text-ink mt-0.5 leading-none">{routinePct}%</div>
          <div className="w-full h-1 bg-subtle rounded-full overflow-hidden mt-2">
            <div className="h-full bg-accent rounded-full transition-all duration-300" style={{ width: `${routinePct}%` }} />
          </div>
        </Link>

        <Link to="/assets" className="bento-card p-3 rounded-2xl min-w-0">
          <div className="text-[10.5px] font-medium text-ink-muted">Portfolio</div>
          <div className="num text-[14px] font-bold text-ink mt-1 leading-none truncate">
            {formatCurrency(portfolioStats.totalValue)}
          </div>
          <div className={`num text-[10px] font-semibold mt-1.5 truncate ${netCashflow >= 0 ? 'text-positive' : 'text-negative'}`}>
            {portfolioStats.lockedCount > 0 ? `${portfolioStats.lockedCount} IPO lock` : `${portfolioStats.count} assets`}
          </div>
        </Link>
      </div>

      {/* Next Checkpoint / Urgent Alert (Only when real actionable item exists) */}
      {(nextCheckpoint || topAlert) && (
        <div className="bento-card p-4 rounded-2xl flex items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
              nextCheckpoint ? 'bg-accent-soft text-accent' : 'bg-negative-soft text-negative'
            }`}>
              {nextCheckpoint ? <CalendarClock className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                {nextCheckpoint ? nextCheckpoint.badge : topAlert.tag}
              </div>
              <div className="text-[13px] font-semibold text-ink truncate">
                {nextCheckpoint ? nextCheckpoint.title : topAlert.title}
              </div>
              <div className="text-[11px] text-ink-secondary truncate">
                {nextCheckpoint ? nextCheckpoint.subtitle : topAlert.subtitle}
              </div>
            </div>
          </div>

          {nextCheckpoint ? (
            nextCheckpoint.kind === 'ipo' ? (
              <Link
                to="/assets?tab=ipos"
                className="px-3.5 h-9 rounded-full bg-accent text-white text-[12px] font-semibold inline-flex items-center shrink-0"
              >
                Open
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleConfirmCp}
                disabled={confirmingCp}
                className="px-3.5 h-9 rounded-full bg-accent text-white text-[12px] font-semibold inline-flex items-center justify-center shrink-0 disabled:opacity-60 active:scale-95 transition-transform"
              >
                {confirmingCp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Done'}
              </button>
            )
          ) : (
            <Link
              to={topAlert.linkTo}
              className="w-9 h-9 rounded-xl bg-subtle text-ink-secondary inline-flex items-center justify-center shrink-0"
              aria-label="Open alert"
            >
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      )}

      {/* Today's Segmented List: Habits | Tasks | Routine */}
      <div className="bento-card p-4 rounded-3xl space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-ink">Today</h2>
          <div className="inline-flex items-center p-0.5 rounded-full bg-subtle border border-line">
            {[
              { id: 'habits', label: 'Habits' },
              { id: 'tasks', label: 'Tasks' },
              { id: 'routine', label: 'Routine' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => { Haptics.selection(); setActiveTab(t.id); }}
                className={`px-3 py-1 rounded-full text-[11.5px] font-semibold transition-all ${
                  activeTab === t.id
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink-secondary'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {activeTab === 'habits' && (
            habitRows.length > 0 ? habitRows.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => {
                  if (row.type === 'boolean') data.handleToggleHabit(row.id);
                  else onOpenHabitLog(row.habit);
                }}
                className="w-full min-h-[52px] px-3 py-2.5 rounded-2xl bg-subtle/60 hover:bg-subtle flex items-center gap-3 text-left active:scale-[0.99] transition-all"
              >
                <span className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors ${
                  row.isDone
                    ? 'bg-[#2DD4BF]/20 text-[#0D9488] dark:text-[#2DD4BF]'
                    : 'bg-surface border border-line text-ink-muted'
                }`}>
                  {row.isDone ? <Check className="w-4 h-4" strokeWidth={2.5} /> : row.type !== 'boolean' ? <Plus className="w-4 h-4" /> : <Check className="w-3.5 h-3.5 opacity-30" />}
                </span>
                <div className="flex-1 min-w-0">
                  <div className={`text-[13.5px] font-semibold truncate ${row.isDone ? 'line-through text-ink-muted' : 'text-ink'}`}>
                    {row.habit.title}
                  </div>
                  <div className="num text-[11px] text-ink-secondary truncate">{row.meta}</div>
                </div>
                <span className="num text-[11px] font-bold text-ink-muted shrink-0">{row.pct}%</span>
              </button>
            )) : (
              <p className="text-[12.5px] text-ink-muted text-center py-6">No habits yet. Tap + to start one.</p>
            )
          )}

          {activeTab === 'tasks' && (
            pendingTasks.length > 0 ? pendingTasks.slice(0, 6).map((task) => (
              <button
                key={task._id}
                type="button"
                onClick={() => data.handleToggleTask(task._id)}
                className="w-full min-h-[50px] px-3 py-2.5 rounded-2xl bg-subtle/60 hover:bg-subtle flex items-center gap-3 text-left active:scale-[0.99] transition-all"
              >
                <span className="w-7 h-7 rounded-lg bg-surface border-2 border-line inline-flex items-center justify-center shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-ink truncate">{task.title}</div>
                  <div className="text-[11px] text-ink-secondary">{task.isUrgent ? 'Urgent' : (task.priority || 'Medium')} priority</div>
                </div>
              </button>
            )) : (
              <p className="text-[12.5px] text-ink-muted text-center py-6">All caught up on tasks!</p>
            )
          )}

          {activeTab === 'routine' && (
            dailyRoutines.length > 0 ? dailyRoutines.slice(0, 6).map((item) => {
              const done = item.completedDates?.includes(todayStr);
              return (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => data.handleToggleRoutine(item, todayStr)}
                  className="w-full min-h-[50px] px-3 py-2.5 rounded-2xl bg-subtle/60 hover:bg-subtle flex items-center gap-3 text-left active:scale-[0.99] transition-all"
                >
                  <span className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 ${
                    done ? 'bg-[#2DD4BF]/20 text-[#0D9488] dark:text-[#2DD4BF]' : 'bg-surface border border-line text-ink-muted'
                  }`}>
                    <Check className={`w-3.5 h-3.5 ${done ? '' : 'opacity-30'}`} strokeWidth={2.5} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className={`text-[13.5px] font-semibold truncate ${done ? 'line-through text-ink-muted' : 'text-ink'}`}>
                      {item.title}
                    </div>
                    <div className="text-[11px] text-ink-secondary">{item.category || 'Routine'}</div>
                  </div>
                </button>
              );
            }) : (
              <p className="text-[12.5px] text-ink-muted text-center py-6">No routine blocks scheduled today.</p>
            )
          )}
        </div>

        <Link
          to={activeTab === 'habits' ? '/habits' : activeTab === 'tasks' ? '/routine?tab=tasks' : '/routine'}
          className="flex items-center justify-center gap-1 pt-2 border-t border-line text-[12px] font-semibold text-accent"
        >
          <span>View all {activeTab}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};

export default MobileDashboard;
