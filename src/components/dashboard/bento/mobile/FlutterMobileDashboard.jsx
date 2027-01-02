import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight, Check, ChevronRight, CalendarClock, Loader2,
  Wallet, BookOpen, FolderKanban, Briefcase, CalendarDays,
  StickyNote, Activity, BarChart3, Target, Plus,
} from 'lucide-react';
import ModalBottomSheet from '../../../ui/ModalBottomSheet';
import TransactionForm from '../../../financial/TransactionForm';
import API from '../../../../services/api';
import { useToast } from '../../../../context/ToastContext';
import CrmTechPulseCard from '../CrmTechPulseCard';
import MobileHeader from './MobileHeader';
import ObsidianHeroCard from './ObsidianHeroCard';
import CashflowSparkCard from './CashflowSparkCard';
import TodayTransactionsCard from './TodayTransactionsCard';
import FlatProjectPulseCard from './FlatProjectPulseCard';
import DailySpeedDock from '../../DailySpeedDock';
import AiDailyBriefCard from '../../AiDailyBriefCard';
import PendingUpiDraftsCard from '../../../financial/PendingUpiDraftsCard';
import { formatCurrency, formatTime12h } from '../../../../utils/helpers';
import { isHabitCompletedOnDate } from '../../../../utils/habitUtils';
import { Haptics } from '../../../../utils/haptics';
import usePrivacyBlur from '../../../../hooks/usePrivacyBlur';

const MotionSpan = motion.span;

const ELEVATED_CARD =
  'bg-white dark:bg-[#141926] rounded-[24px] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] shadow-[0_1px_2px_rgba(11,15,25,0.03),0_12px_28px_-12px_rgba(11,15,25,0.08)]';

const MODULE_LINKS = [
  { to: '/transactions', label: 'Finance', icon: Wallet },
  { to: '/transactions?tab=khata', label: 'Khata', icon: BookOpen },
  { to: '/projects', label: 'My Flat', icon: FolderKanban },
  { to: '/assets', label: 'Assets', icon: Briefcase },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/notes', label: 'Notes', icon: StickyNote },
  { to: '/health', label: 'Health', icon: Activity },
  { to: '/review', label: 'Review', icon: BarChart3 },
];

const formatCompactDate = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const target = new Date(d);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target - startOfToday) / 86400000);
  if (diffDays < 0) return { label: `${Math.abs(diffDays)}d late`, overdue: true };
  if (diffDays === 0) return { label: 'Today', overdue: false };
  if (diffDays === 1) return { label: 'Tmrw', overdue: false };
  return { label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), overdue: false };
};

