import React, { useMemo } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { Card, SectionHeader, ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS } from '../ui/ds';
import { buildHeatmapWeeks } from './reviewUtils';

const HEAT_CLASSES = [
  'bg-subtle',
  'bg-accent/20',
  'bg-accent/45',
  'bg-accent/70',
  'bg-accent',
];

/**
 * HabitHeatmapCard — Crisp 10-week uniform heatmap + ChartKit daily execution bar chart.
 */
const HabitHeatmapCard = ({ habits = [], chartData = [] }) => {
  const weeks = useMemo(() => buildHeatmapWeeks(habits, 10), [habits]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* 10-week Habit Consistency Heatmap */}
      <Card className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
        <SectionHeader
          title="Habit Consistency Heatmap"
          subtitle="Last 10 weeks across all active habits"
        />

        <div className="overflow-x-auto no-scrollbar py-2 flex justify-center lg:justify-start">
          <div className="inline-flex gap-2">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-2">
                {week.map((cell) => (
                  <div
                    key={cell.key}
                    title={`${cell.dateLabel}: ${cell.done}/${cell.total} habits`}
                    className={`w-[18px] h-[18px] sm:w-5 sm:h-5 rounded-[5px] transition-transform hover:scale-110 hover:ring-2 hover:ring-accent/35 cursor-default ${HEAT_CLASSES[cell.level]}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-ink-muted pt-2 border-t border-line">
          <span>Less</span>
          <div className="flex items-center gap-1.5">
            {HEAT_CLASSES.map((cls, i) => (
              <span key={i} className={`w-3.5 h-3.5 rounded-[4px] ${cls}`} />
            ))}
          </div>
          <span>More</span>
        </div>
      </Card>

      {/* Mon-Sun Routine vs Habits Bar Chart */}
      <Card className="lg:col-span-7 p-5 sm:p-6 flex flex-col gap-4">
        <SectionHeader
          title="Daily Execution"
          subtitle="Completed routines vs habits for the selected week"
          action={
            <div className="flex items-center gap-3 text-[11px] font-medium text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-[#2563EB]" /> Routine
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-[#059669]" /> Habits
              </span>
            </div>
          }
        />
        <div className="w-full h-56 min-w-0 flex-1">
          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
            <BarChart data={chartData} margin={{ top: 6, right: 6, left: -20, bottom: 0 }} barGap={5}>
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
              <Tooltip
                cursor={{ fill: 'var(--bg-subtle)', opacity: 0.5 }}
                content={<ChartTooltip valueFormatter={(val) => `${val} done`} />}
              />
              <Bar dataKey="Routine" fill="#2563EB" radius={[5, 5, 0, 0]} maxBarSize={26} />
              <Bar dataKey="Habits" fill="#059669" radius={[5, 5, 0, 0]} maxBarSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};

export default HabitHeatmapCard;
