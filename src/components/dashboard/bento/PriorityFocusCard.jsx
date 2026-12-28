import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Check, Calendar, Loader2 } from 'lucide-react';
import { formatDate } from '../../../utils/helpers';

const PriorityFocusCard = ({ pendingTasks = [], goals = [], onToggleTask, onQuickAddTask }) => {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const topTask = pendingTasks[0] || null;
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
    <div className="col-span-12 md:col-span-6 lg:col-span-4 bento-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-bold text-[#141522] dark:text-white">Priority Focus</h2>
          <Link to="/routine?tab=tasks" className="text-[12px] font-semibold text-[#2563EB] hover:underline">
            View all
          </Link>
        </div>

        {topTask ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                topTask.priority === 'High' || topTask.isUrgent
                  ? 'bg-[#FB7185]/15 text-[#E11D48] dark:text-[#FB7185]'
                  : 'bg-[#EEF3FB] dark:bg-[#1D2638] text-[#2563EB]'
              }`}>
                {topTask.isUrgent ? 'Urgent' : (topTask.priority || 'Medium')}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF]">
                {linkedGoalTitle || 'Action'}
              </span>
            </div>

            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => onToggleTask(topTask._id)}
                className="mt-0.5 w-6 h-6 rounded-lg border-2 border-slate-300 dark:border-slate-600 hover:border-[#2563EB] flex items-center justify-center shrink-0 transition-colors"
                aria-label="Complete task"
              >
                <Check size={12} className="text-transparent hover:text-[#2563EB]" />
              </button>
              <div className="min-w-0">
                <h3 className="text-[16px] font-bold text-[#141522] dark:text-white leading-snug">
                  {topTask.title}
                </h3>
                {topTask.dueDate && (
                  <p className="inline-flex items-center gap-1 text-[11.5px] text-slate-500 dark:text-slate-400 mt-1.5">
                    <Calendar size={12} /> Due {formatDate(topTask.dueDate)}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : topGoal ? (
          <div className="space-y-2.5">
            <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF]">
              Short Term Goal
            </span>
            <h3 className="text-[16px] font-bold text-[#141522] dark:text-white">{topGoal.title}</h3>
            {topGoal.deadline && (
              <p className="text-[11.5px] text-slate-500">Target: {formatDate(topGoal.deadline)}</p>
            )}
          </div>
        ) : (
          <div className="py-5 text-center text-[12.5px] text-slate-400 font-medium">
            No pending priority tasks. Enjoy the clarity!
          </div>
        )}
      </div>

      {adding ? (
        <form onSubmit={submitDraft} className="flex items-center gap-2">
          <input
            autoFocus
            type="text"
            placeholder="New priority task..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bento-tint border border-slate-200 dark:border-slate-700 text-[12.5px] font-medium text-[#141522] dark:text-white outline-none focus:border-[#2563EB]"
          />
          <button
            type="submit"
            disabled={saving || !draft.trim()}
            className="px-4 py-2.5 rounded-2xl bg-[#2563EB] text-white text-[12px] font-semibold disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : 'Add'}
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="w-full py-3 rounded-2xl bento-tint hover:bg-[#E2EAF8] dark:hover:bg-[#25324A] text-[#2563EB] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <Plus size={15} strokeWidth={2.4} />
          <span>Add new task</span>
        </button>
      )}
    </div>
  );
};

export default PriorityFocusCard;
