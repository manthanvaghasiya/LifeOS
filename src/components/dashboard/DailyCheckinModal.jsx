import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Sun, Moon, Check, CheckCircle2, Sparkles, Loader2,
  Repeat, CheckSquare, CalendarCheck, StickyNote, Mic, MicOff, X, ArrowRight,
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { formatCurrency } from '../../utils/helpers';
import { isHabitCompletedOnDate } from '../../utils/habitUtils';
import { Haptics } from '../../utils/haptics';
import ModalBottomSheet from '../ui/ModalBottomSheet';

const getLocalMonthStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const getTomorrowStr = (todayStr) => {
  const base = todayStr ? new Date(`${todayStr}T00:00:00`) : new Date();
  base.setDate(base.getDate() + 1);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
};

const DailyCheckinModal = ({ isOpen, onClose, initialMode, data }) => {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 767px)');
  const defaultMode = initialMode || (new Date().getHours() >= 17 ? 'night' : 'morning');
  const [mode, setMode] = useState(defaultMode);
  const [skippedHabits, setSkippedHabits] = useState(() => new Set());
  const [busyBatch, setBusyBatch] = useState(false);
  const [busySip, setBusySip] = useState(false);
  const [dumpText, setDumpText] = useState('');
  const [dumpTarget, setDumpTarget] = useState('task');
  const [savingDump, setSavingDump] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);

  useEffect(() => {
    if (isOpen && initialMode) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    return () => {
      try { recRef.current?.stop?.(); } catch { /* ignore */ }
    };
  }, []);

  const {
    todayStr,
    habits = [],
    pendingTasks = [],
    dailyRoutines = [],
    sips = [],
    handleToggleHabit,
    handleToggleTask,
    handleToggleRoutine,
    handleConfirmCheckpoint,
    fetchAllData,
  } = data || {};

  const currentMonthStr = getLocalMonthStr();
  const todayDay = new Date().getDate();

  const uncheckedHabits = useMemo(
    () => habits.filter((h) => !isHabitCompletedOnDate(h, todayStr) && !skippedHabits.has(h._id)),
    [habits, todayStr, skippedHabits]
  );

  const pendingRoutines = useMemo(
    () => dailyRoutines.filter((r) => !(r.completedDates || []).includes(todayStr)),
    [dailyRoutines, todayStr]
  );

  const dueSips = useMemo(
    () =>
      sips.filter(
        (s) =>
          s.isActive !== false &&
          s.lastLoggedMonth !== currentMonthStr &&
          (Number(s.dayOfMonth) || 1) <= todayDay
      ),
    [sips, currentMonthStr, todayDay]
  );

  const pendingMorningTasks = useMemo(() => pendingTasks.slice(0, 8), [pendingTasks]);

  const handleMarkAllRoutines = async () => {
    if (pendingRoutines.length === 0 || busyBatch) return;
    setBusyBatch(true);
    try {
      for (const item of pendingRoutines) {
        await handleToggleRoutine?.(item, todayStr);
      }
      Haptics.success();
      toast.success(`Marked ${pendingRoutines.length} routine blocks done!`);
    } finally {
      setBusyBatch(false);
    }
  };

  const handleConfirmAllDueSips = async () => {
    if (dueSips.length === 0 || busySip) return;
    setBusySip(true);
    try {
      for (const sip of dueSips) {
        await handleConfirmCheckpoint?.({ kind: 'sip', title: sip.title, item: sip });
      }
      Haptics.success();
    } finally {
      setBusySip(false);
    }
  };

  const toggleVoice = () => {
    const SpeechRec = typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
    if (!SpeechRec) {
      toast.warning('Voice input is not supported on this browser.');
      return;
    }
    if (listening) {
      recRef.current?.stop?.();
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          setDumpText((prev) => (prev ? `${prev} ${transcript.trim()}` : transcript.trim()));
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recRef.current = rec;
      Haptics.medium();
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleSaveDump = async (e) => {
    e.preventDefault();
    const clean = dumpText.trim();
    if (!clean || savingDump) return;
    setSavingDump(true);
    try {
      if (dumpTarget === 'task') {
        await API.post('/tasks', {
          title: clean,
          priority: 'Medium',
          dueDate: getTomorrowStr(todayStr),
        });
        toast.success('Added task for tomorrow.');
      } else {
        await API.post('/notes', {
          title: `Night note · ${todayStr}`,
          content: clean,
          tags: ['daily'],
        });
        toast.success('Saved note.');
      }
      Haptics.success();
      setDumpText('');
      window.dispatchEvent(new CustomEvent('lifeos-data-updated'));
      fetchAllData?.();
    } catch {
      toast.error('Failed to save.');
    } finally {
      setSavingDump(false);
    }
  };

  const content = (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F1F3F7] dark:bg-white/[0.06]">
        <button
          type="button"
          onClick={() => { Haptics.selection(); setMode('morning'); }}
          className={`h-10 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
            mode === 'morning'
              ? 'bg-[#1A2138] dark:bg-[#5B67F1] text-white shadow-sm'
              : 'text-[#64748B] dark:text-slate-300'
          }`}
        >
          <Sun className="w-4 h-4" /> Morning Briefing
        </button>
        <button
          type="button"
          onClick={() => { Haptics.selection(); setMode('night'); }}
          className={`h-10 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
            mode === 'night'
              ? 'bg-[#1A2138] dark:bg-[#5B67F1] text-white shadow-sm'
              : 'text-[#64748B] dark:text-slate-300'
          }`}
        >
          <Moon className="w-4 h-4" /> Night Check-In
        </button>
      </div>

      {/* MORNING BRIEFING */}
      {mode === 'morning' && (
        <div className="space-y-4">
          {dueSips.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#EEF2FF] dark:bg-[#5B67F1]/15 border border-[#5B67F1]/25 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#5B67F1]">
                  {dueSips.length} SIP {dueSips.length === 1 ? 'Due' : 'Due Today / Overdue'}
                </div>
                <div className="text-[13px] font-semibold text-[#1A2138] dark:text-white truncate mt-0.5">
                  {dueSips.map((s) => `${s.title} (${formatCurrency(s.amount)})`).join(' · ')}
                </div>
              </div>
              <button
                type="button"
                disabled={busySip}
                onClick={handleConfirmAllDueSips}
                className="h-9 px-3.5 rounded-full bg-[#5B67F1] text-white text-[12px] font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform disabled:opacity-60"
              >
                {busySip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Log All</span>
              </button>
            </div>
          )}

          {/* Routine Batch Section */}
          <div className="rounded-2xl border border-line bg-surface overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-ink">
                <Repeat className="w-4 h-4 text-accent" />
                <span>Routine ({dailyRoutines.length - pendingRoutines.length}/{dailyRoutines.length})</span>
              </div>
              {pendingRoutines.length > 0 && (
                <button
                  type="button"
                  disabled={busyBatch}
                  onClick={handleMarkAllRoutines}
                  className="h-7 px-3 rounded-full bg-accent-soft text-accent text-[11.5px] font-bold inline-flex items-center gap-1 active:scale-95 disabled:opacity-60"
                >
                  {busyBatch ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" strokeWidth={2.8} />}
                  <span>Mark All Done</span>
                </button>
              )}
            </div>
            {pendingRoutines.length === 0 ? (
              <div className="px-4 py-4 text-[12.5px] font-medium text-positive flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> All routine blocks completed!
              </div>
            ) : (
              <div className="divide-y divide-line">
                {pendingRoutines.slice(0, 6).map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => { Haptics.light(); handleToggleRoutine?.(item, todayStr); }}
                    className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-subtle/50 active:bg-subtle transition-colors"
                  >
                    <span className="w-5 h-5 rounded-full border-[1.75px] border-line shrink-0" />
                    <span className="flex-1 min-w-0 text-[13.5px] font-medium text-ink truncate">
                      {item.title}
                    </span>
                    {item.time && (
                      <span className="num text-[11px] font-semibold text-ink-muted shrink-0">
                        {item.time}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Pending Tasks */}
          <div className="rounded-2xl border border-line bg-surface overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-ink">
                <CheckSquare className="w-4 h-4 text-accent" />
                <span>Today&apos;s Tasks ({pendingTasks.length} open)</span>
              </div>
            </div>
            {pendingMorningTasks.length === 0 ? (
              <div className="px-4 py-4 text-[12.5px] font-medium text-positive flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Zero pending tasks!
              </div>
            ) : (
              <div className="divide-y divide-line">
                {pendingMorningTasks.map((task) => (
                  <button
                    key={task._id}
                    type="button"
                    onClick={() => { Haptics.success(); handleToggleTask?.(task._id); }}
                    className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-subtle/50 active:bg-subtle transition-colors"
                  >
                    <span className={`w-5 h-5 rounded-full border-[1.75px] shrink-0 ${
                      task.priority === 'High' ? 'border-negative' : 'border-line'
                    }`} />
                    <span className="flex-1 min-w-0 text-[13.5px] font-medium text-ink truncate">
                      {task.title}
                    </span>
                    {task.priority === 'High' && (
                      <span className="px-2 py-0.5 rounded-full bg-negative-soft text-negative text-[10px] font-bold shrink-0">
                        High
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* NIGHT SHUTDOWN */}
      {mode === 'night' && (
        <div className="space-y-4">
          {/* Unchecked Habits Giant Thumb Cards */}
          <div className="rounded-2xl border border-line bg-surface overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-ink">
                <CalendarCheck className="w-4 h-4 text-accent" />
                <span>Unchecked Habits ({uncheckedHabits.length} left)</span>
              </div>
              {skippedHabits.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSkippedHabits(new Set())}
                  className="text-[11px] font-semibold text-accent"
                >
                  Show skipped
                </button>
              )}
            </div>

            {uncheckedHabits.length === 0 ? (
              <div className="px-4 py-5 text-center space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[14px] font-bold text-positive">
                  <Sparkles className="w-4 h-4" /> All habits reviewed!
                </div>
                <p className="text-[12px] text-ink-muted">Great consistency today.</p>
              </div>
            ) : (
              <div className="divide-y divide-line">
                {uncheckedHabits.map((h) => (
                  <div key={h._id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-ink truncate">
                        {h.title || h.name}
                      </div>
                      {Number(h.streak) > 0 && (
                        <div className="num text-[11px] text-ink-muted">{h.streak}d streak active</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          Haptics.selection();
                          setSkippedHabits((prev) => new Set([...prev, h._id]));
                        }}
                        className="h-9 px-3 rounded-full bg-subtle text-ink-secondary text-[12px] font-semibold active:scale-95"
                      >
                        Skip
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          Haptics.success();
                          handleToggleHabit?.(h._id);
                        }}
                        className="h-9 px-3.5 rounded-full bg-positive text-white text-[12px] font-bold inline-flex items-center gap-1 active:scale-95"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.8} /> Done
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 1-Line Brain Dump for Tomorrow */}
          <form onSubmit={handleSaveDump} className="rounded-2xl border border-line bg-surface p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-ink">
                <StickyNote className="w-4 h-4 text-accent" /> Tomorrow Brain Dump
              </span>
              <div className="inline-flex p-0.5 rounded-lg bg-subtle text-[10.5px] font-semibold">
                <button
                  type="button"
                  onClick={() => setDumpTarget('task')}
                  className={`px-2 py-0.5 rounded-md ${dumpTarget === 'task' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'}`}
                >
                  Task
                </button>
                <button
                  type="button"
                  onClick={() => setDumpTarget('note')}
                  className={`px-2 py-0.5 rounded-md ${dumpTarget === 'note' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'}`}
                >
                  Note
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={dumpText}
                onChange={(e) => setDumpText(e.target.value)}
                placeholder={dumpTarget === 'task' ? 'Add top task for tomorrow...' : 'Quick reflection or idea...'}
                className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-subtle/70 border border-line text-[13px] text-ink outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={toggleVoice}
                aria-label="Voice input"
                className={`w-10 h-10 rounded-xl border inline-flex items-center justify-center shrink-0 ${
                  listening ? 'bg-negative text-white border-negative animate-pulse' : 'bg-subtle text-ink-secondary border-line'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="submit"
                disabled={!dumpText.trim() || savingDump}
                className="h-10 px-3.5 rounded-xl bg-[#1A2138] dark:bg-[#5B67F1] disabled:opacity-45 text-white text-[12px] font-bold inline-flex items-center gap-1 shrink-0"
              >
                {savingDump ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );

  if (!isOpen) return null;

  if (isPhone) {
    return (
      <ModalBottomSheet
        isOpen={isOpen}
        onClose={onClose}
        title={mode === 'morning' ? 'Morning Briefing' : 'Night Check-In'}
        subtitle="Finish your daily review in 20 seconds"
      >
        <div className="p-4 pb-8">{content}</div>
      </ModalBottomSheet>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0F19]/55 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-[28px] bg-surface border border-line shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 px-6 py-4 bg-gradient-to-r from-[#1A2138] to-[#252E4A] text-white flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold leading-tight">
              {mode === 'morning' ? 'Morning Briefing' : 'Night Check-In'}
            </h2>
            <p className="text-[12px] text-slate-300 mt-0.5">
              Batch-complete your daily LifeOS routine in ~20 seconds
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{content}</div>
      </div>
    </div>
  );
};

export default DailyCheckinModal;
