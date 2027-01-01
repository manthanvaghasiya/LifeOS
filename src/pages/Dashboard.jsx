import React, { useState, useEffect, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, EmptyState } from '../components/ui/ds';
import DashboardSkeleton from '../components/skeletons/DashboardSkeleton';
import HabitLogModal from '../components/habits/HabitLogModal';
import useDashboardData from '../components/dashboard/bento/useDashboardData';
import MobileDashboard from '../components/dashboard/bento/MobileDashboard';
import FlutterMobileDashboard from '../components/dashboard/bento/mobile/FlutterMobileDashboard';
import BentoHeroRow from '../components/dashboard/bento/BentoHeroRow';
import DailySpeedDock from '../components/dashboard/DailySpeedDock';
import AiDailyBriefCard from '../components/dashboard/AiDailyBriefCard';
import DailyCheckinModal from '../components/dashboard/DailyCheckinModal';
import SmartAlertsCard from '../components/dashboard/bento/SmartAlertsCard';
import PriorityFocusCard from '../components/dashboard/bento/PriorityFocusCard';
import WeeklyRoutineCard from '../components/dashboard/bento/WeeklyRoutineCard';
import TodayProgressCard from '../components/dashboard/bento/TodayProgressCard';
import SpotlightXpCard from '../components/dashboard/bento/SpotlightXpCard';
import BentoRightMetrics from '../components/dashboard/bento/BentoRightMetrics';
import CrmTechPulseCard from '../components/dashboard/bento/CrmTechPulseCard';

// Lazy-load desktop pulse charts so mobile/Capacitor cold start never parses Recharts on launch
const FinancialAnalytics = lazy(() => import('../components/dashboard/FinancialAnalytics'));
const ExpenseBreakdown = lazy(() => import('../components/dashboard/ExpenseBreakdown'));

const ChartRowFallback = () => (
  <div className="grid grid-cols-12 gap-5">
    <div className="col-span-7 bento-card p-6 h-[388px] animate-pulse bg-subtle/60" />
    <div className="col-span-5 bento-card p-6 h-[388px] animate-pulse bg-subtle/60" />
  </div>
);

const Dashboard = () => {
  const { user: authUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const data = useDashboardData();
  const { fetchAllData } = data;
  const [activeHabitLog, setActiveHabitLog] = useState(null);
  const [checkinState, setCheckinState] = useState({ open: false, mode: null });

  // Handle Android home-screen launcher shortcuts (?action=ai|expense|water250|checkin)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const action = params.get('action');
    if (!action) return;
    if (action === 'ai') {
      window.dispatchEvent(new CustomEvent('lifeos-open-quick-add', { detail: { tab: 'ai' } }));
    } else if (action === 'expense') {
      window.dispatchEvent(new CustomEvent('lifeos-open-quick-add', { detail: { tab: 'expense' } }));
    } else if (action === 'water250') {
      window.dispatchEvent(new CustomEvent('lifeos-water-quick-log', { detail: { amountMl: 250 } }));
    } else if (action === 'checkin') {
      const mode = new Date().getHours() >= 17 ? 'night' : 'morning';
      setTimeout(() => setCheckinState({ open: true, mode }), 0);
    }
    params.delete('action');
    const nextSearch = params.toString();
    navigate({ pathname: location.pathname, search: nextSearch ? `?${nextSearch}` : '' }, { replace: true });
  }, [location.pathname, location.search, navigate]);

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
      {/* Flagship Flutter Mobile Dashboard (< 768px / md:hidden) */}
      <FlutterMobileDashboard
        user={user}
        data={data}
        onOpenQuickAdd={openQuickAdd}
        onOpenCheckin={(mode) => setCheckinState({ open: true, mode })}
      />

      {/* Existing Tablet Dashboard (768px–1023px — untouched) */}
      <div className="hidden md:block lg:hidden">
        <MobileDashboard
          user={user}
          data={data}
          routinePct={routinePct}
          onOpenQuickAdd={openQuickAdd}
          onOpenHabitLog={(habit) => setActiveHabitLog(habit)}
        />
      </div>

      {/* Executive 4-Row Soft Blue Bento Command Center (lg+ / Laptop & Desktop) */}
      <div className="hidden lg:block max-w-[1440px] mx-auto px-6 lg:px-8 pt-6 pb-10 space-y-5 animate-fade-in">
        {/* Row 1: Executive Greeting + Quick Add Tile + 3 Equal-Height KPI Cards */}
        <BentoHeroRow
          user={user}
          financialStats={data.financialStats}
          portfolioStats={data.portfolioStats}
          habitStats={data.habitStats}
          pendingCount={data.pendingTasks.length}
          routinePct={routinePct}
          isSyncing={data.isSyncing}
          onQuickAdd={() => openQuickAdd('expense')}
        />

        {/* Phase 1 Daily Speed Dock: Morning/Night Check-In + AI Multi-Add + Auto-Learned 1-Tap Chips */}
        <DailySpeedDock
          quickChips={data.quickChips}
          uncheckedCount={Math.max(0, (data.habitStats.total || 0) - (data.habitStats.doneToday || 0))}
          onOpenCheckin={(mode) => setCheckinState({ open: true, mode })}
          onOpenAiCapture={() => openQuickAdd('ai')}
          onTransactionCreated={(tx) => {
            if (tx && data.setTransactions) data.setTransactions((prev) => [tx, ...prev]);
          }}
        />

        {/* Cached Daily Morning / Evening AI Brief + Ask LifeOS */}
        <AiDailyBriefCard />

        {/* Row 2: Smart Alerts + Priority Focus + Weekly Routine (equal height) */}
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

        {/* Row 3: Today's Progress + Blue XP Ring Spotlight + Right Metric Rings & Checkpoint */}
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

        {/* Live Webiox Tech CRM Bridge (read-only follow-ups, calls & pipeline) */}
        <CrmTechPulseCard />

        {/* Row 4: Financial Pulse (Unified ChartKit Area + Donut Drilldown) */}
        <Suspense fallback={<ChartRowFallback />}>
          <div className="grid grid-cols-12 gap-5 items-stretch">
            <div className="col-span-7 min-w-0">
              <FinancialAnalytics transactions={data.transactions} />
            </div>
            <div className="col-span-5 min-w-0">
              <ExpenseBreakdown transactions={data.transactions} />
            </div>
          </div>
        </Suspense>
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

      <DailyCheckinModal
        isOpen={checkinState.open}
        initialMode={checkinState.mode}
        onClose={() => setCheckinState((prev) => ({ ...prev, open: false }))}
        data={data}
      />
    </>
  );
};

export default Dashboard;
