import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft, ChevronRight, SlidersHorizontal, Droplets, Moon,
  Footprints, Dumbbell, Plus, Minus, Scale, Check, Trash2,
  Coffee, Pill, Trophy, Smartphone, Sparkles, Clock,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine,
} from 'recharts';
import {
  computeDailyHealthScore,
  computeHealthPersonalBests,
  stepsToKm,
  formatLiters,
  MOOD_OPTIONS,
  WORKOUT_TYPES,
  WORKOUT_INTENSITIES,
} from './healthUtils';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import HealthAutomationCard from './HealthAutomationCard';
import { Haptics } from '../../utils/haptics';

const MotionSpan = motion.span;

const CARD_CLS =
  'bg-white dark:bg-[#141926] rounded-[24px] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] shadow-[0_1px_2px_rgba(11,15,25,0.03),0_12px_28px_-12px_rgba(11,15,25,0.08)]';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'workouts', label: 'Workouts' },
  { id: 'recovery', label: 'Recovery' },
  { id: 'trends', label: 'Trends' },
];

const CHART_METRICS = [
  { id: 'steps', label: 'Steps', key: 'totalSteps', color: '#10B981', fmt: (v) => `${Number(v).toLocaleString('en-IN')}` },
  { id: 'water', label: 'Water', key: 'waterMl', color: '#3B82F6', fmt: (v) => formatLiters(v) },
  { id: 'sleep', label: 'Sleep', key: 'sleepHours', color: '#8B5CF6', fmt: (v) => `${v}h` },
  { id: 'workout', label: 'Move', key: 'workoutDuration', color: '#F59E0B', fmt: (v) => `${v}m` },
  { id: 'weight', label: 'Weight', key: 'weight', color: '#F43F5E', fmt: (v) => `${v} kg` },
];

const shiftDateKey = (key, deltaDays) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + deltaDays)).toISOString().slice(0, 10);
};

