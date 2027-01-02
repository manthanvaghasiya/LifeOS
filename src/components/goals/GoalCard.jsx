import React, { useState } from 'react';
import {
  Target, Calendar, Pencil, Trash2, Clock, Check, AlertCircle,
  CheckSquare, ChevronDown, ChevronUp, Plus,
} from 'lucide-react';
import { ProgressBar } from '../ui/ds';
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

const GoalCard = ({
  goal,
  linkedTasks = [],
  onToggleTask,
  onQuickAddTask,
  handleEdit,
  handleDelete,
  handleToggle,
}) => {
  const pendingTasks = linkedTasks.filter((t) => !t.isCompleted);
  const doneTasks = linkedTasks.filter((t) => t.isCompleted);
  const totalTasks = linkedTasks.length;
  const [expanded, setExpanded] = useState(totalTasks > 0 && pendingTasks.length > 0 && totalTasks <= 5);
  const [draftTitle, setDraftTitle] = useState('');
  const [adding, setAdding] = useState(false);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDate = new Date(goal.deadline);
  dueDate.setHours(0, 0, 0, 0);

  const daysLeft = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
  const isOverdue = daysLeft < 0;
  const isCompleted = Boolean(goal.isCompleted);
  const isLongTerm = goal.type === 'Long Term';
  const removalLabel = getRemovalLabel(goal);

  // Honest progress percentage: derived from linked tasks when present, else binary completion
  const progressPct = isCompleted
    ? 100
    : totalTasks > 0
    ? Math.round((doneTasks.length / totalTasks) * 100)
    : 0;
  const progressTone = isCompleted ? 'positive' : isOverdue ? 'negative' : 'accent';

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    const clean = draftTitle.trim();
    if (!clean || !onQuickAddTask || adding) return;
    setAdding(true);
    try {
      await onQuickAddTask(goal._id, clean);
      setDraftTitle('');
      setExpanded(true);
    } finally {
      setAdding(false);
    }
  };

  let containerClasses = 'bg-surface border-line hover:border-accent/40 hover:shadow-elevated';
  let typeBadgeClasses = isLongTerm ? 'bg-accent-soft text-accent' : 'bg-warning-soft text-warning';
  let statusBadge = (
    <span
      className={`num inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
        daysLeft <= 7 ? 'bg-warning-soft text-warning' : 'bg-subtle text-ink-secondary'
      }`}
    >
      <Clock className="w-3 h-3" /> {daysLeft === 0 ? 'Due Today' : `${daysLeft}d left`}
    </span>
  );

  if (isCompleted) {
    containerClasses = 'bg-positive-soft/35 border-positive/30';
    typeBadgeClasses = 'bg-positive-soft text-positive';
    statusBadge = (
      <span className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-positive-soft text-positive">
        <Check className="w-3 h-3" strokeWidth={2.75} />
        Completed{removalLabel ? ` · ${removalLabel}` : ''}
      </span>
    );
  } else if (isOverdue) {
    containerClasses = 'bg-surface border-negative/35 hover:border-negative/55';
    statusBadge = (
      <span className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-negative-soft text-negative">
        <AlertCircle className="w-3 h-3" /> {Math.abs(daysLeft)}d overdue
      </span>
    );
  }

  return (
    <div
      className={`group relative p-5 rounded-2xl border shadow-card transition-all duration-150 flex flex-col justify-between gap-4 h-full min-w-0 ${containerClasses}`}
    >
      <div className="space-y-3.5">
        {/* Top Row: Category Badge + Hover Actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${typeBadgeClasses}`}>
              {isLongTerm ? <Target className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
              {isLongTerm ? 'Long Term' : 'Short Term'}
            </span>
            {statusBadge}
          </div>

          <div className="flex items-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity shrink-0">
            {!isCompleted && (
              <button
                type="button"
                onClick={() => handleEdit(goal)}
                aria-label={`Edit "${goal.title}"`}
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleDelete(goal._id)}
              aria-label={`Delete "${goal.title}"`}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Title + Tick Toggle */}
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => handleToggle(goal._id)}
            aria-label={isCompleted ? `Mark "${goal.title}" incomplete` : `Complete "${goal.title}"`}
            aria-pressed={isCompleted}
            className="w-10 h-10 -my-2 -ml-2 lg:w-6 lg:h-6 lg:m-0 lg:mt-0.5 inline-flex items-center justify-center shrink-0 active:scale-90 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-full"
          >
            <span
              className={`w-6 h-6 rounded-full border-2 inline-flex items-center justify-center transition-all duration-150 ${
                isCompleted
                  ? 'bg-positive border-positive text-white shadow-xs'
                  : 'bg-surface border-line hover:border-accent text-transparent hover:text-accent/50'
              }`}
            >
              <Check className="w-3.5 h-3.5" strokeWidth={3} />
            </span>
          </button>

          <h3
            className={`font-semibold text-[15px] leading-snug break-words min-w-0 ${
              isCompleted ? 'text-ink-muted line-through' : 'text-ink'
            }`}
          >
            {goal.title}
          </h3>
        </div>
      </div>

      {/* Bottom Progress, Linked Tasks Breakdown & Deadline Footer */}
      <div className="space-y-3 pt-1">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px] gap-2">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 text-ink-secondary hover:text-accent font-semibold transition-colors min-w-0"
            >
              <CheckSquare className="w-3.5 h-3.5 text-accent shrink-0" />
              {totalTasks > 0 ? (
                <span className="num truncate">
                  {pendingTasks.length} left · {doneTasks.length} done
                </span>
              ) : (
                <span>Add action tasks</span>
              )}
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>
            <span className={`num font-semibold shrink-0 ${isCompleted ? 'text-positive' : 'text-ink'}`}>
              {progressPct}%
            </span>
          </div>
          <ProgressBar value={progressPct} tone={progressTone} label={`${goal.title} progress`} />
        </div>

        {/* Expandable Need-to-Do vs Completed Linked Tasks */}
        {expanded && (
          <div className="rounded-xl bg-subtle/60 border border-line/80 p-2.5 space-y-2">
            {pendingTasks.length > 0 && (
              <div className="space-y-1">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-warning px-1">
                  Need to do ({pendingTasks.length})
                </div>
                {pendingTasks.map((t) => (
                  <button
                    key={t._id}
                    type="button"
                    onClick={() => onToggleTask?.(t._id)}
                    className="w-full flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-surface text-left transition-colors"
                  >
                    <span className="w-4 h-4 rounded-md border border-line bg-surface shrink-0 inline-flex items-center justify-center" />
                    <span className="text-[12px] font-medium text-ink truncate flex-1">{t.title}</span>
                  </button>
                ))}
              </div>
            )}

            {doneTasks.length > 0 && (
              <div className="space-y-1">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-positive px-1">
                  Completed ({doneTasks.length})
                </div>
                {doneTasks.map((t) => (
                  <button
                    key={t._id}
                    type="button"
                    onClick={() => onToggleTask?.(t._id)}
                    className="w-full flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-surface text-left transition-colors opacity-80"
                  >
                    <span className="w-4 h-4 rounded-md bg-positive text-white shrink-0 inline-flex items-center justify-center">
                      <Check className="w-2.5 h-2.5" strokeWidth={3} />
                    </span>
                    <span className="text-[12px] text-ink-muted line-through truncate flex-1">{t.title}</span>
                  </button>
                ))}
              </div>
            )}

            {onQuickAddTask && !isCompleted && (
              <form onSubmit={handleQuickAdd} className="flex items-center gap-1.5 pt-0.5">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="+ Add task for this goal..."
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-surface border border-line text-[12px] text-ink placeholder:text-ink-muted outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={!draftTitle.trim() || adding}
                  aria-label="Add task to goal"
                  className="w-8 h-8 rounded-lg bg-accent text-white inline-flex items-center justify-center shrink-0 disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-2.5 border-t border-line/70">
          <div className="num flex items-center gap-1.5 text-[11.5px] text-ink-muted font-medium">
            <Calendar className="w-3.5 h-3.5" />
            <span>{formatDate(goal.deadline)}</span>
          </div>

          <button
            type="button"
            onClick={() => handleToggle(goal._id)}
            className={`min-h-[38px] lg:min-h-0 inline-flex items-center gap-1.5 px-3.5 lg:px-3 py-1.5 lg:py-1 rounded-full text-[12px] lg:text-[11.5px] font-semibold transition-all duration-150 active:scale-95 ${
              isCompleted
                ? 'bg-surface border border-line text-ink-secondary hover:text-ink'
                : 'bg-accent hover:bg-accent-hover text-white shadow-xs'
            }`}
          >
            <Check className="w-3.5 h-3.5 lg:w-3 lg:h-3" strokeWidth={2.75} />
            <span>{isCompleted ? 'Undo' : 'Mark Done'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default GoalCard;
