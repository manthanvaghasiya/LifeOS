import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  Check, Plus, Trash2, Pencil, CheckSquare, Calendar, Sparkles,
  Search, SlidersHorizontal, Clock
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import { Card, Badge, Button, EmptyState } from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { PRIORITY_RANK } from '../routines/routineConstants';
import TaskForm from '../goals/TaskForm';

const PRIORITY_BADGE_MOBILE = {
  High: 'bg-[#FEF2F2] text-[#EF4444] dark:bg-rose-500/18 dark:text-rose-300',
  Medium: 'bg-[#FFF7ED] text-[#F59E0B] dark:bg-amber-500/18 dark:text-amber-300',
  Low: 'bg-[#ECFDF5] text-[#10B981] dark:bg-emerald-500/18 dark:text-emerald-300',
};

const PRIORITY_DOT = {
  High: 'bg-negative',
  Medium: 'bg-warning',
  Low: 'bg-ink-muted/60',
};

/**
 * UnifiedTasksTab — Linear-style clean rows:
 * Inline quick-add bar at the top, hairline rows with circular checkbox, bold title,
 * right-aligned metadata cluster (Goal pill, due date with overdue rose tint, priority dot, hover-revealed edit/delete).
 */
const UnifiedTasksTab = ({
  tasks = [],
  setTasks,
  businessTasks = [],
  setRoutineItems,
  shortTermGoals = [],
  onRefreshUser,
  addSignal = 0,
}) => {
  const toast = useToast();
  const [filter, setFilter] = useState('all'); // 'all' | 'today' | 'upcoming' | 'high' | 'business' | 'completed'
  const [mobileSearch, setMobileSearch] = useState('');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const quickInputRef = useRef(null);

  // Inline quick-add bar state
  const [draftTitle, setDraftTitle] = useState('');
  const [draftKind, setDraftKind] = useState('goal'); // 'goal' | 'business'
  const [draftPriority, setDraftPriority] = useState('Medium');
  const [draftDue, setDraftDue] = useState('');
  const [draftGoalId, setDraftGoalId] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit / New modal state
  const [editRow, setEditRow] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (addSignal > 0) {
      quickInputRef.current?.focus();
    }
  }, [addSignal]);

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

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
      quickInputRef.current?.focus();
    } catch {
      toast.error('Failed to add task.');
    } finally {
      setAdding(false);
    }
  };

  const handleModalSave = async (payload, existing) => {
    if (existing) {
      if (existing.kind === 'business') {
        const res = await API.put(`/routines/${existing._id}`, {
          title: payload.title,
          priority: payload.priority,
          dueDate: payload.dueDate || null,
        });
        setRoutineItems((prev) => prev.map((i) => (i._id === existing._id ? res.data : i)));
        toast.success('Business task updated.');
      } else {
        const res = await API.put(`/tasks/${existing._id}`, {
          title: payload.title,
          priority: payload.priority,
          isUrgent: Boolean(payload.isUrgent),
          dueDate: payload.dueDate || null,
          linkedGoal: payload.linkedGoalId || null,
        });
        setTasks((prev) => prev.map((t) => (t._id === existing._id ? res.data : t)));
        toast.success('Task updated.');
      }
    } else if (payload.kind === 'business') {
      const res = await API.post('/routines', {
        title: payload.title,
        kind: 'general',
        category: 'General',
        priority: payload.priority,
        dueDate: payload.dueDate || null,
      });
      setRoutineItems((prev) => [res.data, ...prev]);
      toast.success('Business task added.');
    } else {
      const res = await API.post('/tasks', {
        title: payload.title,
        priority: payload.priority,
        isUrgent: Boolean(payload.isUrgent),
        dueDate: payload.dueDate || null,
        linkedGoal: payload.linkedGoalId || null,
      });
      setTasks((prev) => [res.data, ...prev]);
      toast.success('Task added.');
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

  const allNormalized = useMemo(() => {
    const goalRows = tasks.map((t) => ({
      _id: t._id,
      kind: 'goal',
      title: t.title,
      done: Boolean(t.isCompleted),
      priority: t.isUrgent ? 'High' : (t.priority || 'Medium'),
      isUrgent: Boolean(t.isUrgent),
      dueDate: t.dueDate || null,
      dueKey: t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : null,
      linkedGoal: t.linkedGoal || null,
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
      dueKey: b.dueDate ? new Date(b.dueDate).toISOString().slice(0, 10) : null,
      linkedGoal: null,
      tagLabel: 'Business',
    }));

    return [...goalRows, ...bizRows];
  }, [tasks, businessTasks]);

  const normalizedRows = useMemo(() => {
    return allNormalized
      .filter((r) => {
        if (filter === 'completed') return r.done;
        if (r.done) return false;
        if (filter === 'today') return r.dueKey && r.dueKey <= todayStr;
        if (filter === 'upcoming') return r.dueKey && r.dueKey > todayStr;
        if (filter === 'high') return r.isUrgent || r.priority === 'High';
        if (filter === 'business') return r.kind === 'business';
        return true;
      })
      .sort((a, b) => {
        if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
        return (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2);
      });
  }, [allNormalized, filter, todayStr]);

  const counts = useMemo(() => {
    const open = allNormalized.filter((r) => !r.done);
    return {
      all: open.length,
      today: open.filter((r) => r.dueKey && r.dueKey <= todayStr).length,
      upcoming: open.filter((r) => r.dueKey && r.dueKey > todayStr).length,
      high: open.filter((r) => r.isUrgent || r.priority === 'High').length,
      business: open.filter((r) => r.kind === 'business').length,
      completed: allNormalized.filter((r) => r.done).length,
    };
  }, [allNormalized, todayStr]);

  const mobileRows = useMemo(() => {
    const q = mobileSearch.trim().toLowerCase();
    if (!q) return normalizedRows;
    return normalizedRows.filter(
      (r) => r.title.toLowerCase().includes(q) || (r.tagLabel || '').toLowerCase().includes(q)
    );
  }, [normalizedRows, mobileSearch]);

  const formatMobileDue = (dueDate, dueKey) => {
    if (!dueDate) return 'No due date';
    if (dueKey === todayStr) {
      const d = new Date(dueDate);
      if (d.getHours() !== 0 || d.getMinutes() !== 0) {
        return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      }
      return 'Today';
    }
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    if (dueKey === tomorrowKey) return 'Tomorrow';
    return new Date(dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  return (
    <div className="space-y-4">
      {/* MOBILE FLUTTER HEADER + SEARCH + FILTER BUTTON (< 768px) */}
      <div className="md:hidden space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[22px] font-extrabold tracking-[-0.025em] text-[#1A2138] dark:text-white">
            My Tasks
          </h2>
          <button
            type="button"
            onClick={() => {
              Haptics.light();
              window.dispatchEvent(new CustomEvent('lifeos-open-quick-add', { detail: { tab: 'ai' } }));
            }}
            aria-label="AI Quick-Capture"
            className="h-9 px-3 rounded-full bg-[#EEF0FF] dark:bg-[#5B67F1]/20 text-[#5B67F1] dark:text-[#98A0FB] text-[12px] font-semibold inline-flex items-center gap-1 tap-scale"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Add
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex-1 h-[46px] px-4 rounded-[16px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] shadow-[0_6px_18px_-8px_rgba(26,33,56,0.08)] flex items-center gap-2.5 min-w-0">
            <Search className="w-[18px] h-[18px] text-[#8E95A9] shrink-0" />
            <input
              type="search"
              placeholder="Search tasks..."
              value={mobileSearch}
              onChange={(e) => setMobileSearch(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-[14px] text-[#1A2138] dark:text-white placeholder:text-[#8E95A9] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => { Haptics.light(); setFilterSheetOpen(true); }}
            aria-label="Open task filters"
            className="w-[46px] h-[46px] rounded-[16px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] shadow-[0_6px_18px_-8px_rgba(26,33,56,0.08)] inline-flex items-center justify-center text-[#1A2138] dark:text-white shrink-0 tap-scale"
          >
            <SlidersHorizontal className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Flutter Pill Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'today', label: 'Today' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'completed', label: 'Completed' },
          ].map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => { Haptics.selection(); setFilter(chip.id); }}
                className={`h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all tap-scale ${
                  active
                    ? 'bg-[#5B67F1] text-white shadow-[0_6px_16px_-4px_rgba(91,103,241,0.45)]'
                    : 'bg-white dark:bg-[#1A2138] text-[#6B7280] dark:text-[#9CA3B8] border border-[#EEF0F6] dark:border-[#28324E]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Flutter Task Cards */}
        {mobileRows.length > 0 ? (
          <div className="space-y-2.5">
            {mobileRows.map((row) => {
              const isOverdue = row.dueKey && row.dueKey < todayStr && !row.done;
              const prioCls = PRIORITY_BADGE_MOBILE[row.priority] || PRIORITY_BADGE_MOBILE.Medium;
              return (
                <div
                  key={`fm-${row.kind}-${row._id}`}
                  className="rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-4 shadow-[0_10px_28px_-8px_rgba(26,33,56,0.07)] flex items-center gap-3.5"
                >
                  <button
                    type="button"
                    onClick={() => handleToggle(row)}
                    aria-label={`Toggle ${row.title}`}
                    className={`w-[24px] h-[24px] rounded-full inline-flex items-center justify-center shrink-0 transition-all tap-scale ${
                      row.done
                        ? 'bg-[#10B981] border-2 border-[#10B981] text-white'
                        : 'border-2 border-[#CBD5E1] dark:border-[#475569] bg-transparent'
                    }`}
                  >
                    {row.done && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                  </button>

                  <button
                    type="button"
                    onClick={() => { Haptics.light(); setEditRow(row); setModalOpen(true); }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div
                      className={`text-[15px] font-semibold leading-snug truncate ${
                        row.done ? 'line-through text-[#8E95A9]' : 'text-[#1A2138] dark:text-white'
                      }`}
                    >
                      {row.title}
                    </div>
                    <div className={`num text-[11.5px] inline-flex items-center gap-1 mt-0.5 ${isOverdue ? 'text-rose-500 font-semibold' : 'text-[#8E95A9]'}`}>
                      <Clock className="w-3 h-3" />
                      <span>{formatMobileDue(row.dueDate, row.dueKey)}</span>
                      {row.tagLabel && <span className="truncate max-w-[110px]">· {row.tagLabel}</span>}
                    </div>
                  </button>

                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${prioCls}`}>
                    {row.priority}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-7 text-center">
            <CheckSquare className="w-8 h-8 text-[#5B67F1] mx-auto mb-2 opacity-70" />
            <div className="text-[14px] font-bold text-[#1A2138] dark:text-white">No tasks here</div>
            <p className="text-[12px] text-[#8E95A9] mt-0.5">Tap + below to create your next task.</p>
          </div>
        )}
      </div>

      {/* Mobile Filter Bottom Sheet */}
      <ModalBottomSheet
        isOpen={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter Tasks"
        subtitle="Show tasks by status, priority or list"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: 'all', label: 'All Open', count: counts.all },
            { id: 'today', label: 'Today', count: counts.today },
            { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
            { id: 'high', label: 'High Priority', count: counts.high },
            { id: 'business', label: 'Business', count: counts.business },
            { id: 'completed', label: 'Completed', count: counts.completed },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => { Haptics.selection(); setFilter(opt.id); setFilterSheetOpen(false); }}
              className={`p-3.5 rounded-2xl border flex items-center justify-between text-[13px] font-semibold tap-scale ${
                filter === opt.id
                  ? 'bg-[#EEF0FF] dark:bg-[#5B67F1]/20 border-[#5B67F1] text-[#5B67F1]'
                  : 'bg-[#F5F6FA] dark:bg-[#0F1423] border-[#EEF0F6] dark:border-[#28324E] text-ink'
              }`}
            >
              <span>{opt.label}</span>
              <span className="num text-[11px] font-bold opacity-75">{opt.count}</span>
            </button>
          ))}
        </div>
      </ModalBottomSheet>

      {/* TABLET 1-TAP QUICK-ADD PILL BAR (768px–1023px — preserved) */}
      <form onSubmit={handleQuickAdd} className="hidden md:flex lg:hidden items-center gap-2">
        <div className="flex-1 h-12 px-4 rounded-full bg-surface border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 flex items-center gap-2 shadow-xs min-w-0 transition-all">
          <Plus className="w-4 h-4 text-ink-muted shrink-0" />
          <input
            type="text"
            placeholder="Quick add task..."
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="flex-1 min-w-0 bg-transparent text-[14.5px] text-ink placeholder:text-ink-muted outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!draftTitle.trim() || adding}
          aria-label="Add task"
          className="w-12 h-12 rounded-full bg-accent text-white inline-flex items-center justify-center shrink-0 disabled:opacity-45 shadow-xs active:scale-90 transition-all"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} />
        </button>
        <button
          type="button"
          onClick={() => {
            Haptics.light();
            window.dispatchEvent(new CustomEvent('lifeos-open-quick-add', { detail: { tab: 'ai' } }));
          }}
          aria-label="Open AI Quick-Capture"
          className="w-12 h-12 rounded-full bg-accent-soft text-accent inline-flex items-center justify-center shrink-0 active:scale-90 transition-all"
        >
          <Sparkles className="w-[18px] h-[18px]" />
        </button>
      </form>

      {/* Sleek Inline Quick-Add Input Bar (lg+) — UNTOUCHED */}
      <Card padding="sm" className="hidden lg:block">
        <form onSubmit={handleQuickAdd} className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0 px-3 h-10 rounded-[10px] bg-subtle border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
            <Plus className="w-4 h-4 text-ink-muted shrink-0" />
            <input
              ref={quickInputRef}
              type="text"
              placeholder="Add a task and press Enter..."
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-[13.5px] font-medium text-ink placeholder:text-ink-muted outline-none"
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

      {/* Grouping / Filter Pills (md+ preserved) */}
      <div className="hidden md:flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: 'All Open', count: counts.all },
          { id: 'today', label: 'Today', count: counts.today },
          { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
          { id: 'high', label: 'High Priority', count: counts.high },
          { id: 'business', label: 'Business', count: counts.business },
          { id: 'completed', label: 'Completed', count: counts.completed },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`num min-h-[38px] lg:min-h-0 lg:h-8 px-3.5 lg:px-3 rounded-full text-[12.5px] lg:text-[12px] font-semibold lg:font-medium whitespace-nowrap border inline-flex items-center gap-1.5 transition-colors active:scale-95 ${
              filter === chip.id
                ? 'bg-ink text-surface border-ink'
                : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-accent/40'
            }`}
          >
            <span>{chip.label}</span>
            <span
              className={`num text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none ${
                filter === chip.id ? 'bg-surface/20 text-surface' : 'bg-subtle text-ink-muted'
              }`}
            >
              {chip.count}
            </span>
          </button>
        ))}
      </div>

      {/* TABLET THINGS 3-STYLE TASK ROWS (768px–1023px — preserved) */}
      <Card padding="none" className="hidden md:block lg:hidden overflow-hidden">
        {normalizedRows.length > 0 ? (
          <div className="divide-y divide-line">
            {normalizedRows.map((row) => {
              const isOverdue = row.dueKey && row.dueKey < todayStr && !row.done;
              return (
                <div
                  key={`m-${row.kind}-${row._id}`}
                  className={`flex items-center gap-1 px-2 py-1.5 min-h-[56px] transition-colors ${
                    row.done ? 'bg-subtle/25' : ''
                  }`}
                >
                  {/* 44px Hit-Area Animated Circular Checkbox */}
                  <button
                    type="button"
                    onClick={() => handleToggle(row)}
                    aria-label={`Toggle ${row.title}`}
                    className="w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0 active:scale-90 transition-transform"
                  >
                    <span
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-150 ${
                        row.done
                          ? 'bg-positive border-positive text-white'
                          : 'border-line bg-surface'
                      }`}
                    >
                      {row.done && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </span>
                  </button>

                  {/* Tap-to-Edit Content */}
                  <button
                    type="button"
                    onClick={() => { Haptics.light(); setEditRow(row); setModalOpen(true); }}
                    className="flex-1 min-w-0 py-1.5 pr-3 text-left"
                  >
                    <div
                      className={`text-[14.5px] leading-snug truncate transition-all ${
                        row.done ? 'line-through text-ink-muted' : 'font-semibold text-ink'
                      }`}
                    >
                      {row.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          row.done ? 'bg-ink-muted/30' : (PRIORITY_DOT[row.priority] || PRIORITY_DOT.Medium)
                        }`}
                      />
                      {row.tagLabel && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold leading-none truncate max-w-[140px] ${
                            row.kind === 'business'
                              ? 'bg-warning-soft text-warning'
                              : 'bg-accent-soft text-accent'
                          }`}
                        >
                          {row.tagLabel}
                        </span>
                      )}
                      {row.dueDate && (
                        <span
                          className={`num text-[11px] font-medium ${
                            isOverdue
                              ? 'px-2 py-0.5 rounded-full bg-negative-soft text-negative font-semibold'
                              : 'text-ink-muted'
                          }`}
                        >
                          {new Date(row.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={CheckSquare}
            title="No tasks in this view"
            description="Tap above to capture a personal, goal, or business task."
          />
        )}
      </Card>

      {/* DESKTOP Linear-Style Clean Task Rows (lg+) — UNTOUCHED */}
      <Card padding="none" className="hidden lg:block overflow-hidden">
        {normalizedRows.length > 0 ? (
          <div className="divide-y divide-line">
            {normalizedRows.map((row) => {
              const isOverdue = row.dueKey && row.dueKey < todayStr && !row.done;
              return (
                <div
                  key={`${row.kind}-${row._id}`}
                  className="group px-4 sm:px-5 py-3 flex items-center gap-3 hover:bg-subtle/50 transition-colors"
                >
                  {/* Circular Checkbox with smooth completion animation */}
                  <button
                    type="button"
                    onClick={() => handleToggle(row)}
                    aria-label={`Toggle ${row.title}`}
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-150 active:scale-90 ${
                      row.done
                        ? 'bg-positive border-positive text-white'
                        : 'border-line bg-surface hover:border-accent'
                    }`}
                  >
                    {row.done && <Check className="w-3 h-3" strokeWidth={3} />}
                  </button>

                  {/* Minimal Priority Indicator */}
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      row.done ? 'bg-ink-muted/30' : (PRIORITY_DOT[row.priority] || PRIORITY_DOT.Medium)
                    }`}
                    title={`${row.priority} priority`}
                  />

                  {/* Bold Scannable Title */}
                  <span
                    className={`flex-1 min-w-0 text-[13.5px] truncate transition-all ${
                      row.done ? 'line-through text-ink-muted' : 'font-semibold text-ink'
                    }`}
                    title={row.title}
                  >
                    {row.title}
                  </span>

                  {/* Right-aligned Metadata Cluster */}
                  <div className="flex items-center gap-2 shrink-0">
                    {row.tagLabel && (
                      <Badge
                        tone={row.kind === 'business' ? 'warning' : 'accent'}
                        className="hidden sm:inline-flex max-w-[150px] truncate"
                      >
                        {row.tagLabel}
                      </Badge>
                    )}

                    {row.dueDate && (
                      <span
                        className={`num inline-flex items-center gap-1 text-[11.5px] whitespace-nowrap ${
                          isOverdue
                            ? 'px-2 py-0.5 rounded-md bg-negative-soft text-negative font-semibold'
                            : 'text-ink-muted'
                        }`}
                      >
                        <Calendar className="w-3 h-3 hidden sm:inline" />
                        {new Date(row.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </span>
                    )}

                    <div className="flex items-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => {
                          setEditRow(row);
                          setModalOpen(true);
                        }}
                        aria-label={`Edit ${row.title}`}
                        className="w-7 h-7 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle inline-flex items-center justify-center transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(row)}
                        aria-label={`Delete ${row.title}`}
                        className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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

      <TaskForm
        isModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditRow(null); }}
        initialData={editRow}
        shortTermGoals={shortTermGoals}
        onSaveTask={handleModalSave}
        onDeleteTask={handleDelete}
      />
    </div>
  );
};

export default UnifiedTasksTab;
