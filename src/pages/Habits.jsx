import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import API from '../services/api';
import {
  CalendarDays, Plus, Flame, CheckCircle2, Activity, Layers, Grid3x3, BarChart3
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { Haptics } from '../utils/haptics';
import {
  PageContainer, PageHeader, Card, KpiCard, Badge, SectionHeader,
  Button, ResponsiveModal
} from '../components/ui/ds';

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

const VALID_HABIT_VIEWS = ['grid', 'matrix', 'analytics'];

const Habits = () => {
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const desktopView = VALID_HABIT_VIEWS.includes(rawTab) ? rawTab : 'grid';
  const [mobileView, setMobileView] = useState('today');
  const [showHabitModal, setShowHabitModal] = useState(false);

  const [newHabit, setNewHabit] = useState('');
  const [newTarget, setNewTarget] = useState(21);
  const [trackingType, setTrackingType] = useState('boolean');
  const [dailyTarget, setDailyTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [timeOfDay, setTimeOfDay] = useState('anytime');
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
    setTimeOfDay('anytime');
    setShowHabitModal(false);
  };

  const openNewHabitModal = () => {
    setEditId(null);
    setNewHabit('');
    setNewTarget(21);
    setTrackingType('boolean');
    setDailyTarget('');
    setUnit('');
    setTimeOfDay('anytime');
    if (window.innerWidth >= 1024 && desktopView === 'grid') {
      const el = document.getElementById('habit-title-input');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
        return;
      }
    }
    setShowHabitModal(true);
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
      timeOfDay,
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
    setTimeOfDay(habit.timeOfDay || 'anytime');
    setEditId(habit._id);
    if (window.innerWidth >= 1024 && desktopView === 'grid') {
      const el = document.getElementById('habit-title-input');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
        return;
      }
    }
    setShowHabitModal(true);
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
  const totalLogsAllTime = useMemo(
    () => habits.reduce((sum, h) => sum + (h.completedDates?.length || 0), 0),
    [habits]
  );

  const trendData = weekDays.map((date) => ({
    name: new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' }),
    completed: habits.filter((h) => h.completedDates.includes(date)).length,
  }));

  const selectedMonthDays = useMemo(() => {
    const [year, month] = leaderboardMonth.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    const days = [];
    while (date.getMonth() === month - 1) {
      days.push(formatLocalDate(date));
      date.setDate(date.getDate() + 1);
    }
    return days;
  }, [leaderboardMonth]);

  const monthlyStats = useMemo(
    () =>
      selectedMonthDays.map((date) => {
        const completedCount = habits.filter((h) => h.completedDates.includes(date)).length;
        const goalCount = habits.length;
        const percentage = goalCount === 0 ? 0 : Math.round((completedCount / goalCount) * 100);
        return {
          date,
          day: date.split('-')[2],
          completed: completedCount,
          goal: goalCount,
          left: goalCount - completedCount,
          percent: percentage,
        };
      }),
    [selectedMonthDays, habits]
  );

  const elapsedMonthlyConsistency = useMemo(() => {
    const valid = monthlyStats.filter((s) => s.date <= today);
    if (valid.length === 0) return 0;
    return Math.round(valid.reduce((acc, c) => acc + c.percent, 0) / valid.length);
  }, [monthlyStats, today]);

  const topHabitsMonthly = useMemo(
    () =>
      habits
        .map((h) => ({ ...h, monthlyCount: h.completedDates.filter((d) => d.startsWith(leaderboardMonth)).length }))
        .sort((a, b) => b.monthlyCount - a.monthlyCount)
        .slice(0, 7),
    [habits, leaderboardMonth]
  );

  const currentMonthStr = today.slice(0, 7);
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
        subtitle="Targets, daily limits, streaks, and consistency tracking."
        secondaryActions={
          <Badge tone="neutral" className="num px-2.5 py-1 text-[12px] hidden sm:inline-flex">
            <CalendarDays className="w-3.5 h-3.5" />
            {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
          </Badge>
        }
        primaryAction={
          <Button leftIcon={Plus} onClick={openNewHabitModal}>
            New Habit
          </Button>
        }
      />

      {/* Sharp 4-Column KPI Strip (lg+ only) */}
      <div className="hidden lg:grid lg:grid-cols-4 gap-4">
        <KpiCard
          label="Today's Progress"
          value={`${completedToday}/${habits.length}`}
          icon={CheckCircle2}
          iconTone={completionRate === 100 && habits.length > 0 ? 'positive' : 'accent'}
          delta={{
            value: `${completionRate}%`,
            tone: completionRate === 100 && habits.length > 0 ? 'positive' : 'neutral',
          }}
          sublabel={habits.length - completedToday > 0 ? `${habits.length - completedToday} remaining` : 'All done today'}
        />
        <KpiCard
          label="Best Active Streak"
          value={`${bestStreak}d`}
          icon={Flame}
          iconTone={bestStreak > 0 ? 'warning' : 'neutral'}
          sublabel={bestStreak > 0 ? 'Keep momentum going' : 'Complete a day to start'}
        />
        <KpiCard
          label="Monthly Consistency"
          value={`${elapsedMonthlyConsistency}%`}
          icon={Activity}
          iconTone={elapsedMonthlyConsistency >= 80 ? 'positive' : elapsedMonthlyConsistency >= 50 ? 'accent' : 'warning'}
          sublabel="Month-to-date pace"
        />
        <KpiCard
          label="Total Logs"
          value={totalLogsAllTime.toLocaleString('en-IN')}
          icon={Layers}
          iconTone="accent"
          sublabel={`${habits.length} active ${habits.length === 1 ? 'habit' : 'habits'}`}
        />
      </div>

      {/* DESKTOP TABBED WORKSPACE (Grid / Monthly Matrix / Analytics live in top DesktopShell navbar) */}
      <div className="hidden lg:block space-y-5">
        {desktopView === 'grid' && (
          <>
            <div className="grid grid-cols-12 gap-4 items-stretch">
              <Card className="col-span-8 p-5 flex flex-col justify-between gap-4">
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
                            className={`w-[18px] h-[18px] rounded-[4px] transition-transform hover:scale-110 ${HEAT_LEVELS[cell.level]}`}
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

              <div className="col-span-4">
                <HabitStats trendData={trendData} />
              </div>
            </div>

            <div className="flex items-start gap-4">
              {/* Inline New / Edit Habit Form Card */}
              <Card className="w-[310px] xl:w-[330px] shrink-0 p-4 sticky top-20">
                <div className="mb-3">
                  <h3 className="text-[15px] font-bold text-ink leading-tight">
                    {editId ? 'Update Habit' : 'New Habit'}
                  </h3>
                  <p className="text-[11.5px] text-ink-muted mt-0.5">
                    {editId ? 'Edit target, style, or title.' : 'Add a daily check-in, target, or limit.'}
                  </p>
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
                  timeOfDay={timeOfDay}
                  setTimeOfDay={setTimeOfDay}
                  editId={editId}
                  cancelEdit={resetForm}
                  submitting={submitting}
                  compact
                />
              </Card>

              <div className="flex-1 min-w-0">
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
                  onNewHabit={openNewHabitModal}
                />
              </div>
            </div>
          </>
        )}

        {desktopView === 'matrix' && (
          <HabitMonthlyOverview
            leaderboardMonth={leaderboardMonth}
            setLeaderboardMonth={setLeaderboardMonth}
            monthlyStats={monthlyStats}
            habits={habits}
            activeHabitsCount={habits.length}
            toggleHabitDate={toggleHabitDate}
            openLogModal={(habit, date) => setActiveLog({ habit, date })}
          />
        )}

        {desktopView === 'analytics' && (
          <HabitAnalysis
            topHabitsMonthly={topHabitsMonthly}
            auditData={auditData}
            daysInLeaderboardMonth={selectedMonthDays.length}
            monthlyStats={monthlyStats}
            habits={habits}
          />
        )}
      </div>

      {/* MOBILE & TABLET — APPLE FITNESS / STREAKS / HABITKIT EXPERIENCE (< lg) */}
      <div className="lg:hidden space-y-4">
        {/* Compact Today's Ring Banner */}
        <div className="rounded-[26px] bg-surface border border-line shadow-card p-4 flex items-center gap-4">
          <div className="relative w-[76px] h-[76px] shrink-0 flex items-center justify-center">
            <svg width="76" height="76" viewBox="0 0 76 76" className="-rotate-90">
              <circle cx="38" cy="38" r="31" fill="none" stroke="var(--bg-subtle)" strokeWidth="7.5" />
              <circle
                cx="38"
                cy="38"
                r="31"
                fill="none"
                stroke={completionRate === 100 && habits.length > 0 ? 'var(--positive)' : 'var(--accent)'}
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 31}
                strokeDashoffset={2 * Math.PI * 31 * (1 - completionRate / 100)}
                style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </svg>
            <span className="num absolute text-[17px] font-bold text-ink">{completionRate}%</span>
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <div className="num text-[18px] font-bold text-ink leading-tight">
                {completedToday}/{habits.length} Done Today
              </div>
              <div className="text-[12px] text-ink-muted mt-0.5">
                {habits.length - completedToday > 0
                  ? `${habits.length - completedToday} remaining today`
                  : habits.length > 0
                  ? 'All habits complete!'
                  : 'Create your first habit'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="num inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-warning-soft text-warning text-[11px] font-bold">
                <Flame className="w-3 h-3" />
                {bestStreak}d best
              </span>
              <span className="num inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent-soft text-accent text-[11px] font-bold">
                <Activity className="w-3 h-3" />
                {elapsedMonthlyConsistency}% mo
              </span>
            </div>
          </div>
        </div>

        {/* Crisp Flutter 3-Segment Switcher: Today | Monthly | Stats */}
        <div
          role="tablist"
          aria-label="Habits mobile views"
          className="grid grid-cols-3 gap-1 p-1 rounded-full md:rounded-2xl bg-white dark:bg-[#1A2138] md:bg-subtle border border-[#EEF0F6] dark:border-[#28324E] md:border-line shadow-[0_8px_22px_-10px_rgba(26,33,56,0.1)] md:shadow-none"
        >
          {[
            { id: 'today', label: 'Today', icon: CheckCircle2 },
            { id: 'monthly', label: 'Monthly', icon: Grid3x3 },
            { id: 'stats', label: 'Stats', icon: BarChart3 },
          ].map((t) => {
            const IconComp = t.icon;
            const active = mobileView === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (!active) {
                    Haptics.selection();
                    setMobileView(t.id);
                  }
                }}
                className={`relative min-h-[42px] md:min-h-[44px] rounded-full md:rounded-xl inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold transition-colors ${
                  active ? 'text-white md:text-ink' : 'text-[#6B7280] dark:text-[#9CA3B8] md:text-ink-muted'
                }`}
              >
                {active && (
                  <Motion.span
                    layoutId="mobile-habits-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full md:rounded-xl bg-[#5B67F1] md:bg-surface md:border md:border-line shadow-xs"
                  />
                )}
                <IconComp className="relative z-10 w-4 h-4 shrink-0" strokeWidth={2.2} />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        {mobileView === 'today' && (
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
            onNewHabit={openNewHabitModal}
          />
        )}

        {mobileView === 'monthly' && (
          <HabitMonthlyOverview
            leaderboardMonth={leaderboardMonth}
            setLeaderboardMonth={setLeaderboardMonth}
            monthlyStats={monthlyStats}
            habits={habits}
            activeHabitsCount={habits.length}
            toggleHabitDate={toggleHabitDate}
            openLogModal={(habit, date) => setActiveLog({ habit, date })}
          />
        )}

        {mobileView === 'stats' && (
          <div className="space-y-4">
            <HabitStats trendData={trendData} />
            <HabitAnalysis
              topHabitsMonthly={topHabitsMonthly}
              auditData={auditData}
              daysInLeaderboardMonth={selectedMonthDays.length}
              monthlyStats={monthlyStats}
              habits={habits}
            />
          </div>
        )}
      </div>

      {/* Create / Edit Habit Dialog */}
      <ResponsiveModal
        isOpen={showHabitModal}
        onClose={resetForm}
        title={editId ? 'Update Habit' : 'New Habit'}
        subtitle="Choose a tracking style, daily target or limit, and monthly goal."
        size="md"
      >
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
          timeOfDay={timeOfDay}
          setTimeOfDay={setTimeOfDay}
          editId={editId}
          cancelEdit={resetForm}
          submitting={submitting}
        />
      </ResponsiveModal>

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
