import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

import DashboardSkeleton from '../components/skeletons/DashboardSkeleton';
import QuickSpendModal from '../components/dashboard/QuickSpendModal';
import HabitLogModal from '../components/habits/HabitLogModal';
import useDashboardData from '../components/dashboard/bento/useDashboardData';
import BentoHeroRow from '../components/dashboard/bento/BentoHeroRow';
import SmartAlertsCard from '../components/dashboard/bento/SmartAlertsCard';
import PriorityFocusCard from '../components/dashboard/bento/PriorityFocusCard';
import WeeklyRoutineCard from '../components/dashboard/bento/WeeklyRoutineCard';
import TodayProgressCard from '../components/dashboard/bento/TodayProgressCard';
import SpotlightXpCard from '../components/dashboard/bento/SpotlightXpCard';
import BentoRightMetrics from '../components/dashboard/bento/BentoRightMetrics';
import MobileDashboardView from '../components/dashboard/bento/MobileDashboardView';

const Dashboard = () => {
  const { uiStyle } = useTheme() || { uiStyle: 'minimal' };
  const isClassic = uiStyle === 'classic';
  const { user: authUser } = useAuth();
  const toast = useToast();
  const data = useDashboardData();

  const [showForm, setShowForm] = useState(false);
  const [activeHabitLog, setActiveHabitLog] = useState(null);

  const user = authUser || (() => {
    try { return JSON.parse(localStorage.getItem('user')) || { name: 'User' }; } catch { return { name: 'User' }; }
  })();

  const routinePct = data.dailyRoutines.length > 0
    ? Math.round((data.routineDoneCount / data.dailyRoutines.length) * 100)
    : 0;

  const handleOpenWaterOrIgLog = () => {
    const target = data.waterHabit || data.screenTimeHabit || data.habits[0] || null;
    if (!target) {
      toast.info('Add a Water or Screen-Time habit first on the Habits page.');
      return;
    }
    setActiveHabitLog(target);
  };

  if (data.loading) return <DashboardSkeleton />;

  if (data.error) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-red-100 dark:bg-red-900/30 p-4 rounded-full mb-4">
          <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
        </div>
        <h2 className="text-xl font-bold text-[#141522] dark:text-white mb-2">Connection Error</h2>
        <p className="text-slate-500 dark:text-slate-400 mb-6">{data.error}</p>
        <button
          type="button"
          onClick={data.fetchAllData}
          className="px-6 py-3 bg-[#141522] dark:bg-[#6C6CE5] text-white font-semibold rounded-full shadow-lg hover:opacity-90 transition-opacity active:scale-95"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Soft Indigo Bento Dashboard (lg+ when not in Classic mode) */}
      {!isClassic && (
        <div className="hidden lg:block px-6 xl:px-8 py-5 max-w-[1440px] mx-auto space-y-5 animate-fade-in">
          {/* Row 1: Greeting + Quick Add Tile + 3 Shortcut/Stat Tiles */}
          <BentoHeroRow
            user={user}
            financialStats={data.financialStats}
            portfolioStats={data.portfolioStats}
            habitStats={data.habitStats}
            pendingCount={data.pendingTasks.length}
            routinePct={routinePct}
            onQuickAdd={() => setShowForm(true)}
          />

          {/* Row 2: 3 Equal Columns (col-span-4 each) */}
          <div className="grid grid-cols-12 gap-5 items-stretch">
            <SmartAlertsCard alerts={data.smartAlerts} />
            <PriorityFocusCard
              pendingTasks={data.pendingTasks}
              goals={data.pendingShortTermGoals}
              onToggleTask={data.handleToggleTask}
              onQuickAddTask={data.handleQuickAddTask}
            />
            <WeeklyRoutineCard
              routines={data.dailyRoutines}
              todayStr={data.todayStr}
              onToggleRoutine={data.handleToggleRoutine}
            />
          </div>

          {/* Row 3: Mixed Bento Row (6 + 2 + 4) */}
          <div className="grid grid-cols-12 gap-5 items-stretch">
            <TodayProgressCard
              habits={data.habits}
              pendingTasks={data.pendingTasks}
              todayStr={data.todayStr}
              onToggleHabit={data.handleToggleHabit}
              onOpenHabitLog={(habit) => setActiveHabitLog(habit)}
              onToggleTask={data.handleToggleTask}
            />
            <SpotlightXpCard user={user} bestStreak={data.habitStats.bestStreak} />
            <BentoRightMetrics
              habitStats={data.habitStats}
              budgetRing={data.budgetRing}
              nextCheckpoint={data.nextCheckpoint}
              onConfirmCheckpoint={data.handleConfirmCheckpoint}
            />
          </div>
        </div>
      )}

      {/* Mobile (< lg) always intact; also shown on desktop when Classic UI style is active */}
      <div className={isClassic ? 'block' : 'lg:hidden'}>
        <MobileDashboardView
          user={user}
          data={data}
          onQuickSpend={() => setShowForm(true)}
          onOpenHabitLog={(habit) => setActiveHabitLog(habit)}
          onOpenWaterOrIgLog={handleOpenWaterOrIgLog}
        />
      </div>

      {activeHabitLog && (
        <HabitLogModal
          isOpen={Boolean(activeHabitLog)}
          habit={activeHabitLog}
          date={data.todayStr}
          onClose={() => setActiveHabitLog(null)}
          onSave={data.handleLogHabit}
        />
      )}

      {showForm && (
        <QuickSpendModal
          onClose={() => setShowForm(false)}
          onSuccess={(newData) => {
            data.setTransactions((prev) => [newData, ...prev]);
            toast.success('Transaction recorded successfully.');
          }}
        />
      )}
    </>
  );
};

export default Dashboard;
