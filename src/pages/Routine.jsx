import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList, CheckSquare, Target, Sparkles, Loader2 } from 'lucide-react';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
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
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950/20 px-4 sm:px-6 py-6 pb-28">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 mb-1">
              <Sparkles size={16} />
              <span className="font-bold uppercase tracking-wider text-xs">Focus Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Routine, Tasks &amp; Goals
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              One place for daily business execution, action tasks, and long-term goals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60">
              {routineDoneCount}/{dailyItems.length} Routine
            </span>
            <span className="px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60">
              {pendingTaskCount} Pending Tasks
            </span>
            <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60">
              {activeGoalCount} Active Goals
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl overflow-x-auto no-scrollbar shadow-sm">
          {FOCUS_TABS.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                activeTab === id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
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
