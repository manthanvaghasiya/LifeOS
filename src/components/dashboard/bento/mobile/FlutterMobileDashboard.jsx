import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight, Check, ChevronRight, Flame,
  Wallet, BookOpen, FolderKanban, Briefcase, CalendarDays,
  StickyNote, Activity, BarChart3,
} from 'lucide-react';
import ModalBottomSheet from '../../../ui/ModalBottomSheet';
import CrmTechPulseCard from '../CrmTechPulseCard';
import MobileHeader from './MobileHeader';
import { formatCurrency } from '../../../../utils/helpers';
import { Haptics } from '../../../../utils/haptics';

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

const ObsidianRing = ({ pct = 0 }) => {
  const size = 66;
  const stroke = 5.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = c - (clamped / 100) * c;
  const strokeColor = clamped >= 80 ? '#34D399' : '#A5B4FC';

  return (
    <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 550ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span className="num absolute text-[13px] font-bold text-white">{clamped}%</span>
    </div>
  );
};

const FlutterMobileDashboard = ({ user, data }) => {
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [focusTab, setFocusTab] = useState('tasks');

  const {
    financialStats = {},
    portfolioStats = {},
    habitStats = {},
    habits = [],
    tasks = [],
    pendingTasks = [],
    dailyRoutines = [],
    routineDoneCount = 0,
    smartAlerts = [],
    budgetRing = {},
    todayStr,
    handleToggleTask,
    handleToggleHabit,
    handleToggleRoutine,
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

  const monthlyIncome = Number(financialStats.monthlyIncome) || 0;
  const monthlyExpenses = Number(financialStats.monthlyExpenses) || 0;
  const monthlyNet = monthlyIncome - monthlyExpenses;
  const savingsRate = monthlyIncome > 0
    ? Math.round((monthlyNet / monthlyIncome) * 100)
    : null;
  const netWorth = Number(financialStats.totalNetWorth) || 0;
  const portfolioValue = Number(portfolioStats.totalValue) || 0;

  const spendPct = monthlyIncome > 0
    ? Math.min(100, Math.round((monthlyExpenses / monthlyIncome) * 100))
    : (Number(budgetRing?.pct) || 0);
  const spendBarColor =
    spendPct >= 95 ? 'bg-[#EF4444]' : spendPct >= 75 ? 'bg-[#F59E0B]' : 'bg-[#0B0F19] dark:bg-white';

  const blurCls = privacyBlur ? 'blur-[5px] select-none transition-[filter] duration-200' : 'transition-[filter] duration-200';
  const topAlert = smartAlerts[0] || null;

  return (
    <div className="md:hidden min-h-[100dvh] bg-[#F4F5F8] dark:bg-[#0B0F19] pb-10 overflow-x-clip animate-fade-in">
      {/* 1. Ultra-clean Safe-Area Header */}
      <MobileHeader
        user={user}
        unreadCount={smartAlerts.length}
        privacyBlur={privacyBlur}
        onTogglePrivacy={() => setPrivacyBlur((v) => !v)}
        onOpenAlerts={() => setAlertsOpen(true)}
      />

      <div className="space-y-4 mt-1">
        {/* 2. Signature HERO "OBSIDIAN COMMAND CARD" */}
        <section
          aria-label="Daily command summary"
          className="relative overflow-hidden mx-5 mt-2 bg-[linear-gradient(145deg,#171E31_0%,#0C101B_62%,#12192B_100%)] rounded-[28px] p-5 text-white border border-white/[0.08] shadow-[0_18px_40px_-14px_rgba(11,15,25,0.45),0_2px_6px_rgba(11,15,25,0.18)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full bg-[#5B67F1]/18 blur-3xl"
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold tracking-[0.11em] uppercase text-white/50">
                Today · Command
              </div>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="num text-[34px] font-extrabold tracking-[-0.04em] leading-none">
                  {progress.done}
                  <span className="text-white/40 text-[22px] font-bold">/{progress.total}</span>
                </span>
                <span className="text-[12.5px] font-medium text-white/60">done</span>
              </div>
              <div className="flex items-center gap-2 mt-2 text-[12px] text-white/70 font-medium">
                <span className="inline-flex items-center gap-1 num">
                  <Flame className="w-3.5 h-3.5 text-amber-400" strokeWidth={2.2} />
                  {habitStats.bestStreak || 0}d streak
                </span>
                <span className="text-white/25">·</span>
                <span className="num">{pendingTasks.length} open</span>
              </div>
            </div>

            <ObsidianRing pct={progress.pct} />
          </div>

          <div className="relative z-10 border-t border-white/[0.09] my-4" />

          {/* 3-Column Live Financial Pulse (Privacy-Blur Aware) */}
          <div className="relative z-10 grid grid-cols-3 gap-2">
            <Link to="/transactions" onClick={() => Haptics.light()} className="min-w-0 transition-transform duration-150 ease-out active:scale-[0.96]">
              <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-white/45">
                Net Worth
              </div>
              <div className={`num text-[14.5px] font-bold text-white mt-0.5 truncate ${blurCls}`}>
                {formatCurrency(netWorth)}
              </div>
            </Link>

            <Link to="/transactions" onClick={() => Haptics.light()} className="min-w-0 transition-transform duration-150 ease-out active:scale-[0.96]">
              <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-white/45">
                Month Net
              </div>
              <div
                className={`num text-[14.5px] font-bold mt-0.5 truncate ${
                  monthlyNet >= 0 ? 'text-emerald-400' : 'text-rose-400'
                } ${blurCls}`}
              >
                {monthlyNet >= 0 ? '+' : '−'}{formatCurrency(Math.abs(monthlyNet))}
              </div>
            </Link>

            <Link to="/assets" onClick={() => Haptics.light()} className="min-w-0 transition-transform duration-150 ease-out active:scale-[0.96]">
              <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-white/45">
                Portfolio
              </div>
              <div className={`num text-[14.5px] font-bold text-white mt-0.5 truncate ${blurCls}`}>
                {formatCurrency(portfolioValue)}
              </div>
            </Link>
          </div>
        </section>

        {/* 3. Single Calm Alert Strip (Only if urgent/live alert exists) */}
        {topAlert && (
          <button
            type="button"
            onClick={() => { Haptics.light(); setAlertsOpen(true); }}
            className={`mx-5 w-[calc(100%-2.5rem)] ${ELEVATED_CARD} px-4 py-3 flex items-center justify-between gap-3 text-left transition-transform duration-150 ease-out active:scale-[0.98]`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  topAlert.urgent ? 'bg-[#EF4444]' : 'bg-[#0B0F19] dark:bg-white'
                }`}
              />
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#0B0F19] dark:text-white truncate">
                  {topAlert.title}
                </div>
                <div className={`text-[11.5px] text-[#7C859B] truncate ${blurCls}`}>
                  {topAlert.subtitle}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {smartAlerts.length > 1 && (
                <span className="num text-[11px] font-semibold text-[#7C859B]">
                  +{smartAlerts.length - 1}
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-[#9CA3AF]" />
            </div>
          </button>
        )}

        {/* 4. UNIFIED "TODAY" SURFACE (Things 3 Signature — ONE Pure-White Card) */}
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
                    className={`relative h-8 px-3 rounded-full text-[12px] font-semibold transition-colors ${
                      active
                        ? 'text-[#0B0F19] dark:text-white'
                        : 'text-[#7C859B] dark:text-[#9CA3B8]'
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
              className="text-[12px] font-semibold text-[#7C859B] hover:text-[#0B0F19] dark:hover:text-white inline-flex items-center gap-0.5 shrink-0"
            >
              <span>All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#0B0F19]/[0.05] dark:divide-white/[0.06]">
            {/* TASKS */}
            {focusTab === 'tasks' && (
              pendingTasks.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white">Clear horizon</p>
                  <p className="text-[12px] text-[#7C859B] mt-0.5">No pending tasks right now.</p>
                </div>
              ) : (
                pendingTasks.slice(0, 5).map((task) => {
                  const dueMeta = formatCompactDate(task.dueDate);
                  return (
                    <div
                      key={task._id}
                      className="px-4 py-3.5 flex items-center gap-3 active:bg-[#F4F5F8]/70 dark:active:bg-white/[0.03] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => { Haptics.success(); handleToggleTask?.(task); }}
                        aria-label={`Complete ${task.title}`}
                        className={`w-5 h-5 rounded-full border-[1.75px] shrink-0 inline-flex items-center justify-center transition-all active:scale-90 ${
                          task.priority === 'High'
                            ? 'border-[#EF4444]/70'
                            : 'border-[#0B0F19]/25 dark:border-white/30'
                        }`}
                      />
                      <span className="flex-1 min-w-0 text-[14.5px] font-medium text-[#0B0F19] dark:text-white truncate">
                        {task.title}
                      </span>
                      {dueMeta && (
                        <span
                          className={`num text-[11.5px] font-semibold shrink-0 ${
                            dueMeta.overdue ? 'text-[#EF4444]' : 'text-[#7C859B]'
                          }`}
                        >
                          {dueMeta.label}
                        </span>
                      )}
                    </div>
                  );
                })
              )
            )}

            {/* HABITS */}
            {focusTab === 'habits' && (
              habits.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white">No habits yet</p>
                  <p className="text-[12px] text-[#7C859B] mt-0.5">Build one from the Habits tab.</p>
                </div>
              ) : (
                habits.slice(0, 5).map((habit) => {
                  const done = Boolean(habit.completedDates?.includes(todayStr));
                  return (
                    <button
                      key={habit._id}
                      type="button"
                      onClick={() => { Haptics.success(); handleToggleHabit?.(habit, todayStr); }}
                      className="w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-[#F4F5F8]/70 dark:active:bg-white/[0.03] transition-colors"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border-[1.75px] shrink-0 inline-flex items-center justify-center transition-all ${
                          done
                            ? 'bg-[#059669] border-[#059669] text-white'
                            : 'border-[#0B0F19]/25 dark:border-white/30'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span
                        className={`flex-1 min-w-0 text-[14.5px] font-medium truncate ${
                          done
                            ? 'text-[#7C859B] line-through'
                            : 'text-[#0B0F19] dark:text-white'
                        }`}
                      >
                        {habit.name || habit.title}
                      </span>
                      {Number(habit.streak) > 0 && (
                        <span className="num text-[11.5px] font-semibold text-[#7C859B] shrink-0">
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
                <div className="px-4 py-8 text-center">
                  <p className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white">No routine blocks</p>
                  <p className="text-[12px] text-[#7C859B] mt-0.5">Add time blocks in Routine.</p>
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
                        className={`w-5 h-5 rounded-full border-[1.75px] shrink-0 inline-flex items-center justify-center transition-all ${
                          done
                            ? 'bg-[#059669] border-[#059669] text-white'
                            : 'border-[#0B0F19]/25 dark:border-white/30'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span
                        className={`flex-1 min-w-0 text-[14.5px] font-medium truncate ${
                          done ? 'text-[#7C859B] line-through' : 'text-[#0B0F19] dark:text-white'
                        }`}
                      >
                        {block.title}
                      </span>
                      {block.timeLabel && (
                        <span className="num text-[11.5px] font-medium text-[#7C859B] shrink-0">
                          {block.timeLabel}
                        </span>
                      )}
                    </button>
                  );
                })
              )
            )}
          </div>
        </section>

        {/* 5. Monthly Cashflow Pulse (Copilot Money Style — Single Refined Surface) */}
        <Link
          to="/transactions"
          onClick={() => Haptics.light()}
          className={`block mx-5 ${ELEVATED_CARD} p-5 transition-transform duration-150 ease-out active:scale-[0.98]`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#7C859B]">
              Monthly Cashflow
            </span>
            <span className="inline-flex items-center gap-1.5 shrink-0">
              {savingsRate !== null && (
                <span
                  className={`num px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                    savingsRate >= 0
                      ? 'bg-[#059669]/10 text-[#059669] dark:text-emerald-400'
                      : 'bg-[#EF4444]/10 text-[#EF4444] dark:text-rose-400'
                  }`}
                >
                  {savingsRate >= 0 ? `${savingsRate}% saved` : `${Math.abs(savingsRate)}% over`}
                </span>
              )}
              <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF]" />
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3 mt-2">
            <div className={`num text-[24px] font-bold tracking-[-0.03em] text-[#0B0F19] dark:text-white leading-none ${blurCls}`}>
              {formatCurrency(monthlyExpenses)}
            </div>
            <div className={`num text-[12px] font-medium text-[#7C859B] ${blurCls}`}>
              of {formatCurrency(monthlyIncome)} in
            </div>
          </div>

          <div className="h-[5px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] overflow-hidden mt-3.5">
            <div
              className={`h-full rounded-full ${spendBarColor} transition-all duration-500`}
              style={{ width: `${Math.max(spendPct, monthlyExpenses > 0 ? 4 : 0)}%` }}
            />
          </div>

          <div className="grid grid-cols-3 divide-x divide-[#0B0F19]/[0.05] dark:divide-white/[0.06] mt-4 pt-3 border-t border-[#0B0F19]/[0.05] dark:border-white/[0.06]">
            <div className="pr-2.5 min-w-0">
              <div className="text-[10.5px] font-medium text-[#7C859B]">Inflow</div>
              <div className={`num text-[13.5px] font-bold text-[#059669] dark:text-emerald-400 mt-0.5 truncate ${blurCls}`}>
                +{formatCurrency(monthlyIncome)}
              </div>
            </div>
            <div className="px-2.5 min-w-0">
              <div className="text-[10.5px] font-medium text-[#7C859B]">Invested</div>
              <div className={`num text-[13.5px] font-bold text-[#0B0F19] dark:text-white mt-0.5 truncate ${blurCls}`}>
                {formatCurrency(Number(financialStats.monthlyInvested) || 0)}
              </div>
            </div>
            <div className="pl-2.5 min-w-0">
              <div className="text-[10.5px] font-medium text-[#7C859B]">Left</div>
              <div className={`num text-[13.5px] font-bold mt-0.5 truncate ${monthlyNet >= 0 ? 'text-[#0B0F19] dark:text-white' : 'text-[#EF4444] dark:text-rose-400'} ${blurCls}`}>
                {monthlyNet >= 0 ? '' : '−'}{formatCurrency(Math.abs(monthlyNet))}
              </div>
            </div>
          </div>
        </Link>

        {/* 6. Clean Monochrome Tonal Module Rail (Zero Rainbow Pastels) */}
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

        {/* 7. Live Webiox Tech CRM Pulse */}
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
          <p className="text-[13px] text-[#7C859B] text-center py-6">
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
                  <p className={`text-[12px] text-[#7C859B] mt-1 leading-snug ${blurCls}`}>
                    {alert.subtitle}
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#7C859B] shrink-0 mt-0.5" />
              </Link>
            ))}
          </div>
        )}
      </ModalBottomSheet>
    </div>
  );
};

export default FlutterMobileDashboard;
