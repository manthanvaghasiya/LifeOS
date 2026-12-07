import React, { useState, useMemo } from 'react';
import {
  CheckCircle, Check, Flame, Clock, Plus, Minus,
  FileText, TrendingDown, Eye, EyeOff
} from 'lucide-react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import HabitLogModal from '../habits/HabitLogModal';
import { Haptics } from '../../utils/haptics';
import {
  getTodayStr,
  getHabitTrackingType,
  getHabitDailySummary,
  getHabitStep,
  roundHabitNumber,
  formatHabitValue,
  formatCompactValue,
  getPreviousLog,
  isHabitCompletedOnDate
} from '../../utils/habitUtils';

const HabitSection = ({ habits, onToggle, onLogHabit }) => {
  const [delayedHabits, setDelayedHabits] = useState({});
  const [showCompleted, setShowCompleted] = useState(false);
  const [activeLogHabit, setActiveLogHabit] = useState(null);

  const todayStr = getTodayStr();

  const getProgress = (habit) => {
    const now = new Date();
    const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return habit.completedDates.filter((d) => d.startsWith(prefix)).length;
  };

  const getStreakStyles = (streak) => {
    if (streak >= 21) return "bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800";
    if (streak >= 7) return "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800";
    if (streak > 0) return "bg-blue-50 dark:bg-blue-900/20 text-blue-500 dark:text-blue-400 border-blue-100 dark:border-blue-800";
    return "bg-gray-50 dark:bg-gray-800 text-gray-400 border-gray-100 dark:border-gray-700";
  };

  const startDelayTimer = (id) => {
    setDelayedHabits((prev) => ({ ...prev, [id]: true }));
    setTimeout(() => {
      setDelayedHabits((prev) => {
        const newState = { ...prev };
        delete newState[id];
        return newState;
      });
    }, 60000);
  };

  const completedCount = useMemo(
    () => habits.filter((h) => isHabitCompletedOnDate(h, todayStr)).length,
    [habits, todayStr]
  );

  // Show habit if not completed today, inside 1-min delay window, or user toggled "Show Done"
  const visibleHabits = useMemo(() => {
    return habits.filter((h) => {
      if (showCompleted) return true;
      const isCompleted = isHabitCompletedOnDate(h, todayStr);
      if (!isCompleted) return true;
      if (delayedHabits[h._id]) return true;
      return false;
    });
  }, [habits, delayedHabits, showCompleted, todayStr]);

  const remainingCount = Math.max(habits.length - completedCount, 0);

  const handleCheck = (id) => {
    const habit = habits.find((h) => h._id === id);
    const isCompleted = isHabitCompletedOnDate(habit, todayStr);
    if (!isCompleted) {
      startDelayTimer(id);
    }
    onToggle(id);
  };

  const handleQuickAdjust = async (e, habit, delta) => {
    e.stopPropagation();
    if (!onLogHabit) return;
    Haptics.selection();

    const summary = getHabitDailySummary(habit, todayStr);
    const currentVal = summary.value !== null && summary.value !== undefined ? Number(summary.value) : 0;
    const nextVal = Math.max(0, roundHabitNumber(currentVal + delta));
    const wasCompleted = isHabitCompletedOnDate(habit, todayStr);

    const updated = await onLogHabit(habit._id, todayStr, {
      value: nextVal,
      text: summary.text || '',
    });

    if (updated && !wasCompleted && isHabitCompletedOnDate(updated, todayStr)) {
      startDelayTimer(habit._id);
    }
  };

  const handleModalSave = async (habitId, date, payload) => {
    if (!onLogHabit) return;
    const existing = habits.find((h) => h._id === habitId);
    const wasCompleted = isHabitCompletedOnDate(existing, date);
    const updated = await onLogHabit(habitId, date, payload);
    if (updated && !wasCompleted && isHabitCompletedOnDate(updated, date)) {
      startDelayTimer(habitId);
    }
    return updated;
  };

  return (
    <div className="bg-white dark:bg-gray-900/60 dark:border-gray-800 rounded-[1.5rem] sm:rounded-[2rem] shadow-sm border border-gray-100 flex flex-col h-full min-h-0 relative overflow-hidden transition-all duration-300 hover:shadow-md">

      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-400 to-emerald-500"></div>

      <div className="p-4 sm:p-6 border-b border-gray-50 dark:border-gray-800 flex justify-between items-center gap-2 shrink-0">
        <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2 sm:gap-3">
          <div className="p-1.5 sm:p-2 bg-green-100 dark:bg-green-900/30 rounded-xl text-green-600 dark:text-green-400">
            <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          Daily Rituals
        </h3>

        <div className="flex items-center gap-2">
          {completedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowCompleted((prev) => !prev)}
              className="text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-full border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-1 transition-colors whitespace-nowrap"
              title={showCompleted ? 'Hide completed habits' : 'View or edit completed habits'}
            >
              {showCompleted ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              <span>{showCompleted ? 'Hide Done' : `Done (${completedCount})`}</span>
            </button>
          )}
          {remainingCount > 0 && (
            <span className="text-[10px] sm:text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-2 sm:px-3 py-1 rounded-full border border-gray-200 dark:border-gray-700 whitespace-nowrap">
              {remainingCount} Left
            </span>
          )}
        </div>
      </div>

      <div className="p-3 sm:p-5 space-y-3 overflow-y-auto flex-1 custom-scrollbar">
        <AnimatePresence mode='popLayout'>
          {visibleHabits.length > 0 ? (
            visibleHabits.map((habit) => {
              const type = getHabitTrackingType(habit);
              const summary = getHabitDailySummary(habit, todayStr);
              const isCompleted = isHabitCompletedOnDate(habit, todayStr);
              const step = getHabitStep(habit);
              const prevLog = type === 'limit' ? getPreviousLog(habit, todayStr) : null;

              const handleRowClick = () => {
                if (type === 'boolean') {
                  handleCheck(habit._id);
                } else {
                  setActiveLogHabit(habit);
                }
              };

              // Left icon circle/badge based on habit tracking mode
              const renderLeadingIcon = () => {
                if (type === 'boolean') {
                  return (
                    <div className={`relative w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 transition-colors flex items-center justify-center shrink-0 ${isCompleted ? 'border-green-500 bg-green-500' : 'border-gray-300 dark:border-gray-600 group-hover:border-green-500'}`}>
                      {isCompleted && <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white stroke-[3px]" />}
                    </div>
                  );
                }
                if (type === 'text') {
                  return (
                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${isCompleted ? 'bg-green-500 text-white' : 'bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-300'}`}>
                      <FileText className="w-3.5 h-3.5" />
                    </div>
                  );
                }
                if (type === 'limit') {
                  return (
                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      summary.status === 'completed'
                        ? 'bg-green-500 text-white'
                        : summary.status === 'over'
                          ? 'bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-300'
                          : 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-300'
                    }`}>
                      <TrendingDown className="w-3.5 h-3.5" />
                    </div>
                  );
                }
                // 'target'
                return (
                  <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 text-[9px] font-black ${
                    isCompleted
                      ? 'border-green-500 bg-green-500 text-white'
                      : summary.status === 'partial'
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300'
                        : 'border-gray-300 dark:border-gray-600 text-gray-400'
                  }`}>
                    {isCompleted ? <Check className="w-3.5 h-3.5 stroke-[3px]" /> : `${summary.progressPercent}%`}
                  </div>
                );
              };

              // Subtitle detail based on habit type
              const renderSubtitle = () => {
                if (isCompleted && delayedHabits[habit._id]) {
                  return (
                    <span className="text-green-600 dark:text-green-400 flex items-center gap-1 font-bold animate-pulse">
                      <Clock className="w-3 h-3" /> Disappears in 1m
                    </span>
                  );
                }

                if (type === 'target') {
                  const curr = summary.value ?? 0;
                  const targetStr = habit.dailyTarget ? ` / ${formatHabitValue(habit, habit.dailyTarget)}` : '';
                  return (
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        {formatHabitValue(habit, curr)}{targetStr}
                      </span>
                      {summary.text && <span className="text-gray-400 truncate">· &ldquo;{summary.text}&rdquo;</span>}
                    </span>
                  );
                }

                if (type === 'limit') {
                  if (summary.value !== null && summary.value !== undefined) {
                    const prevVal = prevLog?.value !== null && prevLog?.value !== undefined ? Number(prevLog.value) : null;
                    const delta = prevVal !== null ? roundHabitNumber(summary.value - prevVal) : null;
                    return (
                      <span className="flex items-center gap-1.5 truncate">
                        <span className={`font-bold ${summary.status === 'over' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {formatHabitValue(habit, summary.value)}
                          {habit.dailyTarget !== null && habit.dailyTarget !== undefined ? ` (≤ ${habit.dailyTarget}${habit.unit ? ' ' + habit.unit : ''})` : ''}
                        </span>
                        {delta !== null && (
                          <span className={delta <= 0 ? 'text-emerald-500 font-bold' : 'text-rose-500 font-bold'}>
                            {delta <= 0 ? `↓${Math.abs(delta)}` : `↑${delta}`}
                          </span>
                        )}
                        {summary.text && <span className="text-gray-400 truncate">· &ldquo;{summary.text}&rdquo;</span>}
                      </span>
                    );
                  }
                  return (
                    <span className="truncate">
                      {habit.dailyTarget !== null && habit.dailyTarget !== undefined
                        ? `Limit: ≤ ${formatHabitValue(habit, habit.dailyTarget)}`
                        : 'Tap to log usage'}
                      {prevLog?.value !== null && prevLog?.value !== undefined
                        ? ` · Prev: ${formatHabitValue(habit, prevLog.value)}`
                        : ''}
                    </span>
                  );
                }

                if (type === 'text') {
                  return summary.text ? (
                    <span className="text-indigo-600 dark:text-indigo-300 font-semibold truncate">
                      &ldquo;{summary.text}&rdquo;
                    </span>
                  ) : (
                    <span>Tap to track in text...</span>
                  );
                }

                return `${getProgress(habit)}/${habit.target} this month`;
              };

              return (
                <Motion.div
                  layout
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleRowClick();
                    }
                  }}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  key={habit._id}
                  onClick={handleRowClick}
                  className={`w-full text-left group flex items-center justify-between p-3 sm:p-4 border rounded-xl sm:rounded-2xl transition-all duration-300 cursor-pointer touch-manipulation
                    ${isCompleted
                      ? 'bg-green-50/50 dark:bg-green-900/10 border-green-200 dark:border-green-800/50'
                      : summary.status === 'over'
                        ? 'bg-rose-50/40 dark:bg-rose-900/10 border-rose-200 dark:border-rose-800/50'
                        : 'bg-white dark:bg-gray-800/40 border-gray-100 dark:border-gray-700/50 hover:border-green-300 dark:hover:border-green-500/50 hover:shadow-md'
                    }`}
                >
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                    {renderLeadingIcon()}

                    <div className="flex flex-col min-w-0 flex-1">
                      <span className={`font-bold text-xs sm:text-sm transition-colors truncate ${isCompleted && type === 'boolean' ? 'text-gray-500 line-through' : 'text-gray-700 dark:text-gray-200 group-hover:text-gray-900 dark:group-hover:text-white'}`}>
                        {habit.title}
                      </span>
                      <span className="text-[9px] sm:text-[11px] text-gray-400 font-medium mt-0.5 truncate flex items-center gap-2">
                        {renderSubtitle()}
                      </span>

                      {/* Inline micro progress bar for target habits */}
                      {type === 'target' && habit.dailyTarget > 0 && !isCompleted && (
                        <div className="w-full max-w-[140px] h-1 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden mt-1.5">
                          <div
                            className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                            style={{ width: `${summary.progressPercent}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Actions + Streak */}
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-2">
                    {type === 'target' && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => handleQuickAdjust(e, habit, -step)}
                          disabled={!summary.value || summary.value <= 0}
                          className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-30 flex items-center justify-center transition active:scale-90"
                          aria-label={`Decrease ${habit.title}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleQuickAdjust(e, habit, step)}
                          className="h-7 px-2 rounded-lg bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 font-bold text-[11px] flex items-center gap-0.5 transition active:scale-90"
                          aria-label={`Increase ${habit.title}`}
                        >
                          <Plus className="w-3 h-3" />
                          <span>{step}</span>
                        </button>
                      </div>
                    )}

                    {(type === 'limit' || type === 'text') && (
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                        summary.status === 'over'
                          ? 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                          : summary.status === 'completed'
                            ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                      }`}>
                        {summary.value !== null && summary.value !== undefined
                          ? formatCompactValue(habit, summary.value)
                          : summary.text
                            ? 'Edit'
                            : 'Log'}
                      </span>
                    )}

                    <div className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl border transition-all duration-300 ${getStreakStyles(habit.streak || 0)}`}>
                      <Flame className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${(habit.streak || 0) > 0 ? 'fill-current animate-pulse' : 'text-gray-300 dark:text-gray-600'}`} />
                      <span className="text-[9px] sm:text-[10px] font-black tracking-wide whitespace-nowrap">
                        {habit.streak || 0}
                      </span>
                    </div>
                  </div>
                </Motion.div>
              );
            })
          ) : (
            <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full flex flex-col items-center justify-center text-center py-10 opacity-80 px-4">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 mb-4">
                <div className="absolute inset-0 bg-green-100 dark:bg-green-900/20 rounded-full animate-pulse"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <CheckCircle className="w-8 h-8 sm:w-10 sm:h-10 text-green-500" />
                </div>
              </div>
              <h4 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">All Done For Today!</h4>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-[200px]">Great job staying consistent.</p>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Modal for entering exact value or text log from Dashboard */}
      <HabitLogModal
        isOpen={Boolean(activeLogHabit)}
        habit={activeLogHabit}
        date={todayStr}
        onClose={() => setActiveLogHabit(null)}
        onSave={handleModalSave}
      />
    </div>
  );
};

export default HabitSection;
