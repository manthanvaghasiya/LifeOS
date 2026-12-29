import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const toKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const WeeklyRoutineCard = ({ routines = [], todayStr, onToggleRoutine }) => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedKey, setSelectedKey] = useState(todayStr);

  const weekDays = useMemo(() => {
    const now = new Date();
    const dow = now.getDay(); // 0=Sun..6=Sat
    const mondayDiff = dow === 0 ? -6 : 1 - dow;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayDiff + weekOffset * 7);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return { label: DAY_LABELS[i], num: d.getDate(), key: toKey(d), monthLabel: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
    });
  }, [weekOffset]);

  const monthHeading = weekDays[3]?.monthLabel || '';
  const visibleRoutines = routines.slice(0, 4);

  return (
    <div className="col-span-12 lg:col-span-4 bento-card p-5 sm:p-6 flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-bold text-[#141522] dark:text-white">{monthHeading}</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            className="w-7 h-7 rounded-full bento-tint flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#2563EB]"
            aria-label="Previous week"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            className="w-7 h-7 rounded-full bento-tint flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#2563EB]"
            aria-label="Next week"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* 7-Day Interactive Strip with Real Completion Dots */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekDays.map((day) => {
          const active = day.key === selectedKey;
          const isToday = day.key === todayStr;
          const doneCount = routines.filter((r) => r.completedDates?.includes(day.key)).length;
          const allDone = routines.length > 0 && doneCount >= routines.length;
          const someDone = doneCount > 0 && !allDone;
          return (
            <button
              key={day.key}
              type="button"
              onClick={() => setSelectedKey(day.key)}
              aria-label={`${day.label} ${day.num}${doneCount > 0 ? `, ${doneCount} completed` : ''}`}
              aria-pressed={active}
              className="flex flex-col items-center gap-1 py-1 group"
            >
              <span className="text-[10px] font-semibold text-ink-muted">{day.label}</span>
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold tabular transition-all duration-150 ${
                  active
                    ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_rgba(37,99,235,0.35)] scale-[1.04]'
                    : isToday
                    ? 'bg-[#EEF3FB] dark:bg-[#1D2638] text-[#2563EB]'
                    : 'text-[#141522] dark:text-slate-300 group-hover:bg-[#EEF3FB] dark:group-hover:bg-[#1D2638]'
                }`}
              >
                {day.num}
              </span>
              <span
                className={`w-1.5 h-1.5 rounded-full transition-colors ${
                  allDone
                    ? 'bg-[#2DD4BF]'
                    : someDone
                    ? 'bg-[#2563EB]/70'
                    : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Dotted Timeline Rows */}
      <div className="relative space-y-2.5 pl-4 pt-1 border-l-2 border-dotted border-[#2563EB]/30 ml-1.5">
        {visibleRoutines.length > 0 ? visibleRoutines.map((item) => {
          const done = item.completedDates?.includes(selectedKey);
          return (
            <div key={item._id} className="relative flex items-center justify-between gap-2">
              <span className={`absolute -left-[22px] w-2.5 h-2.5 rounded-full border-2 ${
                done ? 'bg-[#2DD4BF] border-[#2DD4BF]' : 'bg-white dark:bg-[#161C29] border-[#2563EB]'
              }`} />
              <div className="min-w-0">
                <div className={`text-[12.5px] font-semibold truncate ${done ? 'line-through text-slate-400' : 'text-[#141522] dark:text-slate-100'}`}>
                  {item.title}
                </div>
                <div className="text-[10px] text-slate-400">{item.category || 'Routine'}</div>
              </div>
              <button
                type="button"
                onClick={() => onToggleRoutine(item, selectedKey)}
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  done ? 'bg-[#2DD4BF]/20 text-[#0D9488] dark:text-[#2DD4BF]' : 'bento-tint text-slate-400 hover:text-[#2563EB]'
                }`}
                aria-label={`Toggle ${item.title}`}
              >
                <Check size={12} strokeWidth={2.5} />
              </button>
            </div>
          );
        }) : (
          <div className="text-[12px] text-slate-400 py-3">No daily routine blocks yet.</div>
        )}
      </div>
    </div>
  );
};

export default WeeklyRoutineCard;
