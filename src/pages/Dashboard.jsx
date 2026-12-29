import React, { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, EmptyState } from '../components/ui/ds';
import DashboardSkeleton from '../components/skeletons/DashboardSkeleton';
import HabitLogModal from '../components/habits/HabitLogModal';
import useDashboardData from '../components/dashboard/bento/useDashboardData';
import MobileDashboard from '../components/dashboard/bento/MobileDashboard';
import BentoHeroRow from '../components/dashboard/bento/BentoHeroRow';
import SmartAlertsCard from '../components/dashboard/bento/SmartAlertsCard';
import PriorityFocusCard from '../components/dashboard/bento/PriorityFocusCard';
import WeeklyRoutineCard from '../components/dashboard/bento/WeeklyRoutineCard';
import TodayProgressCard from '../components/dashboard/bento/TodayProgressCard';
import SpotlightXpCard from '../components/dashboard/bento/SpotlightXpCard';
import BentoRightMetrics from '../components/dashboard/bento/BentoRightMetrics';

const Dashboard = () => {
  const { user: authUser } = useAuth();
  const data = useDashboardData();
  const { fetchAllData } = data;
  const [activeHabitLog, setActiveHabitLog] = useState(null);

  useEffect(() => {
    const refresh = () => fetchAllData();
    window.addEventListener('lifeos-data-updated', refresh);
    return () => window.removeEventListener('lifeos-data-updated', refresh);
  }, [fetchAllData]);

  const user = authUser || (() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || { name: 'there' };
    } catch {
      return { name: 'there' };
    }
  })();

  const routinePct = data.dailyRoutines.length > 0
    ? Math.round((data.routineDoneCount / data.dailyRoutines.length) * 100)
    : 0;

  const openQuickAdd = (tab = 'expense') => {
    window.dispatchEvent(new CustomEvent('lifeos-open-quick-add', { detail: { tab } }));
  };

  if (data.loading) return <DashboardSkeleton />;

  if (data.error) {
    return (
      <div className="max-w-xl mx-auto px-4 min-h-[70vh] flex items-center justify-center">
        <EmptyState
          icon={AlertTriangle}
          title="Connection Error"
          description={data.error}
          action={<Button onClick={fetchAllData}>Retry Connection</Button>}
        />
      </div>
    );
  }

  return (
    <>
      {/* Dedicated native-feeling thumb-first home screen (< lg / Capacitor Android) */}
      <MobileDashboard
        user={user}
        data={data}
        routinePct={routinePct}
        onOpenQuickAdd={openQuickAdd}
        onOpenHabitLog={(habit) => setActiveHabitLog(habit)}
      />

      {/* Full 3-Row Soft Blue Bento Workspace (lg+ / Laptop & Desktop) */}
      <div className="hidden lg:block max-w-[1440px] mx-auto px-6 lg:px-8 pt-5 pb-8 space-y-5 animate-fade-in">
        {/* Row 1: Greeting + Quick Add Tile + 3 Stat Cards */}
        <BentoHeroRow
          user={user}
          financialStats={data.financialStats}
          portfolioStats={data.portfolioStats}
          habitStats={data.habitStats}
          pendingCount={data.pendingTasks.length}
          routinePct={routinePct}
          onQuickAdd={() => openQuickAdd('expense')}
        />

        {/* Row 2: Smart Alerts + Priority Focus + Weekly Routine */}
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

        {/* Row 3: Today's Progress + Blue XP Spotlight + Right Metric Rings & Checkpoint */}
        <div className="grid grid-cols-12 gap-5 items-stretch">
          <TodayProgressCard
            habits={data.habits}
            pendingTasks={data.pendingTasks}
            todayStr={data.todayStr}
            onToggleHabit={data.handleToggleHabit}
            onOpenHabitLog={(habit) => setActiveHabitLog(habit)}
            onToggleTask={data.handleToggleTask}
          />
          <SpotlightXpCard
            user={user}
            bestStreak={data.habitStats.bestStreak}
          />
          <BentoRightMetrics
            habitStats={data.habitStats}
            budgetRing={data.budgetRing}
            nextCheckpoint={data.nextCheckpoint}
            onConfirmCheckpoint={data.handleConfirmCheckpoint}
          />
        </div>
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
    </>
  );
};

export default Dashboard;
