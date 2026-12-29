import React, { useMemo } from 'react';
import {
  Trophy, AlertTriangle, ArrowDownRight, CheckCircle2, AlertCircle, BarChart3, TrendingUp
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { Card, Badge, ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS } from '../ui/ds';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const HabitAnalysis = ({
  topHabitsMonthly = [],
  auditData = [],
  daysInLeaderboardMonth = 30,
  monthlyStats = [],
  habits = [],
}) => {
  // Strongest vs Weakest Weekday Breakdown (real completedDates math)
  const weekdayData = useMemo(() => {
    const counts = Array(7).fill(0);
    const totalPerDay = Array(7).fill(0);
    const todayStr = new Date().toLocaleDateString('en-CA');

    const validDays = monthlyStats.filter((s) => s.date <= todayStr);
    validDays.forEach((s) => {
      const dt = new Date(`${s.date}T00:00:00`);
      const jsDay = dt.getDay(); // 0=Sun..6=Sat
      const idx = jsDay === 0 ? 6 : jsDay - 1; // 0=Mon..6=Sun
      counts[idx] += s.completed || 0;
      totalPerDay[idx] += s.goal || habits.length || 0;
    });

    const rows = WEEKDAYS.map((day, idx) => ({
      day,
      rate: totalPerDay[idx] > 0 ? Math.round((counts[idx] / totalPerDay[idx]) * 100) : 0,
    }));

    const maxRate = Math.max(...rows.map((r) => r.rate), 0);
    const minRate = Math.min(...rows.map((r) => r.rate));
    return { rows, maxRate, minRate };
  }, [monthlyStats, habits.length]);

  const trendSeries = useMemo(() => {
    const todayStr = new Date().toLocaleDateString('en-CA');
    return monthlyStats
      .filter((s) => s.date <= todayStr)
      .map((s) => ({ day: s.day, Rate: s.percent || 0 }));
  }, [monthlyStats]);

  const strongest = weekdayData.rows.find((r) => r.rate === weekdayData.maxRate && weekdayData.maxRate > 0);
  const weakest = weekdayData.rows.find((r) => r.rate === weekdayData.minRate && weekdayData.maxRate > weekdayData.minRate);

  return (
    <div className="space-y-4">
      {/* Side-by-Side Analytics Charts (ChartKit.jsx) */}
      {monthlyStats.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <Card padding="md" className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[14.5px] font-semibold text-ink inline-flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-accent" /> Consistency Trend (%)
                </h3>
                <p className="text-[11.5px] text-ink-muted mt-0.5">Daily completion rate month-to-date</p>
              </div>
              <Badge tone="accent" className="num">{trendSeries.length} days</Badge>
            </div>
            <div className="w-full h-44 lg:h-52">
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <AreaChart data={trendSeries} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="habitTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} tickFormatter={(v) => `${v}%`} />
                  <Tooltip content={<ChartTooltip valueFormatter={(val) => `${val}%`} />} />
                  <Area
                    type="monotone"
                    dataKey="Rate"
                    name="Consistency"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fill="url(#habitTrendFill)"
                    dot={{ r: 3, fill: 'var(--bg-surface)', stroke: '#2563EB', strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: '#2563EB', strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card padding="md" className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[14.5px] font-semibold text-ink inline-flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-positive" /> Weekday Breakdown
                </h3>
                <p className="text-[11.5px] text-ink-muted mt-0.5">Strongest vs weakest days this month</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {strongest && <Badge tone="success">Best: {strongest.day}</Badge>}
                {weakest && <Badge tone="danger">Low: {weakest.day}</Badge>}
              </div>
            </div>
            <div className="w-full h-44 lg:h-52">
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <BarChart data={weekdayData.rows} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} tickFormatter={(v) => `${v}%`} />
                  <Tooltip
                    cursor={{ fill: 'var(--bg-subtle)', opacity: 0.5 }}
                    content={<ChartTooltip valueFormatter={(val) => `${val}%`} />}
                  />
                  <Bar dataKey="rate" name="Avg Rate" radius={[6, 6, 0, 0]} maxBarSize={34}>
                    {weekdayData.rows.map((entry) => {
                      let fill = '#2563EB';
                      if (weekdayData.maxRate > 0 && entry.rate === weekdayData.maxRate) fill = '#059669';
                      else if (weekdayData.maxRate > weekdayData.minRate && entry.rate === weekdayData.minRate) fill = '#E11D48';
                      return <Cell key={entry.day} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Leaderboard + Action Required */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <Card padding="lg" className="flex flex-col gap-5 h-full">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-warning-soft rounded-xl text-warning flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-[15px] text-ink leading-tight">Habit Leaderboard</h3>
              <p className="text-[12px] text-ink-muted mt-0.5">Your strongest recurring habits this month.</p>
            </div>
          </div>

          <div className="space-y-3.5 flex-1">
            {topHabitsMonthly.map((habit, index) => {
              const consistency = daysInLeaderboardMonth > 0
                ? Math.round((habit.monthlyCount / daysInLeaderboardMonth) * 100)
                : 0;
              let rankColor = 'bg-subtle text-ink-secondary';
              if (index === 0) rankColor = 'bg-amber-500/15 text-amber-600 dark:text-amber-400';
              if (index === 1) rankColor = 'bg-slate-200/80 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200';
              if (index === 2) rankColor = 'bg-orange-500/15 text-orange-600 dark:text-orange-400';

              return (
                <div key={habit._id} className="flex items-center gap-3">
                  <div className={`num w-7 h-7 rounded-full flex items-center justify-center font-bold text-[11.5px] ${rankColor} shrink-0`}>
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center gap-2 text-[13px] mb-1">
                      <span className="font-semibold text-ink truncate">{habit.title}</span>
                      <span className="num font-semibold text-ink-secondary shrink-0">{consistency}%</span>
                    </div>
                    <div className="w-full bg-subtle h-1.5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${consistency}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            {topHabitsMonthly.length === 0 && (
              <div className="text-center py-10 text-ink-muted text-[13px]">
                No monthly consistency data yet.
              </div>
            )}
          </div>
        </Card>

        <Card padding="lg" className="flex flex-col gap-5 h-full">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-negative-soft rounded-xl text-negative flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-[15px] text-ink leading-tight">Action Required</h3>
              <p className="text-[12px] text-ink-muted mt-0.5">Habits slipping below last month&apos;s pace.</p>
            </div>
          </div>

          <div className="flex-1">
            {auditData.length > 0 ? (
              <div className="space-y-2.5">
                {auditData.map((habit) => {
                  const isDropping = habit.diff < 0;
                  return (
                    <div
                      key={habit._id}
                      className="flex items-center justify-between gap-3 p-3.5 bg-negative-soft/55 border border-negative/15 rounded-2xl hover:border-negative/30 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-ink text-[13.5px] truncate">{habit.title}</div>
                        <div className="num text-[11.5px] text-negative font-medium mt-0.5">
                          {isDropping ? `Dropped by ${Math.abs(habit.diff)}% vs last month` : 'Below target pace'}
                        </div>
                      </div>
                      <span
                        className={`num inline-flex items-center gap-1 font-semibold text-[12px] px-2.5 py-1 rounded-full shrink-0 bg-surface border ${
                          isDropping ? 'text-negative border-negative/20' : 'text-warning border-warning/20'
                        }`}
                      >
                        {isDropping ? <ArrowDownRight className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                        {habit.currConsistency}%
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-8">
                <div className="w-11 h-11 bg-positive-soft rounded-2xl flex items-center justify-center mb-3">
                  <CheckCircle2 className="w-5 h-5 text-positive" />
                </div>
                <h4 className="font-semibold text-ink text-[14px] mb-1">All habits on track</h4>
                <p className="text-[12.5px] text-ink-muted max-w-[240px]">
                  No habits are slipping right now. Keep up the momentum.
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default HabitAnalysis;
