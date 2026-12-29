import React from 'react';
import {
  ChevronLeft, ChevronRight, Pencil, Trash2, Check, Plus, FileText,
  Flame, CheckCircle2, TrendingUp, TrendingDown
} from 'lucide-react';
import { Card, Badge, Button, ProgressBar, EmptyState } from '../ui/ds';
import {
  getHabitTrackingType,
  getHabitDailySummary,
  getHabitBadgeLabel,
  getWeeklyHabitAverage,
  getHabitLog,
} from '../../utils/habitUtils';

const TYPE_META = {
  boolean: { icon: CheckCircle2, bg: 'bg-accent-soft text-accent' },
  target: { icon: TrendingUp, bg: 'bg-positive-soft text-positive' },
  limit: { icon: TrendingDown, bg: 'bg-warning-soft text-warning' },
  text: { icon: FileText, bg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
};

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

  const renderDayDot = (habit, date, { compact = false } = {}) => {
    const type = getHabitTrackingType(habit);
    const summary = getHabitDailySummary(habit, date);
    const isFuture = date > today;
    const isToday = date === today;
    const { day } = formatHeaderDate(date);

    if (type === 'boolean') {
      const isCompleted = summary.status === 'completed';
      return (
        <div key={date} className="flex flex-col items-center gap-1">
          <span className={`text-[9.5px] font-semibold uppercase ${isToday ? 'text-accent' : 'text-ink-muted'}`}>
            {day.charAt(0)}
          </span>
          <button
            type="button"
            onClick={() => !isFuture && toggleHabitDate(habit._id, date)}
            disabled={isFuture}
            title={summary.tooltip}
            aria-label={`${habit.title} on ${date}: ${isCompleted ? 'completed' : 'incomplete'}`}
            className={`${compact ? 'w-9 h-9' : 'w-8 h-8'} rounded-full flex items-center justify-center transition-all duration-150 active:scale-90 ${
              isFuture
                ? 'bg-subtle/60 opacity-35 cursor-not-allowed'
                : isCompleted
                ? 'bg-emerald-500 text-white shadow-xs'
                : isToday
                ? 'bg-surface border-2 border-accent/60 text-transparent hover:bg-accent-soft'
                : 'bg-subtle text-transparent hover:bg-accent-soft hover:text-accent/50'
            }`}
          >
            <Check className="w-3.5 h-3.5" strokeWidth={3} />
          </button>
        </div>
      );
    }

    let cellStyle = 'bg-subtle text-ink-muted hover:bg-accent-soft hover:text-accent';
    if (isFuture) {
      cellStyle = 'bg-subtle/60 text-ink-muted/40 opacity-35 cursor-not-allowed';
    } else if (summary.status === 'completed') {
      cellStyle = 'bg-emerald-500 text-white shadow-xs';
    } else if (summary.status === 'partial') {
      cellStyle = 'bg-accent-soft text-accent border border-accent/30';
    } else if (summary.status === 'over') {
      cellStyle = 'bg-negative-soft text-negative border border-negative/30';
    } else if (isToday) {
      cellStyle = 'bg-surface border-2 border-accent/60 text-accent hover:bg-accent-soft';
    }

    return (
      <div key={date} className="flex flex-col items-center gap-1">
        <span className={`text-[9.5px] font-semibold uppercase ${isToday ? 'text-accent' : 'text-ink-muted'}`}>
          {day.charAt(0)}
        </span>
        <button
          type="button"
          onClick={() => !isFuture && openLogModal(habit, date)}
          disabled={isFuture}
          title={isFuture ? '' : summary.tooltip}
          aria-label={`Log ${habit.title} for ${date}`}
          className={`${compact ? 'w-9 h-9' : 'w-8 h-8'} num rounded-full flex items-center justify-center transition-all duration-150 text-[9.5px] font-bold active:scale-90 ${cellStyle}`}
        >
          {summary.status === 'empty' ? (
            type === 'text' ? <FileText className="w-3 h-3 opacity-70" /> : <Plus className="w-3 h-3 opacity-70" />
          ) : (
            <Check className="w-3.5 h-3.5" strokeWidth={3} />
          )}
        </button>
      </div>
    );
  };

  const renderMobileDayCell = (habit, date) => {
    const type = getHabitTrackingType(habit);
    const summary = getHabitDailySummary(habit, date);
    const isFuture = date > today;

    if (type === 'boolean') {
      const isCompleted = summary.status === 'completed';
      return (
        <button
          type="button"
          onClick={() => !isFuture && toggleHabitDate(habit._id, date)}
          disabled={isFuture}
          title={summary.tooltip}
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-all mx-auto active:scale-95 ${
            isFuture
              ? 'bg-subtle/60 opacity-35 cursor-not-allowed'
              : isCompleted
              ? 'bg-emerald-500 text-white shadow-sm'
              : 'bg-subtle text-transparent hover:bg-accent-soft'
          }`}
        >
          <Check className="w-3.5 h-3.5" strokeWidth={3.5} />
        </button>
      );
    }

    let cellStyle = 'bg-subtle text-ink-muted hover:bg-accent-soft hover:text-accent';
    if (isFuture) cellStyle = 'bg-subtle/60 opacity-35 cursor-not-allowed';
    else if (summary.status === 'completed') cellStyle = 'bg-emerald-500 text-white shadow-sm';
    else if (summary.status === 'partial') cellStyle = 'bg-accent-soft text-accent border border-accent/30';
    else if (summary.status === 'over') cellStyle = 'bg-negative-soft text-negative border border-negative/30';

    return (
      <button
        type="button"
        onClick={() => !isFuture && openLogModal(habit, date)}
        disabled={isFuture}
        className={`h-9 min-w-[2.1rem] num px-1.5 rounded-xl flex items-center justify-center mx-auto text-[10.5px] font-semibold active:scale-95 ${cellStyle}`}
      >
        {summary.status === 'empty' ? (
          type === 'text' ? <FileText className="w-3.5 h-3.5 opacity-70" /> : <Plus className="w-3.5 h-3.5 opacity-70" />
        ) : (
          <span className="truncate max-w-[48px]">{summary.shortLabel || '✓'}</span>
        )}
      </button>
    );
  };

  const dateRangeText = `${new Date(`${weekDays[0]}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date(`${weekDays[6]}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15.5px] font-semibold text-ink leading-tight">Active Habits</h3>
          <p className="text-[12px] text-ink-muted mt-0.5">Click any day dot or use the 1-click button to log today.</p>
        </div>

        <div className="flex items-center gap-1.5 bg-surface p-1 rounded-full border border-line">
          <button
            type="button"
            onClick={handlePrevWeek}
            aria-label="Previous week"
            className="w-8 h-8 rounded-full hover:bg-subtle transition flex items-center justify-center text-ink-secondary hover:text-accent"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="num text-[12px] font-semibold text-ink min-w-[100px] text-center">
            {dateRangeText}
          </span>
          <button
            type="button"
            onClick={handleNextWeek}
            aria-label="Next week"
            className="w-8 h-8 rounded-full hover:bg-subtle transition flex items-center justify-center text-ink-secondary hover:text-accent"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {habits.length === 0 ? (
        <Card>
          <EmptyState
            icon={CheckCircle2}
            title="No habits tracked yet"
            description="Start your first daily check-in, target, limit, or journal habit."
            action={onNewHabit && (
              <Button leftIcon={Plus} onClick={onNewHabit}>New Habit</Button>
            )}
          />
        </Card>
      ) : (
        <>
          {/* DESKTOP TACTILE 2–3 COLUMN CARD GRID */}
          <div className="hidden lg:grid lg:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
            {habits.map((habit) => {
              const type = getHabitTrackingType(habit);
              const meta = TYPE_META[type] || TYPE_META.boolean;
              const Icon = meta.icon;
              const stats = getMonthlyStats(habit);
              const badgeLabel = getHabitBadgeLabel(habit);
              const weeklyAvg = getWeeklyHabitAverage(habit, weekDays);
              const todaySummary = getHabitDailySummary(habit, today);
              const todayLog = getHabitLog(habit, today);
              const isTodayDone = todaySummary.status === 'completed';

              return (
                <Card
                  key={habit._id}
                  padding="md"
                  className={`group flex flex-col justify-between gap-4 h-full transition-all duration-150 ${
                    isTodayDone
                      ? 'border-positive/30 bg-positive-soft/15'
                      : 'hover:border-accent/40 hover:shadow-elevated'
                  }`}
                >
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.bg}`}>
                        <Icon className="w-[18px] h-[18px]" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-semibold text-[14.5px] text-ink leading-snug truncate" title={habit.title}>
                          {habit.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {(habit.streak || 0) > 0 && (
                            <Badge tone="warning" className="num text-[10px]">
                              <Flame className="w-3 h-3" /> {habit.streak}d
                            </Badge>
                          )}
                          {badgeLabel && (
                            <Badge tone="neutral" className="text-[10px]">{badgeLabel}</Badge>
                          )}
                          {weeklyAvg && (
                            <span className="num text-[10.5px] text-ink-muted font-medium">
                              Avg {weeklyAvg.formatted}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEdit(habit)}
                        aria-label={`Edit ${habit.title}`}
                        className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHabit(habit._id)}
                        aria-label={`Delete ${habit.title}`}
                        className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 7-Day Mini Consistency Dots */}
                  <div className="flex items-center justify-between gap-1 px-1 py-2.5 rounded-xl bg-subtle/50 border border-line/70">
                    {weekDays.map((date) => renderDayDot(habit, date))}
                  </div>

                  {todayLog?.text && (
                    <p className="text-[11.5px] text-ink-muted italic truncate -mt-1">
                      &ldquo;{todayLog.text}&rdquo;
                    </p>
                  )}

                  {/* Progress Bar + 1-Click Check/Log Button */}
                  <div className="space-y-2.5 pt-1">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="num text-ink-secondary font-medium">
                          {stats.count}/{stats.target} days this month
                        </span>
                        <span className={`num font-semibold ${stats.percentage >= 100 ? 'text-positive' : 'text-ink'}`}>
                          {stats.percentage}%
                        </span>
                      </div>
                      <ProgressBar
                        value={stats.percentage}
                        tone={stats.percentage >= 100 ? 'positive' : 'accent'}
                        label={`${habit.title} monthly progress`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        type === 'boolean'
                          ? toggleHabitDate(habit._id, today)
                          : openLogModal(habit, today)
                      }
                      className={`w-full h-9 rounded-xl text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.98] ${
                        isTodayDone
                          ? 'bg-positive-soft text-positive border border-positive/25 hover:opacity-90'
                          : 'bg-accent hover:bg-accent-hover text-white shadow-xs'
                      }`}
                    >
                      {isTodayDone ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={3} />
                          <span>{type === 'boolean' ? 'Done Today' : `Logged · ${todaySummary.shortLabel || '✓'}`}</span>
                        </>
                      ) : type === 'boolean' ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                          <span>Mark Done</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Log Today</span>
                        </>
                      )}
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* MOBILE & TABLET VIEW (UNCHANGED UX) */}
          <Card padding="none" className="lg:hidden overflow-hidden divide-y divide-line">
            {habits.map((habit) => {
              const stats = getMonthlyStats(habit);
              const badgeLabel = getHabitBadgeLabel(habit);
              const todayLog = getHabitLog(habit, today);

              return (
                <div key={habit._id} className="p-4 flex flex-col gap-3.5">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h4 className="font-semibold text-ink text-[14.5px] truncate">{habit.title}</h4>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="num text-[11px] text-ink-secondary font-medium bg-subtle px-2 py-0.5 rounded-md">
                          Target: {stats.target}/mo
                        </span>
                        <span className="num text-[11px] text-accent font-semibold">
                          {stats.count} done
                        </span>
                        {badgeLabel && (
                          <Badge tone="accent" className="text-[10px]">{badgeLabel}</Badge>
                        )}
                      </div>
                      {todayLog?.text && (
                        <p className="text-[11px] text-ink-muted italic truncate mt-1">&ldquo;{todayLog.text}&rdquo;</p>
                      )}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEdit(habit)}
                        aria-label={`Edit ${habit.title}`}
                        className="w-9 h-9 flex items-center justify-center text-ink-muted hover:text-accent bg-subtle rounded-xl"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHabit(habit._id)}
                        aria-label={`Delete ${habit.title}`}
                        className="w-9 h-9 flex items-center justify-center text-ink-muted hover:text-negative bg-subtle rounded-xl"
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
                          <span className={`text-[10px] font-semibold uppercase ${isToday ? 'text-accent' : 'text-ink-muted'}`}>
                            {day.charAt(0)}
                          </span>
                          {renderMobileDayCell(habit, date)}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </Card>
        </>
      )}
    </div>
  );
};

export default HabitGrid;
