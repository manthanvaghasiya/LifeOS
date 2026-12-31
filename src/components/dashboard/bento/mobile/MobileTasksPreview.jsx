import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock } from 'lucide-react';
import { Haptics } from '../../../../utils/haptics';

const formatTaskTime = (task) => {
  if (task?.meetingTime) return task.meetingTime;
  if (!task?.dueDate) return task?.priority || 'Medium';
  const d = new Date(task.dueDate);
  if (Number.isNaN(d.getTime())) return task?.priority || 'Medium';
  const hasTime = d.getHours() !== 0 || d.getMinutes() !== 0;
  if (hasTime) {
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const MobileTasksPreview = ({ tasks = [], onToggleTask }) => {
  const preview = tasks.slice(0, 5);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-[15px] font-bold text-[#1A2138] dark:text-white tracking-[-0.015em]">
          Today&apos;s Tasks
        </h2>
        <Link
          to="/routine?tab=tasks"
          onClick={() => Haptics.light()}
          className="text-[12.5px] font-semibold text-[#5B67F1] dark:text-[#8189FA] tap-scale"
        >
          See All
        </Link>
      </div>

      {preview.length === 0 ? (
        <div className="rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-5 text-center shadow-[0_10px_28px_-8px_rgba(26,33,56,0.06)]">
          <div className="text-[13.5px] font-semibold text-[#1A2138] dark:text-white">
            All caught up for today!
          </div>
          <p className="text-[11.5px] text-[#8E95A9] mt-0.5">
            Tap the + button below whenever something pops up.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {preview.map((task) => {
            const done = Boolean(task.isCompleted);
            return (
              <div
                key={task._id}
                className="rounded-[18px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] px-4 py-3.5 shadow-[0_8px_22px_-10px_rgba(26,33,56,0.07)] flex items-center gap-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    Haptics.light();
                    onToggleTask?.(task._id);
                  }}
                  aria-label={done ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}
                  className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 transition-all tap-scale ${
                    done
                      ? 'bg-emerald-500 text-white border border-emerald-500'
                      : task.isUrgent || task.priority === 'High'
                      ? 'border-2 border-rose-400 bg-transparent'
                      : 'border-2 border-[#CBD5E1] dark:border-[#475569] bg-transparent'
                  }`}
                >
                  {done && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                </button>

                <div className="min-w-0 flex-1">
                  <div
                    className={`text-[13.5px] font-semibold truncate ${
                      done ? 'line-through text-[#8E95A9]' : 'text-[#1A2138] dark:text-white'
                    }`}
                  >
                    {task.title}
                  </div>
                  <div className="num text-[11px] text-[#8E95A9] dark:text-[#7C86A2] inline-flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" />
                    <span>{formatTaskTime(task)}</span>
                  </div>
                </div>

                {(task.isUrgent || task.priority === 'High') && !done && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF2F2] dark:bg-rose-500/18 text-rose-500 text-[10px] font-bold shrink-0">
                    High
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default MobileTasksPreview;
