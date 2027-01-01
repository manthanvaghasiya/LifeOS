import React from 'react';
import {
  Plus, X, Save, Target, Loader2,
  CheckCircle2, TrendingUp, TrendingDown, FileText, Sunrise, Sun, Moon
} from 'lucide-react';

const TIME_SLOTS = [
  { id: 'morning', label: 'Morning', icon: Sunrise },
  { id: 'anytime', label: 'Anytime', icon: Sun },
  { id: 'night', label: 'End of Day', icon: Moon },
];
import { TRACKING_TYPES, UNIT_SUGGESTIONS } from '../../utils/habitUtils';

const TYPE_ICONS = {
  boolean: CheckCircle2,
  target: TrendingUp,
  limit: TrendingDown,
  text: FileText,
};

const FREQUENCY_PRESETS = [
  { label: 'Daily (30d)', days: 30 },
  { label: '21d Sprint', days: 21 },
  { label: 'Weekdays (22d)', days: 22 },
  { label: '3× / wk (12d)', days: 12 },
];

const HabitForm = ({
  handleSubmit,
  newHabit,
  setNewHabit,
  newTarget,
  setNewTarget,
  trackingType = 'boolean',
  setTrackingType,
  dailyTarget = '',
  setDailyTarget,
  unit = '',
  setUnit,
  timeOfDay = 'anytime',
  setTimeOfDay,
  editId,
  cancelEdit,
  submitting,
  compact = false,
}) => {
  const currentTypeConfig = TRACKING_TYPES.find((t) => t.id === trackingType) || TRACKING_TYPES[0];
  const needsDailyGoal = trackingType === 'target' || trackingType === 'limit';
  const unitChips = UNIT_SUGGESTIONS[trackingType] || [];

  const handleSelectType = (typeId) => {
    setTrackingType(typeId);
    if (!editId) {
      if (typeId === 'target' && !dailyTarget) {
        setDailyTarget('8');
        if (!unit) setUnit('glasses');
      } else if (typeId === 'limit' && !dailyTarget) {
        setDailyTarget('30');
        if (!unit) setUnit('mins');
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className={compact ? 'space-y-3' : 'space-y-4'}>
      {/* Tracking Mode Selector */}
      <div>
        <label className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider mb-1.5">
          Tracking Style
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {TRACKING_TYPES.map((item) => {
            const Icon = TYPE_ICONS[item.id];
            const isActive = trackingType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectType(item.id)}
                aria-pressed={isActive}
                className={`${compact ? 'p-2 rounded-xl gap-2' : 'min-h-[52px] lg:min-h-0 p-2.5 rounded-2xl lg:rounded-xl gap-2.5'} flex items-start border text-left transition-all duration-150 active:scale-[0.98] ${
                  isActive
                    ? 'bg-accent-soft border-accent/45 text-accent shadow-xs'
                    : 'bg-subtle border-line text-ink-secondary hover:border-accent/30 hover:text-ink'
                }`}
              >
                <span
                  className={`${compact ? 'w-6 h-6' : 'w-7 h-7'} rounded-lg flex items-center justify-center shrink-0 ${
                    isActive ? 'bg-accent text-white' : 'bg-surface border border-line text-ink-muted'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div
                    className={`${compact ? 'text-[11.5px]' : 'text-[12px]'} font-semibold leading-tight ${
                      isActive ? 'text-accent' : 'text-ink'
                    }`}
                  >
                    {item.label}
                  </div>
                  {!compact && (
                    <div
                      className={`text-[10.5px] leading-tight mt-0.5 truncate ${
                        isActive ? 'text-accent/80' : 'text-ink-muted'
                      }`}
                    >
                      {item.hint}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Habit Title Input */}
      <div>
        <label
          htmlFor="habit-title-input"
          className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
        >
          Habit Title
        </label>
        <input
          id="habit-title-input"
          type="text"
          className="ds-input font-medium"
          placeholder={currentTypeConfig.placeholder}
          value={newHabit}
          onChange={(e) => setNewHabit(e.target.value)}
        />
      </div>

      {/* Time of Day Block */}
      {setTimeOfDay && (
        <div>
          <label className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider mb-1.5">
            When to Check
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {TIME_SLOTS.map((slot) => {
              const Icon = slot.icon;
              const active = timeOfDay === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setTimeOfDay(slot.id)}
                  className={`${compact ? 'py-2 px-1.5 text-[10.5px]' : 'py-2.5 px-2 text-[11.5px]'} rounded-xl border font-semibold inline-flex items-center justify-center gap-1 transition-all ${
                    active
                      ? 'bg-accent text-white border-accent shadow-xs'
                      : 'bg-subtle border-line text-ink-secondary hover:border-accent/40 hover:text-ink'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{slot.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Daily Goal / Limit + Unit */}
      {needsDailyGoal && (
        <div className="space-y-2.5 animate-fade-in">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="habit-daily-target"
                className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
              >
                {trackingType === 'target' ? 'Daily Goal (Min)' : 'Daily Limit (Max)'}
              </label>
              <input
                id="habit-daily-target"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                className="ds-input num font-medium"
                placeholder={trackingType === 'target' ? 'e.g. 8' : 'e.g. 30'}
                value={dailyTarget}
                onChange={(e) => setDailyTarget(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="habit-unit-input"
                className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
              >
                Unit
              </label>
              <input
                id="habit-unit-input"
                type="text"
                maxLength={30}
                className="ds-input font-medium"
                placeholder={trackingType === 'target' ? 'glasses, L...' : 'mins, hrs...'}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {unitChips.map((chip) => {
              const selected = unit === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setUnit(chip)}
                  className={`min-h-[38px] lg:min-h-0 text-[12px] lg:text-[11px] font-medium px-3 lg:px-2.5 py-1 rounded-full border transition-all duration-150 active:scale-95 ${
                    selected
                      ? 'bg-accent text-white border-accent shadow-xs'
                      : 'bg-subtle text-ink-secondary border-line hover:border-accent/40 hover:text-accent'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {trackingType === 'text' && (
        <p className="text-[11.5px] text-ink-secondary bg-subtle border border-line rounded-xl px-3.5 py-2.5 leading-relaxed">
          Log daily notes or custom values in text (e.g.{' '}
          <span className="font-semibold text-ink">&ldquo;25m IG&rdquo;</span> or{' '}
          <span className="font-semibold text-ink">&ldquo;3L water&rdquo;</span>).
        </p>
      )}

      {/* Monthly Target Days + Frequency Pills */}
      <div className="space-y-2">
        <label
          htmlFor="habit-monthly-goal"
          className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider"
        >
          Monthly Frequency Target
        </label>
        <div className="flex flex-wrap gap-1.5">
          {FREQUENCY_PRESETS.map((preset) => {
            const active = Number(newTarget) === preset.days;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => setNewTarget(preset.days)}
                className={`num min-h-[38px] lg:min-h-0 px-3 lg:px-2.5 py-1 rounded-full text-[12px] lg:text-[11px] font-medium border transition-colors active:scale-95 ${
                  active
                    ? 'bg-ink text-surface border-ink'
                    : 'bg-subtle text-ink-secondary border-line hover:text-ink hover:border-accent/40'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2.5 bg-surface border border-line rounded-[10px] h-11 md:h-10 px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
          <Target className="w-4 h-4 text-accent shrink-0" />
          <input
            id="habit-monthly-goal"
            type="number"
            inputMode="numeric"
            min="1"
            max="31"
            className="w-full bg-transparent text-[14px] num font-medium text-ink outline-none placeholder:text-ink-muted"
            placeholder="21"
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
          />
          <span className="text-[12px] text-ink-muted font-medium whitespace-nowrap">
            days / month
          </span>
        </div>
      </div>

      {/* Submit / Cancel Buttons */}
      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="ds-btn-primary flex-1 min-h-[48px] lg:min-h-0 rounded-2xl lg:rounded-xl font-semibold shadow-[0_6px_16px_rgba(37,99,235,0.22)]"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              {editId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{editId ? 'Update Habit' : 'Start New Habit'}</span>
            </>
          )}
        </button>

        {editId && (
          <button
            type="button"
            onClick={cancelEdit}
            aria-label="Cancel editing habit"
            className="ds-btn-secondary w-11 md:w-10 px-0 rounded-xl"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </form>
  );
};

export default HabitForm;
