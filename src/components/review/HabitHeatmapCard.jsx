import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Card, SectionHeader } from '../ui/ds';
import { buildHeatmapWeeks } from './reviewUtils';

const HEAT_CLASSES = [
  'bg-subtle',
  'bg-accent/20',
  'bg-accent/45',
  'bg-accent/70',
  'bg-accent',
];

/**
 * HabitHeatmapCard — 10-week Habit Consistency Heatmap + compact daily execution bar chart.
 */
const HabitHeatmapCard = ({ habits = [], chartData = [] }) => {
  const weeks = useMemo(() => buildHeatmapWeeks(habits, 10), [habits]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* 10-week Habit Consistency Heatmap */}
      <Card className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-4">
        <SectionHeader
          title="Habit Consistency Heatmap"
          subtitle="Last 10 weeks across all active habits"
        />

        <div className="overflow-x-auto no-scrollbar py-1">
          <div className="inline-flex gap-1.5">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1.5">
                {week.map((cell) => (
                  <div
                    key={cell.key}
                    title={`${cell.dateLabel}: ${cell.done}/${cell.total} habits`}
                    className={`w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-[4px] transition-colors ${HEAT_CLASSES[cell.level]}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-ink-muted pt-1 border-t border-line">
          <span>Less</span>
          <div className="flex items-center gap-1">
            {HEAT_CLASSES.map((cls, i) => (
              <span key={i} className={`w-3 h-3 rounded-[3px] ${cls}`} />
            ))}
          </div>
          <span>More</span>
        </div>
      </Card>

      {/* Mon-Sun Routine vs Habits Bar Chart */}
      <Card className="lg:col-span-7 p-4 sm:p-5 flex flex-col gap-4">
        <SectionHeader
          title="Daily Execution"
          subtitle="Completed routines vs habits for the selected week"
        />
        <div className="w-full h-52 min-w-0">
          <ResponsiveContainer width="100%" height={208} minWidth={0}>
            <BarChart data={chartData} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--text-muted)', fontSize: 11.5, fontWeight: 500 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="Routine" fill="#2563EB" radius={[5, 5, 0, 0]} />
              <Bar dataKey="Habits" fill="#059669" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};

export default HabitHeatmapCard;
