import React, { useState, useMemo, useRef } from 'react';
import {
  ChevronLeft, ChevronRight, Plus, RefreshCw, CheckCircle2,
  Calendar as CalendarIcon, MapPin, Video, ChevronDown, UploadCloud, Loader2, ExternalLink,
  Phone, MessageCircle, Briefcase
} from 'lucide-react';
import { Haptics } from '../../utils/haptics';

const EVENT_THEMES = {
  google: { bg: 'bg-[#EEF2FF] dark:bg-[#5B67F1]/18', border: 'border-l-[#5B67F1]', text: 'text-[#1A2138] dark:text-white' },
  crm: { bg: 'bg-[#F5F3FF] dark:bg-violet-500/20', border: 'border-l-[#7C3AED]', text: 'text-[#1A2138] dark:text-white' },
  task: { bg: 'bg-[#FEF2F2] dark:bg-rose-500/16', border: 'border-l-[#EF4444]', text: 'text-[#1A2138] dark:text-white' },
  sip: { bg: 'bg-[#ECFDF5] dark:bg-emerald-500/16', border: 'border-l-[#10B981]', text: 'text-[#1A2138] dark:text-white' },
  bill: { bg: 'bg-[#FFF7ED] dark:bg-amber-500/16', border: 'border-l-[#F59E0B]', text: 'text-[#1A2138] dark:text-white' },
  ipo: { bg: 'bg-[#F5F3FF] dark:bg-violet-500/16', border: 'border-l-[#7C3AED]', text: 'text-[#1A2138] dark:text-white' },
  goal: { bg: 'bg-[#EEF2FF] dark:bg-[#5B67F1]/18', border: 'border-l-[#5B67F1]', text: 'text-[#1A2138] dark:text-white' },
};

