import React, { useState } from 'react';
import {
  ChevronLeft, ChevronRight, Pencil, Trash2, Check, Plus, FileText,
  Flame, CheckCircle2, Sunrise, Sun, Moon
} from 'lucide-react';

const HABIT_SECTIONS = [
  {
    id: 'morning',
    label: 'Morning',
    hint: 'Start your day right',
    icon: Sunrise,
    pill: 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
  },
  {
    id: 'anytime',
    label: 'Day / Anytime',
    hint: 'Complete anytime today',
    icon: Sun,
    pill: 'bg-sky-50 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
  },
  {
    id: 'night',
    label: 'End of Day',
    hint: 'Evening / bedtime check',
    icon: Moon,
    pill: 'bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25',
  },
];
import { Card, Button, EmptyState } from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { Haptics } from '../../utils/haptics';
import {
  getHabitTrackingType,
  getHabitDailySummary,
  getHabitBadgeLabel,
  getWeeklyHabitAverage,
  getHabitLog,
} from '../../utils/habitUtils';

const HabitGrid = ({
  habits,
  weekDays,
  today,
  handlePrevWeek,
  handleNextWeek,
  toggleHabitDate,
  openLogModal,
  handleEdit,
  deleteHabit,
  onNewHabit,
}) => {
  const [actionHabit, setActionHabit] = useState(null);
  const [slotFilter, setSlotFilter] = useState('all');

  const groupedSections = HABIT_SECTIONS.map((sec) => {
    const items = habits.filter((h) => (h.timeOfDay || 'anytime') === sec.id);
    const doneToday = items.filter((h) => getHabitDailySummary(h, today).status === 'completed').length;
    return { ...sec, items, doneToday };
  }).filter((sec) => sec.items.length > 0 && (slotFilter === 'all' || slotFilter === sec.id));

  const markSectionDoneToday = (items) => {
    const pendingBoolean = items.filter(
      (h) => getHabitTrackingType(h) === 'boolean' && getHabitDailySummary(h, today).status !== 'completed'
    );
    if (pendingBoolean.length === 0) return;
    Haptics.success();
    pendingBoolean.forEach((h) => toggleHabitDate(h._id, today));
  };

  const formatHeaderDate = (dateStr) => {
    const d = new Date(`${dateStr}T00:00:00`);
    return {
      day: d.toLocaleDateString('en-US', { weekday: 'short' }),
      date: d.getDate(),
    };
  };

  const getMonthlyStats = (habit) => {
    const referenceDate = weekDays.length > 0 ? new Date(`${weekDays[0]}T00:00:00`) : new Date();
    const monthPrefix = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}`;
    const currentMonthCount = habit.completedDates.filter((d) => d.startsWith(monthPrefix)).length;
    const target = habit.target > 0 ? habit.target : 21;
    const percentage = Math.min(Math.round((currentMonthCount / target) * 100), 100);
    return { count: currentMonthCount, target, percentage };
  };

  const renderDayCell = (habit, date, { compact = false } = {}) => {
    const type = getHabitTrackingType(habit);
    const summary = getHabitDailySummary(habit, date);
    const isFuture = date > today;
    const isToday = date === today;
    const btnSize = compact ? 'w-8 h-8' : 'w-9 h-9';

    if (type === 'boolean') {
      const isCompleted = summary.status === 'completed';
      return (
        <button
          type="button"
          onClick={() => !isFuture && toggleHabitDate(habit._id, date)}
          disabled={isFuture}
          title={summary.tooltip}
          aria-label={`${habit.title} on ${date}: ${isCompleted ? 'completed' : 'incomplete'}`}
          className={`${btnSize} rounded-full flex items-center justify-center transition-all duration-150 mx-auto active:scale-95 ${
            isFuture
              ? 'bg-subtle/60 opacity-35 cursor-not-allowed'
              : isCompleted
              ? 'bg-emerald-500 text-white shadow-sm'
              : isToday
              ? 'bg-surface border-2 border-accent/55 text-transparent hover:bg-accent-soft hover:text-accent/60'
              : 'bg-subtle text-transparent hover:bg-accent-soft hover:text-accent/50'
          }`}
        >
          <Check className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} strokeWidth={3.5} />
        </button>
      );
    }

    let cellStyle = 'bg-subtle text-ink-muted hover:bg-accent-soft hover:text-accent';
    if (isFuture) {
      cellStyle = 'bg-subtle/60 text-ink-muted/40 opacity-35 cursor-not-allowed';
    } else if (summary.status === 'completed') {
      cellStyle = 'bg-emerald-500 text-white shadow-sm hover:bg-emerald-600';
    } else if (summary.status === 'partial') {
      cellStyle = 'bg-accent-soft text-accent border border-accent/30 hover:border-accent/60';
    } else if (summary.status === 'over') {
      cellStyle = 'bg-negative-soft text-negative border border-negative/30 hover:border-negative/60';
    } else if (isToday) {
      cellStyle = 'bg-surface border-2 border-accent/55 text-accent hover:bg-accent-soft';
    }

    return (
      <button
        type="button"
        onClick={() => !isFuture && openLogModal(habit, date)}
        disabled={isFuture}
        title={isFuture ? '' : summary.tooltip}
        aria-label={`Log ${habit.title} for ${date}`}
        className={`${compact ? 'h-8 min-w-[2rem]' : 'h-9 min-w-[2.25rem]'} num px-1.5 rounded-xl flex items-center justify-center transition-all duration-150 mx-auto text-[10.5px] font-semibold tracking-tight active:scale-95 ${cellStyle}`}
      >
        {summary.status === 'empty' ? (
          type === 'text' ? <FileText className="w-3.5 h-3.5 opacity-70" /> : <Plus className="w-3.5 h-3.5 opacity-70" />
        ) : (
          <span className="truncate max-w-[48px]">{summary.shortLabel || '✓'}</span>
        )}
      </button>
    );
  };

  const renderHabitBadges = (habit, { showStreak = true } = {}) => {
    const badgeLabel = getHabitBadgeLabel(habit);
    const type = getHabitTrackingType(habit);
    const weeklyAvg = getWeeklyHabitAverage(habit, weekDays);
    const todayLog = getHabitLog(habit, today);

    let badgeColor = 'bg-accent-soft text-accent border-accent/20';
    if (type === 'limit') {
      badgeColor = 'bg-warning-soft text-warning border-warning/25';
    } else if (type === 'text') {
      badgeColor = 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20';
    }

    return (
      <div className="space-y-1 mt-1">
        {(badgeLabel || weeklyAvg || (showStreak && (habit.streak || 0) > 0)) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {showStreak && (habit.streak || 0) > 0 && (
              <span className="num inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-warning bg-warning-soft border border-warning/25 px-1.5 py-0.5 rounded-md">
                <Flame className="w-3 h-3" /> {habit.streak}d
              </span>
            )}
            {badgeLabel && (
              <span className={`text-[10.5px] font-medium px-2 py-0.5 rounded-md border ${badgeColor}`}>
                {badgeLabel}
              </span>
            )}
            {weeklyAvg && (
              <span className="num text-[10.5px] font-medium text-ink-secondary bg-subtle px-2 py-0.5 rounded-md">
                Avg: {weeklyAvg.formatted}
              </span>
            )}
          </div>
        )}
        {todayLog?.text && (
          <p className="text-[11px] text-ink-muted italic truncate max-w-[260px]">
            &ldquo;{todayLog.text}&rdquo;
          </p>
        )}
      </div>
    );
  };

  const dateRangeText = `${new Date(`${weekDays[0]}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date(`${weekDays[6]}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  return (
    <Card padding="none" className="overflow-hidden flex flex-col">
      {/* HEADER */}
      <div className="p-4 sm:px-6 sm:py-4 border-b border-line space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h3 className="font-bold text-ink text-[16px] tracking-tight">Weekly Grid</h3>
            <p className="text-[12px] text-ink-muted mt-0.5">Grouped by Morning, Day / Anytime, and End of Day.</p>
          </div>

          <div className="flex items-center gap-1.5 bg-subtle p-1 rounded-full border border-line">
            <button
              type="button"
              onClick={handlePrevWeek}
              aria-label="Previous week"
              className="w-8 h-8 rounded-full hover:bg-surface hover:shadow-xs transition flex items-center justify-center text-ink-secondary hover:text-accent"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="num text-[12px] font-semibold text-ink min-w-[98px] text-center">
              {dateRangeText}
            </span>
            <button
              type="button"
              onClick={handleNextWeek}
              aria-label="Next week"
              className="w-8 h-8 rounded-full hover:bg-surface hover:shadow-xs transition flex items-center justify-center text-ink-secondary hover:text-accent"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Time-of-Day Filter Pills */}
        {habits.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSlotFilter('all')}
              className={`h-7 px-3 rounded-full text-[11px] font-semibold border whitespace-nowrap transition-colors ${
                slotFilter === 'all'
                  ? 'bg-ink text-surface border-ink'
                  : 'bg-surface text-ink-secondary border-line hover:border-accent/40'
              }`}
            >
              All ({habits.length})
            </button>
            {HABIT_SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const count = habits.filter((h) => (h.timeOfDay || 'anytime') === sec.id).length;
              if (count === 0) return null;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSlotFilter(sec.id)}
                  className={`h-7 px-3 rounded-full text-[11px] font-semibold border whitespace-nowrap inline-flex items-center gap-1 transition-colors ${
                    slotFilter === sec.id
                      ? 'bg-accent text-white border-accent'
                      : 'bg-surface text-ink-secondary border-line hover:border-accent/40'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{sec.label} ({count})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {habits.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No habits being tracked this week"
          description="Start your first daily check-in, target, limit, or journal habit."
          action={onNewHabit && (
            <Button leftIcon={Plus} onClick={onNewHabit}>New Habit</Button>
          )}
        />
      ) : (
        <>
          {/* DESKTOP VIEW — Old Classic Weekly Table Grid (lg+) */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-line text-ink-muted text-[10.5px] font-semibold uppercase tracking-wider">
                  <th className="py-3 pl-5 pr-3 w-[28%] min-w-[165px]">Habit</th>
                  {weekDays.map((date) => {
                    const { day, date: dateNum } = formatHeaderDate(date);
                    const isToday = date === today;
                    return (
                      <th key={date} className="py-2.5 px-1 text-center min-w-[46px]">
                        <div
                          className={`inline-flex flex-col items-center justify-center w-10 py-1.5 rounded-xl transition-colors ${
                            isToday
                              ? 'bg-accent text-white shadow-[0_6px_14px_rgba(37,99,235,0.28)]'
                              : 'text-ink-secondary'
                          }`}
                        >
                          <span className="text-[9px] font-semibold uppercase tracking-wider opacity-85">
                            {day}
                          </span>
                          <span className="num text-[12.5px] font-bold leading-tight mt-0.5">
                            {dateNum}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                  <th className="py-3 px-2 text-center w-[70px]">Actions</th>
                </tr>
              </thead>
              <tbody className="text-[13px]">
                {groupedSections.map((sec) => {
                  const SecIcon = sec.icon;
                  const hasPendingBool = sec.items.some(
                    (h) => getHabitTrackingType(h) === 'boolean' && getHabitDailySummary(h, today).status !== 'completed'
                  );
                  return (
                    <React.Fragment key={sec.id}>
                      <tr className="bg-subtle/55 border-y border-line/70">
                        <td colSpan={9} className="py-2 pl-5 pr-4">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${sec.pill}`}>
                                <SecIcon className="w-3 h-3" /> {sec.label}
                              </span>
                              <span className="num text-[11px] font-semibold text-ink-muted">
                                {sec.doneToday}/{sec.items.length} done today
                              </span>
                            </div>
                            {hasPendingBool && (
                              <button
                                type="button"
                                onClick={() => markSectionDoneToday(sec.items)}
                                className="h-6 px-2.5 rounded-full bg-surface border border-line hover:border-positive hover:text-positive text-[10.5px] font-semibold text-ink-secondary inline-flex items-center gap-1 transition-colors"
                              >
                                <Check className="w-3 h-3" strokeWidth={2.8} /> Mark all done
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {sec.items.map((habit) => {
                        const stats = getMonthlyStats(habit);
                        return (
                          <tr
                            key={habit._id}
                            className="group hover:bg-subtle/45 transition-colors border-b border-line/70 last:border-0"
                          >
                            <td className="py-3 pl-5 pr-3">
                              <p className="font-semibold text-ink text-[13.5px] leading-snug">{habit.title}</p>
                              {renderHabitBadges(habit)}
                              <div className="flex items-center gap-2 mt-1.5">
                                <div className="h-1.5 w-16 bg-subtle rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${
                                      stats.percentage >= 100 ? 'bg-emerald-500' : 'bg-accent'
                                    }`}
                                    style={{ width: `${stats.percentage}%` }}
                                  />
                                </div>
                                <span className="num text-[10.5px] text-ink-muted font-medium whitespace-nowrap">
                                  {stats.count}/{stats.target} mo
                                </span>
                              </div>
                            </td>

                            {weekDays.map((date) => (
                              <td key={date} className="py-2 px-1 text-center">
                                {renderDayCell(habit, date, { compact: true })}
                              </td>
                            ))}

                            <td className="py-3 px-2 text-center">
                              <div className="flex justify-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={() => handleEdit(habit)}
                                  aria-label={`Edit ${habit.title}`}
                                  className="w-7 h-7 flex items-center justify-center text-ink-muted hover:text-accent hover:bg-surface rounded-lg transition"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteHabit(habit._id)}
                                  aria-label={`Delete ${habit.title}`}
                                  className="w-7 h-7 flex items-center justify-center text-ink-muted hover:text-negative hover:bg-surface rounded-lg transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* MOBILE & TABLET VIEW — Grouped Compact Habit Rows (< lg) */}
          <div className="lg:hidden flex flex-col">
            {groupedSections.map((sec) => {
              const SecIcon = sec.icon;
              const hasPendingBool = sec.items.some(
                (h) => getHabitTrackingType(h) === 'boolean' && getHabitDailySummary(h, today).status !== 'completed'
              );
              return (
                <div key={`m-${sec.id}`}>
                  <div className="px-4 py-2 bg-subtle/60 border-y border-line/70 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${sec.pill}`}>
                        <SecIcon className="w-3 h-3" /> {sec.label}
                      </span>
                      <span className="num text-[11px] font-semibold text-ink-muted">
                        {sec.doneToday}/{sec.items.length}
                      </span>
                    </div>
                    {hasPendingBool && (
                      <button
                        type="button"
                        onClick={() => markSectionDoneToday(sec.items)}
                        className="h-6 px-2.5 rounded-full bg-surface border border-line text-[10.5px] font-semibold text-ink-secondary inline-flex items-center gap-1 active:scale-95"
                      >
                        <Check className="w-3 h-3" strokeWidth={2.8} /> All Done
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-line">
                    {sec.items.map((habit) => {
                      const stats = getMonthlyStats(habit);
                      const type = getHabitTrackingType(habit);
                      const todaySummary = getHabitDailySummary(habit, today);
                      const isTodayDone = todaySummary.status === 'completed';

                      return (
                        <div key={habit._id} className="p-4 flex flex-col gap-3">
                          <div className="flex justify-between items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => { Haptics.light(); setActionHabit(habit); }}
                              className="min-w-0 text-left flex-1"
                            >
                              <h4 className="font-semibold text-ink text-[14.5px] truncate">{habit.title}</h4>
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span className="num text-[11px] text-ink-secondary font-medium bg-subtle px-2 py-0.5 rounded-md">
                                  {stats.count}/{stats.target} mo
                                </span>
                                <span className={`num text-[11px] font-semibold ${stats.percentage >= 100 ? 'text-positive' : 'text-accent'}`}>
                                  {stats.percentage}%
                                </span>
                                {(habit.streak || 0) > 0 && (
                                  <span className="num inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-warning bg-warning-soft px-1.5 py-0.5 rounded-md">
                                    <Flame className="w-2.5 h-2.5" /> {habit.streak}d
                                  </span>
                                )}
                              </div>
                              {renderHabitBadges(habit, { showStreak: false })}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (type === 'boolean') {
                                  if (!isTodayDone) Haptics.success();
                                  else Haptics.light();
                                  toggleHabitDate(habit._id, today);
                                } else {
                                  Haptics.light();
                                  openLogModal(habit, today);
                                }
                              }}
                              aria-label={isTodayDone ? `${habit.title} completed` : `Log ${habit.title}`}
                              className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 active:scale-90 transition-all ${
                                isTodayDone
                                  ? 'bg-emerald-500 text-white shadow-xs'
                                  : 'bg-accent-soft text-accent border border-accent/25'
                              }`}
                            >
                              {isTodayDone ? (
                                <Check className="w-5 h-5" strokeWidth={2.75} />
                              ) : type === 'boolean' ? (
                                <Check className="w-4 h-4 opacity-50" strokeWidth={2.5} />
                              ) : (
                                <Plus className="w-4 h-4" strokeWidth={2.5} />
                              )}
                            </button>
                          </div>

                          <div className="grid grid-cols-7 gap-1">
                            {weekDays.map((date) => {
                              const { day } = formatHeaderDate(date);
                              const isToday = date === today;
                              return (
                                <div key={date} className="flex flex-col items-center gap-1">
                                  <span className={`text-[10px] font-semibold uppercase tracking-wider ${isToday ? 'text-accent' : 'text-ink-muted'}`}>
                                    {day.charAt(0)}
                                  </span>
                                  {renderDayCell(habit, date)}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Habit Action Bottom Sheet */}
          <ModalBottomSheet
            isOpen={Boolean(actionHabit)}
            onClose={() => setActionHabit(null)}
            title={actionHabit?.title || 'Habit'}
            subtitle={actionHabit ? `${actionHabit.streak || 0}d active streak · ${getMonthlyStats(actionHabit).count}/${getMonthlyStats(actionHabit).target} this month` : ''}
          >
            {actionHabit && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = actionHabit;
                    setActionHabit(null);
                    openLogModal(target, today);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-accent text-white text-[14px] font-semibold flex items-center gap-3 active:scale-[0.985]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Log Value / Daily Note</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = actionHabit;
                    setActionHabit(null);
                    handleEdit(target);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-subtle border border-line text-ink text-[14px] font-semibold flex items-center gap-3 active:scale-[0.985]"
                >
                  <Pencil className="w-4 h-4 text-ink-secondary" />
                  <span>Edit Habit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = actionHabit._id;
                    setActionHabit(null);
                    deleteHabit(id);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-negative-soft border border-negative/25 text-negative text-[14px] font-semibold flex items-center gap-3 active:scale-[0.985]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Habit</span>
                </button>
              </div>
            )}
          </ModalBottomSheet>
        </>
      )}
    </Card>
  );
};

export default HabitGrid;
