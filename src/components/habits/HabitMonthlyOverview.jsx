import React, { useMemo } from 'react';
import { BarChart2, Calendar, Check, Minus } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, Cell, Tooltip, CartesianGrid, XAxis } from 'recharts';
import { Card, Badge, ChartTooltip, CHART_GRID_PROPS, CHART_AXIS_TICK } from '../ui/ds';
import { getHabitDailySummary, getHabitTrackingType, getTodayStr } from '../../utils/habitUtils';

const HabitMonthlyOverview = ({
  leaderboardMonth,
  setLeaderboardMonth,
  monthlyStats = [],
  habits = [],
  activeHabitsCount,
  toggleHabitDate,
  openLogModal,
}) => {
  const todayStr = getTodayStr();

  const realTimeConsistency = useMemo(() => {
    if (!monthlyStats || monthlyStats.length === 0) return 0;
    const validDays = monthlyStats.filter((stat) => stat.date <= todayStr);
    if (validDays.length === 0) return 0;
    const total = validDays.reduce((acc, curr) => acc + (curr.percent || 0), 0);
    return Math.round(total / validDays.length);
  }, [monthlyStats, todayStr]);

  const selectedDate = new Date(`${leaderboardMonth}-01T00:00:00`);
  const monthLabel = Number.isNaN(selectedDate.getTime())
    ? leaderboardMonth
    : selectedDate.toLocaleString('default', { month: 'long', year: 'numeric' });

  const dayMetaList = useMemo(() => {
    return monthlyStats.map((stat) => {
      const dt = new Date(`${stat.date}T00:00:00`);
      const dayOfWeek = dt.getDay();
      return {
        ...stat,
        weekdayShort: dt.toLocaleDateString('en-US', { weekday: 'narrow' }),
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
        isToday: stat.date === todayStr,
        isFuture: stat.date > todayStr,
      };
    });
  }, [monthlyStats, todayStr]);

  const validDayCount = useMemo(
    () => Math.max(1, dayMetaList.filter((d) => !d.isFuture).length),
    [dayMetaList]
  );

  return (
    <Card padding="md" className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
            <BarChart2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-[15.5px] text-ink leading-tight">Monthly Matrix</h3>
            <p className="text-ink-muted text-[12px] mt-0.5">
              {monthLabel} · <span className="num font-medium text-ink">{realTimeConsistency}%</span> avg consistency across{' '}
              <span className="num font-medium text-ink">{activeHabitsCount}</span> habits
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <Badge tone={realTimeConsistency >= 80 ? 'success' : 'accent'} className="num hidden sm:inline-flex">
            {realTimeConsistency}% Month Pace
          </Badge>
          <div className="relative flex-1 sm:flex-initial">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted pointer-events-none" />
            <input
              type="month"
              value={leaderboardMonth}
              onChange={(e) => setLeaderboardMonth(e.target.value)}
              aria-label="Select month"
              className="ds-input num pl-9 pr-3 font-medium cursor-pointer w-full sm:w-auto"
            />
          </div>
        </div>
      </div>

      {/* MOBILE HORIZONTALLY SCROLLABLE MATRIX (Sticky Left Column, Zero Page Overflow) */}
      <div className="lg:hidden border border-line rounded-2xl overflow-hidden bg-surface">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full border-collapse text-center">
            <thead>
              <tr className="border-b border-line bg-subtle/50 text-[9.5px] font-semibold uppercase text-ink-muted">
                <th className="sticky left-0 z-20 min-w-[126px] max-w-[136px] text-left py-2 px-3 bg-subtle border-r border-line">
                  Habit
                </th>
                {dayMetaList.map((d) => (
                  <th
                    key={d.date}
                    className={`min-w-[32px] py-1.5 px-0.5 ${
                      d.isToday ? 'bg-accent-soft text-accent' : ''
                    }`}
                  >
                    <div className="flex flex-col items-center leading-tight">
                      <span className="text-[8px] opacity-75">{d.weekdayShort}</span>
                      <span className="num text-[10.5px] font-bold">{d.day}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/80">
              {habits.map((habit) => {
                const type = getHabitTrackingType(habit);
                const doneInMonth = dayMetaList.filter(
                  (d) => !d.isFuture && habit.completedDates?.includes(d.date)
                ).length;
                const pct = Math.round((doneInMonth / validDayCount) * 100);

                return (
                  <tr key={habit._id}>
                    <td className="sticky left-0 z-10 text-left py-2 px-3 bg-surface border-r border-line max-w-[136px]">
                      <div className="text-[12px] font-semibold text-ink truncate">{habit.title}</div>
                      <div className="num text-[10px] font-medium text-ink-muted">{pct}%</div>
                    </td>
                    {dayMetaList.map((d) => {
                      const summary = getHabitDailySummary(habit, d.date);
                      const isDone = summary.status === 'completed';
                      const isPartial = summary.status === 'partial';
                      const isOver = summary.status === 'over';

                      return (
                        <td key={d.date} className={`p-1 ${d.isToday ? 'bg-accent-soft/40' : ''}`}>
                          <button
                            type="button"
                            disabled={d.isFuture}
                            onClick={() => {
                              if (d.isFuture) return;
                              if (type === 'boolean' && toggleHabitDate) toggleHabitDate(habit._id, d.date);
                              else if (openLogModal) openLogModal(habit, d.date);
                            }}
                            aria-label={`${habit.title} ${d.date}`}
                            className={`w-7 h-7 mx-auto rounded-[7px] flex items-center justify-center active:scale-90 transition-transform ${
                              d.isFuture
                                ? 'bg-transparent cursor-default'
                                : isDone
                                ? 'bg-emerald-500 text-white'
                                : isPartial
                                ? 'bg-accent/25 text-accent border border-accent/40'
                                : isOver
                                ? 'bg-negative-soft text-negative border border-negative/35'
                                : 'bg-subtle/90'
                            }`}
                          >
                            {isDone ? (
                              <Check className="w-3.5 h-3.5" strokeWidth={3} />
                            ) : isPartial || isOver ? (
                              <Minus className="w-3 h-3" strokeWidth={3} />
                            ) : null}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              {habits.length === 0 && (
                <tr>
                  <td colSpan={dayMetaList.length + 1} className="py-8 text-[12.5px] text-ink-muted">
                    Add habits to view your monthly matrix.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DESKTOP GITHUB / NOTION GLASS PRECISION MATRIX (Habit × Days) */}
      <div className="hidden lg:block bento-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-center">
            <thead>
              <tr className="border-b border-line/70 bg-white/55 dark:bg-white/[0.03] backdrop-blur-xl text-[10px] font-semibold uppercase text-ink-muted">
                <th className="sticky left-0 z-20 min-w-[210px] max-w-[230px] text-left py-2.5 px-4 bg-white/85 dark:bg-[#161E30]/90 backdrop-blur-xl border-r border-line/70">
                  Habit
                </th>
                {dayMetaList.map((d) => (
                  <th
                    key={d.date}
                    className={`min-w-[30px] py-2 px-0.5 ${
                      d.isToday
                        ? 'bg-accent-soft text-accent'
                        : d.isWeekend
                        ? 'bg-subtle/85 text-ink-muted'
                        : ''
                    }`}
                  >
                    <div className="flex flex-col items-center leading-tight">
                      <span className="text-[8.5px] opacity-75">{d.weekdayShort}</span>
                      <span className="num text-[11px] font-semibold">{d.day}</span>
                    </div>
                  </th>
                ))}
                <th className="sticky right-0 z-20 min-w-[66px] text-right py-2.5 px-3 bg-subtle border-l border-line">
                  Rate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/80">
              {habits.map((habit) => {
                const type = getHabitTrackingType(habit);
                const doneInMonth = dayMetaList.filter(
                  (d) => !d.isFuture && habit.completedDates?.includes(d.date)
                ).length;
                const pct = Math.round((doneInMonth / validDayCount) * 100);

                return (
                  <tr key={habit._id} className="hover:bg-accent/[0.04] dark:hover:bg-white/[0.03] transition-colors">
                    <td className="sticky left-0 z-10 text-left py-2.5 px-4 bg-white/85 dark:bg-[#161E30]/90 backdrop-blur-xl border-r border-line/70">
                      <div className="text-[12.5px] font-semibold text-ink truncate max-w-[200px]" title={habit.title}>
                        {habit.title}
                      </div>
                    </td>
                    {dayMetaList.map((d) => {
                      const summary = getHabitDailySummary(habit, d.date);
                      const isDone = summary.status === 'completed';
                      const isPartial = summary.status === 'partial';
                      const isOver = summary.status === 'over';

                      return (
                        <td
                          key={d.date}
                          className={`p-1 ${
                            d.isToday
                              ? 'bg-accent-soft/45'
                              : d.isWeekend
                              ? 'bg-subtle/55'
                              : ''
                          }`}
                        >
                          <button
                            type="button"
                            disabled={d.isFuture}
                            title={`${habit.title} · ${d.date}: ${summary.tooltip || (isDone ? 'Completed' : 'Not logged')}`}
                            onClick={() => {
                              if (d.isFuture) return;
                              if (type === 'boolean' && toggleHabitDate) toggleHabitDate(habit._id, d.date);
                              else if (openLogModal) openLogModal(habit, d.date);
                            }}
                            className={`w-6 h-6 mx-auto rounded-[6px] flex items-center justify-center transition-all ${
                              d.isFuture
                                ? 'bg-transparent cursor-default'
                                : isDone
                                ? 'bg-emerald-500 text-white hover:opacity-90'
                                : isPartial
                                ? 'bg-accent/25 text-accent border border-accent/40 hover:bg-accent/35'
                                : isOver
                                ? 'bg-negative-soft text-negative border border-negative/35'
                                : 'bg-subtle/80 text-transparent hover:border hover:border-accent/50'
                            }`}
                          >
                            {isDone ? (
                              <Check className="w-3 h-3" strokeWidth={3} />
                            ) : isPartial || isOver ? (
                              <Minus className="w-3 h-3" strokeWidth={3} />
                            ) : null}
                          </button>
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-10 text-right py-2.5 px-3 bg-surface border-l border-line">
                      <span
                        className={`num text-[12px] font-semibold ${
                          pct >= 80 ? 'text-positive' : pct >= 50 ? 'text-accent' : 'text-ink-muted'
                        }`}
                      >
                        {pct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
              {habits.length === 0 && (
                <tr>
                  <td colSpan={dayMetaList.length + 2} className="py-10 text-[13px] text-ink-muted">
                    Add habits to view your monthly contribution matrix.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Legend Footer */}
        <div className="px-4 py-2.5 bg-subtle/40 border-t border-line flex items-center justify-between text-[11px] text-ink-muted">
          <span>Shaded columns denote weekends · Click any cell to toggle or log</span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-[4px] bg-emerald-500" /> Done
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-[4px] bg-accent/25 border border-accent/40" /> Partial
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-[4px] bg-negative-soft border border-negative/35" /> Over limit
            </span>
          </div>
        </div>
      </div>

      {/* Daily Completion Bar Strip */}
      <div className="space-y-2">
        <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">
          Daily Completion Count
        </div>
        <div className="w-full h-36 rounded-2xl border border-line bg-subtle/25 p-3">
          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
            <BarChart data={monthlyStats} margin={{ top: 4, right: 6, left: 6, bottom: 0 }} barCategoryGap={6}>
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} interval={1} />
              <Tooltip
                cursor={{ fill: 'var(--bg-subtle)', opacity: 0.5 }}
                content={<ChartTooltip valueFormatter={(val, entry) => `${val}/${entry?.payload?.goal || activeHabitsCount} (${entry?.payload?.percent || 0}%)`} />}
              />
              <Bar dataKey="completed" name="Done" radius={[4, 4, 0, 0]} maxBarSize={18}>
                {monthlyStats.map((entry, idx) => (
                  <Cell
                    key={`cell-${idx}`}
                    fill={entry.goal > 0 && entry.completed >= entry.goal ? '#059669' : '#2563EB'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  );
};

export default HabitMonthlyOverview;
