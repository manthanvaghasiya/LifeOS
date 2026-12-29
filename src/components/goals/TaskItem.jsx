import React from 'react';
import { Check, Link as LinkIcon, Trash2, Pencil, Calendar, Flame } from 'lucide-react';
import { Badge } from '../ui/ds';
import { formatDate } from '../../utils/helpers';

const PRIORITY_DOT = {
  High: 'bg-negative',
  Medium: 'bg-warning',
  Low: 'bg-ink-muted/60',
};

const TaskItem = ({ task, toggleTask, deleteTask, onEdit }) => {
  const isCompleted = Boolean(task.isCompleted);
  const isUrgent = Boolean(task.isUrgent);
  const priority = isUrgent ? 'High' : (task.priority || 'Medium');
  const todayStr = new Date().toISOString().slice(0, 10);
  const dueStr = task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : null;
  const isOverdue = dueStr && dueStr < todayStr && !isCompleted;

  return (
    <div
      className={`group flex items-center justify-between gap-3 px-4 sm:px-5 py-3 transition-colors ${
        isCompleted ? 'opacity-65 bg-subtle/25' : 'hover:bg-subtle/50'
      }`}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {/* Crisp Circular Checkbox (44px hit target on mobile) */}
        <button
          type="button"
          onClick={() => toggleTask(task._id)}
          aria-label={`Toggle ${task.title}`}
          className="w-11 h-11 -my-2 -ml-2 lg:w-5 lg:h-5 lg:m-0 inline-flex items-center justify-center shrink-0 active:scale-90 transition-transform"
        >
          <span
            className={`w-6 h-6 lg:w-5 lg:h-5 rounded-full border-2 flex items-center justify-center transition-all duration-150 ${
              isCompleted
                ? 'bg-positive border-positive text-white'
                : 'border-line bg-surface hover:border-accent'
            }`}
          >
            {isCompleted && <Check className="w-3.5 h-3.5 lg:w-3 lg:h-3" strokeWidth={3} />}
          </span>
        </button>

        {/* Minimal Priority Indicator Dot */}
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            isCompleted ? 'bg-ink-muted/30' : (PRIORITY_DOT[priority] || PRIORITY_DOT.Medium)
          }`}
          title={`${priority} priority`}
        />

        {/* Scannable Title */}
        <span
          className={`text-[13.5px] truncate transition-all ${
            isCompleted ? 'text-ink-muted line-through' : 'font-semibold text-ink'
          }`}
          title={task.title}
        >
          {task.title}
        </span>

        {isUrgent && !isCompleted && (
          <Badge tone="danger" className="hidden sm:inline-flex text-[10px]">
            <Flame className="w-3 h-3" /> Urgent
          </Badge>
        )}
      </div>

      {/* Right-aligned Metadata Cluster */}
      <div className="flex items-center gap-2.5 shrink-0">
        {task.linkedGoal?.title && (
          <Badge tone="accent" className="hidden sm:inline-flex max-w-[140px] truncate">
            <LinkIcon className="w-3 h-3" /> {task.linkedGoal.title}
          </Badge>
        )}

        {task.dueDate && (
          <span
            className={`num inline-flex items-center gap-1 text-[11.5px] whitespace-nowrap ${
              isOverdue ? 'text-negative font-semibold' : 'text-ink-muted'
            }`}
          >
            <Calendar className="w-3 h-3 hidden sm:inline" />
            {formatDate(task.dueDate)}
          </span>
        )}

        <div className="flex items-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              aria-label={`Edit ${task.title}`}
              className="w-7 h-7 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle inline-flex items-center justify-center transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => deleteTask(task._id)}
            aria-label={`Delete ${task.title}`}
            className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default TaskItem;
