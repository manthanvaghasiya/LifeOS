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

  // Helper to format dates for headers
  const formatHeaderDate = (dateStr) => {
    const d = new Date(`${dateStr}T00:00:00`);
    return {
      day: d.toLocaleDateString('en-US', { weekday: 'short' }),
      date: d.getDate()
    };
  };

  // Calculate Monthly Progress based on the currently viewed month context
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

    const sizeClass = compact ? 'h-8 min-w-[2rem]' : 'h-9 min-w-[2.25rem]';

    if (type === 'boolean') {
      const isCompleted = summary.status === 'completed';
      return (
        <button
          onClick={() => !isFuture && toggleHabitDate(habit._id, date)}
          disabled={isFuture}
          title={summary.tooltip}
          className={`${compact ? 'w-8 h-8' : 'w-9 h-9'} rounded-full flex items-center justify-center transition-all duration-300 mx-auto relative
            ${isFuture
              ? 'bg-gray-50 dark:bg-gray-900/50 opacity-30 cursor-not-allowed'
              : isCompleted
                ? 'bg-emerald-500 text-white shadow-md shadow-emerald-200 dark:shadow-none scale-105'
                : 'bg-gray-100 dark:bg-gray-800 text-transparent hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
        >
          <Check className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} strokeWidth={4} />
        </button>
      );
    }

    // Quantifiable ('target' / 'limit') or 'text' cell
    let cellStyle = 'bg-gray-100 dark:bg-gray-800 text-gray-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 hover:text-indigo-600';
    if (isFuture) {
      cellStyle = 'bg-gray-50 dark:bg-gray-900/50 text-gray-300 opacity-30 cursor-not-allowed';
    } else if (summary.status === 'completed') {
      cellStyle = 'bg-emerald-500 text-white shadow-md shadow-emerald-200 dark:shadow-none hover:bg-emerald-600';
    } else if (summary.status === 'partial') {
      cellStyle = 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-700 hover:bg-indigo-200/70';
    } else if (summary.status === 'over') {
      cellStyle = 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700 hover:bg-rose-200/70';
    }

    return (
      <button
        onClick={() => !isFuture && openLogModal(habit, date)}
        disabled={isFuture}
        title={isFuture ? '' : summary.tooltip}
        className={`${sizeClass} px-1.5 rounded-xl flex items-center justify-center transition-all duration-200 mx-auto text-[10px] font-bold tracking-tight ${cellStyle}`}
      >
        {summary.status === 'empty' ? (
          type === 'text' ? <FileText className="w-3.5 h-3.5 opacity-60" /> : <Plus className="w-3.5 h-3.5 opacity-60" />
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

    let badgeColor = 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 border-indigo-100 dark:border-indigo-800';
    if (type === 'limit') {
      badgeColor = 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60';
    } else if (type === 'text') {
      badgeColor = 'bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-300 border-violet-100 dark:border-violet-800';
    }

    return (
      <div className="space-y-1 mt-1">
        {(badgeLabel || weeklyAvg) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {badgeLabel && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badgeColor}`}>
                {badgeLabel}
              </span>
            )}
            {weeklyAvg && (
              <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-md">
                Avg: {weeklyAvg.formatted}
              </span>
            )}
          </div>
        )}
        {todayLog?.text && (
          <p className="text-[11px] text-gray-500 dark:text-gray-400 italic truncate max-w-[230px]">
            &ldquo;{todayLog.text}&rdquo;
          </p>
        )}
      </div>
    );
  };

  const dateRangeText = `${new Date(`${weekDays[0]}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${new Date(`${weekDays[6]}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  return (
    <div className="bg-white dark:bg-gray-900/60 rounded-[2rem] shadow-xl shadow-gray-200/50 dark:shadow-none border border-gray-100 dark:border-gray-800 overflow-hidden flex flex-col">

      {/* --- HEADER (Shared) --- */}
      <div className="p-6 border-b border-gray-50 dark:border-gray-800 flex flex-col sm:flex-row justify-between items-center gap-4 bg-white dark:bg-transparent">
        <h3 className="font-bold text-gray-900 dark:text-white text-lg">Weekly Grid</h3>
        <div className="flex items-center gap-4 bg-gray-50 dark:bg-gray-800 px-2 py-1.5 rounded-full border border-gray-100 dark:border-gray-700">
          <button onClick={handlePrevWeek} className="p-1.5 hover:bg-white dark:hover:bg-gray-700 hover:shadow-sm rounded-full transition text-gray-500 dark:text-gray-400"><ChevronLeft className="w-4 h-4" /></button>
          <span className="text-xs font-bold text-gray-600 dark:text-gray-300 min-w-[90px] text-center">{dateRangeText}</span>
          <button onClick={handleNextWeek} className="p-1.5 hover:bg-white dark:hover:bg-gray-700 hover:shadow-sm rounded-full transition text-gray-500 dark:text-gray-400"><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      {/* --- MOBILE VIEW (Cards) --- */}
      <div className="md:hidden flex flex-col divide-y divide-gray-50 dark:divide-gray-800">
        {habits.length > 0 ? habits.map((habit) => {
          const stats = getMonthlyStats(habit);

          return (
            <div key={habit._id} className="p-5 flex flex-col gap-4">
              {/* Top Row: Title & Actions */}
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <h4 className="font-bold text-gray-900 dark:text-white text-base truncate">{habit.title}</h4>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-gray-400 font-medium bg-gray-50 dark:bg-gray-800 px-2 py-0.5 rounded-md border border-gray-100 dark:border-gray-700">
                      Target: {habit.target}/mo
                    </span>
                    <span className="text-xs text-indigo-500 font-bold">
                      {stats.count} Done
                    </span>
                  </div>
                  {renderHabitBadges(habit)}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => handleEdit(habit)} className="p-2 text-gray-400 hover:text-indigo-500 bg-gray-50 dark:bg-gray-800 rounded-lg transition"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => deleteHabit(habit._id)} className="p-2 text-gray-400 hover:text-red-500 bg-gray-50 dark:bg-gray-800 rounded-lg transition"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>

              {/* Bottom Row: Days Grid */}
              <div className="grid grid-cols-7 gap-1">
                {weekDays.map((date) => {
                  const { day } = formatHeaderDate(date);
                  const isToday = date === today;

                  return (
                    <div key={date} className="flex flex-col items-center gap-2">
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${isToday ? 'text-indigo-500' : 'text-gray-400'}`}>{day.charAt(0)}</span>
                      {renderDayCell(habit, date, { compact: true })}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }) : (
          <div className="py-12 text-center text-gray-400 text-sm font-medium">No habits being tracked this week.</div>
        )}
      </div>

      {/* --- DESKTOP VIEW (Table) --- */}
      <div className="hidden md:block overflow-x-auto custom-scrollbar">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-gray-50 dark:border-gray-800 text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider">
              <th className="p-5 w-1/3">Habit</th>
              {weekDays.map((date) => {
                const { day, date: dateNum } = formatHeaderDate(date);
                const isToday = date === today;
                return (
                  <th key={date} className="p-3 text-center min-w-[64px]">
                    <div className={`flex flex-col items-center justify-center p-2 rounded-xl transition-colors ${isToday ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'text-gray-500 dark:text-gray-400'}`}>
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">{day}</span>
                      <span className="text-sm font-black">{dateNum}</span>
                    </div>
                  </th>
                );
              })}
              <th className="p-5 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {habits.map((habit) => {
              const stats = getMonthlyStats(habit);
              return (
                <tr key={habit._id} className="group hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition border-b border-gray-50 dark:border-gray-800 last:border-0">

                  {/* Habit Name Cell */}
                  <td className="p-5">
                    <p className="font-bold text-gray-800 dark:text-gray-200 text-base">{habit.title}</p>
                    {renderHabitBadges(habit)}
                    <div className="flex items-center gap-2 mt-2">
                      <div className="h-1.5 w-16 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${stats.percentage}%` }}></div>
                      </div>
                      <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">
                        {stats.count}/{habit.target} <span className="text-[9px] opacity-70 uppercase">Month</span>
                      </span>
                    </div>
                  </td>

                  {/* Day Log / Checkboxes */}
                  {weekDays.map((date) => (
                    <td key={date} className="p-2 text-center">
                      {renderDayCell(habit, date)}
                    </td>
                  ))}

                  {/* Actions */}
                  <td className="p-5 text-center">
                    <div className="flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => handleEdit(habit)} className="p-2 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-gray-700 rounded-lg transition"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() => deleteHabit(habit._id)} className="p-2 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-white dark:hover:bg-gray-700 rounded-lg transition"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {habits.length === 0 && (
              <tr><td colSpan={9} className="py-12 text-center text-gray-400 text-sm font-medium">No habits being tracked this week.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default HabitGrid;
