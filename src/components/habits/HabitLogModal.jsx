import React, { useState, useEffect, useRef } from 'react';
import {
  X, Check, Plus, Minus, Trash2, Loader2,
  TrendingUp, TrendingDown, FileText, CheckCircle2, Sparkles
} from 'lucide-react';
import { Haptics } from '../../utils/haptics';
import {
  getHabitTrackingType,
  getHabitLog,
  getHabitStep,
  roundHabitNumber,
  formatHabitValue,
  getPreviousLog,
  getRecentTextSuggestions,
  getHabitBadgeLabel,
  getTodayStr
} from '../../utils/habitUtils';

const HabitLogModal = ({ isOpen, habit, date, onClose, onSave }) => {
  const [valueInput, setValueInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [completedInput, setCompletedInput] = useState(true);
  const [saving, setSaving] = useState(false);
  const isSubmittingRef = useRef(false);

  const trackingType = getHabitTrackingType(habit);
  const existingLog = habit && date ? getHabitLog(habit, date) : null;
  const previousLog = habit && date ? getPreviousLog(habit, date) : null;
  const recentSuggestions = habit ? getRecentTextSuggestions(habit, date, 4) : [];
  const step = getHabitStep(habit);
  const badgeLabel = getHabitBadgeLabel(habit);
  const todayStr = getTodayStr();

  useEffect(() => {
    if (!isOpen || !habit || !date) return;
    const log = getHabitLog(habit, date);
    const hasVal = log && log.value !== null && log.value !== undefined;
    setValueInput(hasVal ? String(log.value) : '');
    setTextInput(log?.text || '');
    setCompletedInput(
      habit.completedDates?.includes(date) ?? log?.completed ?? true
    );
  }, [isOpen, habit, date]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !habit || !date) return null;

  const isNumericMode = trackingType === 'target' || trackingType === 'limit';
  const hasExistingData = Boolean(
    existingLog && (
      (existingLog.value !== null && existingLog.value !== undefined) ||
      (existingLog.text && existingLog.text.trim()) ||
      habit.completedDates?.includes(date)
    )
  );

  const parsedNum = valueInput !== '' && !Number.isNaN(Number(valueInput)) ? Number(valueInput) : null;

  // Live evaluation feedback for numeric habits
  let statusBanner = null;
  if (trackingType === 'target' && habit.dailyTarget > 0) {
    const current = parsedNum ?? 0;
    const pct = Math.min(Math.round((current / habit.dailyTarget) * 100), 100);
    const met = current >= habit.dailyTarget;
    statusBanner = (
      <div className="space-y-2 bg-gray-50 dark:bg-gray-800/60 p-3.5 rounded-2xl border border-gray-100 dark:border-gray-700/60">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-gray-500 dark:text-gray-400">Daily Progress</span>
          <span className={met ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400'}>
            {formatHabitValue(habit, current)} / {formatHabitValue(habit, habit.dailyTarget)} ({pct}%)
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${met ? 'bg-emerald-500' : 'bg-indigo-500'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  } else if (trackingType === 'limit') {
    const prevVal = previousLog?.value !== null && previousLog?.value !== undefined ? Number(previousLog.value) : null;
    const hasLimit = habit.dailyTarget !== null && habit.dailyTarget !== undefined;
    const isUnderLimit = parsedNum !== null && hasLimit ? parsedNum <= habit.dailyTarget : null;
    const deltaFromPrev = parsedNum !== null && prevVal !== null ? roundHabitNumber(parsedNum - prevVal) : null;

    statusBanner = (
      <div className="space-y-2 bg-gray-50 dark:bg-gray-800/60 p-3.5 rounded-2xl border border-gray-100 dark:border-gray-700/60">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          {prevVal !== null ? (
            <span className="text-gray-500 dark:text-gray-400">
              Previous: <span className="text-gray-800 dark:text-gray-200">{formatHabitValue(habit, prevVal)}</span>
            </span>
          ) : (
            <span className="text-gray-500 dark:text-gray-400">
              {hasLimit ? `Keep at or below ${formatHabitValue(habit, habit.dailyTarget)}` : 'Log today’s usage to track reduction'}
            </span>
          )}

          {deltaFromPrev !== null && (
            <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${
              deltaFromPrev <= 0
                ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300'
            }`}>
              {deltaFromPrev <= 0
                ? `↓ ${formatHabitValue(habit, Math.abs(deltaFromPrev))} less`
                : `↑ ${formatHabitValue(habit, deltaFromPrev)} more`}
            </span>
          )}
        </div>

        {isUnderLimit !== null && (
          <div className={`text-xs font-bold flex items-center gap-1.5 ${
            isUnderLimit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
          }`}>
            {isUnderLimit
              ? `✓ Within your limit (≤ ${formatHabitValue(habit, habit.dailyTarget)})`
              : `Over daily limit by ${formatHabitValue(habit, roundHabitNumber(parsedNum - habit.dailyTarget))}`}
          </div>
        )}
      </div>
    );
  }

  const adjustValue = (delta) => {
    Haptics.selection();
    const base = valueInput !== '' && !Number.isNaN(Number(valueInput)) ? Number(valueInput) : 0;
    const next = Math.max(0, roundHabitNumber(base + delta));
    setValueInput(String(next));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (isSubmittingRef.current || saving) return;

    isSubmittingRef.current = true;
    setSaving(true);
    try {
      await onSave(habit._id, date, {
        value: isNumericMode ? (valueInput === '' ? null : Number(valueInput)) : null,
        text: textInput,
        completed: trackingType === 'boolean' ? completedInput : undefined,
      });
      Haptics.success();
      onClose();
    } catch {
      Haptics.error();
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (isSubmittingRef.current || saving) return;
    isSubmittingRef.current = true;
    setSaving(true);
    try {
      await onSave(habit._id, date, { clear: true });
      Haptics.light();
      onClose();
    } catch {
      Haptics.error();
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
    }
  };

  const formattedDate =
    date === todayStr
      ? 'Today'
      : new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });

  const ModeIcon =
    trackingType === 'target'
      ? TrendingUp
      : trackingType === 'limit'
        ? TrendingDown
        : trackingType === 'text'
          ? FileText
          : CheckCircle2;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center sm:p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-gray-900/50 dark:bg-black/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Responsive Bottom Sheet (Mobile) / Centered Dialog (Desktop) */}
      <div className="relative w-full max-w-md bg-white dark:bg-gray-900 rounded-t-[2rem] md:rounded-[2rem] shadow-2xl border border-gray-100 dark:border-gray-800 overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200 z-10">
        {/* Mobile Grab Handle */}
        <div className="w-full flex justify-center pt-3 pb-1 md:hidden select-none">
          <div className="w-10 h-1.5 rounded-full bg-gray-300 dark:bg-gray-700" />
        </div>

        {/* Header */}
        <div className="px-6 pt-4 md:pt-6 pb-3 flex items-start justify-between gap-3 border-b border-gray-100 dark:border-gray-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
                <ModeIcon className="w-3 h-3" />
                {badgeLabel || 'Check-in'}
              </span>
              <span className="text-[11px] font-bold text-gray-400">{formattedDate}</span>
            </div>
            <h3 className="text-xl font-black text-gray-900 dark:text-white truncate">
              {habit.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {statusBanner}

          {/* Numeric Controls for Target & Limit */}
          {isNumericMode && (
            <div className="space-y-3">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">
                {trackingType === 'target' ? 'Amount Completed' : 'Actual Usage'}
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustValue(-step)}
                  className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 flex items-center justify-center transition active:scale-90 shrink-0"
                  aria-label="Decrease"
                >
                  <Minus className="w-5 h-5" />
                </button>

                <div className="relative flex-1 flex items-center bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 focus-within:ring-2 focus-within:ring-indigo-500/30">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    autoFocus
                    value={valueInput}
                    onChange={(e) => setValueInput(e.target.value)}
                    placeholder="0"
                    className="w-full bg-transparent text-2xl font-black text-center text-gray-900 dark:text-white outline-none placeholder-gray-300 dark:placeholder-gray-600"
                  />
                  {habit.unit && (
                    <span className="text-xs font-bold text-gray-400 ml-1.5 whitespace-nowrap">
                      {habit.unit}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => adjustValue(step)}
                  className="w-12 h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center transition shadow-md shadow-indigo-500/20 active:scale-90 shrink-0"
                  aria-label="Increase"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              {/* Quick Add Chips */}
              <div className="flex items-center justify-center gap-2">
                {[step, roundHabitNumber(step * 2), roundHabitNumber(step * 4)].map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    onClick={() => adjustValue(inc)}
                    className="px-3 py-1 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition active:scale-95"
                  >
                    +{inc}{habit.unit ? ` ${habit.unit}` : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Boolean status toggle when editing check-in with note */}
          {trackingType === 'boolean' && (
            <button
              type="button"
              onClick={() => setCompletedInput((prev) => !prev)}
              className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all ${
                completedInput
                  ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
              }`}
            >
              <span className="font-bold text-sm">
                {completedInput ? 'Marked as Completed' : 'Not Completed'}
              </span>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                completedInput ? 'bg-emerald-500 text-white' : 'bg-gray-300 dark:bg-gray-600 text-transparent'
              }`}>
                <Check className="w-4 h-4 stroke-[3px]" />
              </div>
            </button>
          )}

          {/* Text / Daily Note Input */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">
              {trackingType === 'text' ? 'Today’s Text Log' : 'Note (Optional)'}
            </label>
            <textarea
              rows={trackingType === 'text' ? 3 : 2}
              autoFocus={trackingType === 'text'}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                trackingType === 'text'
                  ? "Write your progress in text (e.g. '25 min Instagram, 3L water')..."
                  : trackingType === 'limit'
                    ? "Optional note (e.g. 'Only checked DMs')..."
                    : "Optional note (e.g. 'Finished 2L before noon')..."
              }
              className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-2xl text-sm font-medium text-gray-900 dark:text-white placeholder-gray-400 outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
            />

            {/* Quick Text Suggestions from recent days */}
            {recentSuggestions.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-indigo-400" /> Recent Entries
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {recentSuggestions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setTextInput(item)}
                      className="text-xs font-medium px-2.5 py-1 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 hover:text-indigo-600 dark:hover:text-indigo-300 transition truncate max-w-[200px]"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer Buttons */}
          <div
            className="flex items-center gap-3 pt-2"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.25rem)' }}
          >
            {hasExistingData && (
              <button
                type="button"
                onClick={handleClear}
                disabled={saving}
                className="px-4 py-3.5 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 font-bold text-sm flex items-center gap-1.5 transition active:scale-95"
                title="Clear entry for this day"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear</span>
              </button>
            )}

            <button
              type="submit"
              disabled={saving}
              className={`flex-1 py-3.5 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold text-sm flex items-center justify-center gap-2 shadow-lg hover:scale-[1.01] active:scale-95 transition-all ${
                saving ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[3px]" />
                  <span>Save Entry</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default HabitLogModal;
