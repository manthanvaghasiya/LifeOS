import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  Check, Plus, Trash2, Pencil, CheckSquare, Calendar, Sparkles,
  Search, SlidersHorizontal, Clock, RefreshCw, Repeat, Bell,
  ExternalLink, MoreHorizontal, CalendarArrowUp,
} from 'lucide-react';
import API from '../../services/api';
import calendarApi from '../../services/calendarApi';
import { useToast } from '../../context/ToastContext';
import { formatTime12h } from '../../utils/helpers';
import { Haptics } from '../../utils/haptics';
import { Card, Badge, Button, EmptyState } from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { PRIORITY_RANK } from '../routines/routineConstants';
import TaskForm from '../goals/TaskForm';
import {
  toLocalDateKey,
  getTodayKey,
  addDaysKey,
  getMonthPrefix,
  formatRecurrenceLabel,
  getGroupLabel,
  buildRescheduleDate,
} from './taskHorizonUtils';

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

const HORIZONS = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All' },
  { id: 'completed', label: 'Done' },
];

const SUB_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'high', label: 'High' },
  { id: 'gcal', label: 'GCal / Meetings' },
  { id: 'recurring', label: 'Recurring' },
  { id: 'business', label: 'Business' },
];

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
  const [horizon, setHorizon] = useState('today'); // DEFAULT: ONLY Today (+ Overdue section)
  const [subFilter, setSubFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [actionRow, setActionRow] = useState(null);
  const [syncingCal, setSyncingCal] = useState(false);
  const quickInputRef = useRef(null);

  // Inline quick-add bar state
  const [draftTitle, setDraftTitle] = useState('');
  const [draftKind, setDraftKind] = useState('goal');
  const [draftPriority, setDraftPriority] = useState('Medium');
  const [draftDue, setDraftDue] = useState('');
  const [draftGoalId, setDraftGoalId] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit / New modal state
  const [editRow, setEditRow] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (addSignal > 0) quickInputRef.current?.focus();
  }, [addSignal]);

  const todayKey = useMemo(() => getTodayKey(), []);
  const weekEndKey = useMemo(() => addDaysKey(todayKey, 7), [todayKey]);
  const monthPrefix = useMemo(() => getMonthPrefix(todayKey), [todayKey]);

  const handleSyncCalendar = async () => {
    if (syncingCal) return;
    setSyncingCal(true);
    Haptics.light();
    try {
      const res = await calendarApi.syncNow();
      const tasksRes = await API.get('/tasks');
      if (Array.isArray(tasksRes.data)) setTasks(tasksRes.data);
      const pulled = (res?.created || 0) + (res?.eventsCreated || 0);
      toast.success(pulled > 0 ? `Synced ${pulled} new Google item${pulled === 1 ? '' : 's'}.` : 'Tasks & Calendar are up to date.');
    } catch {
      toast.error('Could not sync Google Calendar right now.');
    } finally {
      setSyncingCal(false);
    }
  };

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!draftTitle.trim() || adding) return;
    setAdding(true);
    const defaultDue = draftDue || (horizon === 'all' ? null : todayKey);
    try {
      if (draftKind === 'business') {
        const res = await API.post('/routines', {
          title: draftTitle.trim(),
          kind: 'general',
          category: 'General',
          priority: draftPriority,
          dueDate: defaultDue,
        });
        setRoutineItems((prev) => [res.data, ...prev]);
        toast.success('Business task added.');
      } else {
        const res = await API.post('/tasks', {
          title: draftTitle.trim(),
          priority: draftPriority,
          isUrgent: draftPriority === 'High',
          dueDate: defaultDue,
          linkedGoal: draftGoalId || null,
        });
        setTasks((prev) => [res.data, ...prev]);
        toast.success('Task added.');
      }
      Haptics.success();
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

  const handleReschedule = async (row, targetKey, label) => {
    const nextIso = buildRescheduleDate(targetKey, row.dueDate);
    setActionRow(null);
    Haptics.selection();
    try {
      if (row.kind === 'goal') {
        const res = await API.put(`/tasks/${row._id}`, { dueDate: nextIso });
        setTasks((prev) => prev.map((t) => (t._id === row._id ? res.data : t)));
      } else {
        const res = await API.put(`/routines/${row._id}`, { dueDate: nextIso });
        setRoutineItems((prev) => prev.map((i) => (i._id === row._id ? res.data : i)));
      }
      toast.success(`Moved to ${label}.`);
    } catch {
      toast.error('Failed to reschedule task.');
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
    setActionRow(null);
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

  // Normalize all rows with IST-safe local dueKey + rich metadata
  const allNormalized = useMemo(() => {
    const goalRows = tasks.map((t) => ({
      _id: t._id,
      kind: 'goal',
      title: t.title,
      done: Boolean(t.isCompleted),
      updatedKey: t.updatedAt ? toLocalDateKey(t.updatedAt) : null,
      priority: t.isUrgent ? 'High' : (t.priority || 'Medium'),
      isUrgent: Boolean(t.isUrgent),
      dueDate: t.dueDate || null,
      dueKey: toLocalDateKey(t.dueDate),
      linkedGoal: t.linkedGoal || null,
      tagLabel: t.linkedGoal?.title || null,
      timeLabel: formatTime12h(t.meetingTime || t.scheduledTime || ''),
      reminderLabel: t.followUpReminderTime ? formatTime12h(t.followUpReminderTime) : '',
      recurrenceLabel: formatRecurrenceLabel(t.recurrenceDays),
      syncSource: t.syncSource || 'lifeos',
      isGcal: t.syncSource === 'google_event' || t.syncSource === 'google_task' || Boolean(t.googleEventId || t.googleTaskId),
      crmUrl: t.crmUrl || null,
      notes: t.notes || '',
    }));

    const bizRows = businessTasks.map((b) => ({
      _id: b._id,
      kind: 'business',
      title: b.title,
      done: Boolean(b.isCompleted),
      updatedKey: b.completedAt ? toLocalDateKey(b.completedAt) : null,
      priority: b.priority || 'Medium',
      isUrgent: b.priority === 'High',
      dueDate: b.dueDate || null,
      dueKey: toLocalDateKey(b.dueDate),
      linkedGoal: null,
      tagLabel: 'Business',
      timeLabel: formatTime12h(b.scheduledTime || ''),
      reminderLabel: '',
      recurrenceLabel: '',
      syncSource: 'lifeos',
      isGcal: false,
      crmUrl: null,
      notes: b.note || '',
    }));

    return [...goalRows, ...bizRows];
  }, [tasks, businessTasks]);

  const counts = useMemo(() => {
    const open = allNormalized.filter((r) => !r.done);
    const overdue = open.filter((r) => r.dueKey && r.dueKey < todayKey).length;
    const dueToday = open.filter((r) => r.dueKey === todayKey).length;
    const doneToday = allNormalized.filter((r) => r.done && r.updatedKey === todayKey).length;
    return {
      today: overdue + dueToday,
      overdue,
      dueToday,
      doneToday,
      week: open.filter((r) => r.dueKey && r.dueKey <= weekEndKey).length,
      month: open.filter((r) => r.dueKey && (r.dueKey < todayKey || r.dueKey.startsWith(monthPrefix))).length,
      all: open.length,
      completed: allNormalized.filter((r) => r.done).length,
    };
  }, [allNormalized, todayKey, weekEndKey, monthPrefix]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allNormalized
      .filter((r) => {
        if (horizon === 'completed') {
          if (!r.done) return false;
        } else {
          if (r.done) return false;
          if (horizon === 'today') {
            if (!r.dueKey || r.dueKey > todayKey) return false;
          } else if (horizon === 'week') {
            if (!r.dueKey || r.dueKey > weekEndKey) return false;
          } else if (horizon === 'month') {
            if (!r.dueKey || (r.dueKey >= todayKey && !r.dueKey.startsWith(monthPrefix))) return false;
          }
        }

        if (subFilter === 'high' && !(r.isUrgent || r.priority === 'High')) return false;
        if (subFilter === 'gcal' && !r.isGcal && !r.crmUrl) return false;
        if (subFilter === 'recurring' && !r.recurrenceLabel) return false;
        if (subFilter === 'business' && r.kind !== 'business') return false;

        if (q && !r.title.toLowerCase().includes(q) && !(r.tagLabel || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (horizon !== 'completed') {
          // Overdue first, then earliest date, then urgent, then priority
          const aOver = a.dueKey && a.dueKey < todayKey ? 0 : 1;
          const bOver = b.dueKey && b.dueKey < todayKey ? 0 : 1;
          if (aOver !== bOver) return aOver - bOver;
          if (a.dueKey && b.dueKey && a.dueKey !== b.dueKey) return a.dueKey < b.dueKey ? -1 : 1;
          if (Boolean(a.dueKey) !== Boolean(b.dueKey)) return a.dueKey ? -1 : 1;
        }
        if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
        return (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2);
      });
  }, [allNormalized, horizon, subFilter, search, todayKey, weekEndKey, monthPrefix]);

  // Group rows cleanly by Overdue / Today / Date for Today, Week & Month horizons
  const groupedSections = useMemo(() => {
    if (horizon === 'completed' || horizon === 'all') {
      return filteredRows.length > 0 ? [{ key: horizon, label: null, isOverdue: false, rows: filteredRows }] : [];
    }
    const buckets = new Map();
    filteredRows.forEach((r) => {
      const bucketKey = r.dueKey && r.dueKey < todayKey ? '__overdue__' : (r.dueKey || '__none__');
      if (!buckets.has(bucketKey)) {
        buckets.set(bucketKey, {
          key: bucketKey,
          label: bucketKey === '__overdue__' ? 'Overdue' : getGroupLabel(r.dueKey, todayKey),
          isOverdue: bucketKey === '__overdue__',
          rows: [],
        });
      }
      buckets.get(bucketKey).rows.push(r);
    });
    return Array.from(buckets.values());
  }, [filteredRows, horizon, todayKey]);

  const todayTotalForBar = counts.dueToday + counts.doneToday;
  const todayPct = todayTotalForBar > 0 ? Math.round((counts.doneToday / todayTotalForBar) * 100) : 0;

  const renderMetaChips = (row, compact = false) => (
    <div className={`flex flex-wrap items-center gap-1.5 ${compact ? 'mt-1' : ''}`}>
      {row.timeLabel && (
        <span className="num inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-subtle text-[10.5px] font-semibold text-ink whitespace-nowrap">
          <Clock className="w-2.5 h-2.5 text-ink-muted" />
          {row.timeLabel}
        </span>
      )}
      {row.recurrenceLabel && (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-accent-soft text-accent text-[10.5px] font-semibold whitespace-nowrap">
          <Repeat className="w-2.5 h-2.5" />
          {row.recurrenceLabel}
        </span>
      )}
      {row.reminderLabel && (
        <span className="num inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-warning-soft text-warning text-[10.5px] font-semibold whitespace-nowrap">
          <Bell className="w-2.5 h-2.5" />
          {row.reminderLabel} rem.
        </span>
      )}
      {row.isGcal && (
        <span className="px-1.5 py-0.5 rounded-md bg-subtle text-ink-secondary text-[10px] font-bold uppercase tracking-wide whitespace-nowrap">
          GCal
        </span>
      )}
      {row.crmUrl && (
        <a
          href={row.crmUrl}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-accent-soft text-accent text-[10px] font-bold whitespace-nowrap hover:underline"
        >
          CRM <ExternalLink className="w-2.5 h-2.5" />
        </a>
      )}
      {row.tagLabel && (
        <Badge
          tone={row.kind === 'business' ? 'warning' : 'accent'}
          className="max-w-[130px] truncate text-[10px]"
        >
          {row.tagLabel}
        </Badge>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Compact Top Summary Strip + Horizon Switcher (Shared Clarity across Mobile & Desktop) */}
      <div className="space-y-3">
        {/* Mobile Header + Sync + AI Add */}
        <div className="md:hidden flex items-center justify-between gap-2 px-0.5">
          <div>
            <h2 className="text-[22px] font-extrabold tracking-[-0.025em] text-[#0B0F19] dark:text-white leading-tight">
              My Tasks
            </h2>
            <p className="num text-[11.5px] font-medium text-[#7C859B] mt-0.5">
              {counts.overdue > 0 ? `${counts.overdue} overdue · ` : ''}
              {counts.dueToday} today · {counts.doneToday} done
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSyncCalendar}
              disabled={syncingCal}
              aria-label="Sync Google Calendar & Tasks"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.06] dark:border-white/[0.08] inline-flex items-center justify-center text-[#0B0F19] dark:text-white tap-scale"
            >
              <RefreshCw className={`w-4 h-4 ${syncingCal ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                Haptics.light();
                window.dispatchEvent(new CustomEvent('lifeos-open-quick-add', { detail: { tab: 'ai' } }));
              }}
              className="h-9 px-3 rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[12px] font-bold inline-flex items-center gap-1 tap-scale"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI
            </button>
          </div>
        </div>

        {/* Today Momentum Strip (Mobile + Desktop) */}
        {todayTotalForBar > 0 && horizon === 'today' && (
          <div className="px-4 py-2.5 rounded-2xl bg-white dark:bg-[#141926] md:bg-surface border border-[#0B0F19]/[0.05] md:border-line flex items-center gap-3 shadow-[0_1px_2px_rgba(11,15,25,0.03)]">
            <div className="flex-1 h-[5px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#059669] transition-all duration-500"
                style={{ width: `${todayPct}%` }}
              />
            </div>
            <span className="num text-[11.5px] font-semibold text-ink-secondary shrink-0">
              {counts.doneToday}/{todayTotalForBar} done today ({todayPct}%)
            </span>
          </div>
        )}

        {/* Primary Time-Horizon Switcher: Today (Default) | This Week | This Month | All | Done */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 flex-1">
            {HORIZONS.map((h) => {
              const active = horizon === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => { Haptics.selection(); setHorizon(h.id); }}
                  className={`num h-9 px-3.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-all tap-scale border ${
                    active
                      ? 'bg-[#0B0F19] md:bg-ink text-white md:text-surface border-[#0B0F19] md:border-ink shadow-xs'
                      : 'bg-white dark:bg-[#141926] md:bg-surface text-[#5B6278] dark:text-[#9CA3B8] border-[#0B0F19]/[0.06] md:border-line hover:text-ink'
                  }`}
                >
                  <span>{h.label}</span>
                  <span
                    className={`num text-[10.5px] font-bold px-1.5 py-[1px] rounded-full leading-none ${
                      active
                        ? 'bg-white/20 text-white md:bg-surface/20 md:text-surface'
                        : 'bg-[#F1F3F7] dark:bg-white/[0.08] text-[#5B6278] dark:text-[#9CA3B8]'
                    }`}
                  >
                    {counts[h.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop Sync Button */}
          <button
            type="button"
            onClick={handleSyncCalendar}
            disabled={syncingCal}
            className="hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-surface border border-line text-[12px] font-semibold text-ink-secondary hover:text-ink shrink-0 transition-colors"
            title="Pull latest Google Calendar meetings & Google Tasks"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingCal ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>

        {/* Mobile Search + Filter Sheet Trigger */}
        <div className="md:hidden flex items-center gap-2">
          <div className="flex-1 h-[42px] px-3.5 rounded-[14px] bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.06] dark:border-white/[0.08] flex items-center gap-2 min-w-0">
            <Search className="w-4 h-4 text-[#7C859B] shrink-0" />
            <input
              type="search"
              placeholder={`Search ${horizon === 'today' ? "today's" : horizon} tasks...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[#0B0F19] dark:text-white placeholder:text-[#7C859B] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => { Haptics.light(); setFilterSheetOpen(true); }}
            aria-label="More filters"
            className={`w-[42px] h-[42px] rounded-[14px] border inline-flex items-center justify-center shrink-0 tap-scale ${
              subFilter !== 'all'
                ? 'bg-[#0B0F19] text-white border-[#0B0F19]'
                : 'bg-white dark:bg-[#141926] border-[#0B0F19]/[0.06] dark:border-white/[0.08] text-[#0B0F19] dark:text-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Sub-Filters + Inline Search */}
        <div className="hidden md:flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {SUB_FILTERS.map((sf) => (
              <button
                key={sf.id}
                type="button"
                onClick={() => setSubFilter(sf.id)}
                className={`h-7 px-3 rounded-full text-[11.5px] font-medium border transition-colors ${
                  subFilter === sf.id
                    ? 'bg-accent-soft text-accent border-accent/30 font-semibold'
                    : 'bg-transparent text-ink-muted border-transparent hover:bg-subtle hover:text-ink'
                }`}
              >
                {sf.label}
              </button>
            ))}
          </div>

          <div className="w-56 h-8 px-2.5 rounded-lg bg-surface border border-line flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            <input
              type="search"
              placeholder="Filter tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-[12px] text-ink placeholder:text-ink-muted outline-none"
            />
          </div>
        </div>
      </div>

      {/* Inline Quick-Add Input Bar (Desktop lg+ & Tablet md) */}
      <Card padding="sm" className="hidden md:block">
        <form onSubmit={handleQuickAdd} className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0 px-3 h-10 rounded-[10px] bg-subtle border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
            <Plus className="w-4 h-4 text-ink-muted shrink-0" />
            <input
              ref={quickInputRef}
              type="text"
              placeholder={
                horizon === 'today'
                  ? 'Add a task for today and press Enter...'
                  : 'Add a task and press Enter...'
              }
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

      {/* Mobile Inline Quick-Add Row (Always adds straight into Today!) */}
      <form
        onSubmit={handleQuickAdd}
        className="md:hidden px-3.5 py-2 rounded-[18px] bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] flex items-center gap-2 shadow-[0_1px_2px_rgba(11,15,25,0.03)]"
      >
        <Plus className="w-4 h-4 text-[#7C859B] shrink-0" />
        <input
          type="text"
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          placeholder={horizon === 'today' ? 'Quick add for today...' : 'Quick add task...'}
          className="flex-1 min-w-0 bg-transparent text-[14px] text-[#0B0F19] dark:text-white placeholder:text-[#7C859B] outline-none py-1"
        />
        {draftTitle.trim() && (
          <button
            type="submit"
            disabled={adding}
            className="h-7 px-3 rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[12px] font-bold shrink-0"
          >
            {adding ? '...' : 'Add'}
          </button>
        )}
      </form>

      {/* GROUPED TASK SECTIONS (Mobile + Desktop Unified Craft) */}
      {groupedSections.length > 0 ? (
        <div className="space-y-4">
          {groupedSections.map((section) => (
            <div key={section.key} className="space-y-1.5">
              {section.label && (
                <div className="flex items-center justify-between px-1">
                  <span
                    className={`text-[11.5px] font-bold uppercase tracking-[0.07em] ${
                      section.isOverdue ? 'text-[#EF4444]' : 'text-[#7C859B]'
                    }`}
                  >
                    {section.label}
                  </span>
                  <span className="num text-[11px] font-semibold text-[#7C859B]">
                    {section.rows.length}
                  </span>
                </div>
              )}

              {/* MOBILE UNIFIED SURFACE */}
              <div className="md:hidden rounded-[22px] bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] shadow-[0_1px_2px_rgba(11,15,25,0.03),0_12px_28px_-12px_rgba(11,15,25,0.08)] divide-y divide-[#0B0F19]/[0.05] dark:divide-white/[0.06] overflow-hidden">
                {section.rows.map((row) => {
                  const prioCls = PRIORITY_BADGE_MOBILE[row.priority] || PRIORITY_BADGE_MOBILE.Medium;
                  return (
                    <div
                      key={`m-${row.kind}-${row._id}`}
                      className="px-4 py-3.5 flex items-start gap-3 active:bg-[#F4F5F8]/60 dark:active:bg-white/[0.03] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggle(row)}
                        aria-label={`Toggle ${row.title}`}
                        className={`mt-0.5 w-[22px] h-[22px] rounded-full inline-flex items-center justify-center shrink-0 transition-all tap-scale ${
                          row.done
                            ? 'bg-[#059669] border-2 border-[#059669] text-white'
                            : row.priority === 'High'
                            ? 'border-2 border-[#EF4444]/75 bg-transparent'
                            : 'border-2 border-[#0B0F19]/25 dark:border-white/30 bg-transparent'
                        }`}
                      >
                        {row.done && <Check className="w-3 h-3" strokeWidth={3} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => { Haptics.light(); setEditRow(row); setModalOpen(true); }}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div
                          className={`text-[14.5px] font-semibold leading-snug ${
                            row.done ? 'line-through text-[#7C859B]' : 'text-[#0B0F19] dark:text-white'
                          }`}
                        >
                          {row.title}
                        </div>
                        {renderMetaChips(row, true)}
                      </button>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${prioCls}`}>
                          {row.priority}
                        </span>
                        <button
                          type="button"
                          onClick={() => { Haptics.selection(); setActionRow(row); }}
                          aria-label={`Actions for ${row.title}`}
                          className="w-7 h-7 rounded-full text-[#7C859B] inline-flex items-center justify-center hover:bg-subtle tap-scale"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP / TABLET LINEAR-STYLE ROWS */}
              <Card padding="none" className="hidden md:block overflow-hidden">
                <div className="divide-y divide-line">
                  {section.rows.map((row) => {
                    const isOverdue = row.dueKey && row.dueKey < todayKey && !row.done;
                    return (
                      <div
                        key={`d-${row.kind}-${row._id}`}
                        className="group px-4 sm:px-5 py-3 flex items-center gap-3 hover:bg-subtle/50 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggle(row)}
                          aria-label={`Toggle ${row.title}`}
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all active:scale-90 ${
                            row.done
                              ? 'bg-positive border-positive text-white'
                              : 'border-line bg-surface hover:border-accent'
                          }`}
                        >
                          {row.done && <Check className="w-3 h-3" strokeWidth={3} />}
                        </button>

                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            row.done ? 'bg-ink-muted/30' : (PRIORITY_DOT[row.priority] || PRIORITY_DOT.Medium)
                          }`}
                        />

                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-[13.5px] truncate ${
                              row.done ? 'line-through text-ink-muted' : 'font-semibold text-ink'
                            }`}
                          >
                            {row.title}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {renderMetaChips(row)}

                          {row.dueDate && horizon === 'all' && (
                            <span
                              className={`num inline-flex items-center gap-1 text-[11.5px] whitespace-nowrap ${
                                isOverdue
                                  ? 'px-2 py-0.5 rounded-md bg-negative-soft text-negative font-semibold'
                                  : 'text-ink-muted'
                              }`}
                            >
                              <Calendar className="w-3 h-3" />
                              {new Date(row.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                            </span>
                          )}

                          {/* Hover Quick Reschedule + Edit + Delete */}
                          <div className="flex items-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity">
                            {!row.done && (
                              <button
                                type="button"
                                onClick={() => handleReschedule(row, addDaysKey(todayKey, 1), 'Tomorrow')}
                                title="Move to Tomorrow"
                                aria-label={`Move ${row.title} to Tomorrow`}
                                className="h-7 px-2 rounded-lg text-[11px] font-semibold text-ink-muted hover:text-accent hover:bg-subtle inline-flex items-center gap-1 transition-colors"
                              >
                                <CalendarArrowUp className="w-3 h-3" />
                                <span className="hidden xl:inline">Tmrw</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => { setEditRow(row); setModalOpen(true); }}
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
              </Card>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-[22px] bg-white dark:bg-[#141926] md:bg-surface border border-[#0B0F19]/[0.05] md:border-line p-8 text-center">
          <EmptyState
            icon={CheckSquare}
            title={
              horizon === 'today'
                ? 'All clear for today!'
                : horizon === 'week'
                ? 'No tasks due this week'
                : horizon === 'month'
                ? 'No tasks due this month'
                : 'No tasks in this view'
            }
            description={
              horizon === 'today' && counts.week > 0
                ? `${counts.week} upcoming task${counts.week === 1 ? '' : 's'} scheduled later this week — tap "This Week" to peek.`
                : 'Add a task above or sync Google Calendar.'
            }
            action={
              horizon === 'today' && counts.week > 0 ? (
                <Button variant="secondary" size="sm" onClick={() => setHorizon('week')}>
                  View This Week ({counts.week})
                </Button>
              ) : null
            }
          />
        </div>
      )}

      {/* Mobile Sub-Filter Sheet */}
      <ModalBottomSheet
        isOpen={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter Tasks"
        subtitle="Narrow down the current view"
      >
        <div className="p-4 pb-6 grid grid-cols-2 gap-2.5">
          {SUB_FILTERS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => { Haptics.selection(); setSubFilter(opt.id); setFilterSheetOpen(false); }}
              className={`p-3.5 rounded-2xl border text-[13px] font-semibold text-left tap-scale ${
                subFilter === opt.id
                  ? 'bg-[#0B0F19] text-white border-[#0B0F19]'
                  : 'bg-[#F4F5F8] dark:bg-[#0B0F19] border-[#0B0F19]/[0.06] dark:border-white/[0.08] text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </ModalBottomSheet>

      {/* Mobile 1-Tap Reschedule & Action Sheet */}
      <ModalBottomSheet
        isOpen={Boolean(actionRow)}
        onClose={() => setActionRow(null)}
        title={actionRow?.title || 'Task Actions'}
        subtitle="Quick reschedule or edit"
      >
        {actionRow && (
          <div className="p-4 pb-7 space-y-2.5">
            {!actionRow.done && (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleReschedule(actionRow, todayKey, 'Today')}
                  className="h-11 rounded-2xl bg-[#F4F5F8] dark:bg-white/[0.06] text-[12.5px] font-semibold text-[#0B0F19] dark:text-white tap-scale"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => handleReschedule(actionRow, addDaysKey(todayKey, 1), 'Tomorrow')}
                  className="h-11 rounded-2xl bg-[#F4F5F8] dark:bg-white/[0.06] text-[12.5px] font-semibold text-[#0B0F19] dark:text-white tap-scale"
                >
                  Tomorrow
                </button>
                <button
                  type="button"
                  onClick={() => handleReschedule(actionRow, addDaysKey(todayKey, 7), 'Next Week')}
                  className="h-11 rounded-2xl bg-[#F4F5F8] dark:bg-white/[0.06] text-[12.5px] font-semibold text-[#0B0F19] dark:text-white tap-scale"
                >
                  +7 Days
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => { setEditRow(actionRow); setModalOpen(true); setActionRow(null); }}
              className="w-full h-12 rounded-2xl bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] text-[14px] font-semibold inline-flex items-center justify-center gap-2 tap-scale"
            >
              <Pencil className="w-4 h-4" /> Edit Details
            </button>

            <button
              type="button"
              onClick={() => handleDelete(actionRow)}
              className="w-full h-11 rounded-2xl bg-[#FEF2F2] dark:bg-rose-500/15 text-[#EF4444] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 tap-scale"
            >
              <Trash2 className="w-4 h-4" /> Delete Task
            </button>
          </div>
        )}
      </ModalBottomSheet>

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
