import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { ClipboardList, CheckSquare, Target, Loader2, Plus, ChevronDown, Check } from 'lucide-react';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Haptics } from '../utils/haptics';
import { PageContainer, PageHeader, Button } from '../components/ui/ds';
import { getLocalDateStr } from '../components/routines/routineConstants';
import { toLocalDateKey, getTodayKey, addDaysKey, getMonthPrefix } from '../components/focus/taskHorizonUtils';
import DailyRoutineTab from '../components/focus/DailyRoutineTab';
import UnifiedTasksTab from '../components/focus/UnifiedTasksTab';
import GoalsTab from '../components/focus/GoalsTab';

const VALID_TABS = ['routine', 'tasks', 'goals'];
const HORIZON_OPTIONS = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All Open' },
  { id: 'completed', label: 'Done' },
];

const Routine = () => {
  const toast = useToast();
  const { refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayStr = getLocalDateStr();

  const rawTab = searchParams.get('tab');
  const activeTab = VALID_TABS.includes(rawTab) ? rawTab : 'routine';
  const setActiveTab = (id) => setSearchParams(id === 'routine' ? {} : { tab: id }, { replace: true });

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [routineItems, setRoutineItems] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  // Contextual CTA state shared with active tab (no cascading effects)
  const [showRoutineForm, setShowRoutineForm] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [taskAddSignal, setTaskAddSignal] = useState(0);
  const [taskHorizon, setTaskHorizon] = useState('today');
  const [horizonMenuOpen, setHorizonMenuOpen] = useState(false);
  const horizonMenuRef = React.useRef(null);

  useEffect(() => {
    if (!horizonMenuOpen) return undefined;
    const onDocClick = (e) => {
      if (horizonMenuRef.current && !horizonMenuRef.current.contains(e.target)) {
        setHorizonMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [horizonMenuOpen]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [rtRes, taskRes, goalRes] = await Promise.all([
          API.get(`/routines?date=${selectedDate}`),
          API.get('/tasks'),
          API.get('/goals'),
        ]);
        if (!active) return;
        setRoutineItems(Array.isArray(rtRes.data) ? rtRes.data : []);
        setTasks(Array.isArray(taskRes.data) ? taskRes.data : []);
        setGoals(Array.isArray(goalRes.data) ? goalRes.data : []);
      } catch (err) {
        console.error('Failed to load focus hub:', err);
        if (active) toast.error('Failed to load routine, tasks & goals.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [selectedDate, reloadKey, toast]);

  useEffect(() => {
    const refresh = () => setReloadKey((k) => k + 1);
    window.addEventListener('lifeos-data-updated', refresh);
    return () => window.removeEventListener('lifeos-data-updated', refresh);
  }, []);

  const dailyItems = useMemo(() => routineItems.filter((i) => (i.kind || 'daily') === 'daily'), [routineItems]);
  const businessTasks = useMemo(() => routineItems.filter((i) => i.kind === 'general'), [routineItems]);
  const linkableGoals = useMemo(
    () =>
      goals
        .filter((g) => !g.isCompleted)
        .sort((a, b) => {
          const rank = { 'Short Term': 0, 'Long Term': 1, 'Life Development': 2 };
          return (rank[a.type] ?? 9) - (rank[b.type] ?? 9);
        }),
    [goals]
  );

  const pendingTaskCount =
    tasks.filter((t) => !t.isCompleted).length + businessTasks.filter((t) => !t.isCompleted).length;
  const activeGoalCount = goals.filter((g) => !g.isCompleted).length;
  const routineDoneCount = dailyItems.filter((i) => i.completedDates?.includes(selectedDate)).length;
  const isToday = selectedDate === todayStr;

  const taskHorizonCounts = useMemo(() => {
    const tKey = getTodayKey();
    const wEnd = addDaysKey(tKey, 7);
    const mPrefix = getMonthPrefix(tKey);
    const combined = [
      ...tasks.map((t) => ({ done: Boolean(t.isCompleted), dueKey: toLocalDateKey(t.dueDate) })),
      ...businessTasks.map((b) => ({ done: Boolean(b.isCompleted), dueKey: toLocalDateKey(b.dueDate) })),
    ];
    const open = combined.filter((r) => !r.done);
    return {
      today: open.filter((r) => r.dueKey && r.dueKey <= tKey).length,
      week: open.filter((r) => r.dueKey && r.dueKey <= wEnd).length,
      month: open.filter((r) => r.dueKey && (r.dueKey < tKey || r.dueKey.startsWith(mPrefix))).length,
      all: open.length,
      completed: combined.filter((r) => r.done).length,
    };
  }, [tasks, businessTasks]);

  const tabs = [
    { id: 'routine', label: 'Daily Routine', icon: ClipboardList, count: `${routineDoneCount}/${dailyItems.length}` },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare, count: pendingTaskCount },
    { id: 'goals', label: 'Goals', icon: Target, count: activeGoalCount },
  ];

  const primaryCtaConfig = {
    routine: { label: 'Add Block', onClick: () => setShowRoutineForm(true) },
    tasks: { label: 'New Task', onClick: () => setTaskAddSignal((n) => n + 1) },
    goals: { label: 'New Goal', onClick: () => setShowGoalForm(true) },
  }[activeTab];

  const liveSubtitle = `${routineDoneCount}/${dailyItems.length} blocks done ${isToday ? 'today' : `on ${selectedDate}`} · ${pendingTaskCount} pending tasks · ${activeGoalCount} active goals`;

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <PageContainer className="!pt-3 md:!pt-5 space-y-3 md:space-y-4 animate-fade-in">
      <PageHeader
        eyebrow="Core · Focus"
        title={activeTab === 'tasks' ? 'Tasks' : activeTab === 'goals' ? 'Goals' : 'Routine & Focus'}
        subtitle={liveSubtitle}
        className="hidden md:flex"
        secondaryActions={
          activeTab === 'tasks' ? (
            <div ref={horizonMenuRef} className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => setHorizonMenuOpen((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={horizonMenuOpen}
                className="h-10 px-3.5 rounded-xl bg-surface border border-line hover:border-accent/40 text-[13px] font-semibold text-ink inline-flex items-center gap-2 shadow-xs transition-colors whitespace-nowrap"
              >
                <span>{HORIZON_OPTIONS.find((o) => o.id === taskHorizon)?.label || 'Today'}</span>
                <span className="num px-1.5 py-[1px] rounded-full bg-subtle text-ink-secondary text-[11px] font-bold">
                  {taskHorizonCounts[taskHorizon] ?? 0}
                </span>
                <ChevronDown className={`w-4 h-4 text-ink-muted transition-transform ${horizonMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {horizonMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Task view horizon"
                  className="absolute right-0 mt-1.5 w-48 rounded-2xl bg-surface border border-line shadow-elevated p-1.5 z-50"
                >
                  {HORIZON_OPTIONS.map((opt) => {
                    const selected = opt.id === taskHorizon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setTaskHorizon(opt.id);
                          setHorizonMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-[13px] font-medium transition-colors ${
                          selected
                            ? 'bg-accent-soft text-accent font-semibold'
                            : 'text-ink hover:bg-subtle'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Check className={`w-3.5 h-3.5 ${selected ? 'opacity-100' : 'opacity-0'}`} strokeWidth={2.5} />
                          <span>{opt.label}</span>
                        </span>
                        <span className="num text-[11px] font-semibold text-ink-muted">
                          {taskHorizonCounts[opt.id] ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null
        }
        primaryAction={
          <Button leftIcon={Plus} onClick={primaryCtaConfig.onClick}>
            {primaryCtaConfig.label}
          </Button>
        }
      />

      <div className="lg:hidden space-y-2.5">
        {/* Compact Focus Progress Strip (shown on Routine & Goals; Tasks has its own sleek header) */}
        {activeTab !== 'tasks' && (
          <div className="rounded-2xl bg-surface border border-line p-3 shadow-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="num text-[14px] font-bold text-ink leading-tight">
                  {routineDoneCount} of {dailyItems.length} done today
                </div>
                <div className="num text-[11.5px] text-ink-muted mt-0.5">
                  {pendingTaskCount} open tasks · {activeGoalCount} active goals
                </div>
              </div>
              <button
                type="button"
                onClick={() => { Haptics.light(); primaryCtaConfig.onClick(); }}
                className="min-h-[38px] px-3.5 rounded-full bg-accent text-white text-[12.5px] font-semibold inline-flex items-center gap-1 shrink-0 shadow-xs active:scale-95 transition-transform"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                <span>Add</span>
              </button>
            </div>
            <div className="w-full h-1.5 bg-subtle rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  dailyItems.length > 0 && routineDoneCount === dailyItems.length ? 'bg-positive' : 'bg-accent'
                }`}
                style={{ width: `${dailyItems.length > 0 ? Math.round((routineDoneCount / dailyItems.length) * 100) : 0}%` }}
              />
            </div>
          </div>
        )}

        {/* Full-width Flutter 3-Segment Pill Toggle */}
        <div
          role="tablist"
          aria-label="Routine and Focus views"
          className="grid grid-cols-3 gap-1 p-1 rounded-full md:rounded-2xl bg-white dark:bg-[#1A2138] md:bg-subtle border border-[#EEF0F6] dark:border-[#28324E] md:border-line shadow-[0_8px_22px_-10px_rgba(26,33,56,0.1)] md:shadow-none"
        >
          {tabs.map((t) => {
            const IconComp = t.icon;
            const isActive = activeTab === t.id;
            const shortLabel = t.id === 'routine' ? 'Routine' : t.id === 'tasks' ? 'Tasks' : 'Goals';
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (!isActive) {
                    Haptics.selection();
                    setActiveTab(t.id);
                  }
                }}
                className={`relative min-h-[42px] md:min-h-[44px] rounded-full md:rounded-xl inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold transition-colors ${
                  isActive ? 'text-white md:text-ink' : 'text-[#6B7280] dark:text-[#9CA3B8] md:text-ink-muted'
                }`}
              >
                {isActive && (
                  <Motion.span
                    layoutId="mobile-focus-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full md:rounded-xl bg-[#5B67F1] md:bg-surface md:border md:border-line shadow-xs"
                  />
                )}
                <IconComp className="relative z-10 w-4 h-4 shrink-0" strokeWidth={2.2} />
                <span className="relative z-10">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'routine' && (
        <DailyRoutineTab
          dailyItems={dailyItems}
          setItems={setRoutineItems}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          todayStr={todayStr}
          onReload={() => setReloadKey((k) => k + 1)}
          formOpenProp={showRoutineForm}
          setFormOpenProp={setShowRoutineForm}
        />
      )}
      {activeTab === 'tasks' && (
        <UnifiedTasksTab
          tasks={tasks}
          setTasks={setTasks}
          businessTasks={businessTasks}
          setRoutineItems={setRoutineItems}
          shortTermGoals={linkableGoals}
          onRefreshUser={refreshUser}
          addSignal={taskAddSignal}
          horizon={taskHorizon}
          setHorizon={setTaskHorizon}
        />
      )}
      {activeTab === 'goals' && (
        <GoalsTab
          goals={goals}
          setGoals={setGoals}
          tasks={tasks}
          setTasks={setTasks}
          onRefreshUser={refreshUser}
          formOpenProp={showGoalForm}
          setFormOpenProp={setShowGoalForm}
        />
      )}
    </PageContainer>
  );
};

export default Routine;
