import React, { useState } from 'react';
import { Flame, Footprints, Timer, Scale, TrendingUp, Plus, Check } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import useHealthData from '../hooks/useHealthData';
import HealthSkeleton from '../components/health/HealthSkeleton';
import { PageContainer, PageHeader, Card, Button, ProgressBar, SectionHeader, EmptyState } from '../components/ui/ds';

const HealthDashboard = () => {
  const { todayData, historyData, updateHealthData, loading } = useHealthData();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({});

  if (loading || !todayData) return <HealthSkeleton />;

  const remainingCalories =
    (todayData.dailyCalorieGoal || 0) - (todayData.caloriesConsumed || 0) + (todayData.caloriesBurned || 0);
  const caloriePercent = Math.min(
    ((todayData.caloriesConsumed || 0) / ((todayData.dailyCalorieGoal || 2000) + (todayData.caloriesBurned || 0))) * 100,
    100
  );
  const stepPercent = Math.min(
    ((todayData.totalSteps || 0) / (todayData.dailyStepGoal || 10000)) * 100,
    100
  );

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
        weight: Number(patch.weight ?? todayData.weight) || todayData.weight,
        dailyCalorieGoal: Number(patch.dailyCalorieGoal ?? todayData.dailyCalorieGoal) || todayData.dailyCalorieGoal,
        dailyStepGoal: Number(patch.dailyStepGoal ?? todayData.dailyStepGoal) || todayData.dailyStepGoal,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    await persist(formData);
    setIsEditing(false);
  };

  const quickBump = (field, delta) => {
    persist({ [field]: Math.max(0, (Number(todayData[field]) || 0) + delta) });
  };

  const formattedHistory = historyData.map((d) => {
    const dt = new Date(d.date);
    return {
      ...d,
      displayDate: dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    };
  });

  const metricCards = [
    {
      key: 'calories',
      label: 'Calories Remaining',
      value: remainingCalories.toLocaleString(),
      unit: 'kcal',
      sub: `${todayData.caloriesConsumed || 0} eaten · ${todayData.caloriesBurned || 0} burned`,
      pct: caloriePercent,
      tone: 'negative',
      icon: Flame,
      iconBg: 'bg-negative-soft text-negative',
      editField: 'caloriesConsumed',
      quickLabel: '+200 kcal',
      onQuick: () => quickBump('caloriesConsumed', 200),
    },
    {
      key: 'steps',
      label: 'Daily Steps',
      value: (todayData.totalSteps || 0).toLocaleString(),
      unit: `/ ${(todayData.dailyStepGoal || 10000).toLocaleString()}`,
      sub: `${Math.round(stepPercent)}% of daily goal`,
      pct: stepPercent,
      tone: 'positive',
      icon: Footprints,
      iconBg: 'bg-positive-soft text-positive',
      editField: 'totalSteps',
      quickLabel: '+500 steps',
      onQuick: () => quickBump('totalSteps', 500),
    },
    {
      key: 'workout',
      label: 'Workout Time',
      value: String(todayData.workoutDuration || 0),
      unit: 'min',
      sub: 'Active movement logged today',
      pct: Math.min(((todayData.workoutDuration || 0) / 45) * 100, 100),
      tone: 'accent',
      icon: Timer,
      iconBg: 'bg-accent-soft text-accent',
      editField: 'workoutDuration',
      quickLabel: '+15 min',
      onQuick: () => quickBump('workoutDuration', 15),
    },
    {
      key: 'weight',
      label: 'Current Weight',
      value: todayData.weight ? String(todayData.weight) : '—',
      unit: 'kg',
      sub: 'Update daily for trend accuracy',
      pct: null,
      tone: 'warning',
      icon: Scale,
      iconBg: 'bg-warning-soft text-warning',
      editField: 'weight',
      quickLabel: null,
      onQuick: null,
    },
  ];

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Personal · Wellness"
        title="Health"
        subtitle="Calories, daily steps, workout time, and weight history."
        secondaryActions={
          isEditing && (
            <Button variant="secondary" onClick={() => setIsEditing(false)}>Cancel</Button>
          )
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

      {/* Minimal Metric Cards with Fast +1 / Quick-Log Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {metricCards.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.key} padding="md" className="flex flex-col justify-between gap-3">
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
                <p className="text-[11.5px] text-ink-muted mt-1.5 truncate">{m.sub}</p>
              </div>

              <div className="space-y-2.5">
                {m.pct !== null && (
                  <ProgressBar value={m.pct} tone={m.tone} label={m.label} />
                )}
                {!isEditing && m.quickLabel && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={m.onQuick}
                    className="num w-full h-8 rounded-[9px] bg-subtle hover:bg-accent-soft hover:text-accent border border-line/70 text-[11.5px] font-medium text-ink-secondary inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <Plus className="w-3 h-3" /> {m.quickLabel}
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Smooth Area Chart: Weight & Activity Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 p-5 space-y-4">
          <SectionHeader title="Weight Trend" subtitle="Last 30 logged entries" />
          {formattedHistory.length > 0 ? (
            <div className="w-full h-64 min-w-0">
              <ResponsiveContainer width="100%" height={256} minWidth={0}>
                <AreaChart data={formattedHistory} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="displayDate" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="weight" stroke="#2563EB" strokeWidth={2} fill="url(#weightFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState compact icon={TrendingUp} title="No weight history yet" description="Log your weight to visualize progress." />
          )}
        </Card>

        <Card className="lg:col-span-5 p-5 space-y-4">
          <SectionHeader title="Steps Trend" subtitle="Recent daily activity" />
          {formattedHistory.length > 0 ? (
            <div className="w-full h-64 min-w-0">
              <ResponsiveContainer width="100%" height={256} minWidth={0}>
                <AreaChart data={formattedHistory} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="stepsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="displayDate" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="totalSteps" stroke="#059669" strokeWidth={2} fill="url(#stepsFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState compact icon={Footprints} title="No steps logged yet" description="Use +500 steps to start tracking today." />
          )}
        </Card>
      </div>
    </PageContainer>
  );
};

export default HealthDashboard;
