import React from 'react';
import { LineChart, Line, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const HabitStats = ({ trendData }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const chartColor = isDark ? '#3B82F6' : '#2563EB';
  const textColor = isDark ? '#6B728A' : '#8E94A8';
  const tooltipBg = isDark ? '#161C29' : '#FFFFFF';
  const tooltipBorder = isDark ? '#263147' : '#E4EAF3';
  const tooltipText = isDark ? '#F3F5FA' : '#141522';

  return (
    <div className="bento-card p-5 sm:p-6 flex flex-col gap-4 relative overflow-hidden min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[16px] font-bold text-ink tracking-tight">Weekly Momentum</h3>
          <p className="text-[12px] text-ink-muted mt-0.5">Your consistency over the last 7 days.</p>
        </div>
        <div className="w-9 h-9 rounded-2xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
          <Activity className="w-4 h-4" />
        </div>
      </div>

      <div className="w-full min-w-0" style={{ height: 176 }}>
        <ResponsiveContainer width="100%" height={176}>
          <LineChart data={trendData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: textColor, fontSize: 11, fontWeight: 500 }}
              dy={8}
            />
            <Tooltip
              contentStyle={{
                borderRadius: '12px',
                border: `1px solid ${tooltipBorder}`,
                backgroundColor: tooltipBg,
                boxShadow: '0 10px 28px rgba(20,21,34,0.12)',
                color: tooltipText,
                fontSize: '12px',
                fontWeight: 600,
              }}
              itemStyle={{ color: tooltipText }}
              cursor={{ stroke: isDark ? '#263147' : '#E2EAF8', strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="completed"
              stroke={chartColor}
              strokeWidth={3}
              dot={{ r: 3.5, fill: chartColor, strokeWidth: 2, stroke: isDark ? '#161C29' : '#FFFFFF' }}
              activeDot={{ r: 5.5, fill: chartColor, stroke: isDark ? '#FFFFFF' : chartColor, strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default HabitStats;
