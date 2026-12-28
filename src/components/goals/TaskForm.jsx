import React, { useState, useRef } from 'react';
import { Plus, Link2, Zap, Calendar, Flag, Loader2 } from 'lucide-react';
import QuickCaptureBar from '../ui/QuickCaptureBar';
import { Haptics } from '../../utils/haptics';

const PRIORITY_OPTIONS = [
  { id: 'High', label: 'High', dot: 'bg-negative' },
  { id: 'Medium', label: 'Medium', dot: 'bg-warning' },
  { id: 'Low', label: 'Low', dot: 'bg-positive' },
];

const TaskForm = ({ onAddTask, onTaskCreated, shortTermGoals = [] }) => {
  const [newTask, setNewTask] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [isUrgent, setIsUrgent] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [linkedGoalId, setLinkedGoalId] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const inputRef = useRef(null);

  const activePriority = PRIORITY_OPTIONS.find((p) => p.id === priority) || PRIORITY_OPTIONS[1];

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanTitle = newTask.trim();
    if (!cleanTitle) {
      setError('Enter a task title to add it.');
      inputRef.current?.focus();
      Haptics.error?.();
      return;
    }
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmitting(true);
    setError('');

    try {
      await onAddTask({
        title: cleanTitle,
        priority,
        isUrgent,
        dueDate: dueDate || new Date(),
        linkedGoalId,
      });

      setNewTask('');
      setPriority('Medium');
      setIsUrgent(false);
      setDueDate('');
      setLinkedGoalId('');
      Haptics.success?.();
      inputRef.current?.focus();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to add task. Please retry.');
      Haptics.error?.();
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleApplyAiTask = (parsed) => {
    const tk = parsed?.task;
    if (!tk) return;
    setNewTask(tk.title || '');
    setPriority(tk.priority || 'Medium');
    setIsUrgent(Boolean(tk.isUrgent));
    setDueDate(tk.dueDate || '');
    setLinkedGoalId(tk.linkedGoalId || '');
    setError('');
    inputRef.current?.focus();
  };

  const handleAiSaved = ({ entityType, data }) => {
    if (entityType === 'task' && data && onTaskCreated) {
      onTaskCreated(data);
    }
  };

  return (
    <div className="p-4 sm:p-5 bg-subtle/45 border-b border-line space-y-3.5">
      <QuickCaptureBar
        compact
        preferredMode="task"
        onApplyToForm={handleApplyAiTask}
        onSaved={handleAiSaved}
        placeholder='Type or speak: "client follow-up tomorrow 11am"'
      />

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        {/* Primary Input Row */}
        <div className="flex items-center gap-2">
          <div
            className={`flex-1 min-w-0 flex items-center bg-surface border rounded-xl h-11 px-3.5 transition-all duration-150 ${
              error
                ? 'border-negative ring-2 ring-negative/15'
                : 'border-line hover:border-accent/35 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15'
            }`}
          >
            <input
              ref={inputRef}
              type="text"
              value={newTask}
              aria-label="New task title"
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? 'task-form-error' : undefined}
              onChange={(e) => {
                setNewTask(e.target.value);
                if (error) setError('');
              }}
              placeholder="Add a new task..."
              className="w-full bg-transparent text-[14px] font-medium text-ink outline-none placeholder:text-ink-muted"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            aria-label={submitting ? 'Adding task' : 'Add task'}
            aria-busy={submitting || undefined}
            className="h-11 w-11 sm:w-auto sm:px-4 rounded-xl bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_6px_16px_rgba(37,99,235,0.22)] transition-all duration-150 active:scale-[0.97] disabled:opacity-55 disabled:pointer-events-none shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Add</span>
          </button>
        </div>

        {/* Metadata Controls Row */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Priority Select */}
          <div className="relative inline-flex items-center h-9 rounded-[10px] bg-surface border border-line hover:border-accent/35 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
            <span
              className={`w-2 h-2 rounded-full ml-3 shrink-0 pointer-events-none ${activePriority.dot}`}
              aria-hidden="true"
            />
            <select
              aria-label="Task priority"
              value={priority}
              onChange={(e) => {
                Haptics.selection?.();
                setPriority(e.target.value);
              }}
              className="appearance-none bg-transparent text-[12px] font-semibold text-ink pl-2 pr-7 h-full outline-none cursor-pointer"
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <Flag
              className="w-3 h-3 text-ink-muted absolute right-2.5 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          {/* Urgency Toggle */}
          <button
            type="button"
            aria-pressed={isUrgent}
            onClick={() => {
              Haptics.selection?.();
              setIsUrgent((prev) => !prev);
            }}
            className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-[10px] border text-[12px] font-semibold transition-all duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isUrgent
                ? 'bg-negative-soft border-negative/30 text-negative'
                : 'bg-surface border-line text-ink-secondary hover:border-accent/35 hover:text-ink'
            }`}
          >
            <Zap
              className={`w-3.5 h-3.5 transition-transform ${
                isUrgent ? 'fill-current scale-110' : ''
              }`}
              aria-hidden="true"
            />
            <span>{isUrgent ? 'Urgent' : 'Normal'}</span>
          </button>

          {/* Due Date Input */}
          <div className="relative inline-flex items-center h-9 rounded-[10px] bg-surface border border-line hover:border-accent/35 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
            <Calendar
              className="w-3.5 h-3.5 text-ink-muted ml-2.5 shrink-0 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="date"
              aria-label="Due date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="num bg-transparent text-[12px] font-medium text-ink pl-1.5 pr-2.5 h-full outline-none cursor-pointer"
            />
          </div>

          {/* Linked Goal Select */}
          <div className="relative flex-1 min-w-[148px] inline-flex items-center h-9 rounded-[10px] bg-surface border border-line hover:border-accent/35 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
            <Link2
              className="w-3.5 h-3.5 text-ink-muted ml-2.5 shrink-0 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label="Link to goal"
              value={linkedGoalId}
              onChange={(e) => setLinkedGoalId(e.target.value)}
              className="w-full appearance-none bg-transparent text-[12px] font-medium text-ink pl-1.5 pr-3 h-full outline-none cursor-pointer truncate"
            >
              <option value="">Link to goal...</option>
              {shortTermGoals.map((g) => (
                <option key={g._id} value={g._id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Inline Validation / Server Error */}
        {error && (
          <p
            id="task-form-error"
            role="alert"
            className="text-[12px] font-medium text-negative animate-fade-in px-0.5"
          >
            {error}
          </p>
        )}
      </form>
    </div>
  );
};

export default TaskForm;
