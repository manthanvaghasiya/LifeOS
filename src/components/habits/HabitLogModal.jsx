import React, { useState, useEffect, useRef } from 'react';
import {
  Check, Plus, Minus, Trash2, Loader2,
  TrendingUp, TrendingDown, FileText, CheckCircle2, Sparkles
} from 'lucide-react';
import { Haptics } from '../../utils/haptics';
import { ResponsiveModal, Button, Badge, ProgressBar } from '../ui/ds';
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
    setCompletedInput(habit.completedDates?.includes(date) ?? log?.completed ?? true);
  }, [isOpen, habit, date]);

  if (!habit || !date) return null;

  const isNumericMode = trackingType === 'target' || trackingType === 'limit';
  const hasExistingData = Boolean(
    existingLog && (
      (existingLog.value !== null && existingLog.value !== undefined) ||
      (existingLog.text && existingLog.text.trim()) ||
      habit.completedDates?.includes(date)
    )
  );

  const parsedNum = valueInput !== '' && !Number.isNaN(Number(valueInput)) ? Number(valueInput) : null;

  let statusBanner = null;
  if (trackingType === 'target' && habit.dailyTarget > 0) {
    const current = parsedNum ?? 0;
    const pct = Math.min(Math.round((current / habit.dailyTarget) * 100), 100);
    const met = current >= habit.dailyTarget;
    statusBanner = (
      <div className="space-y-2.5 bg-subtle p-3.5 rounded-2xl border border-line">
        <div className="flex items-center justify-between text-[12px] font-semibold">
          <span className="text-ink-secondary">Daily Progress</span>
          <span className={`num ${met ? 'text-positive' : 'text-accent'}`}>
            {formatHabitValue(habit, current)} / {formatHabitValue(habit, habit.dailyTarget)} ({pct}%)
          </span>
        </div>
        <ProgressBar value={pct} tone={met ? 'success' : 'accent'} label="Daily progress" />
      </div>
    );
  } else if (trackingType === 'limit') {
    const prevVal = previousLog?.value !== null && previousLog?.value !== undefined ? Number(previousLog.value) : null;
    const hasLimit = habit.dailyTarget !== null && habit.dailyTarget !== undefined;
    const isUnderLimit = parsedNum !== null && hasLimit ? parsedNum <= habit.dailyTarget : null;
    const deltaFromPrev = parsedNum !== null && prevVal !== null ? roundHabitNumber(parsedNum - prevVal) : null;

    statusBanner = (
      <div className="space-y-2 bg-subtle p-3.5 rounded-2xl border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-medium">
          {prevVal !== null ? (
            <span className="text-ink-secondary">
              Previous:{' '}
              <span className="num font-semibold text-ink">{formatHabitValue(habit, prevVal)}</span>
            </span>
          ) : (
            <span className="text-ink-secondary">
              {hasLimit ? `Keep at or below ${formatHabitValue(habit, habit.dailyTarget)}` : 'Log today’s usage to track reduction'}
            </span>
          )}

          {deltaFromPrev !== null && (
            <Badge tone={deltaFromPrev <= 0 ? 'success' : 'danger'} className="num">
              {deltaFromPrev <= 0
                ? `↓ ${formatHabitValue(habit, Math.abs(deltaFromPrev))} less`
                : `↑ ${formatHabitValue(habit, deltaFromPrev)} more`}
            </Badge>
          )}
        </div>

        {isUnderLimit !== null && (
          <div className={`num text-[12px] font-semibold ${isUnderLimit ? 'text-positive' : 'text-negative'}`}>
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
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      title={habit.title}
      subtitle={`${badgeLabel || 'Check-in'} · ${formattedDate}`}
      footer={
        <div className="flex items-center gap-2.5 w-full">
          {hasExistingData && (
            <Button
              variant="ghost"
              onClick={handleClear}
              disabled={saving}
              leftIcon={Trash2}
              className="text-negative hover:bg-negative-soft hover:text-negative"
            >
              Clear
            </Button>
          )}
          <Button
            type="submit"
            form="habit-log-form"
            loading={saving}
            leftIcon={!saving ? Check : undefined}
            className="flex-1 rounded-xl font-semibold"
          >
            {saving ? 'Saving...' : 'Save Entry'}
          </Button>
        </div>
      }
    >
      <form id="habit-log-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-2">
          <Badge tone="accent">
            <ModeIcon className="w-3 h-3" />
            {badgeLabel || 'Check-in'}
          </Badge>
          <span className="num text-[11.5px] font-medium text-ink-muted">{formattedDate}</span>
        </div>

        {statusBanner}

        {isNumericMode && (
          <div className="space-y-2.5">
            <label className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider">
              {trackingType === 'target' ? 'Amount Completed' : 'Actual Usage'}
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustValue(-step)}
                className="w-12 h-12 lg:w-11 lg:h-11 rounded-2xl lg:rounded-xl bg-subtle hover:bg-accent-soft text-ink-secondary hover:text-accent border border-line flex items-center justify-center transition active:scale-95 shrink-0"
                aria-label="Decrease"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex-1 flex items-center bg-surface border border-line rounded-2xl lg:rounded-xl px-3.5 h-12 lg:h-11 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  autoFocus
                  value={valueInput}
                  onChange={(e) => setValueInput(e.target.value)}
                  placeholder="0"
                  className="num w-full bg-transparent text-[22px] lg:text-[20px] font-bold text-center text-ink outline-none placeholder:text-ink-muted"
                />
                {habit.unit && (
                  <span className="text-[12px] font-semibold text-ink-muted ml-1.5 whitespace-nowrap">
                    {habit.unit}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => adjustValue(step)}
                className="w-12 h-12 lg:w-11 lg:h-11 rounded-2xl lg:rounded-xl bg-accent hover:bg-accent-hover text-white flex items-center justify-center transition shadow-xs active:scale-95 shrink-0"
                aria-label="Increase"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-2">
              {[step, roundHabitNumber(step * 2), roundHabitNumber(step * 4)].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => adjustValue(inc)}
                  className="num min-h-[40px] lg:min-h-0 px-3.5 lg:px-3 py-1 rounded-full text-[12px] lg:text-[11.5px] font-semibold bg-accent-soft text-accent hover:bg-accent hover:text-white transition active:scale-95"
                >
                  +{inc}{habit.unit ? ` ${habit.unit}` : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {trackingType === 'boolean' && (
          <button
            type="button"
            onClick={() => setCompletedInput((prev) => !prev)}
            className={`w-full flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
              completedInput
                ? 'bg-positive-soft border-positive/30 text-positive'
                : 'bg-subtle border-line text-ink-secondary'
            }`}
          >
            <span className="font-semibold text-[13.5px]">
              {completedInput ? 'Marked as Completed' : 'Not Completed'}
            </span>
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                completedInput ? 'bg-emerald-500 text-white' : 'bg-line text-transparent'
              }`}
            >
              <Check className="w-3.5 h-3.5" strokeWidth={3} />
            </div>
          </button>
        )}

        <div className="space-y-2">
          <label
            htmlFor="habit-log-note"
            className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider"
          >
            {trackingType === 'text' ? 'Today’s Text Log' : 'Note (Optional)'}
          </label>
          <textarea
            id="habit-log-note"
            rows={trackingType === 'text' ? 3 : 2}
            autoFocus={trackingType === 'text'}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={
              trackingType === 'text'
                ? "Write your progress (e.g. '25 min Instagram, 3L water')..."
                : trackingType === 'limit'
                ? "Optional note (e.g. 'Only checked DMs')..."
                : "Optional note (e.g. 'Finished 2L before noon')..."
            }
            className="w-full px-3.5 py-2.5 bg-surface border border-line rounded-xl text-[13.5px] font-medium text-ink placeholder:text-ink-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 resize-none transition-all"
          />

          {recentSuggestions.length > 0 && (
            <div className="space-y-1.5 pt-0.5">
              <span className="text-[10.5px] font-semibold text-ink-muted uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-accent" /> Recent Entries
              </span>
              <div className="flex flex-wrap gap-1.5">
                {recentSuggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setTextInput(item)}
                    className="text-[11.5px] font-medium px-2.5 py-1 rounded-full bg-subtle border border-line text-ink-secondary hover:border-accent/40 hover:text-accent transition truncate max-w-[200px]"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Hidden submit fallback for Enter key when footer button is outside form */}
        <button type="submit" className="hidden" aria-hidden="true" disabled={saving}>
          {saving ? <Loader2 className="w-3 h-3" /> : null}
        </button>
      </form>
    </ResponsiveModal>
  );
};

export default HabitLogModal;
