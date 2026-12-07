import React from 'react';
import {
  Plus, X, Save, Target, Loader2,
  CheckCircle2, TrendingUp, TrendingDown, FileText
} from 'lucide-react';
import { TRACKING_TYPES, UNIT_SUGGESTIONS } from '../../utils/habitUtils';

const TYPE_ICONS = {
  boolean: CheckCircle2,
  target: TrendingUp,
  limit: TrendingDown,
  text: FileText,
};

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
  editId,
  cancelEdit,
  submitting
}) => {
  const currentTypeConfig = TRACKING_TYPES.find((t) => t.id === trackingType) || TRACKING_TYPES[0];
  const needsDailyGoal = trackingType === 'target' || trackingType === 'limit';
  const unitChips = UNIT_SUGGESTIONS[trackingType] || [];

  const handleSelectType = (typeId) => {
    setTrackingType(typeId);
    // Provide helpful defaults if switching to target/limit on a fresh form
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
    <form onSubmit={handleSubmit} className="space-y-4">

      {/* Tracking Mode Selector */}
      <div>
        <label className="block text-xs font-bold text-indigo-200 uppercase tracking-wider mb-1.5 ml-1">
          Tracking Style
        </label>
        <div className="grid grid-cols-2 gap-2">
          {TRACKING_TYPES.map((item) => {
            const Icon = TYPE_ICONS[item.id];
            const isActive = trackingType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectType(item.id)}
                className={`flex items-start gap-2 p-2.5 rounded-xl border text-left transition-all active:scale-95 ${
                  isActive
                    ? 'bg-white text-indigo-950 border-white shadow-md'
                    : 'bg-white/10 text-white border-white/10 hover:bg-white/15'
                }`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-indigo-600' : 'text-indigo-300'}`} />
                <div className="min-w-0">
                  <div className={`text-xs font-bold leading-tight ${isActive ? 'text-indigo-950' : 'text-white'}`}>
                    {item.label}
                  </div>
                  <div className={`text-[10px] leading-tight mt-0.5 truncate ${isActive ? 'text-indigo-600 font-semibold' : 'text-indigo-200/70'}`}>
                    {item.hint}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Habit Title Input */}
      <div>
        <label className="block text-xs font-bold text-indigo-200 uppercase tracking-wider mb-1.5 ml-1">
          Habit Title
        </label>
        <input
          type="text"
          className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-indigo-200/50 outline-none focus:ring-2 focus:ring-white/20 transition-all font-semibold"
          placeholder={currentTypeConfig.placeholder}
          value={newHabit}
          onChange={(e) => setNewHabit(e.target.value)}
        />
      </div>

      {/* Daily Goal / Limit + Unit (for Target & Reduce modes) */}
      {needsDailyGoal && (
        <div className="space-y-2 animate-fade-in">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-indigo-200 uppercase tracking-wider mb-1 ml-1">
                {trackingType === 'target' ? 'Daily Goal (Min)' : 'Daily Limit (Max)'}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className="w-full bg-white/10 border border-white/10 rounded-xl px-3 py-2.5 text-sm font-bold text-white placeholder-indigo-200/40 outline-none focus:ring-2 focus:ring-white/20"
                placeholder={trackingType === 'target' ? 'e.g. 8' : 'e.g. 30'}
                value={dailyTarget}
                onChange={(e) => setDailyTarget(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-indigo-200 uppercase tracking-wider mb-1 ml-1">
                Unit
              </label>
              <input
                type="text"
                maxLength={30}
                className="w-full bg-white/10 border border-white/10 rounded-xl px-3 py-2.5 text-sm font-bold text-white placeholder-indigo-200/40 outline-none focus:ring-2 focus:ring-white/20"
                placeholder={trackingType === 'target' ? 'glasses, L...' : 'mins, hrs...'}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>
          </div>

          {/* Quick Unit Chips */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {unitChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setUnit(chip)}
                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all ${
                  unit === chip
                    ? 'bg-white text-indigo-950 border-white'
                    : 'bg-white/5 text-indigo-200 border-white/10 hover:bg-white/15'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      )}

      {trackingType === 'text' && (
        <p className="text-[11px] text-indigo-200/80 bg-white/5 border border-white/10 rounded-xl px-3 py-2 leading-relaxed">
          Log daily notes or custom values in text (e.g. <span className="font-semibold text-white">&ldquo;25m IG&rdquo;</span> or <span className="font-semibold text-white">&ldquo;3L water&rdquo;</span>).
        </p>
      )}

      {/* Monthly Target Days */}
      <div>
        <label className="block text-xs font-bold text-indigo-200 uppercase tracking-wider mb-1.5 ml-1">
          Monthly Goal
        </label>
        <div className="flex gap-2">
          <div className="flex items-center gap-2 bg-white/10 border border-white/10 rounded-xl px-3 py-2.5 flex-1">
            <Target className="w-4 h-4 text-indigo-300" />
            <input
              type="number"
              min="1"
              max="31"
              className="w-full bg-transparent text-sm font-bold text-white outline-none placeholder-indigo-300/50"
              placeholder="21"
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
            />
            <span className="text-xs text-indigo-200 font-medium whitespace-nowrap">days / month</span>
          </div>
        </div>
      </div>

      {/* Submit / Cancel Buttons */}
      <div className="flex gap-2 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className={`flex-1 bg-white text-indigo-950 rounded-xl py-3.5 font-bold hover:bg-indigo-50 transition-all shadow-lg hover:shadow-xl active:scale-95 flex items-center justify-center gap-2 ${
            submitting ? 'opacity-60 pointer-events-none' : ''
          }`}
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              {editId ? <Save className="w-4 h-4 text-indigo-600" /> : <Plus className="w-4 h-4 text-indigo-600" />}
              <span>{editId ? 'Update Habit' : 'Start New Habit'}</span>
            </>
          )}
        </button>

        {editId && (
          <button
            type="button"
            onClick={cancelEdit}
            className="px-4 bg-white/10 text-white rounded-xl hover:bg-white/20 transition flex items-center justify-center border border-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>
    </form>
  );
};

export default HabitForm;
