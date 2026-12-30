import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Check, ArrowUpRight } from 'lucide-react';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const toKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const WeeklyRoutineCard = ({ routines = [], todayStr, onToggleRoutine }) => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedKey, setSelectedKey] = useState(todayStr);

  const weekDays = useMemo(() => {
    const now = new Date();
    const dow = now.getDay();
    const mondayDiff = dow === 0 ? -6 : 1 - dow;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayDiff + weekOffset * 7);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return {
        label: DAY_LABELS[i],
        num: d.getDate(),
        key: toKey(d),
        monthLabel: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      };
    });
  }, [weekOffset]);

  const monthHeading = weekDays[3]?.monthLabel || '';
  const firstIncompleteIdx = routines.findIndex((r) => !r.completedDates?.includes(selectedKey));

  return (
    <div className="col-span-12 lg:col-span-4 h-full bento-card p-5 sm:p-6 flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h2 className="text-[15.5px] font-bold text-ink tracking-tight truncate">{monthHeading}</h2>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            className="w-7 h-7 rounded-full bg-subtle flex items-center justify-center text-ink-secondary hover:text-accent transition-colors"
            aria-label="Previous week"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            className="w-7 h-7 rounded-full bg-subtle flex items-center justify-center text-ink-secondary hover:text-accent transition-colors"
            aria-label="Next week"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* 7-Day Interactive Strip with Completion Dots */}
      <div className="grid grid-cols-7 gap-1 text-center shrink-0">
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
                className={`num w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold transition-all duration-150 ${
                  active
                    ? 'bg-accent text-white shadow-[0_6px_14px_rgba(37,99,235,0.32)] scale-[1.04]'
                    : isToday
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink group-hover:bg-subtle'
                }`}
              >
                {day.num}
              </span>
              <span
                className={`w-1.5 h-1.5 rounded-full transition-colors ${
                  allDone
                    ? 'bg-[#2DD4BF]'
                    : someDone
                    ? 'bg-accent/70'
                    : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Desktop Timeline Rail with Next-Up Highlight & Internal Scroll */}
      <div className="flex-1 overflow-y-auto max-h-[172px] pr-1">
        {routines.length > 0 ? (
          <div className="relative space-y-1.5 pl-5 border-l-2 border-dotted border-accent/25 ml-2 py-0.5">
            {routines.map((item, idx) => {
              const done = Boolean(item.completedDates?.includes(selectedKey));
              const isNextUp = selectedKey === todayStr && idx === firstIncompleteIdx;
              return (
                <div
                  key={item._id}
                  className={`group relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-all ${
                    isNextUp
                      ? 'bg-accent-soft/80 border border-accent/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]'
                      : 'hover:bg-white/60 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className={`absolute -left-[27px] w-2.5 h-2.5 rounded-full border-2 transition-all ${
                      done
                        ? 'bg-[#2DD4BF] border-[#2DD4BF]'
                        : isNextUp
                        ? 'bg-accent border-accent ring-4 ring-accent/20'
                        : 'bg-surface border-accent/60'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        title={item.title}
                        className={`text-[12.5px] font-semibold truncate ${
                          done ? 'line-through text-ink-muted' : 'text-ink'
                        }`}
                      >
                        {item.title}
                      </span>
                      {isNextUp && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-accent text-white shrink-0">
                          Next
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-ink-muted truncate">{item.category || 'Routine'}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleRoutine(item, selectedKey)}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-all active:scale-90 ${
                      done
                        ? 'bg-[#2DD4BF]/20 text-[#0D9488] dark:text-[#2DD4BF]'
                        : 'bg-subtle text-ink-muted hover:bg-accent hover:text-white'
                    }`}
                    aria-label={`Toggle ${item.title}`}
                  >
                    <Check size={12} strokeWidth={2.5} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-[12px] text-ink-muted py-4 text-center">No daily routine blocks yet.</div>
        )}
      </div>

      <Link
        to="/routine"
        className="pt-2.5 border-t border-line/70 flex items-center justify-between text-[11.5px] font-semibold text-ink-muted hover:text-accent transition-colors shrink-0"
      >
        <span>Open full timeline</span>
        <ArrowUpRight size={13} />
      </Link>
    </div>
  );
};

export default WeeklyRoutineCard;
