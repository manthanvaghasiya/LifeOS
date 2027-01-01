import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, Flame, CheckCircle2, Clock, Plus, ArrowUpRight } from 'lucide-react';
import {
  getHabitTrackingType,
  getHabitDailySummary,
  formatHabitValue,
} from '../../../utils/habitUtils';

const TodayProgressCard = ({
  habits = [],
  pendingTasks = [],
  todayStr,
  onToggleHabit,
  onOpenHabitLog,
  onToggleTask,
}) => {
  const [filter, setFilter] = useState('all');

  const items = useMemo(() => {
    const habitItems = habits.map((habit) => {
      const type = getHabitTrackingType(habit);
      const summary = getHabitDailySummary(habit, todayStr);
      const isDone = summary.status === 'completed';
      const pct = summary.progressPercent || (isDone ? 100 : 0);

      let meta = 'Check-in';
      if (type === 'target') {
        const cur = summary.value !== null ? formatHabitValue(habit, summary.value) : '0';
        meta = habit.dailyTarget ? `${cur} / ${formatHabitValue(habit, habit.dailyTarget)}` : cur;
      } else if (type === 'limit') {
        const cur = summary.value !== null ? formatHabitValue(habit, summary.value) : 'Not logged';
        meta = habit.dailyTarget !== null && habit.dailyTarget !== undefined
          ? `${cur} · ≤ ${formatHabitValue(habit, habit.dailyTarget)}`
          : cur;
      } else if (type === 'text') {
        meta = summary.text || 'Text log';
      }

      return {
        id: `h-${habit._id}`,
        kind: 'habit',
        title: habit.title,
        pct: Math.max(0, Math.min(100, pct)),
        isDone,
        status: summary.status,
        meta,
        streak: habit.streak || 0,
        trackingType: type,
        detailTo: '/habits',
        raw: habit,
      };
    });

    const taskItems = pendingTasks.map((task) => ({
      id: `t-${task._id}`,
      kind: 'task',
      title: task.title,
      pct: task.isCompleted ? 100 : 0,
      isDone: Boolean(task.isCompleted),
      status: task.isUrgent || task.priority === 'High' ? 'urgent' : 'pending',
      meta: task.priority ? `${task.priority} priority` : 'Task',
      streak: 0,
      detailTo: '/routine?tab=tasks',
      raw: task,
    }));

    if (filter === 'habits') return habitItems;
    if (filter === 'tasks') return taskItems;
    const activeHabits = habitItems.filter((i) => !i.isDone);
    const doneHabits = habitItems.filter((i) => i.isDone);
    return [...activeHabits, ...taskItems, ...doneHabits];
  }, [habits, pendingTasks, todayStr, filter]);

  const handleRowAction = (item) => {
    if (item.kind === 'task') {
      onToggleTask?.(item.raw._id);
      return;
    }
    if (item.trackingType === 'boolean') {
      onToggleHabit?.(item.raw._id);
    } else {
      onOpenHabitLog?.(item.raw);
    }
  };

  return (
    <div className="col-span-12 lg:col-span-6 h-full bento-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="text-[15.5px] font-bold text-ink tracking-tight">Today&apos;s Progress</h2>
          <p className="text-[12px] text-ink-muted mt-0.5 truncate">
            Active habits &amp; priority tasks — click to check off or log
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-full bg-subtle border border-line shrink-0">
          {[
            { id: 'all', label: 'All' },
            { id: 'habits', label: 'Habits' },
            { id: 'tasks', label: 'Tasks' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all duration-150 ${
                filter === tab.id
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {items.length > 0 ? (
        <div className="flex-1 overflow-y-auto max-h-[268px] pr-1 space-y-1.5">
          {items.map((item) => {
            const barColor = item.isDone
              ? 'bg-[#2DD4BF]'
              : item.status === 'over' || item.status === 'urgent'
              ? 'bg-[#FB7185]'
              : 'bg-accent';

            return (
              <div
                key={item.id}
                className="group flex items-center gap-3 px-3 py-2.5 rounded-2xl glass-well hover:bg-white/85 dark:hover:bg-white/[0.06] hover:border-accent/25 hover:shadow-[0_8px_20px_-8px_rgba(37,99,235,0.14)] transition-all duration-150"
              >
                <button
                  type="button"
                  onClick={() => handleRowAction(item)}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    item.isDone
                      ? 'bg-[#2DD4BF]/20 text-[#0D9488] dark:text-[#2DD4BF]'
                      : 'bg-subtle text-ink-muted border border-line/70 hover:bg-accent hover:border-accent hover:text-white'
                  }`}
                  aria-label={item.kind === 'habit' && item.trackingType !== 'boolean' ? `Log ${item.title}` : `Toggle ${item.title}`}
                  title={item.kind === 'habit' && item.trackingType !== 'boolean' ? 'Log value' : 'Toggle complete'}
                >
                  {item.isDone ? (
                    <Check size={14} strokeWidth={2.75} />
                  ) : item.kind === 'habit' && item.trackingType !== 'boolean' ? (
                    <Plus size={14} strokeWidth={2.5} />
                  ) : (
                    <Check size={13} className="opacity-35" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        title={item.title}
                        className={`text-[13px] font-semibold truncate transition-colors ${
                          item.isDone ? 'text-ink-muted line-through' : 'text-ink'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span
                        className={`hidden sm:inline-flex px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold uppercase shrink-0 ${
                          item.kind === 'habit'
                            ? 'bg-accent-soft text-accent'
                            : 'bg-negative-soft text-negative'
                        }`}
                      >
                        {item.kind}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.streak > 0 && (
                        <span className="num inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-warning">
                          <Flame size={11} /> {item.streak}d
                        </span>
                      )}
                      <span className="num text-[11px] font-semibold text-ink-secondary w-8 text-right">
                        {item.pct}%
                      </span>
                      <Link
                        to={item.detailTo}
                        title="Open details"
                        aria-label={`Open ${item.title} details`}
                        className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 w-6 h-6 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-surface transition-all"
                      >
                        <ArrowUpRight size={13} />
                      </Link>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 mt-1.5">
                    <div className="flex-1 h-1.5 rounded-full bg-subtle overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ease-out ${barColor}`}
                        style={{ width: `${item.kind === 'task' && !item.isDone ? 8 : item.pct}%` }}
                      />
                    </div>
                    <span title={item.meta} className="num text-[10.5px] text-ink-muted truncate max-w-[148px]">
                      {item.meta}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
          <div className="w-10 h-10 rounded-2xl bg-subtle border border-line text-accent flex items-center justify-center mb-2">
            {filter === 'tasks' ? <Clock size={18} /> : <CheckCircle2 size={18} />}
          </div>
          <p className="text-[13px] font-semibold text-ink">Nothing queued here</p>
          <p className="text-[11.5px] text-ink-muted mt-0.5">Add habits or tasks to track daily progress.</p>
        </div>
      )}

      <div className="flex items-center justify-between pt-2.5 border-t border-line/70 text-[11.5px] font-semibold shrink-0">
        <Link to="/habits" className="text-ink-muted hover:text-accent transition-colors inline-flex items-center gap-1">
          Manage habits <ArrowUpRight size={12} />
        </Link>
        <Link to="/routine?tab=tasks" className="text-accent hover:underline inline-flex items-center gap-1">
          View all tasks <ArrowUpRight size={12} />
        </Link>
      </div>
    </div>
  );
};

export default TodayProgressCard;
