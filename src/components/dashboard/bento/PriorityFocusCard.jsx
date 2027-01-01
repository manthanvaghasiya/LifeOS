import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Check, Calendar, Loader2, ArrowUpRight, Target } from 'lucide-react';
import { formatDate } from '../../../utils/helpers';

const PriorityFocusCard = ({ pendingTasks = [], goals = [], onToggleTask, onQuickAddTask }) => {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const topTask = pendingTasks[0] || null;
  const nextUpTask = pendingTasks[1] || null;
  const topGoal = !topTask ? goals[0] || null : null;
  const linkedGoalTitle = topTask?.linkedGoal?.title || null;

  const submitDraft = async (e) => {
    e.preventDefault();
    if (!draft.trim() || saving) return;
    setSaving(true);
    const ok = await onQuickAddTask(draft);
    if (ok) {
      setDraft('');
      setAdding(false);
    }
    setSaving(false);
  };

  return (
    <div className="col-span-12 md:col-span-6 lg:col-span-4 h-full bento-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
      <div className="flex-1 flex flex-col gap-3.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15.5px] font-bold text-ink tracking-tight">Priority Focus</h2>
          <Link
            to="/routine?tab=tasks"
            className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-accent hover:underline"
          >
            View all <ArrowUpRight size={13} />
          </Link>
        </div>

        {topTask ? (
          <div className="space-y-3 flex-1 flex flex-col justify-between">
            <div className="rounded-2xl glass-well p-3.5 space-y-2.5 group hover:border-accent/35 transition-all">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      topTask.priority === 'High' || topTask.isUrgent
                        ? 'bg-negative-soft text-negative'
                        : 'bg-accent-soft text-accent'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${topTask.priority === 'High' || topTask.isUrgent ? 'bg-negative' : 'bg-accent'}`} />
                    {topTask.isUrgent ? 'Urgent' : (topTask.priority || 'Medium')}
                  </span>
                  {linkedGoalTitle && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-positive-soft text-positive truncate max-w-[140px]">
                      <Target size={10} /> {linkedGoalTitle}
                    </span>
                  )}
                </div>

                <Link
                  to="/routine?tab=tasks"
                  className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-ink-muted hover:text-accent transition-opacity p-1 -m-1"
                  title="Open in Tasks"
                >
                  <ArrowUpRight size={14} />
                </Link>
              </div>

              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => onToggleTask(topTask._id)}
                  className="mt-0.5 w-6 h-6 rounded-lg bg-surface border-2 border-line hover:border-accent hover:bg-accent-soft flex items-center justify-center shrink-0 transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  aria-label={`Complete "${topTask.title}"`}
                  title="Mark complete"
                >
                  <Check size={12} strokeWidth={3} className="text-transparent hover:text-accent" />
                </button>
                <div className="min-w-0">
                  <h3
                    title={topTask.title}
                    className="text-[14.5px] font-bold text-ink leading-snug line-clamp-2"
                  >
                    {topTask.title}
                  </h3>
                  {topTask.dueDate && (
                    <p className="num inline-flex items-center gap-1 text-[11.5px] text-ink-muted mt-1.5">
                      <Calendar size={12} /> Due {formatDate(topTask.dueDate)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {nextUpTask && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-subtle/60 transition-colors group">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleTask(nextUpTask._id)}
                    aria-label={`Complete "${nextUpTask.title}"`}
                    className="w-4 h-4 rounded border border-line hover:border-accent shrink-0 transition-colors"
                  />
                  <span title={nextUpTask.title} className="text-[12.5px] font-medium text-ink-secondary truncate">
                    {nextUpTask.title}
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-ink-muted shrink-0">Next</span>
              </div>
            )}
          </div>
        ) : topGoal ? (
          <div className="rounded-2xl bg-subtle/55 border border-line/80 p-4 space-y-2 flex-1 flex flex-col justify-center">
            <span className="w-fit px-2 py-0.5 rounded-full text-[10px] font-semibold bg-positive-soft text-positive">
              Short Term Goal
            </span>
            <h3 title={topGoal.title} className="text-[15px] font-bold text-ink line-clamp-2">
              {topGoal.title}
            </h3>
            {topGoal.deadline && (
              <p className="num text-[11.5px] text-ink-muted inline-flex items-center gap-1">
                <Calendar size={12} /> Target {formatDate(topGoal.deadline)}
              </p>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
            <p className="text-[13px] font-semibold text-ink">Zero pending priority tasks</p>
            <p className="text-[11.5px] text-ink-muted mt-0.5">Add your next high-leverage action below.</p>
          </div>
        )}
      </div>

      {adding ? (
        <form onSubmit={submitDraft} className="flex items-center gap-2 shrink-0">
          <input
            autoFocus
            type="text"
            placeholder="New priority task..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-subtle border border-line text-[13px] font-medium text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
          />
          <button
            type="submit"
            disabled={saving || !draft.trim()}
            className="h-10 px-4 rounded-xl bg-accent hover:bg-accent-hover text-white text-[12.5px] font-semibold disabled:opacity-50 inline-flex items-center justify-center"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : 'Add'}
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="w-full h-11 rounded-2xl bento-tint hover:bg-[#E2EAF8] dark:hover:bg-[#25324A] border border-line/70 text-ink text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0"
        >
          <span className="w-6 h-6 rounded-lg bg-accent text-white inline-flex items-center justify-center shadow-[0_4px_10px_rgba(37,99,235,0.28)]">
            <Plus size={14} strokeWidth={2.6} />
          </span>
          <span>Add priority task</span>
        </button>
      )}
    </div>
  );
};

export default PriorityFocusCard;
