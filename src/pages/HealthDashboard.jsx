import React, { useState, useMemo } from 'react';
import {
  Droplets, Moon, Footprints, Dumbbell, Scale, SlidersHorizontal,
  ChevronLeft, ChevronRight, Plus, Minus, CalendarDays,
} from 'lucide-react';
import useHealthData from '../hooks/useHealthData';
import { useToast } from '../context/ToastContext';
import HealthSkeleton from '../components/health/HealthSkeleton';
import HealthWorkoutsCard from '../components/health/HealthWorkoutsCard';
import HealthTrendsCard from '../components/health/HealthTrendsCard';
import HealthRecoveryCard from '../components/health/HealthRecoveryCard';
import HealthGoalsModal from '../components/health/HealthGoalsModal';
import HealthAutomationCard from '../components/health/HealthAutomationCard';
import MobileHealthView from '../components/health/MobileHealthView';
import {
  computeDailyHealthScore,
  stepsToKm,
  formatLiters,
  getIstTodayKey,
  MOOD_OPTIONS,
} from '../components/health/healthUtils';
import { Haptics } from '../utils/haptics';
import {
  PageContainer, PageHeader, Card, Button, Badge, ProgressBar, SectionHeader,
} from '../components/ui/ds';

const shiftDateKey = (key, deltaDays) => {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
};

const formatDateLabel = (key, todayKey) => {
  if (key === todayKey) return 'Today';
  if (key === shiftDateKey(todayKey, -1)) return 'Yesterday';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

const ReadinessRing = ({ score = 0, tone = 'accent' }) => {
  const size = 98;
  const stroke = 8.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const offset = c - (clamped / 100) * c;
  const color = tone === 'positive' ? 'var(--positive)' : tone === 'warning' ? 'var(--warning)' : 'var(--accent)';

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-subtle)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 550ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="num text-[24px] font-bold tracking-[-0.03em] text-ink leading-none">
          {clamped}
        </span>
        <span className="text-[9.5px] font-semibold uppercase tracking-wider text-ink-muted mt-0.5">
          Score
        </span>
      </div>
    </div>
  );
};