const MiniRing = ({ pct = 0, color = '#5B67F1' }) => {
  const size = 40;
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = c - (clamped / 100) * c;
  return (
    <div className="relative shrink-0 inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(124,133,155,0.18)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="num absolute text-[10px] font-bold text-[#0B0F19] dark:text-white">{clamped}%</span>
    </div>
  );
};

const FlutterMobileDashboard = ({ user, data, onOpenQuickAdd, onOpenCheckin }) => {
  const [alertsOpen, setAlertsOpen] = useState(false);
  const { hideAmounts: privacyBlur, toggleHideAmounts: togglePrivacyBlur } = usePrivacyBlur();
  const [focusTab, setFocusTab] = useState('tasks');
  const [quickTask, setQuickTask] = useState('');
  const [addingTask, setAddingTask] = useState(false);
  const [confirmingCp, setConfirmingCp] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const toast = useToast();

  const {
    transactions = [],
    financialStats = {},
    portfolioStats = {},
    habitStats = {},
    habits = [],
    tasks = [],
    goals = [],
    pendingTasks = [],
    pendingShortTermGoals = [],
    dailyRoutines = [],
    routineDoneCount = 0,
    khataParties = [],
    smartAlerts = [],
    budgetRing = {},
    nextCheckpoint = null,
    todayStr,
    handleToggleTask,
    handleToggleHabit,
    handleToggleRoutine,
    handleQuickAddTask,
    handleConfirmCheckpoint,
  } = data;

  const progress = useMemo(() => {
    const doneTasksToday = tasks.filter(
      (t) => t.isCompleted && String(t.updatedAt || t.dueDate || '').startsWith(todayStr)
    ).length;
    const total = (habitStats.total || 0) + (dailyRoutines.length || 0) + pendingTasks.length + doneTasksToday;
    const done = (habitStats.doneToday || 0) + (routineDoneCount || 0) + doneTasksToday;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct };
  }, [tasks, todayStr, habitStats, dailyRoutines, routineDoneCount, pendingTasks]);

  // Real Khata net position
  const khataSummary = useMemo(() => {
    let toGet = 0;
    let toGive = 0;
    khataParties.forEach((p) => {
      const bal = Number(p.balance) || 0;
      if (bal > 0) toGet += bal;
      else if (bal < 0) toGive += Math.abs(bal);
    });
    return {
      toGet: Math.round(toGet),
      toGive: Math.round(toGive),
      net: Math.round(toGet - toGive),
      count: khataParties.length,
    };
  }, [khataParties]);

  const activeGoals = useMemo(
    () => (
      pendingShortTermGoals.length > 0
        ? pendingShortTermGoals
        : goals.filter((g) => !g.isCompleted && g.type !== 'Life Development')
    ).slice(0, 5),
    [pendingShortTermGoals, goals]
  );

  const blurCls = privacyBlur
    ? 'blur-[5px] select-none transition-[filter] duration-200'
    : 'transition-[filter] duration-200';
  const topAlert = smartAlerts[0] || null;

  const submitQuickTask = async (e) => {
    e.preventDefault();
    const title = quickTask.trim();
    if (!title || addingTask) return;
    setAddingTask(true);
    try {
      const ok = await handleQuickAddTask?.(title);
      if (ok) {
        Haptics.success();
        setQuickTask('');
      }
    } finally {
      setAddingTask(false);
    }
  };

  const confirmCheckpoint = async () => {
    if (!nextCheckpoint || confirmingCp) return;
    if (nextCheckpoint.kind === 'sip' || nextCheckpoint.kind === 'bill') {
      const ok = window.confirm(
        `Log ${nextCheckpoint.kind === 'sip' ? 'SIP' : 'bill'} "${nextCheckpoint.title}"?\n${nextCheckpoint.subtitle || ''}`
      );
      if (!ok) return;
    }
    setConfirmingCp(true);
    try {
      await handleConfirmCheckpoint?.(nextCheckpoint);
      Haptics.success();
    } finally {
      setConfirmingCp(false);
    }
  };

  const handleDeleteTx = async (txId) => {
    if (!txId || !window.confirm('Delete this transaction permanently?')) return;
    try {
      await API.delete(`/transactions/${txId}`);
      if (data.setTransactions) data.setTransactions((prev) => prev.filter((t) => t._id !== txId));
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction' } }));
      Haptics.success();
      toast.success('Transaction deleted.');
    } catch {
      toast.error('Could not delete transaction.');
    }
  };

  const handleDuplicateTx = (tx) => {
    const copy = { ...tx };
    delete copy._id;
    copy.title = `${tx.title || 'Entry'} (Copy)`;
    setEditingTx(copy);
  };

  return (
    <div className="md:hidden min-h-[100dvh] bg-[#F4F5F8] dark:bg-[#0B0F19] pb-4 overflow-x-clip animate-fade-in">
      {/* 1. Executive Safe-Area Header */}
      <MobileHeader
        user={user}
        unreadCount={smartAlerts.length}
        privacyBlur={privacyBlur}
        onTogglePrivacy={togglePrivacyBlur}
        onOpenAlerts={() => setAlertsOpen(true)}
      />

      <div className="space-y-3.5 mt-1">
        {/* 2. Signature Hero Obsidian Command Card */}
        <ObsidianHeroCard
          user={user}
          progress={progress}
          habits={habits}
          bestStreak={habitStats.bestStreak || 0}
          openTasksCount={pendingTasks.length}
          financialStats={financialStats}
          portfolioStats={portfolioStats}
          privacyBlur={privacyBlur}
        />

        {/* 2b. Daily Speed Dock: Check-In + AI Voice/Multi-Add + 1-Tap Quick Chips */}
        <DailySpeedDock
          mobile
          quickChips={data.quickChips || []}
          uncheckedCount={Math.max(0, (habitStats.total || 0) - (habitStats.doneToday || 0))}
          onOpenCheckin={(mode) => onOpenCheckin?.(mode)}
          onOpenAiCapture={() => onOpenQuickAdd?.('ai')}
          onTransactionCreated={(tx) => {
            if (tx && data.setTransactions) data.setTransactions((prev) => [tx, ...prev]);
          }}
        />

        {/* 2c. Cached Daily Morning / Evening AI Brief + 1-Tap Ask LifeOS */}
        <AiDailyBriefCard mobile />

        {/* 2c. On-device Android UPI Drafts (hidden automatically when empty) */}
        <PendingUpiDraftsCard
          compact
          onConfirmed={(tx) => {
            if (tx && data.setTransactions) data.setTransactions((prev) => [tx, ...prev]);
          }}
        />

        {/* 3. Live "Up Next" Interactive Checkpoint (1-Tap Confirm right from Home) */}
        {nextCheckpoint && (
          <div className={`mx-5 ${ELEVATED_CARD} px-4 py-3.5 flex items-center justify-between gap-3`}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19] dark:text-white inline-flex items-center justify-center shrink-0">
                <CalendarClock className="w-[17px] h-[17px]" strokeWidth={2.1} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                  {nextCheckpoint.badge}
                </div>
                <div className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white truncate">
                  {nextCheckpoint.title}
                </div>
                <div className={`num text-[11.5px] text-ink-muted truncate ${blurCls}`}>
                  {nextCheckpoint.subtitle}
                </div>
              </div>
            </div>

            {nextCheckpoint.kind === 'ipo' ? (
              <Link
                to="/assets?tab=ipos"
                onClick={() => Haptics.light()}
                className="h-8 px-3 rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[12px] font-bold inline-flex items-center shrink-0 transition-transform active:scale-95"
              >
                Track
              </Link>
            ) : (
              <button
                type="button"
                onClick={confirmCheckpoint}
                disabled={confirmingCp}
                className="h-8 px-3.5 rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[12px] font-bold inline-flex items-center gap-1 shrink-0 transition-transform active:scale-95 disabled:opacity-60"
              >
                {confirmingCp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" strokeWidth={2.6} />}
                <span>{nextCheckpoint.kind === 'sip' ? 'Log' : 'Done'}</span>
              </button>
            )}
          </div>
        )}

        {/* 4. Unified "Today" Card (Things 3 Signature + Inline Quick Task + Fixed Toggles!) */}
        <section className={`mx-5 ${ELEVATED_CARD} overflow-hidden`}>
          <div className="px-4 pt-3.5 pb-3 flex items-center justify-between gap-3 border-b border-[#0B0F19]/[0.05] dark:border-white/[0.06]">
            <div className="inline-flex items-center p-0.5 rounded-full bg-[#F1F3F7] dark:bg-white/[0.06]">
              {[
                { id: 'tasks', label: 'Tasks', count: pendingTasks.length },
                { id: 'habits', label: 'Habits', count: habitStats.total || 0 },
                { id: 'routine', label: 'Routine', count: dailyRoutines.length },
              ].map((t) => {
                const active = focusTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => { Haptics.selection(); setFocusTab(t.id); }}
                    className={`relative h-8 px-3 rounded-full text-[12px] font-semibold transition-colors ${active ? 'text-[#0B0F19] dark:text-white' : 'text-[#7C859B] dark:text-ink-muted'
                      }`}
                  >
                    {active && (
                      <MotionSpan
                        layoutId="obsidian-today-seg"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2538] shadow-[0_1px_3px_rgba(11,15,25,0.08)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1">
                      <span>{t.label}</span>
                      <span className="num text-[10.5px] opacity-55">{t.count}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <Link
              to={focusTab === 'habits' ? '/habits' : focusTab === 'routine' ? '/routine' : '/routine?tab=tasks'}
              onClick={() => Haptics.light()}
              className="text-[12px] font-semibold text-ink-muted hover:text-[#0B0F19] dark:hover:text-white inline-flex items-center gap-0.5 shrink-0"
            >
              <span>All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#0B0F19]/[0.05] dark:divide-white/[0.06]">
            {/* TASKS */}
            {focusTab === 'tasks' && (
              <>
                {pendingTasks.length === 0 ? (
                  <div className="px-4 py-7 text-center">
                    <p className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white">Clear horizon</p>
                    <p className="text-[12px] text-ink-muted mt-0.5">Everything for today is checked off.</p>
                  </div>
                ) : (
                  pendingTasks.slice(0, 5).map((task) => {
                    const dueMeta = formatCompactDate(task.dueDate);
                    return (
                      <button
                        key={task._id}
                        type="button"
                        onClick={() => { Haptics.success(); handleToggleTask?.(task._id); }}
                        className="w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-[#F4F5F8]/70 dark:active:bg-white/[0.03] transition-colors"
                      >
                        <span
                          className={`w-5 h-5 rounded-full border-[1.75px] shrink-0 inline-flex items-center justify-center transition-all ${task.priority === 'High'
                            ? 'border-[#EF4444]/75'
                            : 'border-[#0B0F19]/25 dark:border-white/30'
                            }`}
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block text-[14.5px] font-medium text-[#0B0F19] dark:text-white truncate">
                            {task.title}
                          </span>
                          {(task.syncSource === 'google_event' || task.syncSource === 'google_task' || task.followUpReminderTime) && (
                            <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px] font-medium text-ink-muted">
                              {(task.syncSource === 'google_event' || task.syncSource === 'google_task') && (
                                <span className="px-1.5 py-[1px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19]/75 dark:text-white/75 font-semibold">
                                  GCal
                                </span>
                              )}
                              {task.followUpReminderTime && (
                                <span className="num">5 PM rem. if undone</span>
                              )}
                            </span>
                          )}
                        </span>
                        {(task.meetingTime || task.scheduledTime || dueMeta) && (
                          <span className="shrink-0 text-right">
                            {(task.meetingTime || task.scheduledTime) && (
                              <span className="num block text-[11px] font-semibold text-[#0B0F19] dark:text-white whitespace-nowrap">
                                {formatTime12h(task.meetingTime || task.scheduledTime)}
                              </span>
                            )}
                            {dueMeta && (
                              <span
                                className={`num block text-[11px] font-semibold ${dueMeta.overdue ? 'text-[#EF4444]' : 'text-ink-muted'}`}
                              >
                                {dueMeta.label}
                              </span>
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}

                {/* Inline Things-3 style quick task input */}
                <form onSubmit={submitQuickTask} className="px-4 py-2.5 flex items-center gap-2.5 bg-[#F8F9FB]/60 dark:bg-white/[0.02]">
                  <Plus className="w-4 h-4 text-ink-muted shrink-0" />
                  <input
                    type="text"
                    value={quickTask}
                    onChange={(e) => setQuickTask(e.target.value)}
                    placeholder="Quick task for today..."
                    className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[#0B0F19] dark:text-white placeholder:text-ink-muted outline-none py-1"
                  />
                  {quickTask.trim() && (
                    <button
                      type="submit"
                      disabled={addingTask}
                      className="h-7 px-3 rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[11.5px] font-bold shrink-0"
                    >
                      {addingTask ? '...' : 'Add'}
                    </button>
                  )}
                </form>
              </>
            )}

            {/* HABITS */}
            {focusTab === 'habits' && (
              habits.length === 0 ? (
                <div className="px-4 py-7 text-center">
                  <p className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white">No habits yet</p>
                  <p className="text-[12px] text-ink-muted mt-0.5">Build your first daily habit.</p>
                </div>
              ) : (
                habits.slice(0, 5).map((habit) => {
                  const done = isHabitCompletedOnDate(habit, todayStr);
                  return (
                    <button
                      key={habit._id}
                      type="button"
                      onClick={() => { Haptics.success(); handleToggleHabit?.(habit._id); }}
                      className="w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-[#F4F5F8]/70 dark:active:bg-white/[0.03] transition-colors"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border-[1.75px] shrink-0 inline-flex items-center justify-center transition-all ${done
                          ? 'bg-[#059669] border-[#059669] text-white'
                          : 'border-[#0B0F19]/25 dark:border-white/30'
                          }`}
                      >
                        {done && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span
                        className={`flex-1 min-w-0 text-[14.5px] font-medium truncate ${done ? 'text-ink-muted line-through' : 'text-[#0B0F19] dark:text-white'
                          }`}
                      >
                        {habit.title || habit.name}
                      </span>
                      {Number(habit.streak) > 0 && (
                        <span className="num text-[11.5px] font-semibold text-ink-muted shrink-0">
                          {habit.streak}d
                        </span>
                      )}
                    </button>
                  );
                })
              )
            )}

            {/* ROUTINE */}
            {focusTab === 'routine' && (
              dailyRoutines.length === 0 ? (
                <div className="px-4 py-7 text-center">
                  <p className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white">No routine blocks</p>
                  <p className="text-[12px] text-ink-muted mt-0.5">Add time blocks in Routine.</p>
                </div>
              ) : (
                dailyRoutines.slice(0, 5).map((block) => {
                  const done = Boolean(block.completedDates?.includes(todayStr));
                  return (
                    <button
                      key={block._id}
                      type="button"
                      onClick={() => { Haptics.success(); handleToggleRoutine?.(block, todayStr); }}
                      className="w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-[#F4F5F8]/70 dark:active:bg-white/[0.03] transition-colors"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border-[1.75px] shrink-0 inline-flex items-center justify-center transition-all ${done
                          ? 'bg-[#059669] border-[#059669] text-white'
                          : 'border-[#0B0F19]/25 dark:border-white/30'
                          }`}
                      >
                        {done && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span
                        className={`flex-1 min-w-0 text-[14.5px] font-medium truncate ${done ? 'text-ink-muted line-through' : 'text-[#0B0F19] dark:text-white'
                          }`}
                      >
                        {block.title}
                      </span>
                      {(block.scheduledTime || block.timeLabel) && (
                        <span className="num text-[11.5px] font-medium text-ink-muted shrink-0 whitespace-nowrap">
                          {formatTime12h(block.scheduledTime || block.timeLabel)}
                        </span>
                      )}
                    </button>
                  );
                })
              )
            )}
          </div>
        </section>

        {/* 5. Monthly Cashflow Card with REAL 7-Day Expense Sparkline */}
        <CashflowSparkCard
          transactions={transactions}
          financialStats={financialStats}
          budgetRing={budgetRing}
          privacyBlur={privacyBlur}
        />

        {/* 6. Daily / Today's Transactions Feed — tap any row to Edit / Copy / Delete */}
        <TodayTransactionsCard
          transactions={transactions}
          todayStr={todayStr}
          privacyBlur={privacyBlur}
          onEdit={(tx) => setEditingTx(tx)}
          onDuplicate={handleDuplicateTx}
          onDelete={handleDeleteTx}
        />

        {editingTx && (
          <TransactionForm
            initialData={editingTx}
            onClose={() => setEditingTx(null)}
            onSuccess={() => {
              setEditingTx(null);
              window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction' } }));
            }}
          />
        )}

        {/* 7. My Flat & Projects (Imp Work + Today Payments + Upcoming Due) */}
        <FlatProjectPulseCard
          todayStr={todayStr}
          privacyBlur={privacyBlur}
        />

        {/* 6. Live Dual Pulse (Khata Position + Budget/SIP Ring) */}
        <div className="mx-5 grid grid-cols-2 gap-3">
          <Link
            to="/transactions?tab=khata"
            onClick={() => Haptics.light()}
            className={`${ELEVATED_CARD} p-4 flex flex-col justify-between gap-2 transition-transform duration-150 ease-out active:scale-[0.97] min-w-0`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-ink-muted">
                Khata Net
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-ink-muted" />
            </div>
            <div className="min-w-0">
              <div
                className={`num text-[18px] font-bold tracking-[-0.025em] leading-tight truncate ${khataSummary.net > 0
                  ? 'text-[#059669] dark:text-emerald-400'
                  : khataSummary.net < 0
                    ? 'text-[#EF4444] dark:text-rose-400'
                    : 'text-[#0B0F19] dark:text-white'
                  } ${blurCls}`}
              >
                {khataSummary.net > 0 ? '+' : khataSummary.net < 0 ? '−' : ''}
                {formatCurrency(Math.abs(khataSummary.net))}
              </div>
              <div className="text-[11px] font-medium text-ink-muted mt-0.5 truncate">
                {khataSummary.count === 0
                  ? 'No parties yet'
                  : khataSummary.net > 0
                    ? 'To collect overall'
                    : khataSummary.net < 0
                      ? 'To pay overall'
                      : 'All settled'}
              </div>
            </div>
          </Link>

          <Link
            to={budgetRing.path || '/transactions?tab=budgets'}
            onClick={() => Haptics.light()}
            className={`${ELEVATED_CARD} p-4 flex items-center justify-between gap-2.5 transition-transform duration-150 ease-out active:scale-[0.97] min-w-0`}
          >
            <div className="min-w-0 space-y-1">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-ink-muted truncate">
                {budgetRing.label || 'Budget'}
              </div>
              <div className={`num text-[11.5px] font-semibold text-[#0B0F19] dark:text-white leading-snug line-clamp-2 ${blurCls}`}>
                {budgetRing.sublabel || '—'}
              </div>
            </div>
            <MiniRing
              pct={budgetRing.pct || 0}
              color={(budgetRing.pct || 0) >= 85 ? '#EF4444' : '#5B67F1'}
            />
          </Link>
        </div>

        {/* 7. Active Goals Horizontal Snap Rail */}
        {activeGoals.length > 0 && (
          <div className="space-y-2">
            <div className="px-5 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-muted">
                Active Goals
              </span>
              <Link
                to="/routine?tab=goals"
                onClick={() => Haptics.light()}
                className="text-[11.5px] font-semibold text-ink-muted inline-flex items-center gap-0.5"
              >
                <span>See all</span>
                <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="px-5 overflow-x-auto no-scrollbar touch-pan-x snap-x snap-mandatory">
              <div className="flex items-stretch gap-3 w-max pb-0.5">
                {activeGoals.map((goal) => {
                  const pct = Math.max(0, Math.min(100, Number(goal.progress) || 0));
                  const due = formatCompactDate(goal.deadline);
                  return (
                    <Link
                      key={goal._id}
                      to="/routine?tab=goals"
                      onClick={() => Haptics.light()}
                      className={`snap-start w-[212px] ${ELEVATED_CARD} p-4 flex flex-col justify-between gap-2.5 transition-transform duration-150 ease-out active:scale-[0.97]`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="w-7 h-7 rounded-lg bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19] dark:text-white inline-flex items-center justify-center shrink-0">
                          <Target className="w-3.5 h-3.5" strokeWidth={2.2} />
                        </span>
                        {due && (
                          <span className={`num text-[10.5px] font-semibold ${due.overdue ? 'text-[#EF4444]' : 'text-ink-muted'}`}>
                            {due.label}
                          </span>
                        )}
                      </div>
                      <div className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white line-clamp-1">
                        {goal.title}
                      </div>
                      <div className="space-y-1">
                        <div className="h-[4px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#0B0F19] dark:bg-white transition-all"
                            style={{ width: `${Math.max(pct, 4)}%` }}
                          />
                        </div>
                        <div className="num text-[10.5px] font-semibold text-ink-muted">{pct}% complete</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 8. Single Calm Smart Alert Strip */}
        {topAlert && (
          <button
            type="button"
            onClick={() => { Haptics.light(); setAlertsOpen(true); }}
            className={`mx-5 w-[calc(100%-2.5rem)] ${ELEVATED_CARD} px-4 py-3 flex items-center justify-between gap-3 text-left transition-transform duration-150 ease-out active:scale-[0.98]`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${topAlert.urgent ? 'bg-[#EF4444]' : 'bg-[#0B0F19] dark:bg-white'
                  }`}
              />
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#0B0F19] dark:text-white truncate">
                  {topAlert.title}
                </div>
                <div className={`text-[11.5px] text-ink-muted truncate ${blurCls}`}>
                  {topAlert.subtitle}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {smartAlerts.length > 1 && (
                <span className="num text-[11px] font-semibold text-ink-muted">
                  +{smartAlerts.length - 1}
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-ink-muted" />
            </div>
          </button>
        )}

        {/* 9. Monochrome Tonal Module Rail */}
        <div className="px-5 overflow-x-auto no-scrollbar touch-pan-x">
          <div className="flex items-center gap-2 w-max py-0.5">
            {MODULE_LINKS.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.to}
                  to={mod.to}
                  onClick={() => Haptics.selection()}
                  className="inline-flex items-center gap-2 h-[42px] pl-1.5 pr-3.5 rounded-full bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] shadow-[0_1px_2px_rgba(11,15,25,0.03)] transition-transform duration-150 ease-out active:scale-[0.95]"
                >
                  <span className="w-[30px] h-[30px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19] dark:text-white inline-flex items-center justify-center shrink-0">
                    <Icon className="w-[15px] h-[15px]" strokeWidth={2} />
                  </span>
                  <span className="text-[13px] font-semibold text-[#0B0F19] dark:text-white whitespace-nowrap">
                    {mod.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* 10. Live Webiox Tech CRM Pulse */}
        <div className="px-5">
          <CrmTechPulseCard />
        </div>
      </div>

      {/* Smart Alerts Bottom Sheet */}
      <ModalBottomSheet
        isOpen={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        title="Smart Alerts"
        subtitle={smartAlerts.length > 0 ? `${smartAlerts.length} item(s) need attention` : 'All quiet right now'}
      >
        {smartAlerts.length === 0 ? (
          <p className="text-[13px] text-ink-muted text-center py-6">
            No urgent alerts, due SIPs, or pending follow-ups.
          </p>
        ) : (
          <div className="rounded-[20px] bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] divide-y divide-[#0B0F19]/[0.05] dark:divide-white/[0.06] overflow-hidden">
            {smartAlerts.map((alert) => (
              <Link
                key={alert.id}
                to={alert.linkTo || '/review'}
                onClick={() => setAlertsOpen(false)}
                className="flex items-start justify-between gap-3 px-4 py-3.5 active:bg-[#F4F5F8] dark:active:bg-white/[0.04] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${alert.urgent ? 'bg-[#EF4444]' : 'bg-[#0B0F19] dark:bg-white'}`} />
                    <span className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white truncate">
                      {alert.title}
                    </span>
                  </div>
                  <p className={`text-[12px] text-ink-muted mt-1 leading-snug ${blurCls}`}>
                    {alert.subtitle}
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" />
              </Link>
            ))}
          </div>
        )}
      </ModalBottomSheet>
    </div>
  );
};

export default FlutterMobileDashboard;
