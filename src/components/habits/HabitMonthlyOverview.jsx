import React, { useMemo } from 'react';
import { BarChart2, Layers, Activity, Calendar } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, Cell, Tooltip } from 'recharts';

const HabitMonthlyOverview = ({ leaderboardMonth, setLeaderboardMonth, monthlyStats = [], activeHabitsCount }) => {
  const realTimeConsistency = useMemo(() => {
    if (!monthlyStats || monthlyStats.length === 0) return 0;
    const todayStr = new Date().toLocaleDateString('en-CA');
    const validDays = monthlyStats.filter((stat) => {
      const statDateStr = new Date(stat.date).toLocaleDateString('en-CA');
      return statDateStr <= todayStr;
    });
    if (validDays.length === 0) return 0;
    const total = validDays.reduce((acc, curr) => acc + (curr.percent || 0), 0);
    return Math.round(total / validDays.length);
  }, [monthlyStats]);

  const COLUMN_WIDTH = 44;
  const STICKY_WIDTH = 96;
  const CHART_WIDTH = Math.max(monthlyStats.length * COLUMN_WIDTH, 560);

  const selectedDate = new Date(`${leaderboardMonth}-01T00:00:00`);
  const monthLabel = Number.isNaN(selectedDate.getTime())
    ? leaderboardMonth
    : selectedDate.toLocaleString('default', { month: 'long' });
  const yearLabel = Number.isNaN(selectedDate.getTime()) ? '' : selectedDate.getFullYear();

  return (
    <div className="bento-card p-5 sm:p-6 space-y-5">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
            <BarChart2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-[16px] text-ink leading-tight">Monthly Deep Dive</h3>
            <p className="text-ink-muted text-[12px] mt-0.5">Analyze your daily consistency trend.</p>
          </div>
        </div>

        <div className="relative w-full sm:w-auto">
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

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* LEFT: SOLID BLUE SUMMARY CARD (matches SpotlightXpCard) */}
        <div className="lg:col-span-1 rounded-3xl bg-[#2563EB] text-white p-6 flex flex-col justify-between shadow-[0_14px_34px_rgba(37,99,235,0.26)] relative overflow-hidden min-h-[210px]">
          <div className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-10 -left-10 w-24 h-24 rounded-full bg-sky-300/15" />

          <div className="relative z-10">
            <div className="text-white/75 text-[10.5px] font-bold uppercase tracking-widest mb-1.5">
              Selected Month
            </div>
            <h4 className="text-[24px] font-bold leading-tight text-white">{monthLabel}</h4>
            <span className="num text-white/75 text-[14px] font-medium">{yearLabel}</span>
          </div>

          <div className="relative z-10 mt-6 pt-5 border-t border-white/15">
            <div className="flex items-baseline gap-1">
              <span className="num text-[44px] font-bold tracking-tight leading-none">
                {realTimeConsistency}
              </span>
              <span className="text-[20px] font-semibold text-white/80">%</span>
            </div>
            <div className="flex items-center gap-1.5 text-white/80 text-[12px] font-medium mt-1.5">
              <Activity className="w-3.5 h-3.5 text-[#2DD4BF]" /> Avg. Consistency
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 text-[11.5px] font-semibold bg-white/15 px-3 py-1.5 rounded-full">
              <Layers className="w-3.5 h-3.5" />
              <span className="num">{activeHabitsCount}</span> Habits Active
            </div>
          </div>
        </div>

        {/* RIGHT: ALIGNED CHART & TABLE */}
        <div className="lg:col-span-3 rounded-2xl border border-line bg-surface overflow-hidden min-w-0">
          <div className="overflow-x-auto">
            <div style={{ width: `${CHART_WIDTH + STICKY_WIDTH}px`, minWidth: '100%' }}>
              <div
                className="pt-5 pb-2 min-w-0"
                style={{ width: `${CHART_WIDTH}px`, marginLeft: `${STICKY_WIDTH}px`, height: 168 }}
              >
                <ResponsiveContainer width="100%" height={140}>
                  <BarChart data={monthlyStats} margin={{ top: 0, right: 0, left: 0, bottom: 0 }} barCategoryGap={10}>
                    <Tooltip
                      cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-[#141522] text-white text-[11px] font-semibold px-3 py-2 rounded-xl shadow-lg border border-white/10">
                              <div className="mb-1 text-white/70 border-b border-white/15 pb-1">
                                {new Date(data.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}
                              </div>
                              <div className="flex justify-between gap-3 num">
                                <span>Done</span>
                                <span className="text-[#2DD4BF]">{data.completed}</span>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="completed" radius={[5, 5, 0, 0]}>
                      {monthlyStats.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.completed >= entry.goal ? '#10B981' : '#2563EB'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <table className="w-full text-center border-collapse">
                <tbody className="text-[11.5px] text-ink-secondary font-medium">
                  <tr className="border-y border-line bg-subtle/60">
                    <td className="sticky left-0 z-20 w-[96px] p-2.5 font-semibold text-left bg-subtle text-ink-muted border-r border-line">
                      Date
                    </td>
                    {monthlyStats.map((stat) => (
                      <td key={`date-${stat.date}`} className="p-2 w-[44px] border-r border-line/40 last:border-r-0">
                        <div className="flex flex-col items-center">
                          <span className="text-[9.5px] uppercase text-ink-muted">
                            {new Date(stat.date).toLocaleDateString(undefined, { weekday: 'short' })}
                          </span>
                          <span className="num font-semibold text-ink">{stat.day}</span>
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr className="border-b border-line/60 hover:bg-subtle/40 transition-colors">
                    <td className="sticky left-0 z-20 w-[96px] p-2.5 font-semibold text-left bg-surface text-ink border-r border-line">
                      Done
                    </td>
                    {monthlyStats.map((stat) => (
                      <td key={stat.date} className="num p-2.5 w-[44px] text-accent font-semibold">
                        {stat.completed}
                      </td>
                    ))}
                  </tr>

                  <tr className="border-b border-line/60 hover:bg-subtle/40 transition-colors">
                    <td className="sticky left-0 z-20 w-[96px] p-2.5 font-semibold text-left bg-surface text-negative border-r border-line">
                      Left
                    </td>
                    {monthlyStats.map((stat) => (
                      <td key={stat.date} className="num p-2.5 w-[44px] text-negative/80 font-medium">
                        {stat.left}
                      </td>
                    ))}
                  </tr>

                  <tr className="bg-accent-soft/50">
                    <td className="sticky left-0 z-20 w-[96px] p-2.5 font-semibold text-left bg-accent-soft text-accent border-r border-line">
                      Score
                    </td>
                    {monthlyStats.map((stat) => (
                      <td
                        key={stat.date}
                        className={`num p-2.5 w-[44px] font-semibold ${
                          stat.percent === 100 ? 'text-positive' : 'text-accent'
                        }`}
                      >
                        {stat.percent}%
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HabitMonthlyOverview;
