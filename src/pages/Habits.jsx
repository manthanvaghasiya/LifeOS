import React, { useState, useEffect, useMemo } from 'react';
import API from '../services/api';
import { CalendarDays, Plus, Save, Flame } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { PageContainer, PageHeader, Card, Badge, SectionHeader, Button } from '../components/ui/ds';

import HabitForm from '../components/habits/HabitForm';
import HabitStats from '../components/habits/HabitStats';
import HabitGrid from '../components/habits/HabitGrid';
import HabitMonthlyOverview from '../components/habits/HabitMonthlyOverview';
import HabitAnalysis from '../components/habits/HabitAnalysis';
import HabitsSkeleton from '../components/skeletons/HabitsSkeleton';
import HabitLogModal from '../components/habits/HabitLogModal';
import { addXP } from '../utils/gamification';
import { isHabitCompletedOnDate, getTodayStr, formatLocalDate } from '../utils/habitUtils';

const HEAT_LEVELS = ['bg-subtle', 'bg-accent/20', 'bg-accent/45', 'bg-accent/70', 'bg-accent'];

const Habits = () => {
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();
  const toast = useToast();

  const [newHabit, setNewHabit] = useState('');
  const [newTarget, setNewTarget] = useState(21);
  const [trackingType, setTrackingType] = useState('boolean');
  const [dailyTarget, setDailyTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [editId, setEditId] = useState(null);

  const [activeLog, setActiveLog] = useState(null);
  const [viewDate, setViewDate] = useState(new Date());
  const [leaderboardMonth, setLeaderboardMonth] = useState(() => getTodayStr().slice(0, 7));

  const getCurrentWeekDays = (referenceDate) => {
    const d = new Date(referenceDate);
    const day = d.getDay();
    const diff = day === 0 ? 6 : day - 1;
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff);
    return Array.from({ length: 7 }, (_, i) => {
      const temp = new Date(monday);
      temp.setDate(monday.getDate() + i);
      return formatLocalDate(temp);
    });
  };

  const weekDays = getCurrentWeekDays(viewDate);
  const today = getTodayStr();

  const fetchHabits = async () => {
    try {
      const res = await API.get('/habits');
      setHabits(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHabits();
  }, []);

  useEffect(() => {
    const refresh = () => fetchHabits();
    window.addEventListener('lifeos-data-updated', refresh);
    return () => window.removeEventListener('lifeos-data-updated', refresh);
  }, []);

  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = React.useRef(false);

  const resetForm = () => {
    setEditId(null);
    setNewHabit('');
    setNewTarget(21);
    setTrackingType('boolean');
    setDailyTarget('');
    setUnit('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newHabit.trim() || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmitting(true);
    const payload = {
      title: newHabit.trim(),
      target: Number(newTarget) || 21,
      trackingType,
      dailyTarget: dailyTarget === '' ? null : Number(dailyTarget),
      unit: unit.trim(),
    };
    try {
      if (editId) {
        await API.put(`/habits/${editId}`, payload);
        toast.success('Habit updated.');
      } else {
        await API.post('/habits', payload);
        toast.success('Habit created.');
      }
      await fetchHabits();
      resetForm();
    } catch {
      toast.error('Failed to save habit.');
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleEdit = (habit) => {
    setNewHabit(habit.title);
    setNewTarget(habit.target || 21);
    setTrackingType(habit.trackingType || 'boolean');
    setDailyTarget(habit.dailyTarget !== null && habit.dailyTarget !== undefined ? String(habit.dailyTarget) : '');
    setUnit(habit.unit || '');
    setEditId(habit._id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleHabitDate = async (id, date) => {
    const habit = habits.find((h) => h._id === id);
    if (!habit) return;
    const isCompleting = !habit.completedDates.includes(date);
    setHabits((prev) =>
      prev.map((h) =>
        h._id === id
          ? {
              ...h,
              completedDates: isCompleting
                ? [...h.completedDates, date]
                : h.completedDates.filter((d) => d !== date),
            }
          : h
      )
    );
    try {
      const res = await API.put(`/habits/${id}/toggle`, { date });
      setHabits((prev) => prev.map((h) => (h._id === id ? res.data : h)));
      if (isCompleting) addXP(10);
    } catch {
      fetchHabits();
    }
  };

  const handleSaveHabitLog = async (habitId, date, payload) => {
    const existingHabit = habits.find((h) => h._id === habitId);
    const wasCompleted = existingHabit ? isHabitCompletedOnDate(existingHabit, date) : false;
    try {
      const res = await API.put(`/habits/${habitId}/log`, { date, ...payload });
      const updated = res.data;
      setHabits((prev) => prev.map((h) => (h._id === habitId ? updated : h)));
      if (!wasCompleted && isHabitCompletedOnDate(updated, date)) addXP(10);
      toast.success(payload.clear ? 'Entry cleared.' : 'Progress saved.');
      return updated;
    } catch (err) {
      toast.error('Failed to save habit log.');
      throw err;
    }
  };

  const deleteHabit = async (id) => {
    if (!window.confirm('Delete this habit?')) return;
    try {
      await API.delete(`/habits/${id}`);
      setHabits((prev) => prev.filter((h) => h._id !== id));
      toast.success('Habit deleted.');
    } catch {
      toast.error('Could not delete habit.');
    }
  };

  const handlePrevWeek = () => {
    const d = new Date(viewDate);
    d.setDate(viewDate.getDate() - 7);
    setViewDate(d);
  };
  const handleNextWeek = () => {
    const d = new Date(viewDate);
    d.setDate(viewDate.getDate() + 7);
    setViewDate(d);
  };

  // GitHub/Apple-style 12-week consistency heatmap
  const heatmapWeeks = useMemo(() => {
    const numWeeks = 12;
    const total = Math.max(habits.length, 1);
    const now = new Date();
    const cells = [];
    for (let i = numWeeks * 7 - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = formatLocalDate(d);
      const done = habits.filter((h) => h.completedDates?.includes(key)).length;
      const ratio = habits.length > 0 ? done / total : 0;
      const level = ratio === 0 ? 0 : ratio < 0.34 ? 1 : ratio < 0.67 ? 2 : ratio < 1 ? 3 : 4;
      cells.push({
        key,
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        done,
        level,
      });
    }
    return Array.from({ length: numWeeks }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  }, [habits]);

  const completedToday = habits.filter((h) => h.completedDates.includes(today)).length;
  const bestStreak = habits.reduce((m, h) => Math.max(m, h.streak || 0), 0);
  const completionRate = habits.length === 0 ? 0 : Math.round((completedToday / habits.length) * 100);

  const donutData = [
    { name: 'Done', value: completedToday, color: '#2563EB' },
    { name: 'Left', value: Math.max(0, habits.length - completedToday), color: theme === 'dark' ? '#1B202C' : '#F1F4F8' },
  ];

  const trendData = weekDays.map((date) => ({
    name: new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' }),
    completed: habits.filter((h) => h.completedDates.includes(date)).length,
  }));

  const getDaysInSelectedMonth = () => {
    const [year, month] = leaderboardMonth.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    const days = [];
    while (date.getMonth() === month - 1) {
      days.push(formatLocalDate(date));
      date.setDate(date.getDate() + 1);
    }
    return days;
  };
  const selectedMonthDays = getDaysInSelectedMonth();
  const monthlyStats = selectedMonthDays.map((date) => {
    const completedCount = habits.filter((h) => h.completedDates.includes(date)).length;
    const goalCount = habits.length;
    const percentage = goalCount === 0 ? 0 : Math.round((completedCount / goalCount) * 100);
    return { date, day: date.split('-')[2], completed: completedCount, goal: goalCount, left: goalCount - completedCount, percent: percentage };
  });
  const avgDailyConsistency = monthlyStats.length === 0 ? 0 : Math.round(monthlyStats.reduce((acc, c) => acc + c.percent, 0) / monthlyStats.length);

  const topHabitsMonthly = habits
    .map((h) => ({ ...h, monthlyCount: h.completedDates.filter((d) => d.startsWith(leaderboardMonth)).length }))
    .sort((a, b) => b.monthlyCount - a.monthlyCount)
    .slice(0, 7);

  const currentMonthStr = getTodayStr().slice(0, 7);
  const prevDateObj = new Date();
  prevDateObj.setDate(1);
  prevDateObj.setMonth(prevDateObj.getMonth() - 1);
  const prevMonthStr = formatLocalDate(prevDateObj).slice(0, 7);
  const daysPassed = new Date().getDate();
  const daysPrev = new Date(prevDateObj.getFullYear(), prevDateObj.getMonth() + 1, 0).getDate();
  const auditData = habits
    .map((h) => {
      const prevC = Math.round((h.completedDates.filter((d) => d.startsWith(prevMonthStr)).length / daysPrev) * 100);
      const currC = Math.round((h.completedDates.filter((d) => d.startsWith(currentMonthStr)).length / daysPassed) * 100);
      return { ...h, prevConsistency: prevC, currConsistency: currC, diff: currC - prevC };
    })
    .sort((a, b) => a.currConsistency - b.currConsistency)
    .filter((h) => h.currConsistency < 100)
    .slice(0, 5);

  if (loading) return <HabitsSkeleton />;

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Core · Habits"
        title="Habits"
        subtitle="Targets, limits, streaks, and daily check-ins."
        secondaryActions={
          <div className="flex items-center gap-2">
            {bestStreak > 0 && (
              <Badge tone="warning" className="num px-2.5 py-1 text-[12px]">
                <Flame className="w-3.5 h-3.5" /> {bestStreak}d best
              </Badge>
            )}
            <Badge tone="neutral" className="num px-2.5 py-1 text-[12px] hidden sm:inline-flex">
              <CalendarDays className="w-3.5 h-3.5" />
              {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
            </Badge>
          </div>
        }
      />

      {/* Top Row: 12-week GitHub/Apple Heatmap + Today's Completion Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-8 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <SectionHeader
            title="Consistency Grid"
            subtitle="Last 12 weeks across all habits"
            action={
              <span className="num text-[12px] font-medium text-ink-secondary">
                {completedToday}/{habits.length} done today
              </span>
            }
          />
          <div className="overflow-x-auto no-scrollbar py-1">
            <div className="inline-flex gap-1.5">
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((cell) => (
                    <div
                      key={cell.key}
                      title={`${cell.label}: ${cell.done}/${habits.length}`}
                      className={`w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-[4px] ${HEAT_LEVELS[cell.level]}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-ink-muted pt-2 border-t border-line">
            <span>Less</span>
            <div className="flex items-center gap-1">
              {HEAT_LEVELS.map((cls, i) => (
                <span key={i} className={`w-3 h-3 rounded-[3px] ${cls}`} />
              ))}
            </div>
            <span>More</span>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-5 flex flex-col items-center justify-center">
          <div className="text-[13px] font-semibold text-ink mb-2">Today&apos;s Progress</div>
          <div className="relative w-36 h-36">
            <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <PieChart>
                <Pie data={donutData} innerRadius={50} outerRadius={68} dataKey="value" startAngle={90} endAngle={-270} stroke="none">
                  {donutData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="num text-[26px] font-semibold text-ink leading-none">{completionRate}%</span>
              <span className="text-[10.5px] font-medium text-ink-muted mt-1">Today</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Main Split: Grid & Trend + Calm Create/Edit Habit Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-4">
          <HabitStats trendData={trendData} />
          <HabitGrid
            habits={habits}
            weekDays={weekDays}
            today={today}
            handlePrevWeek={handlePrevWeek}
            handleNextWeek={handleNextWeek}
            toggleHabitDate={toggleHabitDate}
            openLogModal={(habit, date) => setActiveLog({ habit, date })}
            handleEdit={handleEdit}
            deleteHabit={deleteHabit}
          />
        </div>

        <Card className="lg:col-span-4 p-5 lg:sticky lg:top-20 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-ink inline-flex items-center gap-2">
              {editId ? <Save className="w-4 h-4 text-accent" /> : <Plus className="w-4 h-4 text-accent" />}
              {editId ? 'Update Habit' : 'New Habit'}
            </h3>
            {editId && (
              <Button variant="ghost" size="sm" onClick={resetForm}>Cancel</Button>
            )}
          </div>
          <HabitForm
            handleSubmit={handleSubmit}
            newHabit={newHabit}
            setNewHabit={setNewHabit}
            newTarget={newTarget}
            setNewTarget={setNewTarget}
            trackingType={trackingType}
            setTrackingType={setTrackingType}
            dailyTarget={dailyTarget}
            setDailyTarget={setDailyTarget}
            unit={unit}
            setUnit={setUnit}
            editId={editId}
            cancelEdit={resetForm}
            submitting={submitting}
          />
        </Card>
      </div>

      {/* Monthly Performance */}
      <div className="space-y-4 pt-2">
        <h2 className="ds-section-title">Monthly Performance</h2>
        <HabitMonthlyOverview
          leaderboardMonth={leaderboardMonth}
          setLeaderboardMonth={setLeaderboardMonth}
          monthlyStats={monthlyStats}
          activeHabitsCount={habits.length}
          avgDailyConsistency={avgDailyConsistency}
        />
        <HabitAnalysis
          topHabitsMonthly={topHabitsMonthly}
          auditData={auditData}
          daysInLeaderboardMonth={selectedMonthDays.length}
        />
      </div>

      <HabitLogModal
        isOpen={Boolean(activeLog)}
        habit={activeLog?.habit}
        date={activeLog?.date}
        onClose={() => setActiveLog(null)}
        onSave={handleSaveHabitLog}
      />
    </PageContainer>
  );
};

export default Habits;
