import React from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Activity } from 'lucide-react';
import { Card, ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS } from '../ui/ds';

const HabitStats = ({ trendData = [] }) => (
  <Card padding="md" className="flex flex-col gap-3 min-w-0 h-full">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="text-[14.5px] font-semibold text-ink leading-tight">Weekly Momentum</h3>
        <p className="text-[11.5px] text-ink-muted mt-0.5">Habits completed over the last 7 days</p>
      </div>
      <div className="w-8 h-8 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
        <Activity className="w-4 h-4" />
      </div>
    </div>

    <div className="w-full min-w-0 flex-1" style={{ height: 156 }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
        <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="habitMomentumGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid {...CHART_GRID_PROPS} />
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} dy={4} />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
          <Tooltip
            content={<ChartTooltip valueFormatter={(val) => `${val} done`} />}
          />
          <Area
            type="monotone"
            dataKey="completed"
            name="Completed"
            stroke="#2563EB"
            strokeWidth={2.5}
            fill="url(#habitMomentumGrad)"
            dot={{ r: 3.5, fill: 'var(--bg-surface)', stroke: '#2563EB', strokeWidth: 2 }}
            activeDot={{ r: 5.5, fill: '#2563EB', strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  </Card>
);

export default HabitStats;
