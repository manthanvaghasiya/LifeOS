import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import ModalBottomSheet from '../../../ui/ModalBottomSheet';
import CrmTechPulseCard from '../CrmTechPulseCard';
import MobileHeader from './MobileHeader';
import DailyProgressCard from './DailyProgressCard';
import MobileKpiGrid from './MobileKpiGrid';
import MobileQuickActions from './MobileQuickActions';
import MobileTasksPreview from './MobileTasksPreview';

const FlutterMobileDashboard = ({ user, data, onOpenQuickAdd }) => {
  const [alertsOpen, setAlertsOpen] = useState(false);

  const {
    financialStats,
    habitStats,
    tasks = [],
    pendingTasks = [],
    dailyRoutines = [],
    routineDoneCount = 0,
    smartAlerts = [],
    todayStr,
    handleToggleTask,
  } = data;

  // Overall today's completion across habits + daily routines + completed-today tasks
  const progress = useMemo(() => {
    const doneTasksToday = tasks.filter(
      (t) => t.isCompleted && String(t.updatedAt || t.dueDate || '').startsWith(todayStr)
    ).length;
    const total = (habitStats.total || 0) + (dailyRoutines.length || 0) + pendingTasks.length + doneTasksToday;
    const done = (habitStats.doneToday || 0) + (routineDoneCount || 0) + doneTasksToday;
    return { done, total };
  }, [tasks, todayStr, habitStats, dailyRoutines, routineDoneCount, pendingTasks]);

  const overdueCount = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return pendingTasks.filter((t) => {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate);
      return !Number.isNaN(d.getTime()) && d < startOfToday;
    }).length;
  }, [pendingTasks]);

  const netSavings = (financialStats.monthlyIncome || 0) - (financialStats.monthlyExpenses || 0);

  return (
    <div className="md:hidden min-h-[100dvh] bg-[#F5F6FA] dark:bg-[#0F1423] px-4 pt-safe pb-28 space-y-5 animate-fade-in">
      <MobileHeader
        user={user}
        unreadCount={smartAlerts.length}
        onOpenAlerts={() => setAlertsOpen(true)}
      />

      <DailyProgressCard done={progress.done} total={progress.total} />

      <MobileKpiGrid
        totalTasks={pendingTasks.length}
        habitsDone={habitStats.doneToday || 0}
        habitsTotal={habitStats.total || 0}
        bestStreak={habitStats.bestStreak || 0}
        netSavings={netSavings}
        overdueCount={overdueCount}
      />

      <MobileQuickActions onOpenQuickAdd={onOpenQuickAdd} />

      <MobileTasksPreview tasks={pendingTasks} onToggleTask={handleToggleTask} />

      {/* Live Webiox Tech CRM Pulse (read-only) */}
      <CrmTechPulseCard />

      {/* Smart Alerts Bottom Sheet */}
      <ModalBottomSheet
        isOpen={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        title="Smart Alerts"
        subtitle={smartAlerts.length > 0 ? `${smartAlerts.length} item(s) need attention` : 'All quiet right now'}
      >
        {smartAlerts.length === 0 ? (
          <p className="text-[13px] text-[#8E95A9] text-center py-6">
            No urgent alerts, due SIPs, or pending follow-ups.
          </p>
        ) : (
          <div className="space-y-2.5">
            {smartAlerts.map((alert) => (
              <Link
                key={alert.id}
                to={alert.linkTo || '/review'}
                onClick={() => setAlertsOpen(false)}
                className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-[#F5F6FA] dark:bg-[#0F1423] border border-[#EEF0F6] dark:border-[#28324E] tap-scale"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${alert.urgent ? 'bg-rose-500' : 'bg-[#5B67F1]'}`} />
                    <span className="text-[13px] font-bold text-[#1A2138] dark:text-white truncate">
                      {alert.title}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#6B7280] dark:text-[#9CA3B8] mt-1 leading-snug">
                    {alert.subtitle}
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#8E95A9] shrink-0 mt-0.5" />
              </Link>
            ))}
          </div>
        )}
      </ModalBottomSheet>
    </div>
  );
};

export default FlutterMobileDashboard;
