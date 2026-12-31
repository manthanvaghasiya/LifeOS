import React, { useState, useMemo } from 'react';
import {
  Flame, Footprints, Timer, Scale, TrendingUp, Plus, Check, Minus, CalendarDays
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine
} from 'recharts';
import useHealthData from '../hooks/useHealthData';
import HealthSkeleton from '../components/health/HealthSkeleton';
import ModalBottomSheet from '../components/ui/ModalBottomSheet';
import { Haptics } from '../utils/haptics';
import {
  PageContainer, PageHeader, Card, Badge, Button, ProgressBar,
  SectionHeader, EmptyState, ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS
} from '../components/ui/ds';

const HealthDashboard = () => {
  const { todayData, historyData, updateHealthData, loading } = useHealthData();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({});
  const [chartRange, setChartRange] = useState('30d'); // '7d' | '30d'
  const [mobileChartMetric, setMobileChartMetric] = useState('steps'); // 'steps' | 'weight' | 'calories' | 'workout'
  const [mobileLogOpen, setMobileLogOpen] = useState(false);
  const [quickDraft, setQuickDraft] = useState({
    caloriesConsumed: '',
    caloriesBurned: '',
    totalSteps: '',
    workoutDuration: '',
    weight: '',
  });

  const formattedHistory = useMemo(() => {
    const sliced = chartRange === '7d' ? historyData.slice(-7) : historyData;
    return sliced.map((d) => {
      const dt = new Date(d.date);
      return {
        ...d,
        displayDate: dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      };
    });
  }, [historyData, chartRange]);

  const weightStats = useMemo(() => {
    const valid = formattedHistory.filter((d) => typeof d.weight === 'number' && d.weight > 0);
    if (valid.length === 0) return { avg: null, delta: null };
    const avg = valid.reduce((s, d) => s + d.weight, 0) / valid.length;
    const delta = valid.length >= 2 ? valid[valid.length - 1].weight - valid[0].weight : null;
    return { avg: Number(avg.toFixed(1)), delta: delta !== null ? Number(delta.toFixed(1)) : null };
  }, [formattedHistory]);

  const tableRows = useMemo(() => [...historyData].reverse().slice(0, 14), [historyData]);

  if (loading || !todayData) return <HealthSkeleton />;

  const calorieGoal = Number(todayData.dailyCalorieGoal) || 2000;
  const stepGoal = Number(todayData.dailyStepGoal) || 10000;
  const caloriesIn = Number(todayData.caloriesConsumed) || 0;
  const caloriesOut = Number(todayData.caloriesBurned) || 0;
  const remainingCalories = calorieGoal - caloriesIn + caloriesOut;
  const caloriePercent = Math.min((caloriesIn / Math.max(1, calorieGoal + caloriesOut)) * 100, 100);
  const stepPercent = Math.min(((Number(todayData.totalSteps) || 0) / stepGoal) * 100, 100);
  const workoutMin = Number(todayData.workoutDuration) || 0;
  const workoutPercent = Math.min((workoutMin / 45) * 100, 100);

  const handleEditClick = () => {
    setFormData(todayData);
    setIsEditing(true);
  };

  const persist = async (patch) => {
    setSaving(true);
    try {
      await updateHealthData({
        caloriesConsumed: Number(patch.caloriesConsumed ?? todayData.caloriesConsumed) || 0,
        caloriesBurned: Number(patch.caloriesBurned ?? todayData.caloriesBurned) || 0,
        totalSteps: Number(patch.totalSteps ?? todayData.totalSteps) || 0,
        workoutDuration: Number(patch.workoutDuration ?? todayData.workoutDuration) || 0,
        weight:
          patch.weight !== undefined && patch.weight !== '' && patch.weight !== null
            ? Number(patch.weight)
            : todayData.weight,
        dailyCalorieGoal: Number(patch.dailyCalorieGoal ?? todayData.dailyCalorieGoal) || calorieGoal,
        dailyStepGoal: Number(patch.dailyStepGoal ?? todayData.dailyStepGoal) || stepGoal,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    await persist(formData);
    setIsEditing(false);
  };

  const handleQuickBarSubmit = async (e) => {
    e.preventDefault();
    const patch = {};
    if (quickDraft.caloriesConsumed !== '') patch.caloriesConsumed = Number(quickDraft.caloriesConsumed);
    if (quickDraft.caloriesBurned !== '') patch.caloriesBurned = Number(quickDraft.caloriesBurned);
    if (quickDraft.totalSteps !== '') patch.totalSteps = Number(quickDraft.totalSteps);
    if (quickDraft.workoutDuration !== '') patch.workoutDuration = Number(quickDraft.workoutDuration);
    if (quickDraft.weight !== '') patch.weight = Number(quickDraft.weight);
    if (Object.keys(patch).length === 0) return;
    await persist(patch);
    setQuickDraft({ caloriesConsumed: '', caloriesBurned: '', totalSteps: '', workoutDuration: '', weight: '' });
  };

  const quickBump = (field, delta) => {
    Haptics.light();
    const next = Math.max(0, Number(((Number(todayData[field]) || 0) + delta).toFixed(field === 'weight' ? 1 : 0)));
    persist({ [field]: next });
  };

  const openMobileLogSheet = () => {
    Haptics.light();
    setQuickDraft({
      caloriesConsumed: todayData.caloriesConsumed ? String(todayData.caloriesConsumed) : '',
      caloriesBurned: todayData.caloriesBurned ? String(todayData.caloriesBurned) : '',
      totalSteps: todayData.totalSteps ? String(todayData.totalSteps) : '',
      workoutDuration: todayData.workoutDuration ? String(todayData.workoutDuration) : '',
      weight: todayData.weight ? String(todayData.weight) : '',
    });
    setMobileLogOpen(true);
  };

  const MOBILE_CHART_CONFIG = {
    steps: { label: 'Steps', dataKey: 'totalSteps', color: '#059669', gradId: 'mStepsFill', fmt: (v) => `${Number(v).toLocaleString('en-IN')} steps`, refY: stepGoal },
    weight: { label: 'Weight', dataKey: 'weight', color: '#2563EB', gradId: 'mWeightFill', fmt: (v) => `${v} kg`, refY: weightStats.avg },
    calories: { label: 'Calories', dataKey: 'caloriesConsumed', color: '#E11D48', gradId: 'mCalFill', fmt: (v) => `${Number(v).toLocaleString('en-IN')} kcal`, refY: calorieGoal },
    workout: { label: 'Workout', dataKey: 'workoutDuration', color: '#D97706', gradId: 'mWorkFill', fmt: (v) => `${v} min`, refY: 45 },
  };
  const activeMobileChart = MOBILE_CHART_CONFIG[mobileChartMetric] || MOBILE_CHART_CONFIG.steps;

  const metricCards = [
    {
      key: 'calories',
      label: 'Calories Remaining',
      value: remainingCalories.toLocaleString('en-IN'),
      unit: 'kcal',
      sub: `${caloriesIn.toLocaleString('en-IN')} in · ${caloriesOut.toLocaleString('en-IN')} burned`,
      pct: caloriePercent,
      tone: remainingCalories < 0 ? 'negative' : 'accent',
      icon: Flame,
      iconBg: 'bg-negative-soft text-negative',
      editField: 'caloriesConsumed',
      actions: [
        { label: '+200 in', onClick: () => quickBump('caloriesConsumed', 200) },
        { label: '+100 burn', onClick: () => quickBump('caloriesBurned', 100) },
      ],
    },
    {
      key: 'steps',
      label: 'Daily Steps',
      value: (Number(todayData.totalSteps) || 0).toLocaleString('en-IN'),
      unit: `/ ${stepGoal.toLocaleString('en-IN')}`,
      sub: `${Math.round(stepPercent)}% of daily target`,
      pct: stepPercent,
      tone: stepPercent >= 100 ? 'positive' : 'accent',
      icon: Footprints,
      iconBg: 'bg-positive-soft text-positive',
      editField: 'totalSteps',
      actions: [
        { label: '+500', onClick: () => quickBump('totalSteps', 500) },
        { label: '+1,000', onClick: () => quickBump('totalSteps', 1000) },
      ],
    },
    {
      key: 'workout',
      label: 'Workout Time',
      value: String(workoutMin),
      unit: '/ 45 min',
      sub: workoutPercent >= 100 ? 'Daily movement goal hit' : `${45 - workoutMin} min to daily goal`,
      pct: workoutPercent,
      tone: workoutPercent >= 100 ? 'positive' : 'accent',
      icon: Timer,
      iconBg: 'bg-accent-soft text-accent',
      editField: 'workoutDuration',
      actions: [
        { label: '+15 min', onClick: () => quickBump('workoutDuration', 15) },
        { label: '+30 min', onClick: () => quickBump('workoutDuration', 30) },
      ],
    },
    {
      key: 'weight',
      label: 'Weight & Body',
      value: todayData.weight ? String(todayData.weight) : '—',
      unit: 'kg',
      sub:
        weightStats.delta !== null
          ? `${weightStats.delta > 0 ? '+' : ''}${weightStats.delta} kg over ${chartRange}`
          : weightStats.avg
          ? `Avg ${weightStats.avg} kg`
          : 'Log weight to track trend',
      pct: null,
      tone: 'warning',
      icon: Scale,
      iconBg: 'bg-warning-soft text-warning',
      editField: 'weight',
      actions: todayData.weight
        ? [
            { label: '−0.1 kg', icon: Minus, onClick: () => quickBump('weight', -0.1) },
            { label: '+0.1 kg', icon: Plus, onClick: () => quickBump('weight', 0.1) },
          ]
        : [],
    },
  ];

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Personal · Telemetry"
        title="Health"
        subtitle="Calories, daily steps, workout duration, and body weight telemetry."
        secondaryActions={
          <>
            <div className="hidden lg:inline-flex items-center p-0.5 rounded-[10px] bg-surface border border-line">
              {['7d', '30d'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setChartRange(r)}
                  className={`h-8 px-3 rounded-[8px] text-[12px] font-semibold uppercase transition-colors ${
                    chartRange === r
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            {isEditing && (
              <Button variant="secondary" onClick={() => setIsEditing(false)}>Cancel</Button>
            )}
          </>
        }
        primaryAction={
          <Button
            loading={saving}
            leftIcon={isEditing ? Check : undefined}
            onClick={isEditing ? handleSave : handleEditClick}
          >
            {isEditing ? 'Save Metrics' : 'Update Metrics'}
          </Button>
        }
      />

      {/* MOBILE APPLE HEALTH-STYLE VITALS (< lg) */}
      <div className="lg:hidden space-y-4">
        {/* Crisp 2×2 Vital Tile Grid (real backend-persisted metrics) */}
        <div className="grid grid-cols-2 gap-3">
          {[
            {
              key: 'calories',
              label: 'Calories',
              value: remainingCalories.toLocaleString('en-IN'),
              unit: 'left',
              sub: `${caloriesIn.toLocaleString('en-IN')} in`,
              pct: caloriePercent,
              bar: remainingCalories < 0 ? 'bg-negative' : 'bg-accent',
              icon: Flame,
              iconBg: 'bg-negative-soft text-negative',
              bumpLabel: '+200',
              onBump: () => quickBump('caloriesConsumed', 200),
            },
            {
              key: 'steps',
              label: 'Steps',
              value: (Number(todayData.totalSteps) || 0).toLocaleString('en-IN'),
              unit: `/${(stepGoal / 1000).toFixed(0)}k`,
              sub: `${Math.round(stepPercent)}% goal`,
              pct: stepPercent,
              bar: stepPercent >= 100 ? 'bg-positive' : 'bg-accent',
              icon: Footprints,
              iconBg: 'bg-positive-soft text-positive',
              bumpLabel: '+500',
              onBump: () => quickBump('totalSteps', 500),
            },
            {
              key: 'workout',
              label: 'Workout',
              value: String(workoutMin),
              unit: 'min',
              sub: workoutPercent >= 100 ? 'Goal hit!' : `${45 - workoutMin}m left`,
              pct: workoutPercent,
              bar: workoutPercent >= 100 ? 'bg-positive' : 'bg-accent',
              icon: Timer,
              iconBg: 'bg-accent-soft text-accent',
              bumpLabel: '+15m',
              onBump: () => quickBump('workoutDuration', 15),
            },
            {
              key: 'weight',
              label: 'Weight',
              value: todayData.weight ? String(todayData.weight) : '—',
              unit: 'kg',
              sub: weightStats.delta !== null ? `${weightStats.delta > 0 ? '+' : ''}${weightStats.delta} kg` : 'Tap to log',
              pct: null,
              bar: 'bg-warning',
              icon: Scale,
              iconBg: 'bg-warning-soft text-warning',
              bumpLabel: todayData.weight ? '+0.1' : 'Log',
              onBump: () => (todayData.weight ? quickBump('weight', 0.1) : openMobileLogSheet()),
            },
          ].map((tile) => {
            const Icon = tile.icon;
            const ringPct = tile.pct === null ? null : Math.min(100, Math.max(0, Math.round(tile.pct)));
            const ringColor =
              tile.key === 'calories'
                ? (remainingCalories < 0 ? '#EF4444' : '#5B67F1')
                : tile.key === 'steps'
                ? '#10B981'
                : tile.key === 'workout'
                ? '#F59E0B'
                : '#5B67F1';
            const circ = 2 * Math.PI * 16;
            return (
              <div
                key={tile.key}
                className="rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] shadow-[0_10px_28px_-8px_rgba(26,33,56,0.07)] p-4 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="relative w-10 h-10 shrink-0 inline-flex items-center justify-center">
                    {ringPct !== null ? (
                      <>
                        <svg viewBox="0 0 40 40" className="w-10 h-10 -rotate-90">
                          <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="3.5" className="text-[#EEF0F8] dark:text-[#28324E]" />
                          <circle
                            cx="20"
                            cy="20"
                            r="16"
                            fill="none"
                            stroke={ringColor}
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={circ - (circ * ringPct) / 100}
                          />
                        </svg>
                        <Icon className="w-4 h-4 absolute" style={{ color: ringColor }} />
                      </>
                    ) : (
                      <span className={`w-9 h-9 rounded-2xl inline-flex items-center justify-center ${tile.iconBg}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={tile.onBump}
                    aria-label={`Quick add ${tile.label}`}
                    className="num min-h-[32px] px-2.5 rounded-full bg-[#F5F6FA] dark:bg-[#0F1423] border border-[#EEF0F6] dark:border-[#28324E] hover:bg-[#EEF0FF] text-ink text-[11px] font-bold inline-flex items-center gap-0.5 tap-scale disabled:opacity-50"
                  >
                    <Plus className="w-3 h-3 text-[#5B67F1]" strokeWidth={2.5} />
                    <span>{tile.bumpLabel.replace('+', '')}</span>
                  </button>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-[#8E95A9]">{tile.label}</div>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="num text-[22px] font-extrabold text-[#1A2138] dark:text-white leading-none">{tile.value}</span>
                    <span className="num text-[11px] font-medium text-[#8E95A9]">{tile.unit}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  {tile.pct !== null && (
                    <div className="w-full h-1.5 bg-subtle rounded-full overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-300 ${tile.bar}`} style={{ width: `${tile.pct}%` }} />
                    </div>
                  )}
                  <div className="num text-[10.5px] font-medium text-ink-secondary truncate">{tile.sub}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Single Responsive Mobile Trend Chart with Metric Selector Chips */}
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14.5px] font-bold text-ink">{activeMobileChart.label} Trend</h3>
            <div className="inline-flex items-center p-0.5 rounded-full bg-subtle border border-line">
              {['7d', '30d'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => { Haptics.selection(); setChartRange(r); }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase transition-all ${
                    chartRange === r ? 'bg-surface text-accent shadow-xs' : 'text-ink-muted'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {Object.entries(MOBILE_CHART_CONFIG).map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                onClick={() => { Haptics.selection(); setMobileChartMetric(key); }}
                className={`min-h-[36px] px-3 rounded-full text-[12px] font-semibold border whitespace-nowrap transition-all active:scale-95 ${
                  mobileChartMetric === key
                    ? 'bg-ink text-surface border-ink'
                    : 'bg-surface text-ink-secondary border-line'
                }`}
              >
                {cfg.label}
              </button>
            ))}
          </div>

          {formattedHistory.length > 0 ? (
            <div className="w-full h-52 min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <AreaChart data={formattedHistory} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id={activeMobileChart.gradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={activeMobileChart.color} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={activeMobileChart.color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="displayDate" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  <YAxis domain={['auto', 'auto']} axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  {activeMobileChart.refY !== null && activeMobileChart.refY !== undefined && (
                    <ReferenceLine y={activeMobileChart.refY} stroke={activeMobileChart.color} strokeDasharray="4 4" strokeOpacity={0.55} />
                  )}
                  <Tooltip content={<ChartTooltip valueFormatter={activeMobileChart.fmt} />} />
                  <Area
                    type="monotone"
                    dataKey={activeMobileChart.dataKey}
                    name={activeMobileChart.label}
                    stroke={activeMobileChart.color}
                    strokeWidth={2.5}
                    fill={`url(#${activeMobileChart.gradId})`}
                    dot={{ r: 3, fill: 'var(--bg-surface)', stroke: activeMobileChart.color, strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: activeMobileChart.color, strokeWidth: 0 }}
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState compact icon={TrendingUp} title="No logs yet" description="Log today's metrics to see your trend." />
          )}
        </Card>

        {/* Prominent 1-Tap Log Today Trigger */}
        <button
          type="button"
          onClick={openMobileLogSheet}
          className="w-full h-12 rounded-2xl bg-accent hover:bg-accent-hover text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.985] transition-all"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Log Today&apos;s Metrics</span>
        </button>

        {/* Recent Daily Logs List */}
        <Card padding="none" className="overflow-hidden">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-ink">Recent Daily Logs</h3>
            <span className="num text-[11px] text-ink-muted">{tableRows.length} days</span>
          </div>
          {tableRows.length > 0 ? (
            <div className="divide-y divide-line">
              {tableRows.slice(0, 7).map((row, idx) => {
                const hitSteps = (Number(row.totalSteps) || 0) >= (Number(row.dailyStepGoal) || stepGoal);
                return (
                  <div key={row._id || `${row.date}-${idx}`} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="num text-[13.5px] font-semibold text-ink">
                        {new Date(row.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                      </div>
                      <div className="num text-[11.5px] text-ink-muted mt-0.5 truncate">
                        {(Number(row.caloriesConsumed) || 0).toLocaleString('en-IN')} kcal · {Number(row.workoutDuration) || 0}m workout
                        {row.weight ? ` · ${row.weight} kg` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="num text-[13.5px] font-bold text-ink">
                        {(Number(row.totalSteps) || 0).toLocaleString('en-IN')}
                      </div>
                      <div className={`text-[10px] font-semibold ${hitSteps ? 'text-positive' : 'text-ink-muted'}`}>
                        {hitSteps ? 'Steps hit' : 'steps'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6 text-center text-[12.5px] text-ink-muted">No logs recorded yet.</div>
          )}
        </Card>

        {/* Mobile Log Today Bottom Sheet */}
        <ModalBottomSheet
          isOpen={mobileLogOpen}
          onClose={() => setMobileLogOpen(false)}
          title="Log Today's Metrics"
          subtitle="Calories, steps, workout & body weight"
          footer={
            <button
              type="submit"
              form="mobile-health-log-form"
              disabled={saving}
              className="w-full h-12 rounded-2xl bg-accent text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.985]"
            >
              <Check className="w-4 h-4" strokeWidth={2.5} />
              <span>{saving ? 'Saving...' : 'Save Today'}</span>
            </button>
          }
        >
          <form
            id="mobile-health-log-form"
            onSubmit={async (e) => {
              await handleQuickBarSubmit(e);
              Haptics.success();
              setMobileLogOpen(false);
            }}
            className="grid grid-cols-2 gap-3"
          >
            {[
              { key: 'caloriesConsumed', label: 'Calories In (kcal)', placeholder: String(caloriesIn) },
              { key: 'caloriesBurned', label: 'Burned (kcal)', placeholder: String(caloriesOut) },
              { key: 'totalSteps', label: 'Total Steps', placeholder: String(todayData.totalSteps || 0) },
              { key: 'workoutDuration', label: 'Workout (min)', placeholder: String(workoutMin) },
              { key: 'weight', label: 'Weight (kg)', placeholder: todayData.weight ? String(todayData.weight) : '72.5', step: '0.1', full: true },
            ].map((f) => (
              <div key={f.key} className={`space-y-1 ${f.full ? 'col-span-2' : ''}`}>
                <label className="block text-[11.5px] font-semibold text-ink-secondary">{f.label}</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step={f.step || '1'}
                  min="0"
                  placeholder={f.placeholder}
                  value={quickDraft[f.key]}
                  onChange={(e) => setQuickDraft((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  className="w-full h-12 px-4 rounded-2xl bg-surface border border-line text-[15px] num font-semibold text-ink outline-none focus:border-accent"
                />
              </div>
            ))}
          </form>
        </ModalBottomSheet>
      </div>

      {/* Top 4-Column Vital Cards (lg+) — UNTOUCHED */}
      <div className="hidden lg:grid lg:grid-cols-4 gap-4 items-stretch">
        {metricCards.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.key} padding="md" className="flex flex-col justify-between gap-3.5 h-full">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12px] font-medium text-ink-secondary">{m.label}</span>
                <div className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${m.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div>
                {isEditing ? (
                  <div className="flex items-baseline gap-1.5">
                    <input
                      type="number"
                      step={m.editField === 'weight' ? '0.1' : '1'}
                      value={formData[m.editField] ?? ''}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, [m.editField]: e.target.value }))
                      }
                      className="num w-28 h-10 px-2.5 rounded-[9px] bg-subtle border border-line text-[18px] font-semibold text-ink outline-none focus:border-accent"
                    />
                    <span className="text-[12px] text-ink-muted">{m.unit}</span>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-1.5">
                    <span className="num text-[26px] font-semibold tracking-[-0.025em] text-ink leading-none">
                      {m.value}
                    </span>
                    <span className="num text-[12px] font-medium text-ink-muted">{m.unit}</span>
                  </div>
                )}
                <p className="num text-[11.5px] text-ink-muted mt-1.5 truncate">{m.sub}</p>
              </div>

              <div className="space-y-2.5">
                {m.pct !== null && (
                  <ProgressBar value={m.pct} tone={m.tone} label={m.label} />
                )}
                {!isEditing && m.actions.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {m.actions.map((act) => {
                      const ActIcon = act.icon || Plus;
                      return (
                        <button
                          key={act.label}
                          type="button"
                          disabled={saving}
                          onClick={act.onClick}
                          className="num h-8 rounded-[9px] bg-subtle hover:bg-accent-soft hover:text-accent border border-line/70 text-[11px] font-medium text-ink-secondary inline-flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                        >
                          {!act.label.startsWith('+') && !act.label.startsWith('−') && <ActIcon className="w-3 h-3" />}
                          {act.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Middle 2-Column Biometric Trends Row (lg+) — UNTOUCHED */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-4 items-stretch">
        <Card className="lg:col-span-6 p-5 space-y-4 flex flex-col">
          <SectionHeader
            title="Weight Trend"
            subtitle={`Last ${chartRange === '7d' ? '7' : '30'} logged entries`}
            action={
              weightStats.avg !== null && (
                <Badge tone="neutral" className="num">Avg {weightStats.avg} kg</Badge>
              )
            }
          />
          {formattedHistory.length > 0 ? (
            <div className="w-full h-64 min-w-0 flex-1">
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <AreaChart data={formattedHistory} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="displayDate" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  {weightStats.avg !== null && (
                    <ReferenceLine y={weightStats.avg} stroke="#8E94A8" strokeDasharray="4 4" strokeOpacity={0.7} />
                  )}
                  <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v} kg`} />} />
                  <Area
                    type="monotone"
                    dataKey="weight"
                    name="Weight"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fill="url(#weightFill)"
                    dot={{ r: 3, fill: 'var(--bg-surface)', stroke: '#2563EB', strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: '#2563EB', strokeWidth: 0 }}
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState compact icon={TrendingUp} title="No weight history yet" description="Log your weight to visualize progress." />
          )}
        </Card>

        <Card className="lg:col-span-6 p-5 space-y-4 flex flex-col">
          <SectionHeader
            title="Steps Trend"
            subtitle={`Daily activity vs ${stepGoal.toLocaleString('en-IN')} goal`}
            action={
              <Badge tone="success" className="num">Goal {(stepGoal / 1000).toFixed(0)}k</Badge>
            }
          />
          {formattedHistory.length > 0 ? (
            <div className="w-full h-64 min-w-0 flex-1">
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <AreaChart data={formattedHistory} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="stepsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="displayDate" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  <YAxis axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} tickFormatter={(v) => `${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                  <ReferenceLine y={stepGoal} stroke="#059669" strokeDasharray="4 4" strokeOpacity={0.65} />
                  <Tooltip content={<ChartTooltip valueFormatter={(v) => `${Number(v).toLocaleString('en-IN')} steps`} />} />
                  <Area
                    type="monotone"
                    dataKey="totalSteps"
                    name="Steps"
                    stroke="#059669"
                    strokeWidth={2.5}
                    fill="url(#stepsFill)"
                    dot={{ r: 3, fill: 'var(--bg-surface)', stroke: '#059669', strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: '#059669', strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState compact icon={Footprints} title="No steps logged yet" description="Use +500 steps to start tracking today." />
          )}
        </Card>
      </div>

      {/* Bottom Desktop Quick-Log Bar + Recent Health Logs Table */}
      <Card padding="md" className="hidden lg:block space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[14.5px] font-semibold text-ink">Quick-Log Today&apos;s Metrics</h3>
            <p className="text-[12px] text-ink-muted">Update any field below and save in under 5 seconds.</p>
          </div>
          <Badge tone="neutral" className="num">
            <CalendarDays className="w-3 h-3" /> Today
          </Badge>
        </div>

        <form onSubmit={handleQuickBarSubmit} className="grid grid-cols-6 gap-2.5 items-end">
          {[
            { key: 'caloriesConsumed', label: 'Calories In', placeholder: String(caloriesIn) },
            { key: 'caloriesBurned', label: 'Burned', placeholder: String(caloriesOut) },
            { key: 'totalSteps', label: 'Steps', placeholder: String(todayData.totalSteps || 0) },
            { key: 'workoutDuration', label: 'Workout (m)', placeholder: String(workoutMin) },
            { key: 'weight', label: 'Weight (kg)', placeholder: todayData.weight ? String(todayData.weight) : 'e.g. 72.5', step: '0.1' },
          ].map((f) => (
            <div key={f.key} className="space-y-1">
              <label className="block text-[11px] font-medium text-ink-secondary">{f.label}</label>
              <input
                type="number"
                step={f.step || '1'}
                min="0"
                placeholder={f.placeholder}
                value={quickDraft[f.key]}
                onChange={(e) => setQuickDraft((prev) => ({ ...prev, [f.key]: e.target.value }))}
                className="ds-input num !h-9 text-[13px]"
              />
            </div>
          ))}
          <Button type="submit" size="sm" loading={saving} leftIcon={Check} className="!h-9 w-full">
            Log Today
          </Button>
        </form>
      </Card>

      <Card className="hidden lg:block overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
          <h3 className="text-[14.5px] font-semibold text-ink">Recent Health Logs</h3>
          <span className="num text-[11.5px] text-ink-muted">{tableRows.length} entries</span>
        </div>
        {tableRows.length > 0 ? (
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-surface/95 backdrop-blur-sm border-b border-line">
                <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 pl-5 pr-3">Date</th>
                  <th className="py-2.5 px-3 text-right">Calories In</th>
                  <th className="py-2.5 px-3 text-right">Burned</th>
                  <th className="py-2.5 px-3 text-right">Steps</th>
                  <th className="py-2.5 px-3 text-right">Workout</th>
                  <th className="py-2.5 px-3 text-right">Weight</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Goal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {tableRows.map((row, idx) => {
                  const hitSteps = (Number(row.totalSteps) || 0) >= (Number(row.dailyStepGoal) || stepGoal);
                  return (
                    <tr key={row._id || `${row.date}-${idx}`} className="hover:bg-subtle/40 transition-colors">
                      <td className="py-2.5 pl-5 pr-3 num text-[12.5px] font-medium text-ink whitespace-nowrap">
                        {new Date(row.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                      </td>
                      <td className="py-2.5 px-3 text-right num text-[12.5px] text-ink-secondary">
                        {(Number(row.caloriesConsumed) || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right num text-[12.5px] text-ink-secondary">
                        {(Number(row.caloriesBurned) || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right num text-[12.5px] font-semibold text-ink">
                        {(Number(row.totalSteps) || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right num text-[12.5px] text-ink-secondary">
                        {Number(row.workoutDuration) || 0} min
                      </td>
                      <td className="py-2.5 px-3 text-right num text-[12.5px] font-medium text-ink">
                        {row.weight ? `${row.weight} kg` : '—'}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right">
                        <Badge tone={hitSteps ? 'success' : 'neutral'}>
                          {hitSteps ? 'Steps Hit' : 'In Progress'}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-[12.5px] text-ink-muted">
            No health logs recorded yet.
          </div>
        )}
      </Card>
    </PageContainer>
  );
};

export default HealthDashboard;
