import React, { useState, useMemo } from 'react';
import {
  Flame, Footprints, Timer, Scale, TrendingUp, Plus, Check, Minus, CalendarDays
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine
} from 'recharts';
import useHealthData from '../hooks/useHealthData';
import HealthSkeleton from '../components/health/HealthSkeleton';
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
    const next = Math.max(0, Number(((Number(todayData[field]) || 0) + delta).toFixed(field === 'weight' ? 1 : 0)));
    persist({ [field]: next });
  };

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

      {/* Top 4-Column Vital Cards with Fast Micro-Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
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

      {/* Middle 2-Column Biometric Trends Row (ChartKit.jsx + Goal ReferenceLines) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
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
