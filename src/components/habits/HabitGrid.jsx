import React from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2, Check, Plus, FileText } from 'lucide-react';
import {
  getHabitTrackingType,
  getHabitDailySummary,
  getHabitBadgeLabel,
  getWeeklyHabitAverage,
  getHabitLog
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
  deleteHabit
}) => {
  const formatHeaderDate = (dateStr) => {
    const d = new Date(`${dateStr}T00:00:00`);
    return {
      day: d.toLocaleDateString('en-US', { weekday: 'short' }),
      date: d.getDate()
    };
  };

  const getMonthlyStats = (habit) => {
    const referenceDate = weekDays.length > 0 ? new Date(`${weekDays[0]}T00:00:00`) : new Date();
    const monthPrefix = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}`;
    const currentMonthCount = habit.completedDates.filter((d) => d.startsWith(monthPrefix)).length;
    const percentage = habit.target > 0 ? Math.min((currentMonthCount / habit.target) * 100, 100) : 0;
    return { count: currentMonthCount, percentage };
  };

  const renderDayCell = (habit, date, { compact = false } = {}) => {
    const type = getHabitTrackingType(habit);
    const summary = getHabitDailySummary(habit, date);
    const isFuture = new Date(date) > new Date();

    const sizeClass = compact ? 'h-9 min-w-[2.1rem]' : 'h-9 min-w-[2.25rem]';

    if (type === 'boolean') {
      const isCompleted = summary.status === 'completed';
      return (
        <button
          type="button"
          onClick={() => !isFuture && toggleHabitDate(habit._id, date)}
          disabled={isFuture}
          title={summary.tooltip}
          aria-label={`${habit.title} on ${date}: ${isCompleted ? 'completed' : 'incomplete'}`}
          className={`${compact ? 'w-9 h-9' : 'w-9 h-9'} rounded-full flex items-center justify-center transition-all duration-150 mx-auto active:scale-95 ${
            isFuture
              ? 'bg-subtle/60 opacity-35 cursor-not-allowed'
              : isCompleted
              ? 'bg-emerald-500 text-white shadow-sm'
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
    }

    return (
      <button
        type="button"
        onClick={() => !isFuture && openLogModal(habit, date)}
        disabled={isFuture}
        title={isFuture ? '' : summary.tooltip}
        aria-label={`Log ${habit.title} for ${date}`}
        className={`${sizeClass} num px-1.5 rounded-xl flex items-center justify-center transition-all duration-150 mx-auto text-[10.5px] font-semibold tracking-tight active:scale-95 ${cellStyle}`}
      >
        {summary.status === 'empty' ? (
          type === 'text' ? <FileText className="w-3.5 h-3.5 opacity-70" /> : <Plus className="w-3.5 h-3.5 opacity-70" />
        ) : (
          <span className="truncate max-w-[54px]">{summary.shortLabel || '✓'}</span>
        )}
      </button>
    );
  };

  const renderHabitBadges = (habit) => {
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
        {(badgeLabel || weeklyAvg) && (
          <div className="flex flex-wrap items-center gap-1.5">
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
          <p className="text-[11px] text-ink-muted italic truncate max-w-[230px]">
            &ldquo;{todayLog.text}&rdquo;
          </p>
        )}
      </div>
    );
  };

  const dateRangeText = `${new Date(`${weekDays[0]}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date(`${weekDays[6]}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  return (
    <div className="bento-card overflow-hidden flex flex-col">
      {/* HEADER */}
      <div className="p-5 sm:px-6 border-b border-line flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h3 className="font-bold text-ink text-[16px] tracking-tight">Weekly Grid</h3>
          <p className="text-[12px] text-ink-muted mt-0.5">Tap any day to check in or log a value.</p>
        </div>
        <div className="flex items-center gap-2 bg-subtle p-1 rounded-full border border-line">
          <button
            type="button"
            onClick={handlePrevWeek}
            aria-label="Previous week"
            className="w-8 h-8 rounded-full hover:bg-surface hover:shadow-xs transition flex items-center justify-center text-ink-secondary hover:text-accent"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="num text-[12px] font-semibold text-ink min-w-[96px] text-center">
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

      {/* MOBILE VIEW (Cards) */}
      <div className="md:hidden flex flex-col divide-y divide-line">
        {habits.length > 0 ? (
          habits.map((habit) => {
            const stats = getMonthlyStats(habit);
            return (
              <div key={habit._id} className="p-4 flex flex-col gap-3.5">
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <h4 className="font-semibold text-ink text-[14.5px] truncate">{habit.title}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="num text-[11px] text-ink-secondary font-medium bg-subtle px-2 py-0.5 rounded-md">
                        Target: {habit.target}/mo
                      </span>
                      <span className="num text-[11px] text-accent font-semibold">
                        {stats.count} done
                      </span>
                    </div>
                    {renderHabitBadges(habit)}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(habit)}
                      aria-label={`Edit ${habit.title}`}
                      className="w-9 h-9 flex items-center justify-center text-ink-muted hover:text-accent bg-subtle rounded-xl transition"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteHabit(habit._id)}
                      aria-label={`Delete ${habit.title}`}
                      className="w-9 h-9 flex items-center justify-center text-ink-muted hover:text-negative bg-subtle rounded-xl transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {weekDays.map((date) => {
                    const { day } = formatHeaderDate(date);
                    const isToday = date === today;
                    return (
                      <div key={date} className="flex flex-col items-center gap-1.5">
                        <span className={`text-[10px] font-semibold uppercase tracking-wider ${isToday ? 'text-accent' : 'text-ink-muted'}`}>
                          {day.charAt(0)}
                        </span>
                        {renderDayCell(habit, date, { compact: true })}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-12 text-center text-ink-muted text-[13px] font-medium">
            No habits being tracked this week.
          </div>
        )}
      </div>

      {/* DESKTOP VIEW (Table) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-line text-ink-muted text-[11px] font-semibold uppercase tracking-wider">
              <th className="py-3.5 px-6 w-[32%]">Habit</th>
              {weekDays.map((date) => {
                const { day, date: dateNum } = formatHeaderDate(date);
                const isToday = date === today;
                return (
                  <th key={date} className="py-3 px-1.5 text-center min-w-[58px]">
                    <div
                      className={`inline-flex flex-col items-center justify-center w-11 py-1.5 rounded-2xl transition-colors ${
                        isToday
                          ? 'bg-accent text-white shadow-[0_6px_14px_rgba(37,99,235,0.28)]'
                          : 'text-ink-secondary'
                      }`}
                    >
                      <span className="text-[9.5px] font-semibold uppercase tracking-wider opacity-85">{day}</span>
                      <span className="num text-[13px] font-bold leading-tight mt-0.5">{dateNum}</span>
                    </div>
                  </th>
                );
              })}
              <th className="py-3.5 px-4 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="text-[13.5px]">
            {habits.map((habit) => {
              const stats = getMonthlyStats(habit);
              return (
                <tr
                  key={habit._id}
                  className="group hover:bg-subtle/45 transition-colors border-b border-line/70 last:border-0"
                >
                  <td className="py-4 px-6">
                    <p className="font-semibold text-ink text-[14px]">{habit.title}</p>
                    {renderHabitBadges(habit)}
                    <div className="flex items-center gap-2 mt-2">
                      <div className="h-1.5 w-20 bg-subtle rounded-full overflow-hidden">
                        <div
                          className="h-full bg-accent rounded-full transition-all duration-300"
                          style={{ width: `${stats.percentage}%` }}
                        />
                      </div>
                      <span className="num text-[11px] text-ink-muted font-medium">
                        {stats.count}/{habit.target} mo
                      </span>
                    </div>
                  </td>

                  {weekDays.map((date) => (
                    <td key={date} className="p-2 text-center">
                      {renderDayCell(habit, date)}
                    </td>
                  ))}

                  <td className="py-4 px-4 text-center">
                    <div className="flex justify-center gap-1 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => handleEdit(habit)}
                        aria-label={`Edit ${habit.title}`}
                        className="w-8 h-8 flex items-center justify-center text-ink-muted hover:text-accent hover:bg-surface rounded-lg transition"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHabit(habit._id)}
                        aria-label={`Delete ${habit.title}`}
                        className="w-8 h-8 flex items-center justify-center text-ink-muted hover:text-negative hover:bg-surface rounded-lg transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {habits.length === 0 && (
              <tr>
                <td colSpan={9} className="py-12 text-center text-ink-muted text-[13px] font-medium">
                  No habits being tracked this week.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default HabitGrid;