const formatShortLabel = (key, todayKey) => {
  if (key === todayKey) return 'Today';
  if (key === shiftDateKey(todayKey, -1)) return 'Yesterday';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

// Apple-Fitness-style concentric 4-ring SVG gauge inside the Obsidian card
const ConcentricRings = ({ parts, score }) => {
  const rings = [
    { r: 46, color: '#8B5CF6', pct: parts.sleep },   // Sleep (outer)
    { r: 38, color: '#38BDF8', pct: parts.water },   // Hydration
    { r: 30, color: '#34D399', pct: parts.steps },   // Steps
    { r: 22, color: '#FBBF24', pct: parts.workout }, // Workout (inner)
  ];
  const size = 112;
  const cx = size / 2;

  return (
    <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        {rings.map((ring) => {
          const c = 2 * Math.PI * ring.r;
          const clamped = Math.max(0, Math.min(100, Number(ring.pct) || 0));
          const offset = c - (clamped / 100) * c;
          return (
            <g key={ring.r}>
              <circle
                cx={cx}
                cy={cx}
                r={ring.r}
                fill="none"
                stroke={ring.color}
                strokeOpacity={0.18}
                strokeWidth={5.5}
              />
              <circle
                cx={cx}
                cy={cx}
                r={ring.r}
                fill="none"
                stroke={ring.color}
                strokeWidth={5.5}
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={offset}
                style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </g>
          );
        })}
      </svg>
      <div className="absolute flex flex-col items-center leading-none">
        <span className="num text-[17px] font-extrabold text-white tracking-[-0.03em]">{score}</span>
      </div>
    </div>
  );
};

const DarkChartTooltip = ({ active, payload, label, fmt }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-[#0C101B] text-white px-3 py-1.5 border border-white/10 shadow-lg">
      <div className="text-[10px] text-white/60">{label}</div>
      <div className="num text-[13px] font-bold">{fmt(payload[0].value)}</div>
    </div>
  );
};

const MobileHealthView = ({
  selectedDate,
  setSelectedDate,
  todayKey,
  historyDays,
  setHistoryDays,
  todayData,
  historyData,
  onSave,
  onRefresh,
  onOpenModal,
}) => {
  const [tab, setTab] = useState('overview');
  const [chartMetric, setChartMetric] = useState('steps');
  const [workoutSheetOpen, setWorkoutSheetOpen] = useState(false);
  const [wType, setWType] = useState('Gym');
  const [wTitle, setWTitle] = useState('');
  const [wMin, setWMin] = useState('30');
  const [wIntensity, setWIntensity] = useState('Moderate');
  const [suppName, setSuppName] = useState('');
  const [suppTime, setSuppTime] = useState('');
  const [noteDraft, setNoteDraft] = useState(todayData.notes || '');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const waterMl = Number(todayData.waterMl) || 0;
  const waterGoalMl = Number(todayData.waterGoalMl) || 3000;
  const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, waterGoalMl)) * 100));

  const sleepHours = Number(todayData.sleepHours) || 0;
  const sleepGoalHours = Number(todayData.sleepGoalHours) || 7.5;
  const sleepPct = Math.min(100, Math.round((sleepHours / Math.max(1, sleepGoalHours)) * 100));

  const totalSteps = Number(todayData.totalSteps) || 0;
  const dailyStepGoal = Number(todayData.dailyStepGoal) || 10000;
  const stepsPct = Math.min(100, Math.round((totalSteps / Math.max(1, dailyStepGoal)) * 100));

  const workoutDuration = Number(todayData.workoutDuration) || 0;
  const workoutGoalMin = Number(todayData.workoutGoalMin) || 45;
  const workoutPct = Math.min(100, Math.round((workoutDuration / Math.max(1, workoutGoalMin)) * 100));

  const workouts = Array.isArray(todayData.workouts) ? todayData.workouts : [];
  const supplements = Array.isArray(todayData.supplements) ? todayData.supplements : [];
  const weightVal = todayData.weight ?? todayData.lastKnownWeight ?? null;
  const readiness = computeDailyHealthScore(todayData);
  const isToday = selectedDate === todayKey;

  const bump = (field, delta) => {
    Haptics.light();
    const next = Math.max(0, Number(((Number(todayData[field]) || 0) + delta).toFixed(field === 'sleepHours' ? 1 : 0)));
    onSave({ [field]: next });
  };

  // Last 7 days strip for the Obsidian card
  const last7Strip = useMemo(() => {
    const map = new Map(historyData.map((d) => [String(d.date || '').slice(0, 10), d]));
    return Array.from({ length: 7 }, (_, i) => {
      const key = shiftDateKey(todayKey, -(6 - i));
      const [y, m, d] = key.split('-').map(Number);
      const doc = key === selectedDate ? todayData : map.get(key);
      const score = doc ? computeDailyHealthScore(doc).score : 0;
      return {
        key,
        day: new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'narrow' }),
        num: d,
        score,
        active: key === selectedDate,
      };
    });
  }, [historyData, todayKey, selectedDate, todayData]);

  const activeMetric = CHART_METRICS.find((m) => m.id === chartMetric) || CHART_METRICS[0];
  const chartData = useMemo(
    () =>
      historyData.map((d) => ({
        ...d,
        displayDate: new Date(d.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      })),
    [historyData]
  );
  const refGoal =
    chartMetric === 'steps'
      ? dailyStepGoal
      : chartMetric === 'water'
      ? waterGoalMl
      : chartMetric === 'sleep'
      ? sleepGoalHours
      : chartMetric === 'workout'
      ? workoutGoalMin
      : null;

  const prs = useMemo(() => computeHealthPersonalBests(historyData), [historyData]);
  const recentRows = useMemo(() => [...historyData].reverse().slice(0, 10), [historyData]);

  const handleLogWorkout = async (e) => {
    e.preventDefault();
    const next = [
      ...workouts,
      {
        type: wType,
        title: wTitle.trim() || `${wType} Session`,
        durationMin: Math.max(1, Number(wMin) || 30),
        intensity: wIntensity,
        loggedAt: new Date().toISOString(),
      },
    ];
    Haptics.success();
    await onSave({ workouts: next }, 'Workout logged.');
    setWTitle('');
    setWMin('30');
    setWorkoutSheetOpen(false);
  };

  const quickWorkout = async (type, mins, label) => {
    Haptics.success();
    const next = [...workouts, { type, title: label, durationMin: mins, intensity: 'Moderate', loggedAt: new Date().toISOString() }];
    await onSave({ workouts: next }, `${label} added.`);
  };

  const addSupplement = async (e) => {
    e.preventDefault();
    if (!suppName.trim()) return;
    Haptics.success();
    await onSave({ supplements: [...supplements, { name: suppName.trim(), time: suppTime.trim(), taken: false }] });
    setSuppName('');
    setSuppTime('');
  };

  const takenCount = supplements.filter((s) => s.taken).length;

  return (
    <div className="md:hidden min-h-[100dvh] bg-[#F4F5F8] dark:bg-[#0B0F19] pb-[108px] overflow-x-clip animate-fade-in">
      {/* 1. Sticky Native Edge-to-Edge Header */}
      <header
        className={`sticky top-0 z-30 flex items-center justify-between gap-3 px-5 pb-3 transition-[background-color,border-color,box-shadow] duration-200 ${
          scrolled
            ? 'bg-[#F4F5F8]/88 dark:bg-[#0B0F19]/88 backdrop-blur-2xl border-b border-[#0B0F19]/[0.06] dark:border-white/[0.08] shadow-[0_10px_24px_-16px_rgba(11,15,25,0.2)]'
            : 'bg-[#F4F5F8] dark:bg-[#0B0F19] border-b border-transparent'
        }`}
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
      >
        <div className="min-w-0">
          <div className="num text-[11px] font-semibold tracking-[0.09em] uppercase text-ink-muted">
            {formatShortLabel(selectedDate, todayKey)} · Health
          </div>
          <h1 className="text-[23px] font-bold tracking-[-0.035em] text-[#0B0F19] dark:text-white leading-tight">
            Vitals &amp; Energy
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => { Haptics.selection(); setSelectedDate(shiftDateKey(selectedDate, -1)); }}
            aria-label="Previous day"
            className="w-9 h-9 rounded-full bg-white dark:bg-[#141926] border border-black/[0.06] dark:border-white/[0.08] inline-flex items-center justify-center text-[#0B0F19] dark:text-white tap-scale"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={isToday}
            onClick={() => { Haptics.selection(); setSelectedDate(shiftDateKey(selectedDate, 1)); }}
            aria-label="Next day"
            className="w-9 h-9 rounded-full bg-white dark:bg-[#141926] border border-black/[0.06] dark:border-white/[0.08] inline-flex items-center justify-center text-[#0B0F19] dark:text-white disabled:opacity-35 tap-scale"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => { Haptics.light(); onOpenModal('goals'); }}
            aria-label="Daily health goals"
            className="w-9 h-9 rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] inline-flex items-center justify-center tap-scale"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="space-y-3.5 px-5">
        {/* 2. Signature Obsidian Readiness & Concentric Rings Card */}
        <section className="relative overflow-hidden bg-[linear-gradient(150deg,#1B233A_0%,#0B0F19_58%,#131A2C_100%)] rounded-[28px] p-5 text-white border border-white/[0.09] shadow-[0_20px_44px_-16px_rgba(11,15,25,0.52)]">
          <span aria-hidden="true" className="pointer-events-none absolute -top-20 -right-14 w-52 h-52 rounded-full bg-[#8B5CF6]/20 blur-3xl" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-14 w-48 h-48 rounded-full bg-[#10B981]/16 blur-3xl" />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <ConcentricRings parts={readiness.parts} score={readiness.score} />

            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-white/50">
                  Readiness
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/[0.1] text-[10px] font-bold text-white/90">
                  {readiness.label}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11.5px]">
                {[
                  { label: 'Sleep', val: `${readiness.parts.sleep}%`, dot: '#8B5CF6' },
                  { label: 'Water', val: `${readiness.parts.water}%`, dot: '#38BDF8' },
                  { label: 'Steps', val: `${readiness.parts.steps}%`, dot: '#34D399' },
                  { label: 'Move', val: `${readiness.parts.workout}%`, dot: '#FBBF24' },
                ].map((r) => (
                  <div key={r.label} className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1.5 text-white/65">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: r.dot }} />
                      {r.label}
                    </span>
                    <span className="num font-bold text-white">{r.val}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive 7-Day Readiness Strip */}
          <div className="relative z-10 grid grid-cols-7 gap-1 mt-4 pt-3.5 border-t border-white/[0.08]">
            {last7Strip.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => { Haptics.selection(); setSelectedDate(d.key); }}
                className={`py-1.5 rounded-xl flex flex-col items-center gap-1 transition-all tap-scale ${
                  d.active ? 'bg-white text-[#0B0F19]' : 'text-white/65 active:bg-white/10'
                }`}
              >
                <span className="text-[9.5px] font-bold uppercase opacity-75">{d.day}</span>
                <span className="num text-[12px] font-extrabold leading-none">{d.num}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    d.score >= 75
                      ? d.active ? 'bg-emerald-500' : 'bg-emerald-400'
                      : d.score >= 35
                      ? d.active ? 'bg-indigo-500' : 'bg-indigo-400'
                      : 'bg-white/20'
                  }`}
                />
              </button>
            ))}
          </div>
        </section>

        {/* 3. Segmented Native Tab Pill */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] shadow-[0_1px_2px_rgba(11,15,25,0.03)]">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => { Haptics.selection(); setTab(t.id); }}
                className={`relative h-9 rounded-full text-[12px] font-semibold transition-colors ${
                  active ? 'text-white dark:text-[#0B0F19]' : 'text-ink-muted'
                }`}
              >
                {active && (
                  <MotionSpan
                    layoutId="mobile-health-tab"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[#0B0F19] dark:bg-white"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* OVERVIEW TAB */}
        {tab === 'overview' && (
          <div className="space-y-3.5">
            {/* 2×2 Interactive Vital Tiles */}
            <div className="grid grid-cols-2 gap-3">
              {/* Hydration */}
              <div className={`${CARD_CLS} p-4 flex flex-col justify-between gap-2.5`}>
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-xl bg-[#F1F3F7] dark:bg-white/[0.08] text-sky-500 inline-flex items-center justify-center">
                    <Droplets className="w-4 h-4" />
                  </span>
                  <span className="num text-[11px] font-bold text-ink-muted">{waterPct}%</span>
                </div>
                <div>
                  <div className="num text-[21px] font-extrabold tracking-[-0.03em] text-[#0B0F19] dark:text-white leading-none">
                    {formatLiters(waterMl)}
                  </div>
                  <div className="num text-[11px] text-ink-muted mt-1">
                    {Math.round(waterMl / 250)} glasses · {formatLiters(waterGoalMl)}
                  </div>
                </div>
                <div className="h-[4px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] overflow-hidden">
                  <div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${waterPct}%` }} />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => bump('waterMl', 250)}
                    className="flex-1 h-8 rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[11.5px] font-bold tap-scale"
                  >
                    +250ml
                  </button>
                  {waterMl > 0 && (
                    <button
                      type="button"
                      onClick={() => bump('waterMl', -250)}
                      aria-label="Undo 250ml"
                      className="w-8 h-8 rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-ink-muted inline-flex items-center justify-center tap-scale"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Sleep */}
              <div className={`${CARD_CLS} p-4 flex flex-col justify-between gap-2.5`}>
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-xl bg-[#F1F3F7] dark:bg-white/[0.08] text-violet-500 inline-flex items-center justify-center">
                    <Moon className="w-4 h-4" />
                  </span>
                  <span className="num text-[11px] font-bold text-ink-muted">{sleepPct}%</span>
                </div>
                <button type="button" onClick={() => onOpenModal('sleep')} className="text-left">
                  <div className="num text-[21px] font-extrabold tracking-[-0.03em] text-[#0B0F19] dark:text-white leading-none">
                    {sleepHours > 0 ? `${sleepHours}h` : '—'}
                  </div>
                  <div className="num text-[11px] text-ink-muted mt-1 truncate">
                    {todayData.bedTime && todayData.wakeTime
                      ? `${todayData.bedTime}–${todayData.wakeTime}`
                      : `Goal ${sleepGoalHours}h`}
                  </div>
                </button>
                <div className="h-[4px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] overflow-hidden">
                  <div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${sleepPct}%` }} />
                </div>
                <button
                  type="button"
                  onClick={() => onOpenModal('sleep')}
                  className="w-full h-8 rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19] dark:text-white text-[11.5px] font-bold tap-scale"
                >
                  Log Sleep
                </button>
              </div>

              {/* Steps */}
              <div className={`${CARD_CLS} p-4 flex flex-col justify-between gap-2.5`}>
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-xl bg-[#F1F3F7] dark:bg-white/[0.08] text-emerald-500 inline-flex items-center justify-center">
                    <Footprints className="w-4 h-4" />
                  </span>
                  <span className="num text-[11px] font-bold text-ink-muted">
                    {todayData.distanceKm != null ? Number(todayData.distanceKm).toFixed(2) : stepsToKm(totalSteps)} km
                  </span>
                </div>
                <div>
                  <div className="num text-[21px] font-extrabold tracking-[-0.03em] text-[#0B0F19] dark:text-white leading-none">
                    {totalSteps.toLocaleString('en-IN')}
                  </div>
                  <div className="num text-[11px] text-ink-muted mt-1">
                    Goal {(dailyStepGoal / 1000).toFixed(0)}k steps
                  </div>
                </div>
                <div className="h-[4px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${stepsPct}%` }} />
                </div>
                <button
                  type="button"
                  onClick={() => bump('totalSteps', 1000)}
                  className="w-full h-8 rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[11.5px] font-bold tap-scale"
                >
                  +1,000 steps
                </button>
              </div>

              {/* Workout & Body */}
              <div className={`${CARD_CLS} p-4 flex flex-col justify-between gap-2.5`}>
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-xl bg-[#F1F3F7] dark:bg-white/[0.08] text-amber-500 inline-flex items-center justify-center">
                    <Dumbbell className="w-4 h-4" />
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenModal('weight')}
                    className="num inline-flex items-center gap-0.5 text-[11px] font-bold text-ink-muted"
                  >
                    <Scale className="w-3 h-3" />
                    {weightVal ? `${weightVal}kg` : 'Wt'}
                  </button>
                </div>
                <div>
                  <div className="num text-[21px] font-extrabold tracking-[-0.03em] text-[#0B0F19] dark:text-white leading-none">
                    {workoutDuration}m
                  </div>
                  <div className="num text-[11px] text-ink-muted mt-1">
                    {workouts.length} session{workouts.length === 1 ? '' : 's'} · {workoutGoalMin}m
                  </div>
                </div>
                <div className="h-[4px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] overflow-hidden">
                  <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${workoutPct}%` }} />
                </div>
                <button
                  type="button"
                  onClick={() => { Haptics.light(); setWorkoutSheetOpen(true); }}
                  className="w-full h-8 rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19] dark:text-white text-[11.5px] font-bold tap-scale inline-flex items-center justify-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Log Move
                </button>
              </div>
            </div>

            {/* 1-Tap Mood Strip */}
            <div className={`${CARD_CLS} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                  How are you feeling?
                </span>
                <button
                  type="button"
                  onClick={() => { Haptics.light(); onSave({ deskBreaks: (Number(todayData.deskBreaks) || 0) + 1 }); }}
                  className="num inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[11px] font-bold text-[#0B0F19] dark:text-white tap-scale"
                >
                  <Coffee className="w-3 h-3" />
                  +1 Break ({todayData.deskBreaks || 0})
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1 min-[380px]:gap-1.5">
                {MOOD_OPTIONS.map((m) => {
                  const active = todayData.mood === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => { Haptics.selection(); onSave({ mood: active ? 0 : m.value }); }}
                      className={`py-2 px-0.5 rounded-2xl flex flex-col items-center gap-0.5 border transition-all tap-scale min-w-0 ${
                        active
                          ? 'bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] border-[#0B0F19] dark:border-white'
                          : 'bg-[#F4F5F8] dark:bg-white/[0.05] text-[#5B6278] dark:text-ink-muted border-transparent'
                      }`}
                    >
                      <span className="text-[18px] min-[380px]:text-[19px] leading-none">{m.emoji}</span>
                      <span className="text-[9.5px] min-[380px]:text-[10px] font-bold mt-0.5 truncate max-w-full">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Supplements Snapshot Row */}
            <button
              type="button"
              onClick={() => { Haptics.selection(); setTab('recovery'); }}
              className={`w-full ${CARD_CLS} px-4 py-3.5 flex items-center justify-between gap-3 text-left tap-scale`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-2xl bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19] dark:text-white inline-flex items-center justify-center shrink-0">
                  <Pill className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-[#0B0F19] dark:text-white truncate">
                    Supplements &amp; Medicine
                  </div>
                  <div className="num text-[11.5px] text-ink-muted">
                    {supplements.length > 0 ? `${takenCount} of ${supplements.length} taken today` : 'Tap to add your daily checklist'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
            </button>
          </div>
        )}

        {/* WORKOUTS TAB */}
        {tab === 'workouts' && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-2">
              {[
                { type: 'Walk', mins: 20, label: '20m Walk' },
                { type: 'Gym', mins: 45, label: '45m Gym' },
                { type: 'Yoga', mins: 20, label: '20m Yoga' },
                { type: 'Stretch', mins: 10, label: '10m Stretch' },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => quickWorkout(p.type, p.mins, p.label)}
                  className="h-9 px-3.5 rounded-full bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.06] dark:border-white/[0.08] text-[12.5px] font-semibold text-[#0B0F19] dark:text-white tap-scale"
                >
                  + {p.label}
                </button>
              ))}
            </div>

            <div className={`${CARD_CLS} overflow-hidden divide-y divide-[#0B0F19]/[0.05] dark:divide-white/[0.06]`}>
              {workouts.length === 0 ? (
                <div className="p-7 text-center">
                  <Dumbbell className="w-7 h-7 text-ink-muted mx-auto mb-2 opacity-60" />
                  <p className="text-[13.5px] font-bold text-[#0B0F19] dark:text-white">No workouts today</p>
                  <p className="text-[12px] text-ink-muted mt-0.5">Tap a quick preset above or log a custom session.</p>
                </div>
              ) : (
                workouts.map((w, idx) => (
                  <div key={w._id || idx} className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[#0B0F19] dark:text-white truncate">
                        {w.title || w.type}
                      </div>
                      <div className="num text-[11.5px] text-ink-muted inline-flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {w.durationMin} min · {w.type} · {w.intensity}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSave({ workouts: workouts.filter((_, i) => i !== idx) })}
                      aria-label="Remove workout"
                      className="w-8 h-8 rounded-full text-ink-muted hover:text-rose-500 inline-flex items-center justify-center tap-scale"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => { Haptics.light(); setWorkoutSheetOpen(true); }}
              className="w-full h-[50px] rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[14.5px] font-bold inline-flex items-center justify-center gap-1.5 tap-scale"
            >
              <Plus className="w-4 h-4" /> Log Custom Workout
            </button>

            <div className="px-4 py-3 rounded-2xl bg-white/70 dark:bg-[#141926] border border-[#0B0F19]/[0.05] dark:border-white/[0.06] flex items-center gap-2.5 text-[11.5px] text-ink-muted">
              <Smartphone className="w-4 h-4 text-[#0B0F19] dark:text-white shrink-0" />
              <span><strong>Health Connect Ready</strong> — Android steps &amp; sleep auto-sync coming soon.</span>
            </div>
          </div>
        )}

        {/* RECOVERY TAB */}
        {tab === 'recovery' && (
          <div className="space-y-3.5">
            <div className={`${CARD_CLS} p-4 space-y-3.5`}>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                Energy &amp; Stress (1–5)
              </div>
              {[
                { label: 'Energy Level', field: 'energyLevel', val: Number(todayData.energyLevel) || 0, activeCls: 'bg-emerald-500 text-white border-emerald-500' },
                { label: 'Stress Level', field: 'stressLevel', val: Number(todayData.stressLevel) || 0, activeCls: 'bg-rose-500 text-white border-rose-500' },
              ].map((s) => (
                <div key={s.field} className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#0B0F19] dark:text-white">{s.label}</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => { Haptics.selection(); onSave({ [s.field]: s.val === n ? 0 : n }); }}
                        className={`num w-8 h-8 rounded-xl text-[12px] font-bold border tap-scale ${
                          s.val === n
                            ? s.activeCls
                            : 'bg-[#F4F5F8] dark:bg-white/[0.06] border-transparent text-ink-muted'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="pt-2 border-t border-[#0B0F19]/[0.05] dark:border-white/[0.06] flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Body note (headache, stiffness...)"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  className="flex-1 min-w-0 h-10 px-3.5 rounded-2xl bg-[#F4F5F8] dark:bg-white/[0.06] text-[13.5px] text-[#0B0F19] dark:text-white placeholder:text-ink-muted outline-none"
                />
                <button
                  type="button"
                  onClick={() => { Haptics.success(); onSave({ notes: noteDraft }, 'Note saved.'); }}
                  className="h-10 px-4 rounded-2xl bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[12.5px] font-bold shrink-0 tap-scale"
                >
                  Save
                </button>
              </div>
            </div>

            <div className={`${CARD_CLS} overflow-hidden`}>
              <div className="px-4 py-3 border-b border-[#0B0F19]/[0.05] dark:border-white/[0.06] flex items-center justify-between">
                <span className="text-[13.5px] font-bold text-[#0B0F19] dark:text-white">Supplements</span>
                <span className="num text-[11.5px] font-semibold text-ink-muted">{takenCount}/{supplements.length}</span>
              </div>
              <div className="divide-y divide-[#0B0F19]/[0.05] dark:divide-white/[0.06]">
                {supplements.map((s, idx) => (
                  <div key={s._id || idx} className="px-4 py-3 flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        Haptics.selection();
                        onSave({ supplements: supplements.map((x, i) => (i === idx ? { ...x, taken: !x.taken } : x)) });
                      }}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border-2 inline-flex items-center justify-center shrink-0 ${
                          s.taken ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-[#0B0F19]/25 dark:border-white/30'
                        }`}
                      >
                        {s.taken && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span className={`text-[14px] font-semibold truncate ${s.taken ? 'line-through text-ink-muted' : 'text-[#0B0F19] dark:text-white'}`}>
                        {s.name}
                      </span>
                      {s.time && <span className="num text-[11px] text-ink-muted shrink-0">{s.time}</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSave({ supplements: supplements.filter((_, i) => i !== idx) })}
                      className="w-7 h-7 rounded-full text-ink-muted inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <form onSubmit={addSupplement} className="p-3 border-t border-[#0B0F19]/[0.05] dark:border-white/[0.06] flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Vitamin D3, Creatine..."
                  value={suppName}
                  onChange={(e) => setSuppName(e.target.value)}
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#F4F5F8] dark:bg-white/[0.06] text-[13px] text-[#0B0F19] dark:text-white placeholder:text-ink-muted outline-none"
                />
                <input
                  type="text"
                  placeholder="9 AM"
                  value={suppTime}
                  onChange={(e) => setSuppTime(e.target.value)}
                  className="num w-16 h-10 px-2 rounded-xl bg-[#F4F5F8] dark:bg-white/[0.06] text-[12px] text-[#0B0F19] dark:text-white placeholder:text-ink-muted outline-none"
                />
                <button
                  type="submit"
                  className="h-10 px-3.5 rounded-xl bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[12.5px] font-bold shrink-0"
                >
                  Add
                </button>
              </form>
            </div>

            <HealthAutomationCard compact todayData={todayData} onRefresh={onRefresh} />

            <div className="px-4 py-3 rounded-2xl bg-white/70 dark:bg-[#141926] border border-[#0B0F19]/[0.05] dark:border-white/[0.06] flex items-center gap-2 text-[11.5px] text-ink-muted">
              <Sparkles className="w-3.5 h-3.5 text-[#5B67F1] shrink-0" />
              <span>AI Food &amp; Nutrition Checker coming in a future update.</span>
            </div>
          </div>
        )}

        {/* TRENDS TAB */}
        {tab === 'trends' && (
          <div className="space-y-3.5">
            <div className={`${CARD_CLS} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {CHART_METRICS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => { Haptics.selection(); setChartMetric(m.id); }}
                      className={`h-7 px-2.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap ${
                        chartMetric === m.id
                          ? 'bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19]'
                          : 'bg-[#F4F5F8] dark:bg-white/[0.06] text-ink-muted'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F4F5F8] dark:bg-white/[0.06] shrink-0">
                  {[7, 30, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => { Haptics.selection(); setHistoryDays(d); }}
                      className={`num h-6 px-1.5 rounded-md text-[10.5px] font-bold ${
                        historyDays === d ? 'bg-white dark:bg-[#1E2538] text-[#0B0F19] dark:text-white shadow-xs' : 'text-ink-muted'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              <div className="w-full h-[185px] min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                  <AreaChart data={chartData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="mHealthArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={activeMetric.color} stopOpacity={0.28} />
                        <stop offset="100%" stopColor={activeMetric.color} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="rgba(124,133,155,0.18)" />
                    <XAxis dataKey="displayDate" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 10 }} minTickGap={16} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 10 }} />
                    <Tooltip content={<DarkChartTooltip fmt={activeMetric.fmt} />} />
                    {refGoal && <ReferenceLine y={refGoal} stroke={activeMetric.color} strokeDasharray="4 4" strokeOpacity={0.5} />}
                    <Area
                      type="monotone"
                      dataKey={activeMetric.key}
                      stroke={activeMetric.color}
                      strokeWidth={2.5}
                      fill="url(#mHealthArea)"
                      connectNulls
                      activeDot={{ r: 5, fill: '#FFFFFF', stroke: activeMetric.color, strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2×2 Personal Bests */}
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: 'Best Steps', value: prs.bestSteps > 0 ? prs.bestSteps.toLocaleString('en-IN') : '—' },
                { label: 'Avg Sleep', value: prs.avgSleep > 0 ? `${prs.avgSleep}h` : '—' },
                { label: 'Longest Move', value: prs.longestWorkout > 0 ? `${prs.longestWorkout}m` : '—' },
                { label: 'Hydrated Days', value: `${prs.hydratedDays}/${prs.loggedDays || 0}` },
              ].map((pr) => (
                <div key={pr.label} className={`${CARD_CLS} px-4 py-3`}>
                  <div className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-ink-muted">
                    <Trophy className="w-3 h-3 text-amber-500" /> {pr.label}
                  </div>
                  <div className="num text-[17px] font-extrabold text-[#0B0F19] dark:text-white mt-0.5">{pr.value}</div>
                </div>
              ))}
            </div>

            {/* Grouped Recent Days List */}
            {recentRows.length > 0 && (
              <div className={`${CARD_CLS} overflow-hidden divide-y divide-[#0B0F19]/[0.05] dark:divide-white/[0.06]`}>
                {recentRows.map((row) => {
                  const rowKey = String(row.date || '').slice(0, 10);
                  const mood = MOOD_OPTIONS.find((m) => m.value === row.mood);
                  return (
                    <button
                      key={row._id || rowKey}
                      type="button"
                      onClick={() => { Haptics.selection(); setSelectedDate(rowKey); setTab('overview'); }}
                      className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left active:bg-[#F4F5F8] dark:active:bg-white/[0.04]"
                    >
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-bold text-[#0B0F19] dark:text-white">
                          {formatShortLabel(rowKey, todayKey)} {mood ? mood.emoji : ''}
                        </div>
                        <div className="num text-[11px] text-ink-muted mt-0.5">
                          {row.waterMl ? formatLiters(row.waterMl) : '—'} · {row.sleepHours ? `${row.sleepHours}h` : '—'} · {row.totalSteps ? Number(row.totalSteps).toLocaleString('en-IN') : '—'} steps
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Log Custom Workout Bottom Sheet */}
      <ModalBottomSheet
        isOpen={workoutSheetOpen}
        onClose={() => setWorkoutSheetOpen(false)}
        title="Log Workout"
        subtitle="Track gym, running, yoga, walk & more"
      >
        <form onSubmit={handleLogWorkout} className="p-4 pb-7 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {WORKOUT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => { Haptics.selection(); setWType(t); }}
                className={`h-9 px-3.5 rounded-full text-[12.5px] font-semibold ${
                  wType === t
                    ? 'bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19]'
                    : 'bg-[#F4F5F8] dark:bg-white/[0.06] text-[#5B6278] dark:text-ink-muted'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Session title (e.g. Morning Walk)"
            value={wTitle}
            onChange={(e) => setWTitle(e.target.value)}
            className="w-full h-12 px-4 rounded-2xl bg-[#F4F5F8] dark:bg-white/[0.06] text-[14.5px] text-[#0B0F19] dark:text-white placeholder:text-ink-muted outline-none"
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min="1"
              max="600"
              placeholder="Minutes"
              value={wMin}
              onChange={(e) => setWMin(e.target.value)}
              className="num h-12 px-4 rounded-2xl bg-[#F4F5F8] dark:bg-white/[0.06] text-[14.5px] text-[#0B0F19] dark:text-white outline-none"
            />
            <select
              value={wIntensity}
              onChange={(e) => setWIntensity(e.target.value)}
              className="h-12 px-4 rounded-2xl bg-[#F4F5F8] dark:bg-white/[0.06] text-[14.5px] font-medium text-[#0B0F19] dark:text-white outline-none"
            >
              {WORKOUT_INTENSITIES.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>

          <button
            type="submit"
            className="w-full h-12 rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[15px] font-bold tap-scale"
          >
            Save Workout
          </button>
        </form>
      </ModalBottomSheet>
    </div>
  );
};

export default MobileHealthView;
