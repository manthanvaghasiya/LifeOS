import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase, Check, Plus, Trash2, Pencil, X, Save,
  Flame, Calendar, ChevronLeft, ChevronRight, RotateCcw,
  ExternalLink, MessageSquarePlus, ListTodo, CheckCircle2,
  Clock, Loader2, Sparkles, Flag
} from 'lucide-react';
import API from '../services/api';
import { useToast } from '../context/ToastContext';
import { addXP } from '../utils/gamification';
import { Haptics } from '../utils/haptics';

const ROUTINE_CATEGORIES = [
  'Operations',
  'Finance',
  'Sales & Leads',
  'Freelance',
  'Marketing',
  'Comms',
  'General'
];

const SHORTCUT_OPTIONS = [
  { value: '', label: 'No shortcut' },
  { value: '/', label: 'Dashboard (/)' },
  { value: '/transactions', label: 'Finance / Khata (/transactions)' },
  { value: '/notes', label: 'Notes / Leads (/notes)' },
  { value: '/goals', label: 'Goals (/goals)' },
  { value: '/habits', label: 'Habits (/habits)' }
];

const SHORTCUT_LABELS = {
  '/': 'Dashboard',
  '/transactions': 'Open Khata',
  '/notes': 'Open Notes',
  '/goals': 'Open Goals',
  '/habits': 'Open Habits'
};

const CATEGORY_STYLES = {
  Operations: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60',
  Finance: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
  'Sales & Leads': 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
  Freelance: 'bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60',
  Marketing: 'bg-fuchsia-50 dark:bg-fuchsia-900/30 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-200/70 dark:border-fuchsia-800/60',
  Comms: 'bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 border-teal-200/70 dark:border-teal-800/60',
  General: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
};

const PRIORITY_STYLES = {
  High: 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
  Medium: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
  Low: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
};

const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };

const getLocalDateStr = (dateObj = new Date()) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const shiftDateStr = (dateStr, deltaDays) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateStr(dt);
};

const formatDisplayDate = (dateStr, todayStr) => {
  if (dateStr === todayStr) return 'Today';
  if (dateStr === shiftDateStr(todayStr, -1)) return 'Yesterday';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
};

