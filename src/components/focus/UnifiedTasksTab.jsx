import React, { useMemo, useState } from 'react';
import { Check, Plus, Trash2, CheckSquare, Calendar, Sparkles } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import { Card, Badge, Button, EmptyState } from '../ui/ds';
import { PRIORITY_RANK } from '../routines/routineConstants';

const PRIORITY_DOT = {
  High: 'bg-negative',
  Medium: 'bg-warning',
  Low: 'bg-ink-muted/60',
};

/**
 * UnifiedTasksTab — Linear-style clean rows:
 * Inline quick-add bar at the top, hairline rows with checkbox, title, goal/business tag, due date & priority dot.
 */
const UnifiedTasksTab = ({
  tasks = [],
  setTasks,
  businessTasks = [],
  setRoutineItems,
  shortTermGoals = [],
  onRefreshUser,
}) => {
  const toast = useToast();
  const [filter, setFilter] = useState('all'); // 'all' | 'goal' | 'business' | 'urgent' | 'completed'

  // Inline quick-add bar state
  const [draftTitle, setDraftTitle] = useState('');
  const [draftKind, setDraftKind] = useState('goal'); // 'goal' | 'business'
  const [draftPriority, setDraftPriority] = useState('Medium');
  const [draftDue, setDraftDue] = useState('');
  const [draftGoalId, setDraftGoalId] = useState('');
  const [adding, setAdding] = useState(false);

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!draftTitle.trim() || adding) return;
    setAdding(true);
    try {
      if (draftKind === 'business') {
        const res = await API.post('/routines', {
          title: draftTitle.trim(),
          kind: 'general',
          category: 'General',
          priority: draftPriority,
          dueDate: draftDue || null,
        });
        setRoutineItems((prev) => [res.data, ...prev]);
        toast.success('Business task added.');
      } else {
        const res = await API.post('/tasks', {
          title: draftTitle.trim(),
          priority: draftPriority,
          isUrgent: draftPriority === 'High',
          dueDate: draftDue || null,
          linkedGoal: draftGoalId || null,
        });
        setTasks((prev) => [res.data, ...prev]);
        toast.success('Task added.');
      }
      setDraftTitle('');
      setDraftDue('');
      setDraftGoalId('');
    } catch {
      toast.error('Failed to add task.');
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (row) => {
    const nextDone = !row.done;
    if (nextDone) Haptics.success();
    else Haptics.light();

    if (row.kind === 'goal') {
      setTasks((prev) =>
        prev.map((t) => (t._id === row._id ? { ...t, isCompleted: nextDone, updatedAt: new Date().toISOString() } : t))
      );
      try {
        await API.put(`/tasks/${row._id}/toggle`);
        if (nextDone) {
          toast.success(`Done! +${row.isUrgent ? 20 : 10} XP`);
          onRefreshUser?.();
        }
      } catch {
        setTasks((prev) => prev.map((t) => (t._id === row._id ? { ...t, isCompleted: !nextDone } : t)));
        toast.error('Sync failed.');
      }
    } else {
      setRoutineItems((prev) =>
        prev.map((i) => (i._id === row._id ? { ...i, isCompleted: nextDone } : i))
      );
      try {
        const res = await API.put(`/routines/${row._id}/toggle`, {});
        setRoutineItems((prev) => prev.map((i) => (i._id === row._id ? res.data : i)));
      } catch {
        setRoutineItems((prev) =>
          prev.map((i) => (i._id === row._id ? { ...i, isCompleted: !nextDone } : i))
        );
        toast.error('Failed to update task.');
      }
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      if (row.kind === 'goal') {
        await API.delete(`/tasks/${row._id}`);
        setTasks((prev) => prev.filter((t) => t._id !== row._id));
      } else {
        await API.delete(`/routines/${row._id}`);
        setRoutineItems((prev) => prev.filter((i) => i._id !== row._id));
      }
      toast.success('Task deleted.');
    } catch {
      toast.error('Delete failed.');
    }
  };

  const normalizedRows = useMemo(() => {
    const goalRows = tasks.map((t) => ({
      _id: t._id,
      kind: 'goal',
      title: t.title,
      done: Boolean(t.isCompleted),
      priority: t.isUrgent ? 'High' : (t.priority || 'Medium'),
      isUrgent: Boolean(t.isUrgent),
      dueDate: t.dueDate || null,
      tagLabel: t.linkedGoal?.title || null,
    }));

    const bizRows = businessTasks.map((b) => ({
      _id: b._id,
      kind: 'business',
      title: b.title,
      done: Boolean(b.isCompleted),
      priority: b.priority || 'Medium',
      isUrgent: b.priority === 'High',
      dueDate: b.dueDate || null,
      tagLabel: 'Business',
    }));

    const all = [...goalRows, ...bizRows];
    return all
      .filter((r) => {
        if (filter === 'completed') return r.done;
        if (filter === 'goal') return !r.done && r.kind === 'goal';
        if (filter === 'business') return !r.done && r.kind === 'business';
        if (filter === 'urgent') return !r.done && (r.isUrgent || r.priority === 'High');
        return !r.done;
      })
      .sort((a, b) => {
        if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
        return (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2);
      });
  }, [tasks, businessTasks, filter]);

  const counts = {
    all: tasks.filter((t) => !t.isCompleted).length + businessTasks.filter((t) => !t.isCompleted).length,
    goal: tasks.filter((t) => !t.isCompleted).length,
    business: businessTasks.filter((t) => !t.isCompleted).length,
    urgent:
      tasks.filter((t) => !t.isCompleted && (t.isUrgent || t.priority === 'High')).length +
      businessTasks.filter((t) => !t.isCompleted && t.priority === 'High').length,
    completed: tasks.filter((t) => t.isCompleted).length + businessTasks.filter((t) => t.isCompleted).length,
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      {/* Inline Quick-Add Bar at the Top */}
      <Card padding="sm">
        <form onSubmit={handleQuickAdd} className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0 px-2.5 h-10 rounded-[10px] bg-subtle border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
            <Plus className="w-4 h-4 text-ink-muted shrink-0" />
            <input
              type="text"
              placeholder="Add a task and press Enter..."
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-[13.5px] text-ink placeholder:text-ink-muted outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <select
              value={draftKind}
              onChange={(e) => setDraftKind(e.target.value)}
              aria-label="Task list"
              className="h-9 px-2.5 rounded-[9px] bg-surface border border-line text-[12px] font-medium text-ink outline-none"
            >
              <option value="goal">Personal / Goal</option>
              <option value="business">Business</option>
            </select>

            <select
              value={draftPriority}
              onChange={(e) => setDraftPriority(e.target.value)}
              aria-label="Priority"
              className="h-9 px-2.5 rounded-[9px] bg-surface border border-line text-[12px] font-medium text-ink outline-none"
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            {draftKind === 'goal' && shortTermGoals.length > 0 && (
              <select
                value={draftGoalId}
                onChange={(e) => setDraftGoalId(e.target.value)}
                aria-label="Link goal"
                className="h-9 px-2.5 rounded-[9px] bg-surface border border-line text-[12px] font-medium text-ink outline-none max-w-[140px]"
              >
                <option value="">No goal</option>
                {shortTermGoals.map((g) => (
                  <option key={g._id} value={g._id}>{g.title}</option>
                ))}
              </select>
            )}

            <input
              type="date"
              value={draftDue}
              onChange={(e) => setDraftDue(e.target.value)}
              aria-label="Due date"
              className="num h-9 px-2 rounded-[9px] bg-surface border border-line text-[12px] text-ink-secondary outline-none"
            />

            <Button type="submit" size="sm" loading={adding} disabled={!draftTitle.trim()}>
              Add
            </Button>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('lifeos-open-quick-add', { detail: { tab: 'ai' } }))}
              className="h-9 w-9 md:h-8 md:w-8 rounded-[9px] bg-accent-soft text-accent inline-flex items-center justify-center hover:opacity-90 transition-opacity"
              title="AI Quick-Capture"
              aria-label="Open AI Quick-Capture"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </Card>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: `All (${counts.all})` },
          { id: 'goal', label: `Personal (${counts.goal})` },
          { id: 'business', label: `Business (${counts.business})` },
          { id: 'urgent', label: `Urgent (${counts.urgent})` },
          { id: 'completed', label: `Completed (${counts.completed})` },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`num h-8 px-3 rounded-full text-[12px] font-medium whitespace-nowrap border transition-colors ${
              filter === chip.id
                ? 'bg-ink text-surface border-ink'
                : 'bg-surface text-ink-secondary border-line hover:text-ink'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Linear-Style Clean Task Rows */}
      <Card padding="none" className="overflow-hidden">
        {normalizedRows.length > 0 ? (
          <div className="divide-y divide-line">
            {normalizedRows.map((row) => {
              const dueStr = row.dueDate ? new Date(row.dueDate).toISOString().slice(0, 10) : null;
              const isOverdue = dueStr && dueStr < todayStr && !row.done;
              return (
                <div
                  key={`${row.kind}-${row._id}`}
                  className="group px-4 sm:px-5 py-3 flex items-center gap-3 hover:bg-subtle/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleToggle(row)}
                    aria-label={`Toggle ${row.title}`}
                    className={`w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-all active:scale-90 ${
                      row.done
                        ? 'bg-positive border-positive text-white'
                        : 'border-line bg-surface hover:border-accent'
                    }`}
                  >
                    {row.done && <Check className="w-3 h-3" strokeWidth={2.8} />}
                  </button>

                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      row.done ? 'bg-ink-muted/30' : (PRIORITY_DOT[row.priority] || PRIORITY_DOT.Medium)
                    }`}
                    title={`${row.priority} priority`}
                  />

                  <span
                    className={`flex-1 min-w-0 text-[13.5px] truncate transition-all ${
                      row.done ? 'line-through text-ink-muted' : 'font-medium text-ink'
                    }`}
                  >
                    {row.title}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    {row.tagLabel && (
                      <Badge tone={row.kind === 'business' ? 'warning' : 'accent'} className="hidden sm:inline-flex max-w-[140px] truncate">
                        {row.tagLabel}
                      </Badge>
                    )}

                    {row.dueDate && (
                      <span
                        className={`num inline-flex items-center gap-1 text-[11.5px] ${
                          isOverdue ? 'text-negative font-medium' : 'text-ink-muted'
                        }`}
                      >
                        <Calendar className="w-3 h-3 hidden sm:inline" />
                        {new Date(row.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(row)}
                      aria-label={`Delete ${row.title}`}
                      className="w-7 h-7 rounded-lg text-ink-muted opacity-60 sm:opacity-0 sm:group-hover:opacity-100 hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={CheckSquare}
            title="No tasks in this view"
            description="Type above to add a personal, goal, or business task."
          />
        )}
      </Card>
    </div>
  );
};

export default UnifiedTasksTab;