const HealthDashboard = () => {
  const toast = useToast();
  const {
    selectedDate,
    setSelectedDate,
    historyDays,
    setHistoryDays,
    todayData,
    historyData,
    updateHealthData,
    refresh,
    loading,
  } = useHealthData();

  const [modalMode, setModalMode] = useState(null); // null | 'goals' | 'sleep' | 'weight'
  const todayKey = useMemo(() => getIstTodayKey(), []);
  const isToday = selectedDate === todayKey;

  const saveWithToast = async (patch, msg) => {
    try {
      await updateHealthData(patch, {
        onSyncedHabits: (synced) => {
          toast.success(`Habit auto-synced: ${synced.join(', ')} ✓`);
        },
      });
      if (msg) toast.success(msg);
    } catch {
      toast.error('Failed to save health data.');
    }
  };

  const recentRows = useMemo(() => [...historyData].reverse().slice(0, 14), [historyData]);

  if (loading || !todayData) return <HealthSkeleton />;

  const waterMl = Number(todayData.waterMl) || 0;
  const waterGoalMl = Number(todayData.waterGoalMl) || 3000;
  const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, waterGoalMl)) * 100));

  const sleepHours = Number(todayData.sleepHours) || 0;
  const sleepGoalHours = Number(todayData.sleepGoalHours) || 7.5;
  const sleepPct = Math.min(100, Math.round((sleepHours / Math.max(1, sleepGoalHours)) * 100));

  const totalSteps = Number(todayData.totalSteps) || 0;
  const dailyStepGoal = Number(todayData.dailyStepGoal) || 10000;
  const stepsPct = Math.min(100, Math.round((totalSteps / Math.max(1, dailyStepGoal)) * 100));
  const distKm = todayData.distanceKm != null ? Number(todayData.distanceKm).toFixed(2) : stepsToKm(totalSteps);

  const workoutDuration = Number(todayData.workoutDuration) || 0;
  const workoutGoalMin = Number(todayData.workoutGoalMin) || 45;
  const workoutPct = Math.min(100, Math.round((workoutDuration / Math.max(1, workoutGoalMin)) * 100));

  const weightVal = todayData.weight ?? todayData.lastKnownWeight ?? null;
  const readiness = computeDailyHealthScore(todayData);

  const bump = (field, delta, min = 0) => {
    Haptics.light();
    const next = Math.max(min, Number(((Number(todayData[field]) || 0) + delta).toFixed(field === 'sleepHours' ? 1 : 0)));
    saveWithToast({ [field]: next });
  };

  return (
    <>
      <MobileHealthView
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        todayKey={todayKey}
        historyDays={historyDays}
        setHistoryDays={setHistoryDays}
        todayData={todayData}
        historyData={historyData}
        onSave={saveWithToast}
        onRefresh={refresh}
        onOpenModal={setModalMode}
      />

      <PageContainer className="hidden md:block space-y-4 lg:space-y-5 animate-fade-in">
      {/* Header with Date Switcher & Goals Trigger */}
      <PageHeader
        eyebrow="Personal · Health & Recovery"
        title="Health Command Center"
        subtitle="Hydration, sleep, movement, workouts, mood & supplements — auto-synced with your Habits."
        secondaryActions={
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface border border-line">
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDateKey(selectedDate, -1))}
              aria-label="Previous day"
              className="w-8 h-8 rounded-lg hover:bg-subtle text-ink-secondary inline-flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="num px-2.5 text-[12px] font-semibold text-ink inline-flex items-center gap-1.5 min-w-[96px] justify-center"
            >
              <CalendarDays className="w-3.5 h-3.5 text-ink-muted" />
              {formatDateLabel(selectedDate, todayKey)}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDateKey(selectedDate, 1))}
              disabled={isToday}
              aria-label="Next day"
              className="w-8 h-8 rounded-lg hover:bg-subtle text-ink-secondary disabled:opacity-35 inline-flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        }
        primaryAction={
          <Button variant="secondary" leftIcon={SlidersHorizontal} onClick={() => setModalMode('goals')}>
            Daily Goals
          </Button>
        }
      />

      {/* ROW 1: Daily Health Score Ring + 4 Crisp Vital Cards (12-col balanced desktop grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Readiness Score Card */}
        <Card className="lg:col-span-3 p-5 flex items-center lg:flex-col lg:items-center lg:justify-center gap-4 text-left lg:text-center">
          <ReadinessRing score={readiness.score} tone={readiness.tone} />
          <div className="min-w-0 space-y-1.5 flex-1 lg:flex-none w-full">
            <div className="flex items-center lg:justify-center gap-2">
              <span className="text-[13px] font-bold text-ink">Daily Score</span>
              <Badge tone={readiness.tone}>{readiness.label}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-ink-muted pt-1">
              <span className="num flex justify-between"><span>Sleep</span><strong className="text-ink">{readiness.parts.sleep}%</strong></span>
              <span className="num flex justify-between"><span>Water</span><strong className="text-ink">{readiness.parts.water}%</strong></span>
              <span className="num flex justify-between"><span>Steps</span><strong className="text-ink">{readiness.parts.steps}%</strong></span>
              <span className="num flex justify-between"><span>Move</span><strong className="text-ink">{readiness.parts.workout}%</strong></span>
            </div>
          </div>
        </Card>

        {/* 4 Vital Action Cards */}
        <div className="lg:col-span-9 grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 items-stretch">
          {/* 1. Hydration */}
          <Card className="p-4 flex flex-col justify-between gap-3 h-full">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-ink-secondary">Hydration</span>
              <span className="w-8 h-8 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0">
                <Droplets className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="num text-[22px] font-bold tracking-[-0.025em] text-ink leading-none">
                {formatLiters(waterMl)}
              </div>
              <div className="num text-[11px] text-ink-muted mt-1">
                of {formatLiters(waterGoalMl)} · {Math.round(waterMl / 250)} glasses
              </div>
            </div>
            <ProgressBar value={waterPct} tone={waterPct >= 100 ? 'positive' : 'accent'} label="Hydration progress" />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => bump('waterMl', 250)}
                className="flex-1 h-8 rounded-lg bg-accent-soft hover:bg-accent hover:text-white text-accent text-[11.5px] font-bold transition-colors tap-scale"
              >
                +250ml
              </button>
              <button
                type="button"
                onClick={() => bump('waterMl', 500)}
                className="h-8 px-2.5 rounded-lg bg-subtle hover:bg-accent-soft hover:text-accent text-ink-secondary text-[11px] font-bold transition-colors tap-scale"
              >
                +500
              </button>
              {waterMl > 0 && (
                <button
                  type="button"
                  onClick={() => bump('waterMl', -250)}
                  aria-label="Subtract 250ml"
                  className="w-8 h-8 rounded-lg bg-subtle text-ink-muted hover:text-ink inline-flex items-center justify-center tap-scale"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </Card>

          {/* 2. Sleep */}
          <Card className="p-4 flex flex-col justify-between gap-3 h-full">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-ink-secondary">Sleep</span>
              <span className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300 inline-flex items-center justify-center shrink-0">
                <Moon className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="num text-[22px] font-bold tracking-[-0.025em] text-ink leading-none">
                {sleepHours > 0 ? `${sleepHours}h` : '—'}
              </div>
              <div className="num text-[11px] text-ink-muted mt-1 truncate">
                {todayData.bedTime && todayData.wakeTime
                  ? `${todayData.bedTime} → ${todayData.wakeTime}`
                  : `Goal ${sleepGoalHours}h`}
                {todayData.sleepQuality > 0 ? ` · ${todayData.sleepQuality}★` : ''}
              </div>
            </div>
            <ProgressBar value={sleepPct} tone={sleepPct >= 95 ? 'positive' : 'accent'} label="Sleep progress" />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setModalMode('sleep')}
                className="flex-1 h-8 rounded-lg bg-subtle hover:bg-accent-soft hover:text-accent text-ink text-[11.5px] font-bold transition-colors tap-scale"
              >
                Log Sleep
              </button>
              <button
                type="button"
                onClick={() => bump('sleepHours', 0.5)}
                className="h-8 px-2.5 rounded-lg bg-subtle hover:bg-accent-soft hover:text-accent text-ink-secondary text-[11px] font-bold transition-colors tap-scale"
              >
                +0.5h
              </button>
            </div>
          </Card>

          {/* 3. Steps & Distance */}
          <Card className="p-4 flex flex-col justify-between gap-3 h-full">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-ink-secondary">Steps</span>
              <span className="w-8 h-8 rounded-xl bg-positive-soft text-positive inline-flex items-center justify-center shrink-0">
                <Footprints className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="num text-[22px] font-bold tracking-[-0.025em] text-ink leading-none">
                {totalSteps.toLocaleString('en-IN')}
              </div>
              <div className="num text-[11px] text-ink-muted mt-1">
                {distKm} km · Goal {(dailyStepGoal / 1000).toFixed(dailyStepGoal % 1000 === 0 ? 0 : 1)}k
              </div>
            </div>
            <ProgressBar value={stepsPct} tone={stepsPct >= 100 ? 'positive' : 'accent'} label="Steps progress" />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => bump('totalSteps', 1000)}
                className="flex-1 h-8 rounded-lg bg-positive-soft hover:bg-positive hover:text-white text-positive text-[11.5px] font-bold transition-colors tap-scale"
              >
                +1,000
              </button>
              <button
                type="button"
                onClick={() => bump('totalSteps', 2500)}
                className="h-8 px-2.5 rounded-lg bg-subtle hover:bg-positive-soft hover:text-positive text-ink-secondary text-[11px] font-bold transition-colors tap-scale"
              >
                +2.5k
              </button>
            </div>
          </Card>

          {/* 4. Workout & Weight */}
          <Card className="p-4 flex flex-col justify-between gap-3 h-full">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-ink-secondary">Workout &amp; Body</span>
              <span className="w-8 h-8 rounded-xl bg-warning-soft text-warning inline-flex items-center justify-center shrink-0">
                <Dumbbell className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="num text-[22px] font-bold tracking-[-0.025em] text-ink leading-none">
                {workoutDuration}m
              </div>
              <div className="num text-[11px] text-ink-muted mt-1 inline-flex items-center gap-1">
                <Scale className="w-3 h-3" />
                {weightVal ? `${weightVal} kg` : 'Weight not logged'}
              </div>
            </div>
            <ProgressBar value={workoutPct} tone={workoutPct >= 100 ? 'positive' : 'warning'} label="Workout progress" />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => bump('workoutDuration', 15)}
                className="flex-1 h-8 rounded-lg bg-warning-soft hover:bg-warning hover:text-white text-warning text-[11.5px] font-bold transition-colors tap-scale inline-flex items-center justify-center gap-0.5"
              >
                <Plus className="w-3 h-3" />15m
              </button>
              <button
                type="button"
                onClick={() => setModalMode('weight')}
                className="h-8 px-2.5 rounded-lg bg-subtle hover:bg-accent-soft hover:text-accent text-ink-secondary text-[11px] font-bold transition-colors tap-scale"
              >
                Weight
              </button>
            </div>
          </Card>
        </div>
      </div>

      {/* ROW 2: Trends & PRs (col-span-7) + Workouts Logger (col-span-5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 min-w-0">
          <HealthTrendsCard
            historyData={historyData}
            historyDays={historyDays}
            onChangeDays={setHistoryDays}
            todayData={todayData}
          />
        </div>
        <div className="lg:col-span-5 min-w-0">
          <HealthWorkoutsCard
            workouts={Array.isArray(todayData.workouts) ? todayData.workouts : []}
            workoutDuration={workoutDuration}
            workoutGoalMin={workoutGoalMin}
            onSaveWorkouts={(nextWorkouts) => saveWithToast({ workouts: nextWorkouts }, 'Workouts updated.')}
          />
        </div>
      </div>

      {/* ROW 3: Mood / Energy / Stress & Desk Breaks + Supplements Checklist */}
      <HealthRecoveryCard
        key={selectedDate}
        todayData={todayData}
        onUpdate={(patch) => saveWithToast(patch)}
      />

      {/* ROW 3B: Zero-Effort Automation (Hourly Water Auto-Fill, Sleep Alarm & Google Fit/Health) */}
      <HealthAutomationCard todayData={todayData} onRefresh={refresh} />

      {/* ROW 4: Recent 14-Day Health Log Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <SectionHeader
            title="Recent Health Logs"
            subtitle="Last 14 recorded days (click any row to inspect or edit)"
          />
        </div>
        {recentRows.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-ink-muted">
            Start logging water, sleep, or steps above to build your health timeline.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-subtle/40 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Water</th>
                  <th className="px-4 py-3 text-right">Sleep</th>
                  <th className="px-4 py-3 text-right">Steps</th>
                  <th className="px-4 py-3 text-right">Workout</th>
                  <th className="px-4 py-3 text-right">Weight</th>
                  <th className="px-5 py-3 text-right">Mood</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-[13px]">
                {recentRows.map((row) => {
                  const rowKey = String(row.date || '').slice(0, 10);
                  const moodMeta = MOOD_OPTIONS.find((m) => m.value === row.mood);
                  return (
                    <tr
                      key={row._id || rowKey}
                      onClick={() => setSelectedDate(rowKey)}
                      className={`cursor-pointer transition-colors hover:bg-subtle/50 ${
                        rowKey === selectedDate ? 'bg-accent-soft/45' : ''
                      }`}
                    >
                      <td className="px-5 py-3 font-semibold text-ink whitespace-nowrap">
                        {formatDateLabel(rowKey, todayKey)}
                      </td>
                      <td className="num px-4 py-3 text-right text-ink-secondary whitespace-nowrap">
                        {row.waterMl ? formatLiters(row.waterMl) : '—'}
                      </td>
                      <td className="num px-4 py-3 text-right text-ink-secondary whitespace-nowrap">
                        {row.sleepHours ? `${row.sleepHours}h` : '—'}
                      </td>
                      <td className="num px-4 py-3 text-right text-ink-secondary whitespace-nowrap">
                        {row.totalSteps ? Number(row.totalSteps).toLocaleString('en-IN') : '—'}
                      </td>
                      <td className="num px-4 py-3 text-right text-ink-secondary whitespace-nowrap">
                        {row.workoutDuration ? `${row.workoutDuration}m` : '—'}
                      </td>
                      <td className="num px-4 py-3 text-right text-ink-secondary whitespace-nowrap">
                        {row.weight ? `${row.weight} kg` : '—'}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {moodMeta ? `${moodMeta.emoji} ${moodMeta.label}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      </PageContainer>

      {modalMode && (
        <HealthGoalsModal
          key={`${modalMode}-${selectedDate}`}
          isOpen
          mode={modalMode}
          onClose={() => setModalMode(null)}
          todayData={todayData}
          onSave={(patch) => saveWithToast(patch, modalMode === 'goals' ? 'Daily goals updated.' : 'Saved.')}
        />
      )}
    </>
  );
};

export default HealthDashboard;
