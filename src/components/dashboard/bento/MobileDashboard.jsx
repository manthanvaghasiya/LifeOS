import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Flame, Check, ArrowUpRight, Wallet, BookOpen,
  Briefcase, CheckSquare, TrendingUp, TrendingDown,
  CalendarClock, Loader2, Bell, SlidersHorizontal, X,
  ChevronDown, Target, Clock, Home
} from 'lucide-react';
import { formatCurrency } from '../../../utils/helpers';
import {
  getHabitTrackingType,
  getHabitDailySummary,
  formatHabitValue,
} from '../../../utils/habitUtils';
import { Haptics } from '../../../utils/haptics';
import InkWell from '../../ui/InkWell';
import DashboardCustomizer from '../DashboardCustomizer';
import CrmTechPulseCard from './CrmTechPulseCard';

const MOBILE_LAYOUT_KEY = 'lifeos_mobile_dash_layout_v1';

const DEFAULT_MOBILE_LAYOUT = [
  { id: 'hero', label: 'Balance Card', visible: true },
  { id: 'actions', label: 'Quick Actions', visible: true },
  { id: 'kpis', label: 'Swipeable KPIs', visible: true },
  { id: 'alert', label: 'Smart Alert', visible: true },
  { id: 'today', label: "Today's Checklist", visible: true },
  { id: 'pulse', label: 'Financial & Portfolio Pulse', visible: true },
  { id: 'crm', label: 'Webiox Tech CRM', visible: true },
];

const loadMobileLayout = () => {
  try {
    const raw = localStorage.getItem(MOBILE_LAYOUT_KEY);
    if (!raw) return DEFAULT_MOBILE_LAYOUT;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_MOBILE_LAYOUT;
    const byId = new Map(DEFAULT_MOBILE_LAYOUT.map((d) => [d.id, d]));
    const merged = parsed
      .filter((item) => item && byId.has(item.id))
      .map((item) => ({ ...byId.get(item.id), visible: item.visible !== false }));
    DEFAULT_MOBILE_LAYOUT.forEach((def) => {
      if (!merged.some((m) => m.id === def.id)) merged.push(def);
    });
    return merged;
  } catch {
    return DEFAULT_MOBILE_LAYOUT;
  }
};

/**
 * MobileDashboard — Native Cred / Apple Health / Google Wallet-grade Flutter home screen
 * for phones & Capacitor Android (< lg). Desktop (lg+) renders the bento workspace independently.
 */
