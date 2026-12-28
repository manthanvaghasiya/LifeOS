import React, { useMemo, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Check, Plus, Trash2, Pencil, X, Save, Flame, Calendar,
  ChevronLeft, ChevronRight, RotateCcw, ExternalLink,
  MessageSquarePlus, Loader2
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { addXP } from '../../utils/gamification';
import { Haptics } from '../../utils/haptics';
import {
  ROUTINE_CATEGORIES,
  SHORTCUT_OPTIONS,
  SHORTCUT_LABELS,
  CATEGORY_STYLES,
  shiftDateStr,
  formatDisplayDate,
} from '../routines/routineConstants';

const DailyRoutineTab = ({ dailyItems = [], setItems, selectedDate, setSelectedDate, todayStr, onReload }) => {
  const toast = useToast();
  const [catFilter, setCatFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'done'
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
      {/* Progress & Date Controls */}
      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDateStr(selectedDate, -1))}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="Previous day"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black text-slate-800 dark:text-white">
              <Calendar size={14} className="text-indigo-500" />
              <span>{formatDisplayDate(selectedDate, todayStr)}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDateStr(selectedDate, 1))}
              disabled={selectedDate >= todayStr}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40"
              aria-label="Next day"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              disabled={restoring}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300"
              title="Restore missing default business routines"
            >
              <RotateCcw size={13} className={restoring ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Defaults</span>
            </button>
            <button
              type="button"
              onClick={() => { if (showForm) resetForm(); else setShowForm(true); }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
            >
              {showForm ? <X size={14} /> : <Plus size={14} />}
              <span>{showForm ? 'Close' : 'Add Activity'}</span>
            </button>
          </div>
        </div>

        {/* Completion Bar */}
        <div>
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <span className="text-slate-500">{doneCount} of {dailyItems.length} completed</span>
            <span className={pct === 100 ? 'text-emerald-600' : 'text-indigo-600 dark:text-indigo-400'}>{pct}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${pct === 100 ? 'bg-emerald-500' : 'bg-indigo-600'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {showForm && (
          <form onSubmit={handleSave} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                required
                type="text"
                placeholder="Activity title (e.g. Cold call 5 leads)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="sm:col-span-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
              >
                {ROUTINE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="Optional note / hint..."
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                className="sm:col-span-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white outline-none"
              />
              <select
                value={linkPath}
                onChange={(e) => setLinkPath(e.target.value)}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
              >
                {SHORTCUT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={resetForm} className="px-3 py-1.5 text-xs font-bold text-slate-500">Cancel</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-bold">
                {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                <span>{editId ? 'Update' : 'Save'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {usedCategories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${
                  catFilter === c
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            {['all', 'pending', 'done'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase ${
                  statusFilter === s ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-500'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Checklist */}
      <div className="space-y-2.5">
        {filtered.length > 0 ? filtered.map((item) => {
          const isDone = item.completedDates?.includes(selectedDate);
          const dayNote = item.dailyNotes?.[selectedDate] || '';
          const catStyle = CATEGORY_STYLES[item.category] || CATEGORY_STYLES.General;

          return (
            <div
              key={item._id}
              className={`bg-white dark:bg-slate-900/70 border rounded-2xl p-4 shadow-sm transition ${
                isDone ? 'border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/30 dark:bg-emerald-950/10' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => handleToggle(item)}
                  className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition active:scale-90 ${
                    isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500'
                  }`}
                >
                  {isDone && <Check size={14} strokeWidth={3} />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-bold text-sm ${isDone ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                      {item.title}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${catStyle}`}>
                      {item.category}
                    </span>
                    {item.streak > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-orange-600 dark:text-orange-400">
                        <Flame size={11} /> {item.streak}d
                      </span>
                    )}
                  </div>
                  {item.note && <p className="text-xs text-slate-500 mt-0.5">{item.note}</p>}
                  {dayNote && noteOpenId !== item._id && (
                    <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 mt-1">
                      Note: {dayNote}
                    </p>
                  )}

                  {noteOpenId === item._id && (
                    <div className="flex items-center gap-2 mt-2">
                      <input
                        autoFocus
                        type="text"
                        placeholder="Log today's update (e.g. 5 calls, 2 warm)..."
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSaveNote(item._id)}
                        className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveNote(item._id)}
                        disabled={savingNoteId === item._id}
                        className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold"
                      >
                        {savingNoteId === item._id ? <Loader2 size={12} className="animate-spin" /> : 'Save'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {item.linkPath && (
                    <Link
                      to={item.linkPath}
                      className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold"
                    >
                      <span>{SHORTCUT_LABELS[item.linkPath] || 'Open'}</span>
                      <ExternalLink size={10} />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (noteOpenId === item._id) setNoteOpenId(null);
                      else { setNoteOpenId(item._id); setNoteDraft(dayNote); }
                    }}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg"
                    title="Daily note"
                  >
                    <MessageSquarePlus size={14} />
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
                    className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg"
                    title="Edit"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item._id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          );
        }) : (
          <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs font-semibold text-slate-400">
            No routine items match this filter.
          </div>
        )}
      </div>
    </div>
  );
};

export default DailyRoutineTab;