const Routine = () => {
  const toast = useToast();
  const todayStr = getLocalDateStr();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(false);

  // Filters
  const [dailyCategoryFilter, setDailyCategoryFilter] = useState('All');
  const [dailyStatusFilter, setDailyStatusFilter] = useState('all'); // 'all' | 'pending' | 'done'
  const [taskStatusFilter, setTaskStatusFilter] = useState('pending'); // 'pending' | 'completed' | 'all'

  // Daily routine add / edit state
  const [showDailyForm, setShowDailyForm] = useState(false);
  const [dailyEditId, setDailyEditId] = useState(null);
  const [dailyTitle, setDailyTitle] = useState('');
  const [dailyCategory, setDailyCategory] = useState('Operations');
  const [dailyHint, setDailyHint] = useState('');
  const [dailyLink, setDailyLink] = useState('');
  const [savingDaily, setSavingDaily] = useState(false);
  const dailySubmitRef = useRef(false);

  // Inline daily log note editor state
  const [noteOpenId, setNoteOpenId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNoteId, setSavingNoteId] = useState(null);

  // General task add / edit state
  const [taskEditId, setTaskEditId] = useState(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskNote, setTaskNote] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const taskSubmitRef = useRef(false);

  const fetchRoutines = useCallback(async (dateForStreak = selectedDate) => {
    try {
      const res = await API.get(`/routines?date=${dateForStreak}`);
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load business routines:', err);
      toast.error('Failed to load business routines.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, toast]);

  useEffect(() => {
    fetchRoutines(selectedDate);
  }, [fetchRoutines, selectedDate]);

  // Split items into Daily Routine & General Business Tasks
  const dailyItems = useMemo(
    () => items.filter((item) => item.kind === 'daily').sort((a, b) => (a.order || 0) - (b.order || 0)),
    [items]
  );

  const generalTasks = useMemo(() => {
    return items
      .filter((item) => item.kind === 'general')
      .sort((a, b) => {
        if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
        const pDiff = (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
        if (pDiff !== 0) return pDiff;
        if (a.dueDate && b.dueDate) return new Date(a.dueDate) - new Date(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
  }, [items]);

  // Stats
  const dailyCompletedCount = useMemo(
    () => dailyItems.filter((item) => item.completedDates?.includes(selectedDate)).length,
    [dailyItems, selectedDate]
  );
  const dailyProgressPct = dailyItems.length === 0
    ? 0
    : Math.round((dailyCompletedCount / dailyItems.length) * 100);
  const pendingGeneralCount = useMemo(
    () => generalTasks.filter((t) => !t.isCompleted).length,
    [generalTasks]
  );
  const bestStreak = useMemo(
    () => dailyItems.reduce((max, item) => Math.max(max, item.streak || 0), 0),
    [dailyItems]
  );

  // Filtered lists
  const filteredDailyItems = useMemo(() => {
    return dailyItems.filter((item) => {
      const matchesCat = dailyCategoryFilter === 'All' || item.category === dailyCategoryFilter;
      const isDone = item.completedDates?.includes(selectedDate);
      const matchesStatus =
        dailyStatusFilter === 'all' ||
        (dailyStatusFilter === 'done' && isDone) ||
        (dailyStatusFilter === 'pending' && !isDone);
      return matchesCat && matchesStatus;
    });
  }, [dailyItems, dailyCategoryFilter, dailyStatusFilter, selectedDate]);

  const filteredGeneralTasks = useMemo(() => {
    return generalTasks.filter((t) => {
      if (taskStatusFilter === 'pending') return !t.isCompleted;
      if (taskStatusFilter === 'completed') return t.isCompleted;
      return true;
    });
  }, [generalTasks, taskStatusFilter]);

  const usedCategories = useMemo(() => {
    const set = new Set(['All']);
    dailyItems.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return Array.from(set);
  }, [dailyItems]);

  // --- DAILY ROUTINE ACTIONS ---
  const resetDailyForm = () => {
    setDailyEditId(null);
    setDailyTitle('');
    setDailyCategory('Operations');
    setDailyHint('');
    setDailyLink('');
    setShowDailyForm(false);
  };

  const handleSaveDaily = async (e) => {
    e.preventDefault();
    if (!dailyTitle.trim() || dailySubmitRef.current) return;

    dailySubmitRef.current = true;
    setSavingDaily(true);
    const payload = {
      title: dailyTitle.trim(),
      kind: 'daily',
      category: dailyCategory,
      note: dailyHint.trim(),
      linkPath: dailyLink,
      date: selectedDate
    };

    try {
      if (dailyEditId) {
        const res = await API.put(`/routines/${dailyEditId}`, payload);
        setItems((prev) => prev.map((it) => (it._id === dailyEditId ? res.data : it)));
        toast.success('Routine activity updated.');
      } else {
        const res = await API.post('/routines', payload);
        setItems((prev) => [...prev, res.data]);
        toast.success('Daily activity added.');
      }
      resetDailyForm();
    } catch (err) {
      console.error(err);
      toast.error('Failed to save routine activity.');
    } finally {
      dailySubmitRef.current = false;
      setSavingDaily(false);
    }
  };

  const startEditDaily = (item) => {
    setDailyEditId(item._id);
    setDailyTitle(item.title || '');
    setDailyCategory(item.category || 'Operations');
    setDailyHint(item.note || '');
    setDailyLink(item.linkPath || '');
    setShowDailyForm(true);
  };

  const handleToggleDaily = async (item) => {
    const wasDone = item.completedDates?.includes(selectedDate);
    const optimisticDates = wasDone
      ? item.completedDates.filter((d) => d !== selectedDate)
      : [...(item.completedDates || []), selectedDate];

    setItems((prev) =>
      prev.map((it) => (it._id === item._id ? { ...it, completedDates: optimisticDates } : it))
    );

    if (!wasDone) Haptics.success();
    else Haptics.light();

    try {
      const res = await API.put(`/routines/${item._id}/toggle`, { date: selectedDate });
      setItems((prev) => prev.map((it) => (it._id === item._id ? res.data : it)));
      if (!wasDone) addXP(5);
    } catch (err) {
      console.error(err);
      toast.error('Failed to update routine.');
      fetchRoutines(selectedDate);
    }
  };

  const handleOpenDailyNote = (item) => {
    if (noteOpenId === item._id) {
      setNoteOpenId(null);
      setNoteDraft('');
      return;
    }
    setNoteOpenId(item._id);
    setNoteDraft(item.dailyNotes?.[selectedDate] || '');
  };

  const handleSaveDailyNote = async (itemId) => {
    setSavingNoteId(itemId);
    try {
      const res = await API.put(`/routines/${itemId}/daily-note`, {
        date: selectedDate,
        note: noteDraft
      });
      setItems((prev) => prev.map((it) => (it._id === itemId ? res.data : it)));
      setNoteOpenId(null);
      setNoteDraft('');
      toast.success('Daily note saved.');
    } catch (err) {
      console.error(err);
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
      if (Array.isArray(res.data?.items)) {
        setItems(res.data.items);
      }
      if (res.data?.addedCount > 0) {
        toast.success(`Restored ${res.data.addedCount} default routine ${res.data.addedCount === 1 ? 'item' : 'items'}.`);
      } else {
        toast.success('All default business routines are already in your list.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Could not restore defaults.');
    } finally {
      setRestoring(false);
    }
  };

  // --- GENERAL TASK ACTIONS ---
  const resetTaskForm = () => {
    setTaskEditId(null);
    setTaskTitle('');
    setTaskPriority('Medium');
    setTaskDueDate('');
    setTaskNote('');
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim() || taskSubmitRef.current) return;

    taskSubmitRef.current = true;
    setSavingTask(true);
    const payload = {
      title: taskTitle.trim(),
      kind: 'general',
      category: 'General',
      priority: taskPriority,
      dueDate: taskDueDate || null,
      note: taskNote.trim(),
      date: selectedDate
    };

    try {
      if (taskEditId) {
        const res = await API.put(`/routines/${taskEditId}`, payload);
        setItems((prev) => prev.map((it) => (it._id === taskEditId ? res.data : it)));
        toast.success('Business task updated.');
      } else {
        const res = await API.post('/routines', payload);
        setItems((prev) => [...prev, res.data]);
        toast.success('Business task added.');
      }
      resetTaskForm();
    } catch (err) {
      console.error(err);
      toast.error('Failed to save business task.');
    } finally {
      taskSubmitRef.current = false;
      setSavingTask(false);
    }
  };

  const startEditTask = (task) => {
    setTaskEditId(task._id);
    setTaskTitle(task.title || '');
    setTaskPriority(task.priority || 'Medium');
    setTaskDueDate(task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '');
    setTaskNote(task.note || '');
  };

  const handleToggleTask = async (task) => {
    const wasDone = Boolean(task.isCompleted);
    setItems((prev) =>
      prev.map((it) => (it._id === task._id ? { ...it, isCompleted: !wasDone } : it))
    );

    if (!wasDone) Haptics.success();
    else Haptics.light();

    try {
      const res = await API.put(`/routines/${task._id}/toggle`, { date: selectedDate });
      setItems((prev) => prev.map((it) => (it._id === task._id ? res.data : it)));
      if (!wasDone) addXP(task.priority === 'High' ? 15 : 10);
    } catch (err) {
      console.error(err);
      toast.error('Failed to update task.');
      fetchRoutines(selectedDate);
    }
  };

  const handleDelete = async (id, label = 'item') => {
    if (!window.confirm(`Delete this ${label}?`)) return;
    try {
      await API.delete(`/routines/${id}`);
      setItems((prev) => prev.filter((it) => it._id !== id));
      if (dailyEditId === id) resetDailyForm();
      if (taskEditId === id) resetTaskForm();
      toast.success('Deleted.');
    } catch (err) {
      console.error(err);
      toast.error('Could not delete.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          <p className="text-sm font-medium">Loading business routine...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/50 dark:bg-gray-950/20 p-4 sm:p-6 pb-20 transition-colors duration-300">
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8 animate-fade-in">

        {/* HEADER */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
              Business Routine
              <Briefcase className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            </h1>
            <p className="text-slate-500 dark:text-slate-400 font-medium mt-1 text-sm sm:text-base">
              Daily business checklist, follow-ups, Khata reminders, and general tasks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Date Switcher */}
            <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setSelectedDate(shiftDateStr(selectedDate, -1))}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-400 transition"
                aria-label="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="flex items-center gap-2 px-3 min-w-[120px] justify-center border-x border-slate-100 dark:border-slate-800 mx-1 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200"
                title="Jump to Today"
              >
                <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                {formatDisplayDate(selectedDate, todayStr)}
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(shiftDateStr(selectedDate, 1))}
                disabled={selectedDate >= todayStr}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-400 disabled:opacity-30 disabled:cursor-not-allowed transition"
                aria-label="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleRestoreDefaults}
              disabled={restoring}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-sm disabled:opacity-60"
              title="Restore any missing default business activities"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${restoring ? 'animate-spin' : ''}`} />
              <span>Load Defaults</span>
            </button>
          </div>
        </div>

        {/* SUMMARY CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          {/* Card 1: Daily Routine Progress */}
          <div className="sm:col-span-2 bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-700 text-white p-5 sm:p-6 rounded-[2rem] shadow-xl shadow-indigo-500/20 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-36 h-36 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10" />
            <div className="relative z-10 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest text-indigo-100 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Daily Business Checklist
                </span>
                <span className="text-xs font-black bg-white/20 px-2.5 py-1 rounded-full">
                  {dailyCompletedCount} / {dailyItems.length} Done
                </span>
              </div>
              <div className="flex items-end justify-between gap-4">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-black tracking-tight">{dailyProgressPct}%</span>
                  <span className="text-xs font-semibold text-indigo-100">
                    {dailyProgressPct === 100 && dailyItems.length > 0
                      ? 'All activities completed!'
                      : `${dailyItems.length - dailyCompletedCount} remaining for ${formatDisplayDate(selectedDate, todayStr).toLowerCase()}`}
                  </span>
                </div>
                {bestStreak > 0 && (
                  <div className="hidden sm:flex items-center gap-1.5 bg-white/15 px-3 py-1.5 rounded-xl text-xs font-bold">
                    <Flame className="w-4 h-4 text-amber-300 fill-amber-300" />
                    Best Streak: {bestStreak}d
                  </div>
                )}
              </div>
              <div className="w-full h-2.5 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${dailyProgressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Card 2: Pending General Tasks */}
          <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 rounded-[2rem] shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                <ListTodo className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                General Tasks
              </span>
            </div>
            <div className="mt-4">
              <div className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {pendingGeneralCount}
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                {pendingGeneralCount === 0
                  ? 'All one-off tasks cleared!'
                  : `${pendingGeneralCount === 1 ? 'task' : 'tasks'} waiting to be done`}
              </p>
            </div>
          </div>
        </div>

        {/* MAIN TWO-COLUMN WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* LEFT: DAILY BUSINESS ROUTINE */}
          <section className="lg:col-span-7 bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-[2rem] shadow-sm overflow-hidden">
            {/* Section Header */}
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl text-indigo-600 dark:text-indigo-400">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                      Daily Routine
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Recurring business activities that reset every day
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (showDailyForm && !dailyEditId) {
                      resetDailyForm();
                    } else {
                      setDailyEditId(null);
                      setDailyTitle('');
                      setDailyHint('');
                      setDailyLink('');
                      setShowDailyForm(true);
                    }
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold hover:opacity-90 transition active:scale-95 shrink-0"
                >
                  {showDailyForm && !dailyEditId ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>{showDailyForm && !dailyEditId ? 'Close' : 'Add Activity'}</span>
                </button>
              </div>

              {/* Add / Edit Daily Activity Form */}
              {showDailyForm && (
                <form
                  onSubmit={handleSaveDaily}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {dailyEditId ? 'Edit Routine Activity' : 'New Daily Activity'}
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Check client WhatsApp updates"
                    value={dailyTitle}
                    onChange={(e) => setDailyTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={dailyCategory}
                      onChange={(e) => setDailyCategory(e.target.value)}
                      className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                    >
                      {ROUTINE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                    <select
                      value={dailyLink}
                      onChange={(e) => setDailyLink(e.target.value)}
                      className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                    >
                      {SHORTCUT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    placeholder="Short reminder / details (optional)"
                    value={dailyHint}
                    onChange={(e) => setDailyHint(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={resetDailyForm}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingDaily}
                      className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition disabled:opacity-60"
                    >
                      {savingDaily ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>{dailyEditId ? 'Update' : 'Save'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Filters Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {usedCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setDailyCategoryFilter(cat)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition ${
                        dailyCategoryFilter === cat
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl shrink-0 w-fit">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'pending', label: 'Left' },
                    { id: 'done', label: 'Done' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDailyStatusFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                        dailyStatusFilter === tab.id
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Daily Checklist Rows */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDailyItems.length > 0 ? (
                filteredDailyItems.map((item) => {
                  const isDone = Boolean(item.completedDates?.includes(selectedDate));
                  const todayNote = item.dailyNotes?.[selectedDate] || '';
                  const catStyle = CATEGORY_STYLES[item.category] || CATEGORY_STYLES.General;

                  return (
                    <div
                      key={item._id}
                      className={`p-4 sm:p-5 transition-colors ${
                        isDone
                          ? 'bg-emerald-50/40 dark:bg-emerald-900/10'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {/* Check button */}
                        <button
                          type="button"
                          onClick={() => handleToggleDaily(item)}
                          aria-label={isDone ? `Uncheck ${item.title}` : `Complete ${item.title}`}
                          className={`mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all active:scale-90 ${
                            isDone
                              ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                              : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3px]" />
                        </button>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              onClick={() => handleToggleDaily(item)}
                              className={`text-sm font-bold cursor-pointer transition-colors ${
                                isDone
                                  ? 'text-slate-400 dark:text-slate-500 line-through'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {item.title}
                            </span>

                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${catStyle}`}>
                              {item.category}
                            </span>

                            {(item.streak || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-md bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 border border-orange-200/70 dark:border-orange-800/50">
                                <Flame className="w-3 h-3 fill-current" />
                                {item.streak}d
                              </span>
                            )}
                          </div>

                          {item.note && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              {item.note}
                            </p>
                          )}

                          {todayNote && noteOpenId !== item._id && (
                            <button
                              type="button"
                              onClick={() => handleOpenDailyNote(item)}
                              className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-800/60 px-2.5 py-1 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition text-left"
                            >
                              <span>{todayNote}</span>
                            </button>
                          )}

                          {/* Action links row */}
                          <div className="flex flex-wrap items-center gap-2 mt-2.5">
                            {item.linkPath && (
                              <Link
                                to={item.linkPath}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                              >
                                <ExternalLink className="w-3 h-3" />
                                {SHORTCUT_LABELS[item.linkPath] || 'Open'}
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenDailyNote(item)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                            >
                              <MessageSquarePlus className="w-3 h-3" />
                              {todayNote ? 'Edit daily note' : 'Add daily note'}
                            </button>
                          </div>

                          {/* Inline Daily Log Note Input */}
                          {noteOpenId === item._id && (
                            <div className="mt-2.5 flex gap-2 items-center">
                              <input
                                type="text"
                                autoFocus
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveDailyNote(item._id);
                                  if (e.key === 'Escape') setNoteOpenId(null);
                                }}
                                placeholder={`Quick update for ${formatDisplayDate(selectedDate, todayStr)}...`}
                                className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/30"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveDailyNote(item._id)}
                                disabled={savingNoteId === item._id}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-60"
                              >
                                {savingNoteId === item._id ? '...' : 'Save'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setNoteOpenId(null)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
                                aria-label="Cancel note"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Edit / Delete Buttons */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditDaily(item)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                            aria-label="Edit activity"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item._id, 'routine activity')}
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                            aria-label="Delete activity"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-12 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    No daily routine items match this filter.
                  </p>
                  {dailyItems.length === 0 && (
                    <button
                      type="button"
                      onClick={handleRestoreDefaults}
                      className="mt-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition"
                    >
                      Load Default Business Routine
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* RIGHT: GENERAL BUSINESS TASKS */}
          <section className="lg:col-span-5 bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-[2rem] shadow-sm overflow-hidden">
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-100 dark:bg-amber-900/30 rounded-xl text-amber-600 dark:text-amber-400">
                    <ListTodo className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                      General Tasks
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      One-off business to-dos &amp; follow-ups
                    </p>
                  </div>
                </div>
              </div>

              {/* Add / Edit General Task Form */}
              <form
                onSubmit={handleSaveTask}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Add a general business task..."
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                  <button
                    type="submit"
                    disabled={savingTask}
                    className="p-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-sm transition active:scale-95 disabled:opacity-60"
                    aria-label={taskEditId ? 'Update task' : 'Add task'}
                  >
                    {savingTask ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : taskEditId ? (
                      <Save className="w-5 h-5" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                  >
                    <option value="High">High Priority</option>
                    <option value="Medium">Medium Priority</option>
                    <option value="Low">Low Priority</option>
                  </select>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                    aria-label="Due date"
                  />
                </div>

                <input
                  type="text"
                  placeholder="Optional details (client name, phone, link...)"
                  value={taskNote}
                  onChange={(e) => setTaskNote(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/30"
                />

                {taskEditId && (
                  <button
                    type="button"
                    onClick={resetTaskForm}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  >
                    Cancel editing
                  </button>
                )}
              </form>

              {/* Status filter tabs */}
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl w-fit">
                {[
                  { id: 'pending', label: `Pending (${pendingGeneralCount})` },
                  { id: 'completed', label: `Done (${generalTasks.length - pendingGeneralCount})` },
                  { id: 'all', label: 'All' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTaskStatusFilter(tab.id)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold transition ${
                      taskStatusFilter === tab.id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* General Tasks List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto custom-scrollbar">
              {filteredGeneralTasks.length > 0 ? (
                filteredGeneralTasks.map((task) => {
                  const dueDateStr = task.dueDate ? getLocalDateStr(new Date(task.dueDate)) : '';
                  const isOverdue = !task.isCompleted && dueDateStr && dueDateStr < todayStr;
                  const pStyle = PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.Medium;

                  return (
                    <div
                      key={task._id}
                      className={`p-4 flex items-start gap-3 transition-colors ${
                        task.isCompleted
                          ? 'bg-emerald-50/30 dark:bg-emerald-900/10'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task)}
                        aria-label={task.isCompleted ? `Mark ${task.title} pending` : `Complete ${task.title}`}
                        className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all active:scale-90 ${
                          task.isCompleted
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3px]" />
                      </button>

                      <div className="flex-1 min-w-0">
                        <p
                          onClick={() => handleToggleTask(task)}
                          className={`text-sm font-bold cursor-pointer break-words ${
                            task.isCompleted
                              ? 'text-slate-400 dark:text-slate-500 line-through'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {task.title}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border ${pStyle}`}>
                            <Flag className="w-2.5 h-2.5" />
                            {task.priority}
                          </span>
                          {dueDateStr && (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                isOverdue
                                  ? 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <Clock className="w-2.5 h-2.5" />
                              {isOverdue ? 'Overdue · ' : ''}
                              {formatDisplayDate(dueDateStr, todayStr)}
                            </span>
                          )}
                        </div>

                        {task.note && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 break-words">
                            {task.note}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditTask(task)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                          aria-label="Edit task"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(task._id, 'task')}
                          className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                          aria-label="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-10 text-center space-y-1">
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                    {taskStatusFilter === 'pending'
                      ? 'No pending business tasks'
                      : taskStatusFilter === 'completed'
                        ? 'No completed tasks yet'
                        : 'No general business tasks yet'}
                  </p>
                  <p className="text-xs text-slate-400">
                    Use the form above to capture ad-hoc tasks or follow-ups.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Routine;
