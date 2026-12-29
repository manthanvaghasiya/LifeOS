import React from 'react';
import { Target, Calendar, Pencil, Trash2, Clock, Check, AlertCircle } from 'lucide-react';
import { formatDate } from '../../utils/helpers';

const GOAL_RETENTION_MS = 24 * 60 * 60 * 1000;

const getRemovalLabel = (goal) => {
  if (!goal?.isCompleted) return null;
  const doneAt = goal.completedAt || goal.updatedAt;
  if (!doneAt) return 'Removes in 24h';
  const remainingMs = GOAL_RETENTION_MS - (Date.now() - new Date(doneAt).getTime());
  if (remainingMs <= 0) return 'Removing soon';
  const hours = Math.floor(remainingMs / (1000 * 60 * 60));
  if (hours >= 1) return `Removes in ${hours}h`;
  const mins = Math.max(1, Math.floor(remainingMs / (1000 * 60)));
  return `Removes in ${mins}m`;
};

const GoalCard = ({ goal, handleEdit, handleDelete, handleToggle }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDate = new Date(goal.deadline);
  dueDate.setHours(0, 0, 0, 0);

  const daysLeft = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
  const isOverdue = daysLeft < 0;
  const isCompleted = Boolean(goal.isCompleted);
  const isLongTerm = goal.type === 'Long Term';
  const removalLabel = getRemovalLabel(goal);

  let containerClasses = 'bg-surface border-line';
  let iconBg = isLongTerm ? 'bg-accent-soft text-accent' : 'bg-warning-soft text-warning';
  let statusBadge = (
    <span
      className={`num inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
        daysLeft <= 3 ? 'bg-warning-soft text-warning' : 'bg-subtle text-ink-secondary'
      }`}
    >
      <Clock className="w-3 h-3" /> {daysLeft === 0 ? 'Today' : `${daysLeft}d left`}
    </span>
  );

  if (isCompleted) {
    containerClasses = 'bg-positive-soft/45 border-positive/25';
    iconBg = 'bg-positive-soft text-positive';
    statusBadge = (
      <span className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-positive-soft text-positive">
        <Check className="w-3 h-3" strokeWidth={2.75} />
        Completed{removalLabel ? ` · ${removalLabel}` : ''}
      </span>
    );
  } else if (isOverdue) {
    containerClasses = 'bg-surface border-negative/30';
    iconBg = 'bg-negative-soft text-negative';
    statusBadge = (
      <span className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-negative-soft text-negative">
        <AlertCircle className="w-3 h-3" /> Overdue
      </span>
    );
  }

  return (
    <div
      className={`group relative p-4 sm:p-5 rounded-2xl border shadow-card transition-all duration-150 hover:border-accent/35 w-full min-w-0 ${containerClasses}`}
    >
      <div className="flex justify-between items-start gap-3 mb-3.5">
        <div className="flex items-start gap-3 min-w-0">
          {/* Direct Tick-Mark Completion Toggle */}
          <button
            type="button"
            onClick={() => handleToggle(goal._id)}
            aria-label={isCompleted ? `Mark "${goal.title}" incomplete` : `Complete "${goal.title}"`}
            aria-pressed={isCompleted}
            className={`mt-0.5 w-7 h-7 rounded-lg border-2 inline-flex items-center justify-center shrink-0 transition-all duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isCompleted
                ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                : 'bg-surface border-line hover:border-accent text-transparent hover:text-accent/50'
            }`}
          >
            <Check className="w-4 h-4" strokeWidth={3} />
          </button>

          <div className="min-w-0">
            <h3
              className={`font-semibold text-[14px] leading-snug break-words ${
                isCompleted ? 'text-ink-muted line-through' : 'text-ink'
              }`}
            >
              {goal.title}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {statusBadge}
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${iconBg}`}>
                {isLongTerm ? <Target className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                {isLongTerm ? 'Long Term' : 'Short Term'}
              </span>
            </div>
          </div>
        </div>

        {/* Edit / Delete (visible on touch, hover-reveal on desktop) */}
        <div className="flex gap-1 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
          {!isCompleted && (
            <button
              type="button"
              onClick={() => handleEdit(goal)}
              aria-label={`Edit "${goal.title}"`}
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => handleDelete(goal._id)}
            aria-label={`Delete "${goal.title}"`}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-line/70">
        <div className="num flex items-center gap-1.5 text-[11.5px] text-ink-muted font-medium">
          <Calendar className="w-3.5 h-3.5" />
          <span>{formatDate(goal.deadline)}</span>
        </div>

        <button
          type="button"
          onClick={() => handleToggle(goal._id)}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-semibold transition-all duration-150 active:scale-95 ${
            isCompleted
              ? 'bg-surface border border-line text-ink-secondary hover:text-ink'
              : 'bg-accent hover:bg-accent-hover text-white shadow-xs'
          }`}
        >
          <Check className="w-3 h-3" strokeWidth={2.75} />
          <span>{isCompleted ? 'Undo' : 'Done'}</span>
        </button>
      </div>
    </div>
  );
};

export default GoalCard;
