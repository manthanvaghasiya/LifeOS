import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine,
} from 'recharts';
import { Trophy } from 'lucide-react';
import { Card, SectionHeader, ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS } from '../ui/ds';
import { computeHealthPersonalBests, formatLiters } from './healthUtils';

const METRICS = [
  { id: 'steps', label: 'Steps', key: 'totalSteps', color: '#059669', gradId: 'hStepsG', fmt: (v) => `${Number(v).toLocaleString('en-IN')} steps` },
  { id: 'water', label: 'Water', key: 'waterMl', color: '#2563EB', gradId: 'hWaterG', fmt: (v) => formatLiters(v) },
  { id: 'sleep', label: 'Sleep', key: 'sleepHours', color: '#7C3AED', gradId: 'hSleepG', fmt: (v) => `${v} hrs` },
  { id: 'workout', label: 'Workout', key: 'workoutDuration', color: '#D97706', gradId: 'hWorkG', fmt: (v) => `${v} min` },
  { id: 'weight', label: 'Weight', key: 'weight', color: '#E11D48', gradId: 'hWeightG', fmt: (v) => `${v} kg` },
];

const HealthTrendsCard = ({ historyData = [], historyDays, onChangeDays, todayData = {} }) => {
  const [metricId, setMetricId] = useState('steps');
  const active = METRICS.find((m) => m.id === metricId) || METRICS[0];

  const chartData = useMemo(
    () =>
      historyData.map((d) => ({
        ...d,
        displayDate: new Date(d.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      })),
    [historyData]
  );

  const refGoal =
    metricId === 'steps'
      ? Number(todayData.dailyStepGoal) || 10000
      : metricId === 'water'
      ? Number(todayData.waterGoalMl) || 3000
      : metricId === 'sleep'
      ? Number(todayData.sleepGoalHours) || 7.5
      : metricId === 'workout'
      ? Number(todayData.workoutGoalMin) || 45
      : null;

  const prs = useMemo(() => computeHealthPersonalBests(historyData), [historyData]);

  return (
    <Card className="p-5 flex flex-col gap-4 h-full">
      <SectionHeader
        title="Health Trends"
        subtitle={`Last ${historyDays} days biometric momentum`}
        action={
          <div className="inline-flex items-center p-0.5 rounded-lg bg-subtle border border-line">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChangeDays(d)}
                className={`num h-7 px-2.5 rounded-md text-[11.5px] font-semibold transition-colors ${
                  historyDays === d ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        }
      />

      {/* Metric Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {METRICS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMetricId(m.id)}
            className={`h-8 px-3 rounded-full text-[12px] font-semibold border whitespace-nowrap transition-colors ${
              metricId === m.id
                ? 'bg-ink text-surface border-ink'
                : 'bg-surface text-ink-secondary border-line hover:text-ink'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Smooth Area Chart */}
      <div className="w-full h-[220px] min-w-0">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[13px] text-ink-muted">
            Log a day of health metrics to unlock trend charts.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id={active.gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={active.color} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={active.color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis dataKey="displayDate" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} minTickGap={18} />
              <YAxis axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} width={44} />
              <Tooltip content={<ChartTooltip valueFormatter={active.fmt} />} />
              {refGoal && (
                <ReferenceLine
                  y={refGoal}
                  stroke={active.color}
                  strokeDasharray="4 4"
                  strokeOpacity={0.55}
                />
              )}
              <Area
                type="monotone"
                dataKey={active.key}
                name={active.label}
                stroke={active.color}
                strokeWidth={2.25}
                fill={`url(#${active.gradId})`}
                connectNulls
                activeDot={{ r: 5, fill: '#FFFFFF', stroke: active.color, strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Real Personal Bests Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-line">
        {[
          { label: 'Best Steps', value: prs.bestSteps > 0 ? prs.bestSteps.toLocaleString('en-IN') : '—' },
          { label: 'Avg Sleep', value: prs.avgSleep > 0 ? `${prs.avgSleep}h` : '—' },
          { label: 'Longest Workout', value: prs.longestWorkout > 0 ? `${prs.longestWorkout}m` : '—' },
          { label: 'Hydrated Days', value: `${prs.hydratedDays}/${prs.loggedDays || 0}` },
        ].map((pr) => (
          <div key={pr.label} className="px-3 py-2 rounded-xl bg-subtle/65 border border-line/60">
            <div className="inline-flex items-center gap-1 text-[10.5px] font-medium text-ink-muted">
              <Trophy className="w-2.5 h-2.5 text-warning" />
              {pr.label}
            </div>
            <div className="num text-[14.5px] font-bold text-ink mt-0.5">{pr.value}</div>
          </div>
        ))}
      </div>
    </Card>
  );
};

export default HealthTrendsCard;