const pad = (n) => String(n).padStart(2, '0');
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const formatStartTime = (ev) => {
  if (ev.allDay) return 'All day';
  const s = new Date(ev.start);
  if (Number.isNaN(s.getTime())) return '';
  return s.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

const formatDurationOrMeta = (ev) => {
  const parts = [];
  if (!ev.allDay && ev.start && ev.end) {
    const mins = Math.round((new Date(ev.end) - new Date(ev.start)) / 60000);
    if (mins > 0) {
      parts.push(mins >= 60 ? `${(mins / 60).toFixed(mins % 60 === 0 ? 0 : 1)} hr` : `${mins} min`);
    }
  }
  if (ev.meetLink) parts.push('Google Meet');
  else if (ev.location) parts.push(ev.location.replace(/^https?:\/\//, '').slice(0, 26));
  else if (ev.calendarName) parts.push(ev.calendarName);
  else if (ev.source) parts.push(ev.source.toUpperCase());
  return parts.join(' · ');
};

const MobileCalendarView = ({
  cursor,
  setCursor,
  selectedKey,
  setSelectedKey,
  todayKey,
  monthDays,
  itemsByDay,
  isConnected,
  isOAuth,
  refreshing,
  onSync,
  onCreateEvent,
  onEditEvent,
  onSyncTask,
  syncingTaskId,
  connectCard,
}) => {
  const [monthExpanded, setMonthExpanded] = useState(false);
  const touchXRef = useRef(0);

  // Build Mon-Sun week around selectedKey
  const activeWeek = useMemo(() => {
    const base = new Date(`${selectedKey}T00:00:00`);
    const dow = base.getDay();
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    const start = new Date(base.getFullYear(), base.getMonth(), base.getDate() + mondayOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return {
        date: d,
        key: toKey(d),
        dayLabel: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      };
    });
  }, [selectedKey]);

  const monthHeading = useMemo(() => {
    const d = monthExpanded ? cursor : new Date(`${selectedKey}T00:00:00`);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, [monthExpanded, cursor, selectedKey]);

  const shiftWeek = (dir) => {
    Haptics.selection();
    const base = new Date(`${selectedKey}T00:00:00`);
    base.setDate(base.getDate() + dir * 7);
    setSelectedKey(toKey(base));
    setCursor(base);
  };

  const shiftMonth = (dir) => {
    Haptics.selection();
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1);
    setCursor(next);
  };

  const selectedItems = useMemo(() => {
    const list = itemsByDay[selectedKey] || [];
    return [...list].sort((a, b) => {
      if (Boolean(a.allDay) !== Boolean(b.allDay)) return a.allDay ? -1 : 1;
      return new Date(a.start || 0) - new Date(b.start || 0);
    });
  }, [itemsByDay, selectedKey]);

  const onTouchStart = (e) => { touchXRef.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    const dx = e.changedTouches[0].clientX - touchXRef.current;
    if (dx < -45) shiftWeek(1);
    else if (dx > 45) shiftWeek(-1);
  };

  return (
    <div className="md:hidden pb-40 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between px-0.5">
        <h1 className="text-[24px] font-extrabold tracking-[-0.025em] text-[#1A2138] dark:text-white">
          Calendar
        </h1>
        <button
          type="button"
          onClick={() => { Haptics.light(); onSync?.(); }}
          disabled={refreshing}
          className={`h-9 px-3 rounded-full text-[11.5px] font-bold inline-flex items-center gap-1.5 border tap-scale ${
            isConnected
              ? 'bg-[#ECFDF5] dark:bg-emerald-500/18 text-emerald-600 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-500/30'
              : 'bg-white dark:bg-[#1A2138] text-[#5B67F1] border-[#EEF0F6] dark:border-[#28324E]'
          }`}
        >
          {refreshing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : isConnected ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>{isConnected ? 'Synced' : 'Sync'}</span>
        </button>
      </div>

      {!isConnected && connectCard}

      {/* White Week Strip / Expandable Month Card */}
      <div className="rounded-[24px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-4 shadow-[0_10px_28px_-8px_rgba(26,33,56,0.07)] space-y-3.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => (monthExpanded ? shiftMonth(-1) : shiftWeek(-1))}
            aria-label="Previous"
            className="w-8 h-8 rounded-full bg-[#F5F6FA] dark:bg-[#0F1423] inline-flex items-center justify-center text-[#1A2138] dark:text-white tap-scale"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => { Haptics.selection(); setMonthExpanded((v) => !v); }}
            className="inline-flex items-center gap-1 text-[14.5px] font-bold text-[#1A2138] dark:text-white tap-scale"
          >
            <span>{monthHeading}</span>
            <ChevronDown className={`w-4 h-4 text-ink-muted transition-transform ${monthExpanded ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => (monthExpanded ? shiftMonth(1) : shiftWeek(1))}
            aria-label="Next"
            className="w-8 h-8 rounded-full bg-[#F5F6FA] dark:bg-[#0F1423] inline-flex items-center justify-center text-[#1A2138] dark:text-white tap-scale"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {!monthExpanded ? (
          <div
            className="grid grid-cols-7 gap-1"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {activeWeek.map((wd) => {
              const isSelected = wd.key === selectedKey;
              const isToday = wd.key === todayKey;
              const hasEvents = (itemsByDay[wd.key] || []).length > 0;
              return (
                <button
                  key={wd.key}
                  type="button"
                  onClick={() => { Haptics.selection(); setSelectedKey(wd.key); }}
                  className={`flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-[16px] transition-all tap-scale ${
                    isSelected
                      ? 'bg-[#5B67F1] text-white shadow-[0_8px_20px_-6px_rgba(91,103,241,0.5)]'
                      : isToday
                      ? 'bg-[#EEF0FF] dark:bg-[#5B67F1]/18 text-[#5B67F1]'
                      : 'text-[#1A2138] dark:text-white'
                  }`}
                >
                  <span className={`text-[10.5px] font-semibold ${isSelected ? 'text-white/85' : 'text-ink-muted'}`}>
                    {wd.dayLabel}
                  </span>
                  <span className="num text-[15px] font-bold leading-none">
                    {wd.date.getDate()}
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      hasEvents ? (isSelected ? 'bg-white' : 'bg-[#5B67F1]') : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1 text-center">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <span key={`${d}-${i}`} className="text-[10px] font-bold text-ink-muted pb-1">{d}</span>
            ))}
            {monthDays.map((cell) => {
              const isSelected = cell.key === selectedKey;
              const isToday = cell.key === todayKey;
              const hasEvents = (itemsByDay[cell.key] || []).length > 0;
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    Haptics.selection();
                    setSelectedKey(cell.key);
                    setMonthExpanded(false);
                  }}
                  className={`h-10 rounded-xl flex flex-col items-center justify-center gap-0.5 tap-scale ${
                    isSelected
                      ? 'bg-[#5B67F1] text-white font-bold'
                      : isToday
                      ? 'bg-[#EEF0FF] dark:bg-[#5B67F1]/20 text-[#5B67F1] font-bold'
                      : cell.inMonth
                      ? 'text-[#1A2138] dark:text-white font-medium'
                      : 'text-ink-muted/45'
                  }`}
                >
                  <span className="num text-[12.5px] leading-none">{cell.date.getDate()}</span>
                  <span className={`w-1 h-1 rounded-full ${hasEvents ? (isSelected ? 'bg-white' : 'bg-[#5B67F1]') : 'bg-transparent'}`} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hourly Agenda Timeline */}
      <div className="space-y-3">
        {selectedItems.length === 0 ? (
          <div className="rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-7 text-center shadow-[0_10px_28px_-8px_rgba(26,33,56,0.06)]">
            <CalendarIcon className="w-8 h-8 text-[#5B67F1] mx-auto mb-2 opacity-70" />
            <div className="text-[14px] font-bold text-[#1A2138] dark:text-white">No events on this day</div>
            <p className="text-[12px] text-ink-muted mt-0.5">Tap &ldquo;+ Add Event&rdquo; below to schedule something.</p>
          </div>
        ) : (
          selectedItems.map((ev) => {
            const theme = EVENT_THEMES[ev.source] || EVENT_THEMES.google;
            const meta = formatDurationOrMeta(ev);
            return (
              <div key={ev.id} className="flex items-start gap-2.5">
                <div className="w-[64px] shrink-0 pt-3.5 text-right pr-1">
                  <span className="num text-[11.5px] font-semibold text-ink-muted whitespace-nowrap">
                    {formatStartTime(ev)}
                  </span>
                </div>

                <div
                  onClick={() => (ev.source === 'google' && !ev.readOnly ? onEditEvent?.(ev) : undefined)}
                  className={`flex-1 min-w-0 rounded-[16px] p-3.5 border-l-4 ${theme.bg} ${theme.border} shadow-[0_6px_18px_-10px_rgba(26,33,56,0.1)] space-y-1.5 ${
                    ev.source === 'google' && !ev.readOnly ? 'tap-scale cursor-pointer' : ''
                  }`}
                >
                  <div className={`text-[14px] font-bold leading-snug ${theme.text}`}>
                    {ev.title}
                  </div>
                  {meta && (
                    <div className="text-[11.5px] text-[#5B6278] dark:text-[#A3ACC4] inline-flex items-center gap-1 truncate max-w-full">
                      {ev.meetLink ? <Video className="w-3 h-3 shrink-0" /> : <MapPin className="w-3 h-3 shrink-0" />}
                      <span className="truncate">{meta}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 flex-wrap pt-0.5">
                    {ev.meetLink && (
                      <a
                        href={ev.meetLink}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="h-7 px-2.5 rounded-full bg-white/85 dark:bg-white/10 text-[10.5px] font-bold text-[#5B67F1] inline-flex items-center gap-1"
                      >
                        Join Meet <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                    {ev.source === 'crm' && ev.crmPhone && (
                      <>
                        <a
                          href={`tel:${ev.crmPhone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="h-7 px-2.5 rounded-full bg-white/85 dark:bg-white/10 text-[10.5px] font-bold text-[#2563EB] inline-flex items-center gap-1"
                        >
                          <Phone className="w-2.5 h-2.5" /> Call
                        </a>
                        <a
                          href={`https://wa.me/${ev.crmPhone.replace(/[^\d]/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="h-7 px-2.5 rounded-full bg-white/85 dark:bg-white/10 text-[10.5px] font-bold text-[#059669] inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-2.5 h-2.5" /> WA
                        </a>
                      </>
                    )}
                    {ev.source === 'crm' && ev.crmUrl && (
                      <a
                        href={ev.crmUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="h-7 px-2.5 rounded-full bg-white/85 dark:bg-white/10 text-[10.5px] font-bold text-[#7C3AED] inline-flex items-center gap-1"
                      >
                        <Briefcase className="w-2.5 h-2.5" /> CRM
                      </a>
                    )}
                    {(ev.source === 'task' || ev.source === 'crm') && isOAuth && !(ev.synced || ev.googleEventId || ev.googleTaskId) && (
                      <button
                        type="button"
                        disabled={syncingTaskId === ev.sourceId}
                        onClick={(e) => { e.stopPropagation(); onSyncTask?.(ev); }}
                        className="h-6 px-2.5 rounded-full bg-white/85 dark:bg-white/10 text-[10.5px] font-bold text-[#5B67F1] inline-flex items-center gap-1"
                      >
                        {syncingTaskId === ev.sourceId ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <UploadCloud className="w-2.5 h-2.5" />}
                        Push to Google
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Floating Full-Width Royal Indigo + Add Event Pill */}
      <div
        className="fixed left-4 right-4 z-30 md:hidden print:hidden"
        style={{ bottom: 'calc(84px + env(safe-area-inset-bottom, 0px))' }}
      >
        <button
          type="button"
          onClick={() => { Haptics.medium(); onCreateEvent?.(selectedKey); }}
          className="w-full h-[50px] rounded-full bg-[#5B67F1] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_12px_28px_-6px_rgba(91,103,241,0.52)] tap-scale"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} />
          <span>Add Event</span>
        </button>
      </div>
    </div>
  );
};

export default MobileCalendarView;
