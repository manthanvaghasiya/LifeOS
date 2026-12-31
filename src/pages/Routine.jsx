import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { ClipboardList, CheckSquare, Target, Loader2, Plus } from 'lucide-react';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Haptics } from '../utils/haptics';
import { PageContainer, PageHeader, Badge, Button } from '../components/ui/ds';
import { getLocalDateStr } from '../components/routines/routineConstants';
import DailyRoutineTab from '../components/focus/DailyRoutineTab';
import UnifiedTasksTab from '../components/focus/UnifiedTasksTab';
import GoalsTab from '../components/focus/GoalsTab';

const VALID_TABS = ['routine', 'tasks', 'goals'];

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
  const shortTermGoals = useMemo(
    () => goals.filter((g) => !g.isCompleted && g.type === 'Short Term'),
    [goals]
  );

  const pendingTaskCount =
    tasks.filter((t) => !t.isCompleted).length + businessTasks.filter((t) => !t.isCompleted).length;
  const activeGoalCount = goals.filter((g) => !g.isCompleted).length;
  const routineDoneCount = dailyItems.filter((i) => i.completedDates?.includes(selectedDate)).length;
  const isToday = selectedDate === todayStr;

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
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Core · Focus"
        title="Routine & Focus"
        subtitle={liveSubtitle}
        secondaryActions={
          <div className="hidden sm:flex items-center gap-1.5 flex-wrap">
            <Badge tone={routineDoneCount === dailyItems.length && dailyItems.length > 0 ? 'success' : 'accent'} className="num">
              {routineDoneCount}/{dailyItems.length} Done
            </Badge>
            <Badge tone="neutral" className="num">
              {pendingTaskCount} Open
            </Badge>
          </div>
        }
        primaryAction={
          <Button leftIcon={Plus} onClick={primaryCtaConfig.onClick}>
            {primaryCtaConfig.label}
          </Button>
        }
      />

      <div className="lg:hidden space-y-3">
        {/* Compact Focus Progress Strip */}
        <div className="rounded-2xl bg-surface border border-line p-3.5 shadow-xs space-y-2.5">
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
              className="min-h-[40px] px-3.5 rounded-full bg-accent text-white text-[12.5px] font-semibold inline-flex items-center gap-1 shrink-0 shadow-xs active:scale-95 transition-transform"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>Add</span>
            </button>
          </div>
          <div className="w-full h-2 bg-subtle rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                dailyItems.length > 0 && routineDoneCount === dailyItems.length ? 'bg-positive' : 'bg-accent'
              }`}
              style={{ width: `${dailyItems.length > 0 ? Math.round((routineDoneCount / dailyItems.length) * 100) : 0}%` }}
            />
          </div>
        </div>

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
          shortTermGoals={shortTermGoals}
          onRefreshUser={refreshUser}
          addSignal={taskAddSignal}
        />
      )}
      {activeTab === 'goals' && (
        <GoalsTab
          goals={goals}
          setGoals={setGoals}
          tasks={tasks}
          formOpenProp={showGoalForm}
          setFormOpenProp={setShowGoalForm}
        />
      )}
    </PageContainer>
  );
};

export default Routine;
