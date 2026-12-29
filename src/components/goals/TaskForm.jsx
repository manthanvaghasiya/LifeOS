import React, { useState, useRef, useEffect } from 'react';
import { Plus, Link2, Zap, Calendar, Flag, Save } from 'lucide-react';
import { ResponsiveModal, Input, Select, Button } from '../ui/ds';
import QuickCaptureBar from '../ui/QuickCaptureBar';
import { Haptics } from '../../utils/haptics';

const PRIORITY_OPTIONS = [
  { id: 'High', label: 'High', dot: 'bg-negative' },
  { id: 'Medium', label: 'Medium', dot: 'bg-warning' },
  { id: 'Low', label: 'Low', dot: 'bg-positive' },
];

const toDateInput = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const TaskForm = ({
  onAddTask,
  onSaveTask,
  onDeleteTask,
  onTaskCreated,
  shortTermGoals = [],
  isModal = false,
  isOpen = false,
  onClose,
  initialData = null,
}) => {
  const [newTask, setNewTask] = useState('');
  const [kind, setKind] = useState('goal');
  const [priority, setPriority] = useState('Medium');
  const [isUrgent, setIsUrgent] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [linkedGoalId, setLinkedGoalId] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isModal && !isOpen) return;
    if (initialData) {
      setNewTask(initialData.title || '');
      setKind(initialData.kind || 'goal');
      setPriority(initialData.priority || 'Medium');
      setIsUrgent(Boolean(initialData.isUrgent || initialData.priority === 'High'));
      setDueDate(toDateInput(initialData.dueDate));
      setLinkedGoalId(initialData.linkedGoal?._id || initialData.linkedGoal || '');
      setError('');
    } else if (isModal) {
      setNewTask('');
      setKind('goal');
      setPriority('Medium');
      setIsUrgent(false);
      setDueDate('');
      setLinkedGoalId('');
      setError('');
    }
    if (isModal) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isModal, isOpen, initialData]);

  const activePriority = PRIORITY_OPTIONS.find((p) => p.id === priority) || PRIORITY_OPTIONS[1];

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanTitle = newTask.trim();
    if (!cleanTitle) {
      setError('Enter a task title.');
      inputRef.current?.focus();
      Haptics.error?.();
      return;
    }
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmitting(true);
    setError('');

    const payload = {
      title: cleanTitle,
      kind,
      priority,
      isUrgent: isUrgent || priority === 'High',
      dueDate: dueDate || (isModal ? null : new Date()),
      linkedGoalId,
    };

    try {
      if (isModal && onSaveTask) {
        await onSaveTask(payload, initialData);
        Haptics.success?.();
        onClose?.();
      } else if (onAddTask) {
        await onAddTask(payload);
        setNewTask('');
        setPriority('Medium');
        setIsUrgent(false);
        setDueDate('');
        setLinkedGoalId('');
        Haptics.success?.();
        inputRef.current?.focus();
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to save task. Please retry.');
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

  // Well-proportioned 2-column desktop modal mode
  if (isModal) {
    return (
      <ResponsiveModal
        isOpen={isOpen}
        onClose={onClose}
        title={initialData ? 'Edit Task' : 'New Task'}
        subtitle="Capture action items with priority, due date, and optional goal link."
        size="lg"
        footer={
          <div className="w-full flex items-center gap-2 justify-end">
            {initialData && onDeleteTask && (
              <Button
                variant="danger"
                onClick={() => {
                  onClose?.();
                  onDeleteTask(initialData);
                }}
                className="min-h-[44px] lg:min-h-0 mr-auto"
              >
                Delete
              </Button>
            )}
            <Button variant="secondary" onClick={onClose} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">Cancel</Button>
            <Button type="submit" form="lifeos-task-modal-form" loading={submitting} leftIcon={initialData ? Save : Plus} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">
              {initialData ? 'Update Task' : 'Create Task'}
            </Button>
          </div>
        }
      >
        <form id="lifeos-task-modal-form" onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-4">
              <Input
                ref={inputRef}
                label="Task Title"
                required
                placeholder="e.g. Send revised proposal to client"
                value={newTask}
                onChange={(e) => { setNewTask(e.target.value); if (error) setError(''); }}
                error={error || undefined}
              />

              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Task List"
                  value={kind}
                  disabled={Boolean(initialData)}
                  onChange={(e) => setKind(e.target.value)}
                  options={[
                    { value: 'goal', label: 'Personal / Goal' },
                    { value: 'business', label: 'Business' },
                  ]}
                />
                <Select
                  label="Priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  options={PRIORITY_OPTIONS.map((p) => ({ value: p.id, label: p.label }))}
                />
              </div>
            </div>

            <div className="space-y-4 lg:pl-5 lg:border-l lg:border-line">
              <Input
                label="Due Date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                inputClassName="num"
              />

              {kind === 'goal' && (
                <Select
                  label="Linked Goal (Optional)"
                  value={linkedGoalId}
                  onChange={(e) => setLinkedGoalId(e.target.value)}
                  options={[
                    { value: '', label: 'No linked goal' },
                    ...shortTermGoals.map((g) => ({ value: g._id, label: g.title })),
                  ]}
                />
              )}

              <label className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-subtle/70 border border-line cursor-pointer">
                <input
                  type="checkbox"
                  checked={isUrgent}
                  onChange={(e) => setIsUrgent(e.target.checked)}
                  className="w-4 h-4 rounded accent-[var(--negative)]"
                />
                <span className="text-[12.5px] font-medium text-ink inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-negative" /> Mark as Urgent
                </span>
              </label>
            </div>
          </div>
        </form>
      </ResponsiveModal>
    );
  }

  // Inline composer mode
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
              onChange={(e) => { setNewTask(e.target.value); if (error) setError(''); }}
              placeholder="Add a new task..."
              className="w-full bg-transparent text-[14px] font-medium text-ink outline-none placeholder:text-ink-muted"
            />
          </div>

          <Button type="submit" loading={submitting} leftIcon={Plus}>
            <span className="hidden sm:inline">Add</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative inline-flex items-center h-9 rounded-[10px] bg-surface border border-line">
            <span className={`w-2 h-2 rounded-full ml-3 shrink-0 pointer-events-none ${activePriority.dot}`} />
            <select
              aria-label="Task priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="appearance-none bg-transparent text-[12px] font-semibold text-ink pl-2 pr-7 h-full outline-none cursor-pointer"
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
            <Flag className="w-3 h-3 text-ink-muted absolute right-2.5 pointer-events-none" />
          </div>

          <button
            type="button"
            aria-pressed={isUrgent}
            onClick={() => setIsUrgent((prev) => !prev)}
            className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-[10px] border text-[12px] font-semibold transition-all ${
              isUrgent
                ? 'bg-negative-soft border-negative/30 text-negative'
                : 'bg-surface border-line text-ink-secondary hover:text-ink'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${isUrgent ? 'fill-current' : ''}`} />
            <span>{isUrgent ? 'Urgent' : 'Normal'}</span>
          </button>

          <div className="relative inline-flex items-center h-9 rounded-[10px] bg-surface border border-line">
            <Calendar className="w-3.5 h-3.5 text-ink-muted ml-2.5 shrink-0 pointer-events-none" />
            <input
              type="date"
              aria-label="Due date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="num bg-transparent text-[12px] font-medium text-ink pl-1.5 pr-2.5 h-full outline-none cursor-pointer"
            />
          </div>

          <div className="relative flex-1 min-w-[148px] inline-flex items-center h-9 rounded-[10px] bg-surface border border-line">
            <Link2 className="w-3.5 h-3.5 text-ink-muted ml-2.5 shrink-0 pointer-events-none" />
            <select
              aria-label="Link to goal"
              value={linkedGoalId}
              onChange={(e) => setLinkedGoalId(e.target.value)}
              className="w-full appearance-none bg-transparent text-[12px] font-medium text-ink pl-1.5 pr-3 h-full outline-none cursor-pointer truncate"
            >
              <option value="">Link to goal...</option>
              {shortTermGoals.map((g) => (
                <option key={g._id} value={g._id}>{g.title}</option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-[12px] font-medium text-negative px-0.5">{error}</p>
        )}
      </form>
    </div>
  );
};

export default TaskForm;
