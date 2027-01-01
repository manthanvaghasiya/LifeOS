import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Check, Plus, Trash2, Pencil, X, Flame, Calendar,
  ChevronLeft, ChevronRight, RotateCcw, ExternalLink,
  MessageSquarePlus, Loader2, ClipboardList, ArrowUp, ArrowDown,
  Sunrise, Sun, Sunset, MoreHorizontal
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { addXP } from '../../utils/gamification';
import { formatTime12h } from '../../utils/helpers';
import { Haptics } from '../../utils/haptics';
import {
  Card, Button, Badge, ProgressBar, Input, Select, EmptyState,
} from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isDesktop;
};
import {
  ROUTINE_CATEGORIES,
  SHORTCUT_OPTIONS,
  SHORTCUT_LABELS,
  shiftDateStr,
  formatDisplayDate,
} from '../routines/routineConstants';

const ExecutionRing = ({ pct = 0, done = 0, total = 0 }) => {
  const size = 120;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, pct)) / 100) * circumference;
  const isComplete = total > 0 && pct === 100;

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isComplete ? 'var(--positive)' : 'var(--accent)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={`num text-[24px] font-bold leading-none ${isComplete ? 'text-positive' : 'text-ink'}`}>
          {pct}%
        </span>
        <span className="num text-[11px] font-medium text-ink-muted mt-1">
          {done}/{total} done
        </span>
      </div>
    </div>
  );
};

/**
 * DailyRoutineTab — Sunsama-style 12-column desktop split view:
 * Left (col-span-8): Structured vertical time-block timeline with hover-revealed edit/reorder/delete.
 * Right (col-span-4 sticky): Execution Ring, Morning/Afternoon/Evening breakdown, streak highlights & + Add Block.
 */
