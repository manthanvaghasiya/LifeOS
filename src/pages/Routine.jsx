import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList, CheckSquare, Target, Loader2, Plus } from 'lucide-react';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageContainer, PageHeader, SegmentedTabs, Badge, Button } from '../components/ui/ds';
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

      <div className="lg:hidden">
        <SegmentedTabs
          tabs={tabs}
          activeTab={activeTab}
          onChange={setActiveTab}
          layoutId="routine-focus-tabs"
          ariaLabel="Routine and Focus views"
        />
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
