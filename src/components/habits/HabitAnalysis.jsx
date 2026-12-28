import React from 'react';
import { Trophy, AlertTriangle, ArrowDownRight, CheckCircle2, AlertCircle } from 'lucide-react';

const HabitAnalysis = ({ topHabitsMonthly, auditData, daysInLeaderboardMonth }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="bento-card p-5 sm:p-6 flex flex-col gap-5 h-full">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-warning-soft rounded-2xl text-warning flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-[16px] text-ink leading-tight">Monthly Top 7</h3>
            <p className="text-[12px] text-ink-muted mt-0.5">Your strongest recurring habits.</p>
          </div>
        </div>

        <div className="space-y-4 flex-1">
          {topHabitsMonthly.map((habit, index) => {
            const consistency = daysInLeaderboardMonth > 0
              ? Math.round((habit.monthlyCount / daysInLeaderboardMonth) * 100)
              : 0;
            let rankColor = 'bg-subtle text-ink-secondary';
            if (index === 0) rankColor = 'bg-amber-500/15 text-amber-600 dark:text-amber-400';
            if (index === 1) rankColor = 'bg-slate-200/80 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200';
            if (index === 2) rankColor = 'bg-orange-500/15 text-orange-600 dark:text-orange-400';

            return (
              <div key={habit._id} className="flex items-center gap-3.5 group">
                <div className={`num w-8 h-8 rounded-full flex items-center justify-center font-bold text-[12px] ${rankColor} shrink-0`}>
                  {index + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center gap-2 text-[13px] mb-1.5">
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
            <div className="text-center py-10 text-ink-muted text-[13px] font-medium">
              No monthly consistency data yet.
            </div>
          )}
        </div>
      </div>

      <div className="bento-card p-5 sm:p-6 flex flex-col gap-5 h-full">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-negative-soft rounded-2xl text-negative flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-[16px] text-ink leading-tight">Action Required</h3>
            <p className="text-[12px] text-ink-muted mt-0.5">Habits slipping below your target pace.</p>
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
                    className="flex items-center justify-between gap-3 p-3.5 bg-negative-soft/60 border border-negative/15 rounded-2xl hover:border-negative/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-ink text-[13.5px] truncate">{habit.title}</div>
                      <div className="num text-[11.5px] text-negative font-medium mt-0.5">
                        {isDropping ? `Dropped by ${Math.abs(habit.diff)}%` : 'Low consistency'}
                      </div>
                    </div>
                    <div
                      className={`num inline-flex items-center gap-1 font-semibold text-[12px] px-2.5 py-1 rounded-full shrink-0 ${
                        isDropping
                          ? 'bg-surface text-negative border border-negative/20'
                          : 'bg-surface text-warning border border-warning/20'
                      }`}
                    >
                      {isDropping ? <ArrowDownRight className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                      {habit.currConsistency}%
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center py-8">
              <div className="w-12 h-12 bg-positive-soft rounded-2xl flex items-center justify-center mb-3">
                <CheckCircle2 className="w-6 h-6 text-positive" />
              </div>
              <h4 className="font-semibold text-ink text-[14px] mb-1">All habits on track</h4>
              <p className="text-[12.5px] text-ink-muted max-w-[220px]">
                No habits are struggling right now. Keep up the momentum.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HabitAnalysis;