const DailyRoutineTab = ({
  dailyItems = [],
  setItems,
  selectedDate,
  setSelectedDate,
  todayStr,
  onReload,
  formOpenProp,
  setFormOpenProp,
}) => {
  const toast = useToast();
  const isDesktop = useIsDesktop();
  const [catFilter, setCatFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [restoring, setRestoring] = useState(false);
  const [menuItem, setMenuItem] = useState(null);

  // Add / edit form
  const [localShowForm, setLocalShowForm] = useState(false);
  const showForm = formOpenProp !== undefined ? formOpenProp : localShowForm;
  const setShowForm = (val) => {
    if (setFormOpenProp) setFormOpenProp(val);
    else setLocalShowForm(val);
  };
  const [editId, setEditId] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Operations');
  const [hint, setHint] = useState('');
  const [linkPath, setLinkPath] = useState('');
  const [saving, setSaving] = useState(false);
  const submitRef = useRef(false);
  const titleRef = useRef(null);

  // Daily note editor
  const [noteOpenId, setNoteOpenId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNoteId, setSavingNoteId] = useState(null);

  // Focus input when opened from parent PageHeader CTA
  useEffect(() => {
    if (showForm) {
      const id = setTimeout(() => titleRef.current?.focus(), 60);
      return () => clearTimeout(id);
    }
  }, [showForm]);

  const usedCategories = useMemo(() => {
    const s = new Set(['All']);
    dailyItems.forEach((i) => i.category && s.add(i.category));
    return Array.from(s);
  }, [dailyItems]);

  const doneCount = useMemo(
    () => dailyItems.filter((i) => i.completedDates?.includes(selectedDate)).length,
    [dailyItems, selectedDate]
  );
  const pct = dailyItems.length > 0 ? Math.round((doneCount / dailyItems.length) * 100) : 0;

  // Use explicit timeSlot when configured; otherwise fall back to positional thirds
  const periodBreakdown = useMemo(() => {
    const n = dailyItems.length;
    if (n === 0) {
      return [
        { id: 'morning', label: 'Morning', icon: Sunrise, done: 0, total: 0 },
        { id: 'afternoon', label: 'Afternoon', icon: Sun, done: 0, total: 0 },
        { id: 'evening', label: 'Evening', icon: Sunset, done: 0, total: 0 },
      ];
    }
    const sliceStats = (arr) => ({
      total: arr.length,
      done: arr.filter((i) => i.completedDates?.includes(selectedDate)).length,
    });
    const hasExplicitSlots = dailyItems.some(
      (i) => i.timeSlot === 'morning' || i.timeSlot === 'afternoon' || i.timeSlot === 'evening'
    );
    if (hasExplicitSlots) {
      return [
        { id: 'morning', label: 'Morning', icon: Sunrise, ...sliceStats(dailyItems.filter((i) => (i.timeSlot || 'morning') === 'morning')) },
        { id: 'afternoon', label: 'Afternoon', icon: Sun, ...sliceStats(dailyItems.filter((i) => i.timeSlot === 'afternoon')) },
        { id: 'evening', label: 'Evening', icon: Sunset, ...sliceStats(dailyItems.filter((i) => i.timeSlot === 'evening')) },
      ];
    }
    const c1 = Math.ceil(n / 3);
    const c2 = Math.ceil((2 * n) / 3);
    return [
      { id: 'morning', label: 'Morning', icon: Sunrise, ...sliceStats(dailyItems.slice(0, c1)) },
      { id: 'afternoon', label: 'Afternoon', icon: Sun, ...sliceStats(dailyItems.slice(c1, c2)) },
      { id: 'evening', label: 'Evening', icon: Sunset, ...sliceStats(dailyItems.slice(c2)) },
    ];
  }, [dailyItems, selectedDate]);

  const topStreaks = useMemo(
    () =>
      [...dailyItems]
        .filter((i) => (i.streak || 0) > 0)
        .sort((a, b) => (b.streak || 0) - (a.streak || 0))
        .slice(0, 3),
    [dailyItems]
  );

  const filtered = useMemo(() => {
    return dailyItems.filter((item) => {
      if (catFilter !== 'All' && item.category !== catFilter) return false;
      const done = item.completedDates?.includes(selectedDate);
      if (statusFilter === 'done' && !done) return false;
      if (statusFilter === 'pending' && done) return false;
      return true;
    });
  }, [dailyItems, catFilter, statusFilter, selectedDate]);

  const activeNowId = useMemo(() => {
    if (selectedDate !== todayStr) return null;
    const next = filtered.find((item) => !item.completedDates?.includes(selectedDate));
    return next?._id || null;
  }, [filtered, selectedDate, todayStr]);

  const resetForm = () => {
    setEditId(null);
    setTitle('');
    setCategory('Operations');
    setHint('');
    setLinkPath('');
    setShowForm(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim() || submitRef.current) return;
    submitRef.current = true;
    setSaving(true);
    const payload = { title: title.trim(), kind: 'daily', category, note: hint.trim(), linkPath, date: selectedDate };
    try {
      if (editId) {
        const res = await API.put(`/routines/${editId}`, payload);
        setItems((prev) => prev.map((i) => (i._id === editId ? res.data : i)));
        toast.success('Routine updated.');
      } else {
        const res = await API.post('/routines', payload);
        setItems((prev) => [...prev, res.data]);
        toast.success('Daily block added.');
      }
      resetForm();
    } catch {
      toast.error('Failed to save activity.');
    } finally {
      submitRef.current = false;
      setSaving(false);
    }
  };

  const handleToggle = async (item) => {
    const wasDone = item.completedDates?.includes(selectedDate);
    const nextDates = wasDone
      ? item.completedDates.filter((d) => d !== selectedDate)
      : [...(item.completedDates || []), selectedDate];

    setItems((prev) => prev.map((i) => (i._id === item._id ? { ...i, completedDates: nextDates } : i)));
    if (!wasDone) Haptics.success();
    else Haptics.light();

    try {
      const res = await API.put(`/routines/${item._id}/toggle`, { date: selectedDate });
      setItems((prev) => prev.map((i) => (i._id === item._id ? res.data : i)));
      if (!wasDone) addXP(5);
    } catch {
      toast.error('Failed to update routine.');
      onReload?.();
    }
  };

  const handleMove = async (item, direction) => {
    const idx = dailyItems.findIndex((i) => i._id === item._id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= dailyItems.length) return;

    const a = dailyItems[idx];
    const b = dailyItems[swapIdx];
    const orderA = typeof a.order === 'number' ? a.order : idx;
    const orderB = typeof b.order === 'number' ? b.order : swapIdx;

    // Optimistically swap in full items array
    setItems((prev) => {
      const updated = prev.map((it) => {
        if (it._id === a._id) return { ...it, order: orderB === orderA ? swapIdx : orderB };
        if (it._id === b._id) return { ...it, order: orderB === orderA ? idx : orderA };
        return it;
      });
      const daily = updated.filter((i) => (i.kind || 'daily') === 'daily').sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
      const others = updated.filter((i) => (i.kind || 'daily') !== 'daily');
      return [...daily, ...others];
    });

    try {
      await Promise.all([
        API.put(`/routines/${a._id}`, { order: orderB === orderA ? swapIdx : orderB, date: selectedDate }),
        API.put(`/routines/${b._id}`, { order: orderB === orderA ? idx : orderA, date: selectedDate }),
      ]);
    } catch {
      toast.error('Could not reorder routine block.');
      onReload?.();
    }
  };

  const handleSaveNote = async (itemId) => {
    setSavingNoteId(itemId);
    try {
      const res = await API.put(`/routines/${itemId}/daily-note`, { date: selectedDate, note: noteDraft });
      setItems((prev) => prev.map((i) => (i._id === itemId ? res.data : i)));
      setNoteOpenId(null);
      setNoteDraft('');
      toast.success('Daily note saved.');
    } catch {
      toast.error('Failed to save note.');
    } finally {
      setSavingNoteId(null);
    }
  };

  const handleRestoreDefaults = async () => {
    if (restoring) return;
    setRestoring(true);
    try {
      const res = await API.post('/routines/seed-defaults', { date: selectedDate });
      if (Array.isArray(res.data?.items)) setItems(res.data.items);
      toast.success(res.data?.addedCount > 0 ? `Restored ${res.data.addedCount} default activities.` : 'All defaults already present.');
    } catch {
      toast.error('Failed to restore defaults.');
    } finally {
      setRestoring(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this daily activity?')) return;
    try {
      await API.delete(`/routines/${id}`);
      setItems((prev) => prev.filter((i) => i._id !== id));
      toast.success('Deleted.');
    } catch {
      toast.error('Failed to delete.');
    }
  };

  const canReorder = catFilter === 'All' && statusFilter === 'all';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT (col-span-8): Structured Vertical Time-Block Timeline */}
      <div className="lg:col-span-8 space-y-4">
        {/* Date, Filters & Add Form */}
        <Card padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-subtle border border-line">
              <button
                type="button"
                onClick={() => setSelectedDate(shiftDateStr(selectedDate, -1))}
                className="w-8 h-8 rounded-[8px] hover:bg-surface text-ink-secondary inline-flex items-center justify-center transition-colors"
                aria-label="Previous day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="inline-flex items-center gap-1.5 px-2.5 text-[12.5px] font-semibold text-ink">
                <Calendar className="w-3.5 h-3.5 text-accent" />
                <span>{formatDisplayDate(selectedDate, todayStr)}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDate(shiftDateStr(selectedDate, 1))}
                disabled={selectedDate >= todayStr}
                className="w-8 h-8 rounded-[8px] hover:bg-surface text-ink-secondary inline-flex items-center justify-center disabled:opacity-35 transition-colors"
                aria-label="Next day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              <Button
                variant="secondary"
                size="sm"
                loading={restoring}
                leftIcon={RotateCcw}
                onClick={handleRestoreDefaults}
                title="Restore default business routines"
              >
                <span className="hidden sm:inline">Defaults</span>
              </Button>
              <Button
                size="sm"
                leftIcon={showForm ? X : Plus}
                onClick={() => (showForm ? resetForm() : setShowForm(true))}
              >
                {showForm ? 'Close' : 'Add Block'}
              </Button>
            </div>

            <div className="hidden lg:flex items-center gap-2">
              <div className="inline-flex items-center p-0.5 rounded-[9px] bg-subtle border border-line">
                {['all', 'pending', 'done'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`h-7 px-3 rounded-[7px] text-[11px] font-semibold capitalize transition-colors ${
                      statusFilter === s
                        ? 'bg-surface text-ink shadow-xs border border-line'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Mobile inline progress bar (desktop shows Execution Ring on right) */}
          <div className="space-y-1.5 lg:hidden">
            <div className="flex items-center justify-between text-[12px]">
              <span className="num font-medium text-ink-secondary">
                {doneCount} of {dailyItems.length} completed
              </span>
              <span className={`num font-semibold ${pct === 100 ? 'text-positive' : 'text-accent'}`}>
                {pct}%
              </span>
            </div>
            <ProgressBar value={pct} tone={pct === 100 ? 'positive' : 'accent'} label="Daily routine progress" />
          </div>

          {showForm && (
            <form onSubmit={handleSave} className="hidden lg:block p-4 rounded-2xl bg-subtle/60 border border-line space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  ref={titleRef}
                  required
                  placeholder="Block title (e.g. Cold call 5 leads)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="sm:col-span-2"
                />
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  options={ROUTINE_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  placeholder="Optional note or checklist hint..."
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  className="sm:col-span-2"
                />
                <Select
                  value={linkPath}
                  onChange={(e) => setLinkPath(e.target.value)}
                  options={SHORTCUT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={resetForm}>Cancel</Button>
                <Button type="submit" size="sm" loading={saving}>
                  {editId ? 'Update Block' : 'Save Block'}
                </Button>
              </div>
            </form>
          )}

          {/* Category Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {usedCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`h-7 px-3 rounded-full text-[11.5px] font-medium border whitespace-nowrap transition-colors ${
                    catFilter === c
                      ? 'bg-ink text-surface border-ink'
                      : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-accent/40'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center p-0.5 rounded-[9px] bg-subtle border border-line lg:hidden">
              {['all', 'pending', 'done'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`h-6 px-2.5 rounded-[7px] text-[10.5px] font-semibold capitalize transition-colors ${
                    statusFilter === s
                      ? 'bg-surface text-ink shadow-xs border border-line'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* MOBILE STRUCTURED-STYLE VERTICAL TIMELINE (< lg) */}
        <div className="lg:hidden">
          {filtered.length > 0 ? (
            <div className="space-y-0">
              {filtered.map((item, index) => {
                const isDone = Boolean(item.completedDates?.includes(selectedDate));
                const isActiveNow = item._id === activeNowId;
                const isLast = index === filtered.length - 1;
                const dayNote = item.dailyNotes?.[selectedDate] || '';
                const slotLabel = item.scheduledTime ? formatTime12h(item.scheduledTime) : String(index + 1).padStart(2, '0');
                const nTotal = filtered.length;
                const c1 = Math.ceil(nTotal / 3);
                const c2 = Math.ceil((2 * nTotal) / 3);
                const hasExplicitSlots = filtered.some(
                  (i) => i.timeSlot === 'morning' || i.timeSlot === 'afternoon' || i.timeSlot === 'evening'
                );
                const getSlotMeta = (slot) =>
                  slot === 'afternoon'
                    ? { label: 'Afternoon', Icon: Sun, cls: 'bg-[#EFF6FF] text-sky-600 dark:bg-sky-500/18 dark:text-sky-300' }
                    : slot === 'evening'
                    ? { label: 'Evening', Icon: Sunset, cls: 'bg-[#F5F3FF] text-violet-600 dark:bg-violet-500/18 dark:text-violet-300' }
                    : { label: 'Morning', Icon: Sunrise, cls: 'bg-[#FFF7ED] text-[#F59E0B] dark:bg-amber-500/18 dark:text-amber-300' };
                const periodHeader = hasExplicitSlots
                  ? (index === 0 || (item.timeSlot || 'morning') !== (filtered[index - 1]?.timeSlot || 'morning')
                      ? getSlotMeta(item.timeSlot || 'morning')
                      : null)
                  : index === 0
                  ? getSlotMeta('morning')
                  : index === c1 && c1 < nTotal
                  ? getSlotMeta('afternoon')
                  : index === c2 && c2 < nTotal && c2 !== c1
                  ? getSlotMeta('evening')
                  : null;

                return (
                  <React.Fragment key={item._id}>
                    {periodHeader && (
                      <div className="md:hidden flex items-center gap-2 pt-2.5 pb-2 px-0.5">
                        <span className={`w-6 h-6 rounded-lg inline-flex items-center justify-center ${periodHeader.cls}`}>
                          <periodHeader.Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#6B7280] dark:text-ink-muted">
                          {periodHeader.label}
                        </span>
                      </div>
                    )}
                    <div className="flex items-stretch gap-2.5">
                    {/* Left Time Pill + Vertical Connecting Line */}
                    <div className="w-[62px] flex flex-col items-center shrink-0 pt-2">
                      <span
                        className={`num px-1.5 py-1 rounded-lg text-[10px] font-bold leading-none whitespace-nowrap ${
                          isActiveNow
                            ? 'bg-accent text-white shadow-xs'
                            : isDone
                            ? 'bg-positive-soft text-positive'
                            : 'bg-subtle text-ink-muted border border-line'
                        }`}
                      >
                        {slotLabel}
                      </span>
                      {!isLast && (
                        <div
                          aria-hidden="true"
                          className={`w-[2px] flex-1 my-1.5 rounded-full ${
                            isDone ? 'bg-positive/40' : isActiveNow ? 'bg-accent/40' : 'bg-line'
                          }`}
                        />
                      )}
                    </div>

                    {/* Right Elevated Routine Block Card */}
                    <div
                      className={`flex-1 min-w-0 mb-2.5 rounded-2xl bg-surface border p-3.5 shadow-xs transition-all ${
                        isActiveNow
                          ? 'border-accent/60 ring-2 ring-accent/20'
                          : isDone
                          ? 'border-positive/25 bg-positive-soft/15'
                          : 'border-line'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {/* Large 44px Tactile Circular Check Button */}
                        <button
                          type="button"
                          onClick={() => handleToggle(item)}
                          aria-label={`Toggle ${item.title}`}
                          className={`w-11 h-11 rounded-full border-2 inline-flex items-center justify-center shrink-0 transition-all active:scale-90 ${
                            isDone
                              ? 'bg-positive border-positive text-white shadow-xs'
                              : isActiveNow
                              ? 'bg-accent-soft/60 border-accent text-accent'
                              : 'bg-subtle/60 border-line text-transparent'
                          }`}
                        >
                          <Check className={`w-5 h-5 ${isDone ? '' : isActiveNow ? 'opacity-45' : ''}`} strokeWidth={2.75} />
                        </button>

                        <div className="flex-1 min-w-0">
                          <div className={`text-[14.5px] font-semibold leading-snug break-words ${isDone ? 'line-through text-ink-muted' : 'text-ink'}`}>
                            {item.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {isActiveNow && <Badge tone="accent">Now</Badge>}
                            <Badge tone="neutral">{item.category || 'General'}</Badge>
                            {item.streak > 0 && (
                              <span className="num inline-flex items-center gap-0.5 text-[11px] font-semibold text-warning">
                                <Flame className="w-3 h-3" /> {item.streak}d
                              </span>
                            )}
                          </div>
                          {item.note && (
                            <p className="text-[12px] text-ink-secondary mt-1 line-clamp-2">{item.note}</p>
                          )}
                          {dayNote && noteOpenId !== item._id && (
                            <p className="text-[11.5px] font-medium text-accent mt-1">Log: {dayNote}</p>
                          )}
                        </div>

                        {/* Clean ••• Overflow Drawer Trigger */}
                        <button
                          type="button"
                          onClick={() => { Haptics.light(); setMenuItem(item); }}
                          aria-label={`More actions for ${item.title}`}
                          className="w-9 h-9 rounded-full text-ink-muted hover:bg-subtle inline-flex items-center justify-center shrink-0 active:scale-90"
                        >
                          <MoreHorizontal className="w-5 h-5" />
                        </button>
                      </div>

                      {noteOpenId === item._id && (
                        <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-line">
                          <Input
                            autoFocus
                            placeholder="Log today's update..."
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveNote(item._id)}
                            className="flex-1"
                          />
                          <Button
                            size="sm"
                            loading={savingNoteId === item._id}
                            onClick={() => handleSaveNote(item._id)}
                            className="min-h-[42px]"
                          >
                            Save
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <Card>
              <EmptyState
                icon={ClipboardList}
                title="No routine blocks here"
                description="Add a daily activity or adjust your category filter."
                action={<Button size="sm" leftIcon={Plus} onClick={() => setShowForm(true)}>Add Block</Button>}
              />
            </Card>
          )}
        </div>

        {/* Mobile Action Drawer for Routine Block */}
        <ModalBottomSheet
          isOpen={Boolean(menuItem)}
          onClose={() => setMenuItem(null)}
          title={menuItem?.title || 'Routine Block'}
          subtitle={menuItem?.category || 'Daily routine'}
        >
          {menuItem && (() => {
            const fullIdx = dailyItems.findIndex((i) => i._id === menuItem._id);
            const dayNote = menuItem.dailyNotes?.[selectedDate] || '';
            return (
              <div className="space-y-2">
                {menuItem.linkPath && (
                  <Link
                    to={menuItem.linkPath}
                    onClick={() => setMenuItem(null)}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-accent-soft text-accent text-[14px] font-semibold flex items-center gap-3 active:scale-[0.985]"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open {SHORTCUT_LABELS[menuItem.linkPath] || 'Shortcut'}</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const target = menuItem;
                    setMenuItem(null);
                    setNoteOpenId(target._id);
                    setNoteDraft(dayNote);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-subtle/80 text-ink text-[14px] font-medium flex items-center gap-3 active:scale-[0.985]"
                >
                  <MessageSquarePlus className="w-4 h-4 text-accent" />
                  <span>{dayNote ? 'Edit Daily Note' : 'Add Daily Note'}</span>
                </button>
                {canReorder && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={fullIdx <= 0}
                      onClick={() => { const t = menuItem; setMenuItem(null); handleMove(t, -1); }}
                      className="min-h-[48px] px-4 rounded-2xl bg-subtle/80 text-ink text-[13.5px] font-medium flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.985]"
                    >
                      <ArrowUp className="w-4 h-4" /> Move Up
                    </button>
                    <button
                      type="button"
                      disabled={fullIdx >= dailyItems.length - 1}
                      onClick={() => { const t = menuItem; setMenuItem(null); handleMove(t, 1); }}
                      className="min-h-[48px] px-4 rounded-2xl bg-subtle/80 text-ink text-[13.5px] font-medium flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.985]"
                    >
                      <ArrowDown className="w-4 h-4" /> Move Down
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const target = menuItem;
                    setMenuItem(null);
                    setEditId(target._id);
                    setTitle(target.title || '');
                    setCategory(target.category || 'Operations');
                    setHint(target.note || '');
                    setLinkPath(target.linkPath || '');
                    setShowForm(true);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-subtle/80 text-ink text-[14px] font-medium flex items-center gap-3 active:scale-[0.985]"
                >
                  <Pencil className="w-4 h-4 text-ink-secondary" />
                  <span>Edit Block</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = menuItem._id;
                    setMenuItem(null);
                    handleDelete(id);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-negative-soft text-negative text-[14px] font-semibold flex items-center gap-3 active:scale-[0.985]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Block</span>
                </button>
              </div>
            );
          })()}
        </ModalBottomSheet>

        {/* Mobile Add/Edit Routine Block Bottom Sheet (< lg only) */}
        {!isDesktop && (
          <ModalBottomSheet
            isOpen={showForm}
            onClose={resetForm}
            title={editId ? 'Edit Routine Block' : 'Add Routine Block'}
            subtitle="Daily recurring activity block"
            footer={
              <div className="w-full flex items-center gap-2">
                <Button variant="secondary" onClick={resetForm} className="flex-1 min-h-[44px]">Cancel</Button>
                <Button type="submit" form="mobile-routine-form" loading={saving} className="flex-1 min-h-[44px]">
                  {editId ? 'Update Block' : 'Save Block'}
                </Button>
              </div>
            }
          >
            <form id="mobile-routine-form" onSubmit={handleSave} className="space-y-3.5">
              <Input
                label="Block Title"
                required
                placeholder="e.g. Cold call 5 leads"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Select
                label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                options={ROUTINE_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
              <Input
                label="Note / Checklist Hint"
                placeholder="Optional note or hint..."
                value={hint}
                onChange={(e) => setHint(e.target.value)}
              />
              <Select
                label="App Shortcut (Optional)"
                value={linkPath}
                onChange={(e) => setLinkPath(e.target.value)}
                options={SHORTCUT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              />
            </form>
          </ModalBottomSheet>
        )}

        {/* DESKTOP Vertical Timeline List (lg+) — UNTOUCHED */}
        <Card padding="none" className="hidden lg:block overflow-hidden">
          {filtered.length > 0 ? (
            <div className="relative py-2">
              {filtered.map((item, index) => {
                const isDone = Boolean(item.completedDates?.includes(selectedDate));
                const isActiveNow = item._id === activeNowId;
                const isLast = index === filtered.length - 1;
                const dayNote = item.dailyNotes?.[selectedDate] || '';
                const slotLabel = item.scheduledTime ? formatTime12h(item.scheduledTime) : String(index + 1).padStart(2, '0');
                const fullIdx = dailyItems.findIndex((i) => i._id === item._id);

                return (
                  <div
                    key={item._id}
                    className={`group relative flex items-start gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 transition-colors ${
                      isActiveNow
                        ? 'bg-accent-soft/75 border-l-2 border-accent'
                        : 'hover:bg-accent/[0.04] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    {/* Left Tabular Slot / Time Column */}
                    <div className="w-[68px] pt-1 text-right shrink-0">
                      <span
                        className={`num text-[11.5px] font-semibold whitespace-nowrap ${
                          isActiveNow ? 'text-accent' : isDone ? 'text-ink-muted/70' : 'text-ink-muted'
                        }`}
                      >
                        {slotLabel}
                      </span>
                    </div>

                    {/* Vertical Rail + Crisp Status Node */}
                    <div className="relative flex flex-col items-center shrink-0 self-stretch">
                      <button
                        type="button"
                        onClick={() => handleToggle(item)}
                        aria-label={`Toggle ${item.title}`}
                        className={`relative z-10 w-6 h-6 mt-0.5 rounded-full border-2 flex items-center justify-center transition-all active:scale-90 ${
                          isDone
                            ? 'bg-positive border-positive text-white'
                            : isActiveNow
                            ? 'bg-surface border-accent ring-4 ring-accent-soft'
                            : 'bg-surface border-line hover:border-accent'
                        }`}
                      >
                        {isDone ? (
                          <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                        ) : isActiveNow ? (
                          <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                        ) : null}
                      </button>
                      {!isLast && (
                        <div
                          aria-hidden="true"
                          className={`w-[1.5px] flex-1 mt-1 -mb-4 ${
                            isDone ? 'bg-positive/40' : 'bg-line'
                          }`}
                        />
                      )}
                    </div>

                    {/* Body */}
                    <div className="flex-1 min-w-0 pb-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[14px] transition-all ${
                            isDone ? 'line-through text-ink-muted' : 'font-medium text-ink'
                          }`}
                        >
                          {item.title}
                        </span>
                        {isActiveNow && <Badge tone="accent">Active Now</Badge>}
                        <Badge tone="neutral">{item.category || 'General'}</Badge>
                        {item.streak > 0 && (
                          <span className="num inline-flex items-center gap-0.5 text-[11px] font-medium text-warning">
                            <Flame className="w-3 h-3" /> {item.streak}d
                          </span>
                        )}
                      </div>

                      {item.note && (
                        <p className="text-[12px] text-ink-secondary mt-0.5 leading-snug">{item.note}</p>
                      )}

                      {dayNote && noteOpenId !== item._id && (
                        <p className="text-[11.5px] font-medium text-accent mt-1">
                          Log: {dayNote}
                        </p>
                      )}

                      {noteOpenId === item._id && (
                        <div className="flex items-center gap-2 mt-2.5">
                          <Input
                            autoFocus
                            placeholder="Log today's update..."
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveNote(item._id)}
                            className="flex-1"
                          />
                          <Button
                            size="sm"
                            loading={savingNoteId === item._id}
                            onClick={() => handleSaveNote(item._id)}
                          >
                            {savingNoteId === item._id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Save'}
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Row Actions (hover-revealed on lg+) */}
                    <div className="flex items-center gap-0.5 shrink-0 pt-0.5">
                      {item.linkPath && (
                        <Link
                          to={item.linkPath}
                          className="hidden sm:inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-accent-soft text-accent text-[11px] font-medium hover:opacity-90 transition-opacity mr-0.5"
                        >
                          <span>{SHORTCUT_LABELS[item.linkPath] || 'Open'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      )}
                      <div className="flex items-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity">
                        {canReorder && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleMove(item, -1)}
                              disabled={fullIdx <= 0}
                              className="hidden lg:inline-flex w-7 h-7 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle items-center justify-center disabled:opacity-25 transition-colors"
                              title="Move up"
                              aria-label="Move block up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMove(item, 1)}
                              disabled={fullIdx >= dailyItems.length - 1}
                              className="hidden lg:inline-flex w-7 h-7 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle items-center justify-center disabled:opacity-25 transition-colors"
                              title="Move down"
                              aria-label="Move block down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (noteOpenId === item._id) setNoteOpenId(null);
                            else { setNoteOpenId(item._id); setNoteDraft(dayNote); }
                          }}
                          className="w-7 h-7 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle inline-flex items-center justify-center transition-colors"
                          title="Daily note"
                          aria-label="Add daily note"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditId(item._id);
                            setTitle(item.title || '');
                            setCategory(item.category || 'Operations');
                            setHint(item.note || '');
                            setLinkPath(item.linkPath || '');
                            setShowForm(true);
                          }}
                          className="w-7 h-7 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle inline-flex items-center justify-center transition-colors"
                          title="Edit"
                          aria-label="Edit activity"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item._id)}
                          className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center transition-colors"
                          title="Delete"
                          aria-label="Delete activity"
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
              icon={ClipboardList}
              title="No routine blocks here"
              description="Add a daily activity or adjust your category filter."
              action={<Button size="sm" leftIcon={Plus} onClick={() => setShowForm(true)}>Add Block</Button>}
            />
          )}
        </Card>
      </div>

      {/* RIGHT (col-span-4 sticky panel): Execution Ring + Period Breakdown + Streaks + Quick Actions */}
      <div className="hidden lg:flex lg:col-span-4 flex-col gap-4 sticky top-[76px]">
        <Card padding="lg" className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[14.5px] font-semibold text-ink">Execution Ring</h3>
              <p className="text-[11.5px] text-ink-muted mt-0.5">
                {formatDisplayDate(selectedDate, todayStr)}
              </p>
            </div>
            <Badge tone={pct === 100 && dailyItems.length > 0 ? 'success' : 'accent'}>
              {pct === 100 && dailyItems.length > 0 ? 'All Clear' : `${dailyItems.length - doneCount} left`}
            </Badge>
          </div>

          <div className="flex justify-center py-1">
            <ExecutionRing pct={pct} done={doneCount} total={dailyItems.length} />
          </div>

          {/* Morning / Afternoon / Evening Breakdown */}
          <div className="space-y-3 pt-2 border-t border-line">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Time-Block Pace
            </div>
            {periodBreakdown.map((p) => {
              const Icon = p.icon;
              const pPct = p.total > 0 ? Math.round((p.done / p.total) * 100) : 0;
              return (
                <div key={p.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
                      <Icon className="w-3.5 h-3.5 text-ink-muted" />
                      {p.label}
                    </span>
                    <span className="num font-semibold text-ink">
                      {p.done}/{p.total}
                    </span>
                  </div>
                  <ProgressBar
                    value={pPct}
                    tone={p.total > 0 && p.done === p.total ? 'positive' : 'accent'}
                    label={`${p.label} routine progress`}
                  />
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-line flex flex-col gap-2">
            <Button
              leftIcon={showForm ? X : Plus}
              onClick={() => {
                if (showForm) resetForm();
                else {
                  setShowForm(true);
                  setTimeout(() => titleRef.current?.focus(), 60);
                }
              }}
              className="w-full"
            >
              {showForm ? 'Close Composer' : 'Add Block'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={restoring}
              leftIcon={RotateCcw}
              onClick={handleRestoreDefaults}
              className="w-full"
            >
              Restore Defaults
            </Button>
          </div>
        </Card>

        {/* Streak Highlights */}
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-semibold text-ink inline-flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-warning" /> Active Streaks
            </h4>
            <span className="num text-[11px] text-ink-muted">Top 3</span>
          </div>

          {topStreaks.length > 0 ? (
            <div className="space-y-2">
              {topStreaks.map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-subtle/70 border border-line"
                >
                  <span className="text-[12.5px] font-medium text-ink truncate">{item.title}</span>
                  <Badge tone="warning" className="num shrink-0">
                    {item.streak}d
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-ink-muted">
              Complete routine blocks consistently to build streaks.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
};

export default DailyRoutineTab;
