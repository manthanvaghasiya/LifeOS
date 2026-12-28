import React, { useState } from 'react';
import AmbientBackground from '../../ui/AmbientBackground';
import PullToRefresh from '../../ui/PullToRefresh';
import DashboardHeader from '../DashboardHeader';
import DashboardStats from '../DashboardStats';
import OverviewSummaryWidgets from '../OverviewSummaryWidgets';
import CommandCenterBar from '../CommandCenterBar';
import SmartInsight from '../SmartInsight';
import HabitSection from '../HabitSection';
import TaskSection from '../TaskSection';
import SpendingSection from '../SpendingSection';
import DashboardCustomizer from '../DashboardCustomizer';
import QuickAddFabMenu from '../QuickAddFabMenu';

const LAYOUT_STORAGE_KEY = 'lifeos_dashboard_layout_v1';
const DEFAULT_LAYOUT = [
  { id: 'stats', visible: true },
  { id: 'summaries', visible: true },
  { id: 'commandCenter', visible: true },
  { id: 'insights', visible: true },
  { id: 'productivity', visible: true },
];

const loadSavedLayout = () => {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_LAYOUT;
    const ids = new Set(parsed.map((i) => i.id));
    return [
      ...parsed.filter((i) => DEFAULT_LAYOUT.some((d) => d.id === i.id)),
      ...DEFAULT_LAYOUT.filter((d) => !ids.has(d.id)),
    ];
  } catch {
    return DEFAULT_LAYOUT;
  }
};

const MobileDashboardView = ({
  user,
  data,
  onQuickSpend,
  onOpenHabitLog,
  onOpenWaterOrIgLog,
}) => {
  const [dashboardLayout, setDashboardLayout] = useState(loadSavedLayout);
  const [showCustomizer, setShowCustomizer] = useState(false);

  const handleLayoutChange = (next) => {
    setDashboardLayout(next);
    try { localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  const {
    todayStr,
    fetchAllData,
    transactions,
    habits,
    goals,
    tasks,
    routines,
    setRoutines,
    leads,
    setLeads,
    khataParties,
    assets,
    sips,
    financialStats,
    insightFeed,
    weeklySnapshot,
    pendingTasks,
    pendingShortTermGoals,
    waterHabit,
    screenTimeHabit,
    handleToggleHabit,
    handleLogHabit,
    handleToggleTask,
    handleToggleGoal,
  } = data;

  return (
    <div className="relative min-h-screen">
      <AmbientBackground />

      <PullToRefresh onRefresh={fetchAllData}>
        <div className="relative z-10 px-4 sm:px-6 lg:px-8 py-6 max-w-[1380px] mx-auto space-y-6 animate-fade-in">
          <DashboardHeader
            user={user}
            onQuickSpend={onQuickSpend}
            onCustomize={() => setShowCustomizer(true)}
          />

          {dashboardLayout.filter((s) => s.visible).map((section) => {
            if (section.id === 'stats') {
              return (
                <DashboardStats
                  key="stats"
                  totalNetWorth={financialStats.totalNetWorth}
                  bankBalance={financialStats.bankBalance}
                  cashBalance={financialStats.cashBalance}
                  monthlyIncome={financialStats.monthlyIncome}
                  monthlyExpenses={financialStats.monthlyExpenses}
                  monthlyInvested={financialStats.monthlyInvested}
                />
              );
            }
            if (section.id === 'summaries') {
              return (
                <OverviewSummaryWidgets
                  key="summaries"
                  khataParties={khataParties}
                  assets={assets}
                  sips={sips}
                  goals={goals}
                />
              );
            }
            if (section.id === 'commandCenter') {
              return (
                <CommandCenterBar
                  key="commandCenter"
                  routines={routines}
                  leads={leads}
                  tasks={tasks}
                  waterHabit={waterHabit}
                  screenTimeHabit={screenTimeHabit}
                  todayStr={todayStr}
                  onOpenHabitLog={onOpenHabitLog}
                />
              );
            }
            if (section.id === 'insights') {
              return (
                <SmartInsight
                  key="insights"
                  insights={insightFeed}
                  weeklySnapshot={weeklySnapshot}
                />
              );
            }
            if (section.id === 'productivity') {
              return (
                <div key="productivity" className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch relative">
                  <div className="relative min-h-[500px] lg:min-h-0">
                    <div className="lg:absolute lg:inset-0 h-full">
                      <HabitSection
                        habits={habits}
                        onToggle={handleToggleHabit}
                        onLogHabit={handleLogHabit}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-6">
                    <div className="shrink-0">
                      <TaskSection
                        tasks={pendingTasks}
                        goals={pendingShortTermGoals}
                        onToggleTask={handleToggleTask}
                        onToggleGoal={handleToggleGoal}
                      />
                    </div>
                    <div className="h-full">
                      <SpendingSection transactions={transactions} />
                    </div>
                  </div>
                </div>
              );
            }
            return null;
          })}
        </div>
      </PullToRefresh>

      <DashboardCustomizer
        isOpen={showCustomizer}
        onClose={() => setShowCustomizer(false)}
        layout={dashboardLayout}
        onChangeLayout={handleLayoutChange}
        onReset={() => handleLayoutChange(DEFAULT_LAYOUT)}
      />

      <QuickAddFabMenu
        onQuickExpense={onQuickSpend}
        onLogWaterOrIg={onOpenWaterOrIgLog}
        onLeadCreated={(lead) => setLeads((prev) => [lead, ...prev])}
        onTaskCreated={(task) => setRoutines((prev) => [...prev, task])}
      />
    </div>
  );
};

export default MobileDashboardView;
