import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList, CheckSquare, Target, Sparkles, Loader2 } from 'lucide-react';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { getLocalDateStr } from '../components/routines/routineConstants';
import DailyRoutineTab from '../components/focus/DailyRoutineTab';
import UnifiedTasksTab from '../components/focus/UnifiedTasksTab';
import GoalsTab from '../components/focus/GoalsTab';

const FOCUS_TABS = [
  { id: 'routine', label: 'Daily Routine', icon: ClipboardList },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'goals', label: 'Goals', icon: Target },
];

const Routine = () => {
  const toast = useToast();
  const { uiStyle } = useTheme() || { uiStyle: 'minimal' };
  const isClassic = uiStyle === 'classic';
  const { refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayStr = getLocalDateStr();

  const rawTab = searchParams.get('tab');
  const activeTab = FOCUS_TABS.some((t) => t.id === rawTab) ? rawTab : 'routine';
  const setActiveTab = (id) => setSearchParams(id === 'routine' ? {} : { tab: id }, { replace: true });

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [routineItems, setRoutineItems] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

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

  const dailyItems = useMemo(() => routineItems.filter((i) => (i.kind || 'daily') === 'daily'), [routineItems]);
  const businessTasks = useMemo(() => routineItems.filter((i) => i.kind === 'general'), [routineItems]);
  const shortTermGoals = useMemo(
    () => goals.filter((g) => !g.isCompleted && g.type === 'Short Term'),
    [goals]
  );

  const pendingTaskCount = tasks.filter((t) => !t.isCompleted).length + businessTasks.filter((t) => !t.isCompleted).length;
  const activeGoalCount = goals.filter((g) => !g.isCompleted).length;
  const routineDoneCount = dailyItems.filter((i) => i.completedDates?.includes(selectedDate)).length;

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas px-4 sm:px-6 lg:px-8 py-6 pb-28">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-accent mb-1">
              <Sparkles size={14} />
              <span className="font-medium uppercase tracking-wider text-[11px]">Focus Hub</span>
            </div>
            <h1 className="ds-page-title">
              Routine, Tasks &amp; Goals
            </h1>
            <p className="text-[13.5px] text-muted mt-1">
              One place for daily business execution, action tasks, and long-term goals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium tabular">
            <span className="px-2.5 py-1 rounded-md bg-success-soft text-success">
              {routineDoneCount}/{dailyItems.length} Routine
            </span>
            <span className="px-2.5 py-1 rounded-md bg-accent-soft text-accent">
              {pendingTaskCount} Pending Tasks
            </span>
            <span className="px-2.5 py-1 rounded-md bg-warning-soft text-warning">
              {activeGoalCount} Active Goals
            </span>
          </div>
        </div>

        <div className={`${isClassic ? 'flex' : 'flex lg:hidden'} items-center gap-1 bg-surface border border-line p-1 rounded-[12px] overflow-x-auto no-scrollbar shadow-xs`}>
          {FOCUS_TABS.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-[13px] font-medium whitespace-nowrap transition-colors ${
                activeTab === id
                  ? 'bg-accent text-white'
                  : 'text-muted hover:text-ink hover:bg-subtle'
              }`}
            >
              {React.createElement(icon, { size: 15 })}
              <span>{label}</span>
            </button>
          ))}
        </div>

        {activeTab === 'routine' && (
          <DailyRoutineTab
            dailyItems={dailyItems}
            setItems={setRoutineItems}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            todayStr={todayStr}
            onReload={() => setReloadKey((k) => k + 1)}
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
          />
        )}
        {activeTab === 'goals' && (
          <GoalsTab goals={goals} setGoals={setGoals} tasks={tasks} />
        )}
      </div>
    </div>
  );
};

export default Routine;