const MobileDashboard = ({
  user,
  data,
  routinePct,
  onOpenQuickAdd,
  onOpenHabitLog,
}) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('today');
  const [confirmingCp, setConfirmingCp] = useState(false);
  const [dismissedIds, setDismissedIds] = useState(() => new Set());
  const [pulseExpanded, setPulseExpanded] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [layout, setLayout] = useState(loadMobileLayout);

  const updateLayout = (next) => {
    setLayout(next);
    try {
      localStorage.setItem(MOBILE_LAYOUT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const resetLayout = () => {
    updateLayout(DEFAULT_MOBILE_LAYOUT);
  };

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
    budgetRing,
    isSyncing,
  } = data;

  const availableBalance = (financialStats.bankBalance || 0) + (financialStats.cashBalance || 0);
  const monthlyIncome = financialStats.monthlyIncome || 0;
  const monthlyExpenses = financialStats.monthlyExpenses || 0;
  const netCashflow = monthlyIncome - monthlyExpenses;
  const savingsPct = monthlyIncome > 0 ? Math.max(-99, Math.round((netCashflow / monthlyIncome) * 100)) : 0;
  const spendRatio = monthlyIncome > 0 ? Math.min(100, Math.round((monthlyExpenses / monthlyIncome) * 100)) : (monthlyExpenses > 0 ? 100 : 0);
  const pnlPct = portfolioStats.totalInvested > 0
    ? ((portfolioStats.pnl / portfolioStats.totalInvested) * 100).toFixed(1)
    : null;
  const urgentTaskCount = pendingTasks.filter((t) => t.isUrgent || t.priority === 'High').length;

  // Pick single #1 urgent banner (checkpoint or alert) that hasn't been dismissed
  const activeBanner = useMemo(() => {
    if (nextCheckpoint && !dismissedIds.has(nextCheckpoint.id)) {
      return { kind: 'checkpoint', id: nextCheckpoint.id, item: nextCheckpoint };
    }
    const nextAlert = smartAlerts.find((a) => !dismissedIds.has(a.id));
    if (nextAlert) {
      return { kind: 'alert', id: nextAlert.id, item: nextAlert };
    }
    return null;
  }, [nextCheckpoint, smartAlerts, dismissedIds]);

  const dismissBanner = (id) => {
    Haptics.light();
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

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
      return {
        id: habit._id,
        habit,
        type,
        isDone,
        status: summary.status,
        meta,
        pct: summary.progressPercent || (isDone ? 100 : 0),
      };
    });
    return [...mapped.filter((r) => !r.isDone), ...mapped.filter((r) => r.isDone)];
  }, [habits, todayStr]);

  // Unified "Today" checklist: priority tasks + top pending habits + next routine block
  const todayMixed = useMemo(() => {
    const items = [];
    pendingTasks.slice(0, 2).forEach((task) => {
      items.push({
        key: `task-${task._id}`,
        kind: 'task',
        id: task._id,
        title: task.title,
        meta: task.isUrgent ? 'Urgent task' : `${task.priority || 'Medium'} priority task`,
        isDone: false,
        badge: 'Task',
        badgeClass: 'bg-accent-soft text-accent',
        raw: task,
      });
    });
    habitRows.filter((r) => !r.isDone).slice(0, 2).forEach((row) => {
      items.push({
        key: `habit-${row.id}`,
        kind: 'habit',
        id: row.id,
        title: row.habit.title,
        meta: row.meta,
        isDone: row.isDone,
        badge: `${row.pct}%`,
        badgeClass: 'bg-positive-soft text-positive',
        raw: row,
      });
    });
    const nextRoutine = dailyRoutines.find((r) => !r.completedDates?.includes(todayStr));
    if (nextRoutine) {
      items.push({
        key: `routine-${nextRoutine._id}`,
        kind: 'routine',
        id: nextRoutine._id,
        title: nextRoutine.title,
        meta: nextRoutine.time || nextRoutine.category || 'Daily routine block',
        isDone: false,
        badge: 'Routine',
        badgeClass: 'bg-warning-soft text-warning',
        raw: nextRoutine,
      });
    }
    return items;
  }, [pendingTasks, habitRows, dailyRoutines, todayStr]);

  const handleConfirmCp = async (cp) => {
    if (!cp || confirmingCp) return;
    setConfirmingCp(true);
    try {
      await data.handleConfirmCheckpoint(cp);
      Haptics.success();
    } finally {
      setConfirmingCp(false);
    }
  };

  // Breakdown percentages for expandable wallet pulse
  const totalNetAssets = Math.max(
    1,
    Math.max(0, financialStats.bankBalance || 0) +
      Math.max(0, financialStats.cashBalance || 0) +
      Math.max(0, portfolioStats.totalValue || 0)
  );
  const bankShare = Math.round((Math.max(0, financialStats.bankBalance || 0) / totalNetAssets) * 100);
  const cashShare = Math.round((Math.max(0, financialStats.cashBalance || 0) / totalNetAssets) * 100);
  const invShare = Math.max(0, 100 - bankShare - cashShare);

  const renderSection = (id) => {
    switch (id) {
      case 'hero':
        return (
          <InkWell
            key="hero"
            haptic="light"
            onClick={() => navigate('/transactions')}
            className="w-full text-left rounded-[26px] bg-[#2563EB] text-white p-5 shadow-[0_14px_32px_rgba(37,99,235,0.28)] relative overflow-hidden"
          >
            <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-12 -left-8 w-28 h-28 rounded-full bg-sky-300/15" />

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white/75">
                  Available Balance
                </div>
                <div className="num text-[31px] font-bold tracking-[-0.03em] leading-tight mt-1 truncate">
                  {formatCurrency(availableBalance)}
                </div>
              </div>
              <span className="w-10 h-10 rounded-2xl bg-white/15 inline-flex items-center justify-center shrink-0">
                <Wallet className="w-[18px] h-[18px]" />
              </span>
            </div>

            <div className="relative z-10 grid grid-cols-2 gap-3 mt-4 pt-3.5 border-t border-white/15">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4 text-[#2DD4BF]" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10.5px] text-white/70">Income</div>
                  <div className="num text-[13.5px] font-semibold truncate">
                    {formatCurrency(monthlyIncome)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
                  <TrendingDown className="w-4 h-4 text-[#FDA4AF]" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10.5px] text-white/70">Spent</div>
                  <div className="num text-[13.5px] font-semibold truncate">
                    {formatCurrency(monthlyExpenses)}
                  </div>
                </div>
              </div>
            </div>
          </InkWell>
        );

      case 'actions':
        return (
          <div key="actions" className="grid grid-cols-4 gap-2">
            {[
              { label: 'Expense', icon: Plus, tint: 'bg-accent-soft text-accent', action: () => onOpenQuickAdd('expense'), bold: true },
              { label: 'Task', icon: CheckSquare, tint: 'bg-positive-soft text-positive', action: () => onOpenQuickAdd('task') },
              { label: 'Khata', icon: BookOpen, tint: 'bg-warning-soft text-warning', action: () => navigate('/transactions?tab=khata') },
              { label: 'Invest', icon: Briefcase, tint: 'bg-sky-500/12 text-sky-600 dark:text-sky-400', action: () => navigate('/assets') },
            ].map((act) => {
              const IconComp = act.icon;
              return (
                <InkWell
                  key={act.label}
                  haptic="light"
                  onClick={act.action}
                  className="min-h-[68px] rounded-2xl bg-surface border border-line shadow-card flex flex-col items-center justify-center gap-1.5"
                >
                  <span className={`w-8 h-8 rounded-xl inline-flex items-center justify-center ${act.tint}`}>
                    <IconComp className="w-4 h-4" strokeWidth={act.bold ? 2.6 : 2.1} />
                  </span>
                  <span className="text-[11px] font-semibold text-ink">{act.label}</span>
                </InkWell>
              );
            })}
          </div>
        );

      case 'kpis':
        return (
          <div key="kpis" className="-mx-4 px-4 overflow-x-auto no-scrollbar snap-x snap-mandatory">
            <div className="flex gap-2.5 w-max pb-0.5">
              {/* Habits */}
              <InkWell
                haptic="light"
                onClick={() => navigate('/habits')}
                className="snap-start w-[144px] bento-card p-3.5 rounded-2xl flex flex-col justify-between gap-2.5 text-left"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-ink-muted">Habits</span>
                  <span className="num px-1.5 py-0.5 rounded-full bg-positive-soft text-positive text-[10px] font-bold">
                    {habitStats.pct}%
                  </span>
                </div>
                <div>
                  <div className="num text-[20px] font-bold text-ink leading-none">
                    {habitStats.doneToday}/{habitStats.total}
                  </div>
                  <div className="w-full h-1.5 bg-subtle rounded-full overflow-hidden mt-2.5">
                    <div
                      className="h-full bg-[#2DD4BF] rounded-full transition-all duration-300"
                      style={{ width: `${habitStats.pct}%` }}
                    />
                  </div>
                </div>
              </InkWell>

              {/* Routine */}
              <InkWell
                haptic="light"
                onClick={() => navigate('/routine')}
                className="snap-start w-[144px] bento-card p-3.5 rounded-2xl flex flex-col justify-between gap-2.5 text-left"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-ink-muted">Routine</span>
                  <span className="num px-1.5 py-0.5 rounded-full bg-accent-soft text-accent text-[10px] font-bold">
                    {data.routineDoneCount}/{dailyRoutines.length}
                  </span>
                </div>
                <div>
                  <div className="num text-[20px] font-bold text-ink leading-none">{routinePct}%</div>
                  <div className="w-full h-1.5 bg-subtle rounded-full overflow-hidden mt-2.5">
                    <div
                      className="h-full bg-accent rounded-full transition-all duration-300"
                      style={{ width: `${routinePct}%` }}
                    />
                  </div>
                </div>
              </InkWell>

              {/* My Flat quick access */}
              <InkWell
                haptic="light"
                onClick={() => navigate('/projects')}
                className="snap-start w-[144px] bento-card p-3.5 rounded-2xl flex flex-col justify-between gap-2.5 text-left"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-ink-muted">My Flat</span>
                  <span className="w-6 h-6 rounded-lg bg-accent-soft text-accent inline-flex items-center justify-center">
                    <Home className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div>
                  <div className="text-[15px] font-bold text-ink leading-tight">Cost Book</div>
                  <div className="text-[10.5px] font-medium text-accent mt-1 inline-flex items-center gap-0.5">
                    Open notebook <ArrowUpRight className="w-3 h-3" />
                  </div>
                </div>
              </InkWell>

              {/* Portfolio */}
              <InkWell
                haptic="light"
                onClick={() => navigate('/assets')}
                className="snap-start w-[158px] bento-card p-3.5 rounded-2xl flex flex-col justify-between gap-2.5 text-left"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-ink-muted">Portfolio</span>
                  {portfolioStats.lockedCount > 0 ? (
                    <span className="num px-1.5 py-0.5 rounded-full bg-warning-soft text-warning text-[10px] font-bold">
                      {portfolioStats.lockedCount} IPO
                    </span>
                  ) : pnlPct !== null ? (
                    <span
                      className={`num px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        Number(pnlPct) >= 0 ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative'
                      }`}
                    >
                      {Number(pnlPct) >= 0 ? '+' : ''}{pnlPct}%
                    </span>
                  ) : null}
                </div>
                <div>
                  <div className="num text-[17px] font-bold text-ink leading-tight truncate">
                    {formatCurrency(portfolioStats.totalValue)}
                  </div>
                  <div className="num text-[10.5px] font-medium text-ink-muted mt-1 truncate">
                    {portfolioStats.count} {portfolioStats.count === 1 ? 'holding' : 'holdings'}
                  </div>
                </div>
              </InkWell>

              {/* Tasks Due */}
              <InkWell
                haptic="light"
                onClick={() => navigate('/routine?tab=tasks')}
                className="snap-start w-[140px] bento-card p-3.5 rounded-2xl flex flex-col justify-between gap-2.5 text-left"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-ink-muted">Tasks</span>
                  {urgentTaskCount > 0 && (
                    <span className="num px-1.5 py-0.5 rounded-full bg-negative-soft text-negative text-[10px] font-bold">
                      {urgentTaskCount} high
                    </span>
                  )}
                </div>
                <div>
                  <div className="num text-[20px] font-bold text-ink leading-none">
                    {pendingTasks.length}
                  </div>
                  <div className="text-[10.5px] font-medium text-ink-muted mt-1.5">Pending today</div>
                </div>
              </InkWell>

              {/* Net Cashflow */}
              <InkWell
                haptic="light"
                onClick={() => navigate('/transactions')}
                className="snap-start w-[156px] bento-card p-3.5 rounded-2xl flex flex-col justify-between gap-2.5 text-left"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-ink-muted">Cashflow</span>
                  <span
                    className={`num px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      netCashflow >= 0 ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative'
                    }`}
                  >
                    {savingsPct}%
                  </span>
                </div>
                <div>
                  <div className={`num text-[17px] font-bold leading-tight truncate ${netCashflow >= 0 ? 'text-positive' : 'text-negative'}`}>
                    {netCashflow >= 0 ? '+' : ''}{formatCurrency(netCashflow)}
                  </div>
                  <div className="text-[10.5px] font-medium text-ink-muted mt-1">This month</div>
                </div>
              </InkWell>
            </div>
          </div>
        );

      case 'alert':
        return (
          <AnimatePresence key="alert" initial={false}>
            {activeBanner && (
              <Motion.div
                key={activeBanner.id}
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -60, height: 0, marginTop: 0, overflow: 'hidden' }}
                transition={{ duration: 0.2 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={{ left: 0.35, right: 0.08 }}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -80 || info.velocity.x < -400) {
                    dismissBanner(activeBanner.id);
                  }
                }}
                className="bento-card p-3.5 rounded-2xl flex items-center justify-between gap-2.5 border-l-[3px] border-l-accent will-change-transform"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span
                    className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
                      activeBanner.kind === 'checkpoint'
                        ? 'bg-accent-soft text-accent'
                        : 'bg-negative-soft text-negative'
                    }`}
                  >
                    {activeBanner.kind === 'checkpoint' ? (
                      <CalendarClock className="w-4 h-4" />
                    ) : (
                      <Bell className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                      {activeBanner.kind === 'checkpoint'
                        ? activeBanner.item.badge
                        : activeBanner.item.tag}
                    </div>
                    <div className="text-[13px] font-semibold text-ink truncate">
                      {activeBanner.item.title}
                    </div>
                    <div className="text-[11px] text-ink-secondary truncate">
                      {activeBanner.item.subtitle}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {activeBanner.kind === 'checkpoint' ? (
                    activeBanner.item.kind === 'ipo' ? (
                      <Link
                        to="/assets?tab=ipos"
                        onClick={() => Haptics.light()}
                        className="px-3.5 h-9 rounded-full bg-accent text-white text-[12px] font-semibold inline-flex items-center active:scale-95 transition-transform"
                      >
                        Open
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleConfirmCp(activeBanner.item)}
                        disabled={confirmingCp}
                        className="px-3.5 h-9 rounded-full bg-accent text-white text-[12px] font-semibold inline-flex items-center justify-center disabled:opacity-60 active:scale-95 transition-transform"
                      >
                        {confirmingCp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Done'}
                      </button>
                    )
                  ) : (
                    <Link
                      to={activeBanner.item.linkTo || '/review'}
                      onClick={() => Haptics.light()}
                      className="px-3 h-9 rounded-full bg-accent-soft text-accent text-[12px] font-semibold inline-flex items-center gap-0.5 active:scale-95 transition-transform"
                    >
                      <span>View</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => dismissBanner(activeBanner.id)}
                    aria-label="Dismiss alert"
                    className="w-8 h-8 rounded-full text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center justify-center active:scale-90 transition-all"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Motion.div>
            )}
          </AnimatePresence>
        );

      case 'today':
        return (
          <div key="today" className="bento-card p-4 rounded-3xl space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15.5px] font-bold text-ink tracking-[-0.015em]">Today</h2>
              <div className="inline-flex items-center p-0.5 rounded-full bg-subtle border border-line">
                {[
                  { id: 'today', label: 'Today' },
                  { id: 'habits', label: 'Habits' },
                  { id: 'routine', label: 'Routine' },
                ].map((t) => {
                  const isActive = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        Haptics.selection();
                        setActiveTab(t.id);
                      }}
                      className={`relative px-3.5 py-1.5 rounded-full text-[11.5px] font-semibold transition-colors ${
                        isActive ? 'text-ink' : 'text-ink-muted'
                      }`}
                    >
                      {isActive && (
                        <Motion.span
                          layoutId="mobile-today-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-surface shadow-xs border border-line/60"
                        />
                      )}
                      <span className="relative z-10">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              {activeTab === 'today' && (
                todayMixed.length > 0 ? todayMixed.map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => {
                      Haptics.light();
                      if (row.kind === 'task') data.handleToggleTask(row.id);
                      else if (row.kind === 'habit') {
                        if (row.raw.type === 'boolean') data.handleToggleHabit(row.id);
                        else onOpenHabitLog(row.raw.habit);
                      } else if (row.kind === 'routine') {
                        data.handleToggleRoutine(row.raw, todayStr);
                      }
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-subtle/60 active:bg-subtle flex items-center gap-3 text-left active:scale-[0.99] transition-all"
                  >
                    <Motion.span
                      whileTap={{ scale: 0.85 }}
                      className={`w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 border-2 transition-colors ${
                        row.isDone
                          ? 'bg-positive border-positive text-white'
                          : 'bg-surface border-line text-ink-muted'
                      }`}
                    >
                      {row.isDone ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={3} />
                      ) : row.kind === 'routine' ? (
                        <Clock className="w-3 h-3 opacity-60" />
                      ) : row.kind === 'task' ? (
                        <Target className="w-3 h-3 opacity-45" />
                      ) : row.raw?.type !== 'boolean' ? (
                        <Plus className="w-3.5 h-3.5" />
                      ) : null}
                    </Motion.span>
                    <div className="flex-1 min-w-0">
                      <div className={`text-[13.5px] font-semibold truncate transition-all ${row.isDone ? 'line-through text-ink-muted' : 'text-ink'}`}>
                        {row.title}
                      </div>
                      <div className="num text-[11.5px] text-ink-secondary truncate">{row.meta}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 num ${row.badgeClass}`}>
                      {row.badge}
                    </span>
                  </button>
                )) : (
                  <p className="text-[13px] text-ink-muted text-center py-6">
                    Everything done for today! Enjoy the calm.
                  </p>
                )
              )}

              {activeTab === 'habits' && (
                habitRows.length > 0 ? habitRows.slice(0, 6).map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => {
                      Haptics.light();
                      if (row.type === 'boolean') data.handleToggleHabit(row.id);
                      else onOpenHabitLog(row.habit);
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-subtle/60 active:bg-subtle flex items-center gap-3 text-left active:scale-[0.99] transition-all"
                  >
                    <Motion.span
                      whileTap={{ scale: 0.85 }}
                      className={`w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 border-2 transition-colors ${
                        row.isDone
                          ? 'bg-[#2DD4BF] border-[#2DD4BF] text-white'
                          : 'bg-surface border-line text-ink-muted'
                      }`}
                    >
                      {row.isDone ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={3} />
                      ) : row.type !== 'boolean' ? (
                        <Plus className="w-3.5 h-3.5" />
                      ) : null}
                    </Motion.span>
                    <div className="flex-1 min-w-0">
                      <div className={`text-[13.5px] font-semibold truncate transition-all ${row.isDone ? 'line-through text-ink-muted' : 'text-ink'}`}>
                        {row.habit.title}
                      </div>
                      <div className="num text-[11.5px] text-ink-secondary truncate">{row.meta}</div>
                    </div>
                    <span className="num text-[11.5px] font-bold text-ink-muted shrink-0">{row.pct}%</span>
                  </button>
                )) : (
                  <p className="text-[13px] text-ink-muted text-center py-6">No habits yet. Tap + to start one.</p>
                )
              )}

              {activeTab === 'routine' && (
                dailyRoutines.length > 0 ? dailyRoutines.slice(0, 6).map((item) => {
                  const done = item.completedDates?.includes(todayStr);
                  return (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => {
                        Haptics.light();
                        data.handleToggleRoutine(item, todayStr);
                      }}
                      className="w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-subtle/60 active:bg-subtle flex items-center gap-3 text-left active:scale-[0.99] transition-all"
                    >
                      <Motion.span
                        whileTap={{ scale: 0.85 }}
                        className={`w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 border-2 transition-colors ${
                          done
                            ? 'bg-accent border-accent text-white'
                            : 'bg-surface border-line text-ink-muted'
                        }`}
                      >
                        {done && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </Motion.span>
                      <div className="flex-1 min-w-0">
                        <div className={`text-[13.5px] font-semibold truncate transition-all ${done ? 'line-through text-ink-muted' : 'text-ink'}`}>
                          {item.title}
                        </div>
                        <div className="text-[11.5px] text-ink-secondary truncate">
                          {item.time || item.category || 'Routine'}
                        </div>
                      </div>
                    </button>
                  );
                }) : (
                  <p className="text-[13px] text-ink-muted text-center py-6">No routine blocks scheduled today.</p>
                )
              )}
            </div>

            <Link
              to={activeTab === 'habits' ? '/habits' : activeTab === 'routine' ? '/routine' : '/routine?tab=tasks'}
              onClick={() => Haptics.light()}
              className="flex items-center justify-center gap-1 pt-2.5 border-t border-line text-[12.5px] font-semibold text-accent active:opacity-75"
            >
              <span>
                {activeTab === 'today' ? 'Open full workspace' : `View all ${activeTab}`}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        );

      case 'pulse':
        return (
          <div key="pulse" className="bento-card p-4 rounded-3xl space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-ink tracking-[-0.015em]">
                Financial &amp; Portfolio Pulse
              </h2>
              <button
                type="button"
                onClick={() => {
                  Haptics.selection();
                  setPulseExpanded((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 px-2.5 h-8 rounded-full bg-subtle text-[11.5px] font-semibold text-ink-secondary active:scale-95 transition-all"
              >
                <span>{pulseExpanded ? 'Less' : 'Split'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${pulseExpanded ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            {/* Monthly Spend vs Income Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-ink-secondary">Monthly spend vs income</span>
                <span className={`num font-bold ${spendRatio >= 85 ? 'text-negative' : spendRatio >= 65 ? 'text-warning' : 'text-positive'}`}>
                  {spendRatio}% used
                </span>
              </div>
              <div className="w-full h-2.5 bg-subtle rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    spendRatio >= 85 ? 'bg-negative' : spendRatio >= 65 ? 'bg-warning' : 'bg-accent'
                  }`}
                  style={{ width: `${spendRatio}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11.5px] num text-ink-muted">
                <span>Spent {formatCurrency(monthlyExpenses)}</span>
                <span>Income {formatCurrency(monthlyIncome)}</span>
              </div>
            </div>

            {/* Compact Portfolio Strip */}
            <Link
              to="/assets"
              onClick={() => Haptics.light()}
              className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-subtle/60 border border-line/60 active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 inline-flex items-center justify-center shrink-0">
                  <Briefcase className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-ink-muted">Investments</div>
                  <div className="num text-[15px] font-bold text-ink truncate">
                    {formatCurrency(portfolioStats.totalValue)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {pnlPct !== null ? (
                  <span
                    className={`num px-2.5 py-1 rounded-full text-[11.5px] font-bold ${
                      Number(pnlPct) >= 0 ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative'
                    }`}
                  >
                    {Number(pnlPct) >= 0 ? '+' : ''}{pnlPct}%
                  </span>
                ) : (
                  <span className="num text-[11px] font-semibold text-ink-muted">
                    {budgetRing.pct}% {budgetRing.label.split(' ')[0]}
                  </span>
                )}
                <ArrowUpRight className="w-4 h-4 text-ink-muted" />
              </div>
            </Link>

            {/* Expandable Zero-Chart-Overhead Wealth Split */}
            <AnimatePresence initial={false}>
              {pulseExpanded && (
                <Motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="pt-2 border-t border-line space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Net Asset Split
                    </div>
                    <div className="w-full h-2.5 rounded-full overflow-hidden flex gap-0.5 bg-subtle">
                      {bankShare > 0 && <div className="bg-accent h-full" style={{ width: `${bankShare}%` }} />}
                      {invShare > 0 && <div className="bg-[#2DD4BF] h-full" style={{ width: `${invShare}%` }} />}
                      {cashShare > 0 && <div className="bg-warning h-full" style={{ width: `${cashShare}%` }} />}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11.5px]">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-ink-muted">
                          <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                          <span className="truncate">Bank</span>
                        </div>
                        <div className="num font-bold text-ink truncate">{formatCurrency(financialStats.bankBalance || 0)}</div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-ink-muted">
                          <span className="w-2 h-2 rounded-full bg-[#2DD4BF] shrink-0" />
                          <span className="truncate">Invest</span>
                        </div>
                        <div className="num font-bold text-ink truncate">{formatCurrency(portfolioStats.totalValue || 0)}</div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-ink-muted">
                          <span className="w-2 h-2 rounded-full bg-warning shrink-0" />
                          <span className="truncate">Cash</span>
                        </div>
                        <div className="num font-bold text-ink truncate">{formatCurrency(financialStats.cashBalance || 0)}</div>
                      </div>
                    </div>
                  </div>
                </Motion.div>
              )}
            </AnimatePresence>
          </div>
        );

      case 'crm':
        return (
          <div key="crm">
            <CrmTechPulseCard />
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="lg:hidden px-4 pt-3 pb-24 space-y-4 max-w-lg mx-auto animate-fade-in">
      {/* Compact Greeting Strip + Streak Pill + Customize Button */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="num text-[11.5px] font-medium text-ink-muted">{todayLabel}</span>
            {isSyncing && (
              <span
                aria-label="Syncing latest data"
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-accent"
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

        <div className="flex items-center gap-1.5 shrink-0">
          {habitStats.bestStreak > 0 && (
            <Link
              to="/habits"
              onClick={() => Haptics.light()}
              className="num inline-flex items-center gap-1 h-9 px-2.5 rounded-full bg-warning-soft text-warning text-[12px] font-bold active:scale-95 transition-transform"
            >
              <Flame className="w-3.5 h-3.5" />
              {habitStats.bestStreak}d
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              Haptics.light();
              setCustomizerOpen(true);
            }}
            aria-label="Customize dashboard"
            className="w-9 h-9 rounded-full bg-surface border border-line text-ink-secondary hover:text-ink inline-flex items-center justify-center shadow-xs active:scale-90 transition-all"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* User-Customizable Mobile Section Stack */}
      {layout.filter((s) => s.visible).map((s) => renderSection(s.id))}

      <DashboardCustomizer
        isOpen={customizerOpen}
        onClose={() => setCustomizerOpen(false)}
        layout={layout}
        onChangeLayout={updateLayout}
        onReset={resetLayout}
      />
    </div>
  );
};

export default MobileDashboard;
