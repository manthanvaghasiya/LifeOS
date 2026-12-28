import React, { useMemo, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Check, Plus, Trash2, Pencil, X, Flame, Calendar,
  ChevronLeft, ChevronRight, RotateCcw, ExternalLink,
  MessageSquarePlus, Loader2, ClipboardList
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { addXP } from '../../utils/gamification';
import { Haptics } from '../../utils/haptics';
import {
  Card, Button, Badge, ProgressBar, Input, Select, EmptyState,
} from '../ui/ds';
import {
  ROUTINE_CATEGORIES,
  SHORTCUT_OPTIONS,
  SHORTCUT_LABELS,
  shiftDateStr,
  formatDisplayDate,
} from '../routines/routineConstants';

/**
 * DailyRoutineTab — Vertical timeline aesthetic:
 * Left index/time column in tabular-nums, crisp status node, active-now highlight, 1-tap complete.
 */
const DailyRoutineTab = ({ dailyItems = [], setItems, selectedDate, setSelectedDate, todayStr, onReload }) => {
  const toast = useToast();
  const [catFilter, setCatFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [restoring, setRestoring] = useState(false);

  // Add / edit form
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Operations');
  const [hint, setHint] = useState('');
  const [linkPath, setLinkPath] = useState('');
  const [saving, setSaving] = useState(false);
  const submitRef = useRef(false);

  // Daily note editor
  const [noteOpenId, setNoteOpenId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNoteId, setSavingNoteId] = useState(null);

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

  const filtered = useMemo(() => {
    return dailyItems.filter((item) => {
      if (catFilter !== 'All' && item.category !== catFilter) return false;
      const done = item.completedDates?.includes(selectedDate);
      if (statusFilter === 'done' && !done) return false;
      if (statusFilter === 'pending' && done) return false;
      return true;
    });
  }, [dailyItems, catFilter, statusFilter, selectedDate]);

  // First pending item on today gets subtle "active now" highlight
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
        toast.success('Daily activity added.');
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

  return (
    <div className="space-y-4">
      {/* Date, Progress & Controls Card */}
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

          <div className="flex items-center gap-2">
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
              {showForm ? 'Close' : 'Add Activity'}
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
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
          <form onSubmit={handleSave} className="p-4 rounded-xl bg-subtle/70 border border-line space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                required
                placeholder="Activity title (e.g. Cold call 5 leads)"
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
                {editId ? 'Update' : 'Save Activity'}
              </Button>
            </div>
          </form>
        )}

        {/* Filter Chips */}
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
                    : 'bg-surface text-ink-secondary border-line hover:text-ink'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-0.5 rounded-[9px] bg-subtle border border-line">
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

      {/* Vertical Timeline List */}
      <Card padding="none" className="overflow-hidden">
        {filtered.length > 0 ? (
          <div className="relative py-2">
            {filtered.map((item, index) => {
              const isDone = Boolean(item.completedDates?.includes(selectedDate));
              const isActiveNow = item._id === activeNowId;
              const isLast = index === filtered.length - 1;
              const dayNote = item.dailyNotes?.[selectedDate] || '';
              const slotLabel = item.scheduledTime || String(index + 1).padStart(2, '0');

              return (
                <div
                  key={item._id}
                  className={`relative flex items-start gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 transition-colors ${
                    isActiveNow ? 'bg-accent-soft/45' : 'hover:bg-subtle/40'
                  }`}
                >
                  {/* Left Tabular Slot / Time Column */}
                  <div className="w-10 sm:w-12 pt-1 text-right shrink-0">
                    <span
                      className={`num text-[11.5px] font-semibold ${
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
                        <span className="w-2 h-2 rounded-full bg-accent" />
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
                      {isActiveNow && <Badge tone="accent">Next</Badge>}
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

                  {/* Row Actions */}
                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    {item.linkPath && (
                      <Link
                        to={item.linkPath}
                        className="hidden sm:inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-accent-soft text-accent text-[11px] font-medium hover:opacity-90 transition-opacity"
                      >
                        <span>{SHORTCUT_LABELS[item.linkPath] || 'Open'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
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
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={ClipboardList}
            title="No routine blocks here"
            description="Add a daily activity or adjust your category filter."
            action={<Button size="sm" leftIcon={Plus} onClick={() => setShowForm(true)}>Add Activity</Button>}
          />
        )}
      </Card>
    </div>
  );
};

export default DailyRoutineTab;
