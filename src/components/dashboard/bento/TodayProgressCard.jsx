import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, Flame, CheckCircle2, Clock, Plus } from 'lucide-react';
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
      raw: task,
    }));

    if (filter === 'habits') return habitItems.slice(0, 6);
    if (filter === 'tasks') return taskItems.slice(0, 6);
    // Mixed view: incomplete habits first, then pending tasks, then completed habits
    const activeHabits = habitItems.filter((i) => !i.isDone);
    const doneHabits = habitItems.filter((i) => i.isDone);
    return [...activeHabits, ...taskItems, ...doneHabits].slice(0, 6);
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
    <div className="col-span-12 lg:col-span-6 bento-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-[#141522] dark:text-white">Today&apos;s Progress</h2>
          <p className="text-[11.5px] text-slate-400 mt-0.5">
            Active habits &amp; priority tasks for today
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-full bento-tint border border-slate-200/50 dark:border-slate-700/60 shrink-0">
          {[
            { id: 'all', label: 'All' },
            { id: 'habits', label: 'Habits' },
            { id: 'tasks', label: 'Tasks' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                filter === tab.id
                  ? 'bg-white dark:bg-[#161C29] text-[#141522] dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-[#141522] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {items.length > 0 ? (
        <div className="space-y-3">
          {items.map((item) => {
            const barColor = item.isDone
              ? 'bg-[#2DD4BF]'
              : item.status === 'over' || item.status === 'urgent'
              ? 'bg-[#FB7185]'
              : 'bg-[#2563EB]';

            return (
              <div
                key={item.id}
                className="flex items-center gap-3.5 p-2.5 -mx-2 rounded-2xl hover:bg-[#EEF3FB]/60 dark:hover:bg-[#1D2638]/60 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleRowAction(item)}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all active:scale-95 ${
                    item.isDone
                      ? 'bg-[#2DD4BF]/20 text-[#0D9488] dark:text-[#2DD4BF]'
                      : 'bento-tint text-slate-400 hover:bg-[#2563EB] hover:text-white'
                  }`}
                  aria-label={item.kind === 'habit' && item.trackingType !== 'boolean' ? `Log ${item.title}` : `Toggle ${item.title}`}
                >
                  {item.isDone ? (
                    <Check size={14} strokeWidth={2.5} />
                  ) : item.kind === 'habit' && item.trackingType !== 'boolean' ? (
                    <Plus size={14} strokeWidth={2.5} />
                  ) : (
                    <Check size={13} className="opacity-40" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`text-[13px] font-semibold truncate ${
                        item.isDone ? 'text-slate-400 line-through' : 'text-[#141522] dark:text-slate-100'
                      }`}>
                        {item.title}
                      </span>
                      <span className={`hidden sm:inline-flex px-1.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase shrink-0 ${
                        item.kind === 'habit'
                          ? 'bg-[#EEF3FB] dark:bg-[#1D2638] text-[#2563EB]'
                          : 'bg-[#FB7185]/15 text-[#E11D48] dark:text-[#FB7185]'
                      }`}>
                        {item.kind}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.streak > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-amber-500 tabular">
                          <Flame size={11} /> {item.streak}d
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular w-8 text-right">
                        {item.pct}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 mt-1.5">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${item.kind === 'task' && !item.isDone ? 10 : item.pct}%` }}
                      />
                    </div>
                    <span className="text-[10.5px] text-slate-400 truncate max-w-[140px]">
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
          <div className="w-10 h-10 rounded-2xl bento-tint text-[#2563EB] flex items-center justify-center mb-2">
            {filter === 'tasks' ? <Clock size={18} /> : <CheckCircle2 size={18} />}
          </div>
          <p className="text-[13px] font-semibold text-[#141522] dark:text-white">Nothing queued here</p>
          <p className="text-[11.5px] text-slate-400 mt-0.5">Add habits or tasks to track daily progress.</p>
        </div>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/70 text-[11.5px] font-semibold">
        <Link to="/habits" className="text-slate-400 hover:text-[#2563EB] transition-colors">
          Manage habits →
        </Link>
        <Link to="/routine?tab=tasks" className="text-[#2563EB] hover:underline">
          View all tasks →
        </Link>
      </div>
    </div>
  );
};

export default TodayProgressCard;
