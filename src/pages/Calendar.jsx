import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft, ChevronRight, Plus, RefreshCw, Video, MapPin,
  Calendar as CalendarIcon, Settings as SettingsIcon, ExternalLink,
  CheckCircle2, Loader2, List, LayoutGrid, Columns3, UploadCloud, Clock,
  Phone, MessageCircle, Briefcase
} from 'lucide-react';
import calendarApi from '../services/calendarApi';
import { useToast } from '../context/ToastContext';
import {
  PageContainer, PageHeader, Card, Button, Badge, SegmentedTabs, EmptyState
} from '../components/ui/ds';
import CalendarConnectCard from '../components/calendar/CalendarConnectCard';
import EventModal from '../components/calendar/EventModal';
import MobileCalendarView from '../components/calendar/MobileCalendarView';

const VIEW_TABS = [
  { id: 'month', label: 'Month', icon: LayoutGrid },
  { id: 'week', label: 'Week', icon: Columns3 },
  { id: 'agenda', label: 'Agenda', icon: List },
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6 AM – 11 PM

const SOURCE_META = {
  google: { label: 'Google', dot: '#2563EB' },
  crm: { label: 'CRM', dot: '#7C3AED' },
  task: { label: 'Tasks', dot: '#E11D48' },
  sip: { label: 'SIPs', dot: '#0D9488' },
  bill: { label: 'Bills', dot: '#D97706' },
  ipo: { label: 'IPOs', dot: '#7C3AED' },
  goal: { label: 'Goals', dot: '#4F46E5' },
};

const pad = (n) => String(n).padStart(2, '0');
const toKey = (d) => {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

const formatEventTime = (ev) => {
  if (ev.allDay) return 'All day';
  const s = new Date(ev.start);
  if (Number.isNaN(s.getTime())) return '';
  const startLabel = s.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  if (!ev.end) return startLabel;
  const e = new Date(ev.end);
  if (Number.isNaN(e.getTime())) return startLabel;
  return `${startLabel} – ${e.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
};

const buildMonthGridDays = (cursorDate) => {
  const first = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
  const dow = first.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const start = new Date(first.getFullYear(), first.getMonth(), first.getDate() + mondayOffset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return {
      date: d,
      key: toKey(d),
      inMonth: d.getMonth() === cursorDate.getMonth(),
    };
  });
};

const buildWeekDays = (cursorDate) => {
  const dow = cursorDate.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const start = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), cursorDate.getDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { date: d, key: toKey(d) };
  });
};

const Calendar = () => {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayKey = toKey(new Date());

  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [connection, setConnection] = useState(null);
  const [calendars, setCalendars] = useState([]);
  const [googleEvents, setGoogleEvents] = useState([]);
  const [overlays, setOverlays] = useState([]);
  const [syncError, setSyncError] = useState('');
  const [needsTasksReconnect, setNeedsTasksReconnect] = useState(false);
  const [tasksMessage, setTasksMessage] = useState('');

  const [activeLayers, setActiveLayers] = useState({
    google: true,
    crm: true,
    task: true,
    sip: true,
    bill: true,
    ipo: true,
    goal: true,
  });

  const [eventModal, setEventModal] = useState({ open: false, event: null, defaultDate: todayKey });
  const [savingEvent, setSavingEvent] = useState(false);
  const [syncingTaskId, setSyncingTaskId] = useState(null);

  // Surface OAuth redirect feedback once
  useEffect(() => {
    const connected = searchParams.get('connected');
    const calErr = searchParams.get('cal_error');
    if (connected === '1') {
      toast.success('Google Calendar connected! Syncing your live events.');
      searchParams.delete('connected');
      setSearchParams(searchParams, { replace: true });
    } else if (calErr) {
      toast.error(`Calendar connection failed: ${calErr}`);
      searchParams.delete('cal_error');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, toast]);

  const { rangeStart, rangeEnd } = useMemo(() => {
    if (view === 'week') {
      const days = buildWeekDays(cursor);
      const s = new Date(days[0].date);
      s.setHours(0, 0, 0, 0);
      const e = new Date(days[6].date);
      e.setHours(23, 59, 59, 999);
      return { rangeStart: s, rangeEnd: e };
    }
    const grid = buildMonthGridDays(cursor);
    const s = new Date(grid[0].date);
    s.setHours(0, 0, 0, 0);
    const e = new Date(grid[41].date);
    e.setHours(23, 59, 59, 999);
    return { rangeStart: s, rangeEnd: e };
  }, [cursor, view]);

  const fetchFeed = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await calendarApi.listEvents({ timeMin: rangeStart, timeMax: rangeEnd });
        setConnection(res.connection || null);
        setCalendars(Array.isArray(res.calendars) ? res.calendars : []);
        setGoogleEvents(Array.isArray(res.googleEvents) ? res.googleEvents : []);
        setOverlays(Array.isArray(res.lifeosOverlays) ? res.lifeosOverlays : []);
        setSyncError(res.syncError || '');
        setNeedsTasksReconnect(Boolean(res.needsTasksReconnect));
        setTasksMessage(res.tasksMessage || '');
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load calendar feed.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rangeStart, rangeEnd, toast]
  );

  useEffect(() => {
    fetchFeed(false);
  }, [fetchFeed]);

  const allItems = useMemo(() => {
    const merged = [...googleEvents, ...overlays];
    return merged
      .filter((item) => activeLayers[item.source] !== false)
      .sort((a, b) => {
        if (a.allDay && !b.allDay) return -1;
        if (!a.allDay && b.allDay) return 1;
        return new Date(a.start) - new Date(b.start);
      });
  }, [googleEvents, overlays, activeLayers]);

  const itemsByDay = useMemo(() => {
    const map = {};
    allItems.forEach((item) => {
      const k = item.allDay ? String(item.start).slice(0, 10) : toKey(item.start);
      if (!k) return;
      if (!map[k]) map[k] = [];
      map[k].push(item);
    });
    return map;
  }, [allItems]);

  const selectedDayItems = itemsByDay[selectedKey] || [];
  const monthDays = useMemo(() => buildMonthGridDays(cursor), [cursor]);
  const weekDays = useMemo(() => buildWeekDays(cursor), [cursor]);

  const shiftPeriod = (dir) => {
    setCursor((prev) => {
      if (view === 'week') return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + dir * 7);
      return new Date(prev.getFullYear(), prev.getMonth() + dir, 1);
    });
  };

  const jumpToday = () => {
    const now = new Date();
    setCursor(now);
    setSelectedKey(toKey(now));
  };

  const headingLabel = useMemo(() => {
    if (view === 'week') {
      const s = weekDays[0].date;
      const e = weekDays[6].date;
      if (s.getMonth() === e.getMonth()) {
        return `${s.getDate()}–${e.getDate()} ${e.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`;
      }
      return `${s.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${e.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }
    return cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, [cursor, view, weekDays]);

  const isOAuth = connection?.mode === 'oauth';
  const isConnected = Boolean(connection?.connected);

  const openCreateModal = (dateKey = selectedKey) => {
    if (!isOAuth) {
      toast.info('Connect your Google account via OAuth to create events directly in Google Calendar.');
      return;
    }
    setEventModal({ open: true, event: null, defaultDate: dateKey });
  };

  const openEditModal = (item) => {
    if (item.source !== 'google' || item.readOnly || !isOAuth) return;
    setEventModal({ open: true, event: item, defaultDate: toKey(item.start) });
  };

  const handleSaveEvent = async (payload) => {
    setSavingEvent(true);
    try {
      if (eventModal.event?.id) {
        await calendarApi.updateEvent(eventModal.event.id, payload);
        toast.success('Event updated in Google Calendar.');
      } else {
        await calendarApi.createEvent(payload);
        toast.success('Event created in Google Calendar.');
      }
      setEventModal({ open: false, event: null, defaultDate: selectedKey });
      await fetchFeed(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save Google Calendar event.');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (ev) => {
    if (!window.confirm(`Delete "${ev.title}" from Google Calendar?`)) return;
    setSavingEvent(true);
    try {
      await calendarApi.deleteEvent(ev.id, ev.calendarId);
      toast.success('Event deleted from Google Calendar.');
      setEventModal({ open: false, event: null, defaultDate: selectedKey });
      await fetchFeed(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete event.');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleSyncTaskToGoogle = async (taskItem) => {
    if (!isOAuth) {
      toast.info('OAuth connection required to push tasks to Google Calendar.');
      return;
    }
    setSyncingTaskId(taskItem.sourceId);
    try {
      await calendarApi.syncTask(taskItem.sourceId);
      toast.success(`Synced "${taskItem.title}" to Google Calendar!`);
      await fetchFeed(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not sync task.');
    } finally {
      setSyncingTaskId(null);
    }
  };

  const toggleCalendarVisibility = async (calId) => {
    const cur = connection?.selectedCalendarIds || [];
    const next = cur.includes(calId) ? cur.filter((id) => id !== calId) : [...cur, calId];
    if (next.length === 0) {
      toast.error('Keep at least one calendar active.');
      return;
    }
    try {
      await calendarApi.updatePreferences({ selectedCalendarIds: next });
      await fetchFeed(true);
    } catch {
      toast.error('Failed to update visible calendars.');
    }
  };

  const nowHour = new Date().getHours();
  const nowMin = new Date().getMinutes();

  const renderAgendaRow = (item) => (
    <div
      key={item.id}
      onClick={() => (item.source === 'google' && !item.readOnly ? openEditModal(item) : null)}
      className={`group rounded-2xl glass-well p-3 flex items-start gap-2.5 transition-all ${
        item.source === 'google' && !item.readOnly ? 'cursor-pointer hover:border-accent/40' : ''
      }`}
    >
      <span
        className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
        style={{ backgroundColor: item.color || SOURCE_META[item.source]?.dot || '#2563EB' }}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className={`text-[13px] font-semibold leading-snug truncate ${item.isCompleted ? 'line-through text-ink-muted' : 'text-ink'}`}>
            {item.title}
          </div>
          <span className="text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface/80 border border-line/70 text-ink-muted shrink-0">
            {SOURCE_META[item.source]?.label || item.source}
          </span>
        </div>

        <div className="num text-[11px] text-ink-secondary mt-0.5 flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" /> {formatEventTime(item)}
          </span>
          {item.location && (
            <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
              <MapPin className="w-3 h-3 shrink-0" /> {item.location}
            </span>
          )}
        </div>

        {item.description && (
          <p className="text-[11px] text-ink-muted mt-1 line-clamp-2 leading-snug">
            {item.description}
          </p>
        )}

        <div className="flex items-center gap-1.5 mt-2 flex-wrap">
          {item.meetLink && (
            <a
              href={item.meetLink}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="h-6 px-2.5 rounded-full bg-positive-soft text-positive text-[10.5px] font-semibold inline-flex items-center gap-1 hover:opacity-90"
            >
              <Video className="w-3 h-3" /> Join Meet
            </a>
          )}
          {item.source === 'crm' && item.crmPhone && (
            <>
              <a
                href={`tel:${item.crmPhone}`}
                onClick={(e) => e.stopPropagation()}
                className="h-6 px-2.5 rounded-full bg-accent-soft text-accent text-[10.5px] font-semibold inline-flex items-center gap-1 hover:opacity-90"
              >
                <Phone className="w-2.5 h-2.5" /> Call
              </a>
              <a
                href={`https://wa.me/${item.crmPhone.replace(/[^\d]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="h-6 px-2.5 rounded-full bg-positive-soft text-positive text-[10.5px] font-semibold inline-flex items-center gap-1 hover:opacity-90"
              >
                <MessageCircle className="w-2.5 h-2.5" /> WhatsApp
              </a>
            </>
          )}
          {item.source === 'crm' && item.crmUrl && (
            <a
              href={item.crmUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="h-6 px-2.5 rounded-full bg-violet-500/12 text-violet-600 dark:text-violet-300 text-[10.5px] font-semibold inline-flex items-center gap-1 hover:opacity-90"
            >
              <Briefcase className="w-2.5 h-2.5" /> Open CRM
            </a>
          )}
          {item.htmlLink && (
            <a
              href={item.htmlLink}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="h-6 px-2 rounded-full bg-surface border border-line text-ink-secondary text-[10.5px] font-semibold inline-flex items-center gap-1 hover:text-accent"
            >
              <ExternalLink className="w-2.5 h-2.5" /> Google
            </a>
          )}
          {item.linkTo && item.source !== 'crm' && (
            <Link
              to={item.linkTo}
              onClick={(e) => e.stopPropagation()}
              className="h-6 px-2.5 rounded-full bg-surface border border-line text-ink-secondary text-[10.5px] font-semibold inline-flex items-center gap-1 hover:text-accent"
            >
              Open
            </Link>
          )}
          {(item.source === 'task' || item.source === 'crm') && isOAuth && (
            item.synced || item.googleEventId || item.googleTaskId ? (
              <span className="h-6 px-2.5 rounded-full bg-positive-soft text-positive text-[10.5px] font-semibold inline-flex items-center gap-1">
                <CheckCircle2 className="w-2.5 h-2.5" /> Synced
              </span>
            ) : (
              <button
                type="button"
                disabled={syncingTaskId === item.sourceId}
                onClick={(e) => { e.stopPropagation(); handleSyncTaskToGoogle(item); }}
                className="h-6 px-2.5 rounded-full bg-accent-soft text-accent text-[10.5px] font-semibold inline-flex items-center gap-1 hover:bg-accent hover:text-white transition-colors disabled:opacity-60"
              >
                {syncingTaskId === item.sourceId ? (
                  <Loader2 className="w-2.5 h-2.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-2.5 h-2.5" />
                )}
                Push to Google
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      {/* Flagship Flutter Mobile Calendar (< 768px / md:hidden) */}
      <MobileCalendarView
        cursor={cursor}
        setCursor={setCursor}
        selectedKey={selectedKey}
        setSelectedKey={setSelectedKey}
        todayKey={todayKey}
        monthDays={monthDays}
        itemsByDay={itemsByDay}
        isConnected={isConnected}
        isOAuth={isOAuth}
        refreshing={refreshing}
        onSync={async () => {
          if (!isOAuth) return fetchFeed(true);
          setRefreshing(true);
          try {
            const res = await calendarApi.syncNow();
            const parts = [];
            if (res.pushed > 0) parts.push(`${res.pushed} pushed`);
            if (res.created > 0) parts.push(`${res.created} imported`);
            if (res.updated > 0) parts.push(`${res.updated} updated`);
            toast.success(parts.length ? `2-way sync complete (${parts.join(', ')}).` : 'Already fully synced.');
          } catch {
            toast.error('Full sync failed, refreshing view.');
          }
          await fetchFeed(true);
        }}
        onCreateEvent={openCreateModal}
        onEditEvent={openEditModal}
        onSyncTask={handleSyncTaskToGoogle}
        syncingTaskId={syncingTaskId}
        connectCard={<CalendarConnectCard status={connection} returnTo="calendar" />}
      />

      {/* Existing Desktop & Tablet Calendar (md+ — untouched) */}
      <div className="hidden md:block space-y-5">
      <PageHeader
        eyebrow="Core · Schedule"
        title="Calendar"
        subtitle="Unified command calendar — Google Calendar events alongside Tasks, SIPs, Bills, IPOs & Goals."
        secondaryActions={
          <>
            {isConnected ? (
              <Badge tone="success" className="hidden sm:inline-flex">
                <CheckCircle2 className="w-3 h-3" />
                {connection.googleEmail || 'Google Connected'}
              </Badge>
            ) : (
              <Badge tone="warning" className="hidden sm:inline-flex">Not Connected</Badge>
            )}
            <Link
              to="/settings?tab=calendar"
              className="ds-btn-secondary px-3"
              title="Calendar settings"
              aria-label="Calendar settings"
            >
              <SettingsIcon className="w-4 h-4" />
            </Link>
            <Button
              variant="secondary"
              leftIcon={RefreshCw}
              onClick={async () => {
                if (!isOAuth) return fetchFeed(true);
                setRefreshing(true);
                try {
                  const res = await calendarApi.syncNow();
                  const parts = [];
                  if (res.pushed > 0) parts.push(`${res.pushed} pushed`);
                  if (res.created > 0) parts.push(`${res.created} imported`);
                  if (res.updated > 0) parts.push(`${res.updated} updated`);
                  toast.success(parts.length ? `2-way sync complete (${parts.join(', ')}).` : 'Already fully synced.');
                } catch {
                  toast.error('Full sync failed, refreshing view.');
                }
                await fetchFeed(true);
              }}
              loading={refreshing}
            >
              <span className="hidden sm:inline">Sync</span>
            </Button>
          </>
        }
        primaryAction={
          <Button
            leftIcon={Plus}
            onClick={() => openCreateModal(selectedKey)}
            disabled={!isOAuth && isConnected}
          >
            New Event
          </Button>
        }
      />

      {/* First-time Onboarding Banner / Dual Connect Cards */}
      {!isConnected && (
        <CalendarConnectCard
          status={connection}
          returnTo="calendar"
        />
      )}

      {isOAuth && needsTasksReconnect && (
        <Card padding="sm" className="border-accent/35 bg-accent-soft/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-ink">Enable 2-Way Google Tasks Sync (1 click)</div>
            <p className="text-[12px] text-ink-secondary leading-snug">
              {tasksMessage || 'Reconnect Google once so tasks created directly on Google Calendar (including recurring tasks) sync automatically into LifeOS with zero duplicates.'}
            </p>
          </div>
          <Button
            size="sm"
            onClick={async () => {
              try {
                const { url } = await calendarApi.getAuthUrl('calendar');
                if (url) window.location.href = url;
              } catch {
                toast.error('Could not start Google reconnect.');
              }
            }}
            className="shrink-0"
          >
            Reconnect Google
          </Button>
        </Card>
      )}

      {syncError && (
        <Card padding="sm" className="border-negative/35 bg-negative-soft/30 flex items-center justify-between gap-3">
          <span className="text-[12.5px] font-medium text-negative">{syncError}</span>
          <Link to="/settings?tab=calendar" className="text-[12px] font-semibold text-accent hover:underline shrink-0">
            Manage Connection
          </Link>
        </Card>
      )}

      {/* Toolbar: View Switcher + Period Navigator + Unified Layer Filter Chips */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <SegmentedTabs
            tabs={VIEW_TABS}
            activeTab={view}
            onChange={setView}
            layoutId="calendar-view-tabs"
            size="sm"
            ariaLabel="Calendar view"
          />

          <div className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-surface border border-line shadow-xs">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              className="w-8 h-8 rounded-lg hover:bg-subtle text-ink-secondary inline-flex items-center justify-center"
              aria-label="Previous period"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={jumpToday}
              className="h-8 px-2.5 rounded-lg hover:bg-subtle text-[12px] font-semibold text-accent"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              className="w-8 h-8 rounded-lg hover:bg-subtle text-ink-secondary inline-flex items-center justify-center"
              aria-label="Next period"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h2 className="text-[16px] font-bold text-ink tracking-tight px-1">{headingLabel}</h2>
        </div>

        {/* Toggleable Layer Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {Object.entries(SOURCE_META).map(([key, meta]) => {
            const on = activeLayers[key] !== false;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveLayers((prev) => ({ ...prev, [key]: !on }))}
                className={`h-8 px-3 rounded-full text-[11.5px] font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                  on
                    ? 'bg-surface border-line text-ink shadow-xs'
                    : 'bg-subtle/60 border-transparent text-ink-muted opacity-60'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: meta.dot }}
                />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 12-Col Bento Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Calendar Surface (col-span-9 on desktop) */}
        <Card className="lg:col-span-9 overflow-hidden">
          {view === 'month' && (
            <div>
              {/* Weekday Header */}
              <div className="grid grid-cols-7 border-b border-line/70 bg-white/60 dark:bg-[#161E30]/75 backdrop-blur-xl">
                {WEEKDAYS.map((day) => (
                  <div
                    key={day}
                    className="py-2.5 text-center text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-muted"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* 6-Row Matrix */}
              <div className="grid grid-cols-7 divide-x divide-y divide-line/60">
                {monthDays.map((cell) => {
                  const dayItems = itemsByDay[cell.key] || [];
                  const isToday = cell.key === todayKey;
                  const isSelected = cell.key === selectedKey;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelectedKey(cell.key)}
                      className={`group min-h-[76px] lg:min-h-[108px] p-1.5 lg:p-2 flex flex-col items-stretch text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent ${
                        isSelected
                          ? 'bg-accent-soft/65'
                          : cell.inMonth
                          ? 'hover:bg-accent/[0.035] dark:hover:bg-white/[0.03]'
                          : 'bg-subtle/35 text-ink-muted/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span
                          className={`num w-6 h-6 rounded-full inline-flex items-center justify-center text-[11.5px] font-bold transition-colors ${
                            isToday
                              ? 'bg-accent text-white shadow-[0_4px_10px_rgba(37,99,235,0.34)]'
                              : cell.inMonth
                              ? 'text-ink'
                              : 'text-ink-muted/65'
                          }`}
                        >
                          {cell.date.getDate()}
                        </span>
                        {dayItems.length > 0 && (
                          <span className="lg:hidden num text-[9.5px] font-bold text-accent">
                            {dayItems.length}
                          </span>
                        )}
                      </div>

                      {/* Desktop event pills */}
                      <div className="hidden lg:flex flex-col gap-1 w-full overflow-hidden">
                        {dayItems.slice(0, 3).map((ev) => (
                          <div
                            key={ev.id}
                            title={`${ev.title} (${formatEventTime(ev)})`}
                            className="px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold truncate text-white leading-tight"
                            style={{ backgroundColor: ev.color || SOURCE_META[ev.source]?.dot || '#2563EB' }}
                          >
                            {ev.title}
                          </div>
                        ))}
                        {dayItems.length > 3 && (
                          <span className="num text-[10px] font-semibold text-ink-muted px-1">
                            +{dayItems.length - 3} more
                          </span>
                        )}
                      </div>

                      {/* Mobile color dots */}
                      <div className="flex lg:hidden flex-wrap gap-1 mt-auto pt-1">
                        {dayItems.slice(0, 4).map((ev) => (
                          <span
                            key={ev.id}
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: ev.color || SOURCE_META[ev.source]?.dot || '#2563EB' }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'week' && (
            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                {/* Header */}
                <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-line/70 bg-white/60 dark:bg-[#161E30]/75 backdrop-blur-xl sticky top-0 z-10">
                  <div className="py-2.5" />
                  {weekDays.map((wd) => {
                    const isToday = wd.key === todayKey;
                    const isSelected = wd.key === selectedKey;
                    return (
                      <button
                        key={wd.key}
                        type="button"
                        onClick={() => setSelectedKey(wd.key)}
                        className={`py-2 text-center border-l border-line/50 transition-colors ${
                          isSelected ? 'bg-accent-soft/60' : ''
                        }`}
                      >
                        <div className="text-[10px] font-semibold uppercase text-ink-muted">
                          {wd.date.toLocaleDateString('en-IN', { weekday: 'short' })}
                        </div>
                        <div
                          className={`num w-7 h-7 mx-auto mt-0.5 rounded-full inline-flex items-center justify-center text-[12.5px] font-bold ${
                            isToday ? 'bg-accent text-white' : 'text-ink'
                          }`}
                        >
                          {wd.date.getDate()}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* All-Day Strip */}
                <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-line/70 bg-subtle/30">
                  <div className="py-2 px-1.5 text-[9.5px] font-semibold uppercase text-ink-muted text-right">
                    All day
                  </div>
                  {weekDays.map((wd) => {
                    const allDayItems = (itemsByDay[wd.key] || []).filter((i) => i.allDay);
                    return (
                      <div key={wd.key} className="p-1 border-l border-line/50 space-y-1 min-h-[34px]">
                        {allDayItems.slice(0, 3).map((ev) => (
                          <div
                            key={ev.id}
                            onClick={() => (ev.source === 'google' && !ev.readOnly ? openEditModal(ev) : setSelectedKey(wd.key))}
                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold truncate text-white cursor-pointer"
                            style={{ backgroundColor: ev.color || SOURCE_META[ev.source]?.dot || '#2563EB' }}
                            title={ev.title}
                          >
                            {ev.title}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>

                {/* Hourly Grid */}
                <div className="max-h-[540px] overflow-y-auto relative">
                  {HOURS.map((hr) => (
                    <div key={hr} className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-line/40 min-h-[48px]">
                      <div className="num text-[10.5px] font-medium text-ink-muted text-right pr-2 pt-1">
                        {hr === 12 ? '12 PM' : hr > 12 ? `${hr - 12} PM` : `${hr} AM`}
                      </div>
                      {weekDays.map((wd) => {
                        const hourEvents = (itemsByDay[wd.key] || []).filter((ev) => {
                          if (ev.allDay) return false;
                          return new Date(ev.start).getHours() === hr;
                        });
                        const showNowLine = wd.key === todayKey && hr === nowHour;
                        return (
                          <div
                            key={wd.key}
                            className="relative border-l border-line/40 p-0.5 space-y-0.5 hover:bg-accent/[0.03]"
                            onClick={() => setSelectedKey(wd.key)}
                          >
                            {showNowLine && (
                              <div
                                className="absolute left-0 right-0 h-[2px] bg-negative z-10 pointer-events-none"
                                style={{ top: `${Math.min(95, (nowMin / 60) * 100)}%` }}
                              >
                                <span className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-negative" />
                              </div>
                            )}
                            {hourEvents.map((ev) => (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={(e) => { e.stopPropagation(); openEditModal(ev); }}
                                className="w-full text-left px-1.5 py-1 rounded-lg text-[10.5px] font-semibold text-white truncate shadow-xs"
                                style={{ backgroundColor: ev.color || '#2563EB' }}
                                title={`${ev.title} (${formatEventTime(ev)})`}
                              >
                                {ev.title}
                              </button>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {view === 'agenda' && (
            <div className="p-4 sm:p-5 space-y-4">
              {allItems.length === 0 ? (
                <EmptyState
                  icon={CalendarIcon}
                  title="No events in this range"
                  description="Connect Google Calendar or toggle LifeOS layers above to view upcoming items."
                  action={
                    isOAuth ? (
                      <Button leftIcon={Plus} onClick={() => openCreateModal(todayKey)}>
                        Create Event
                      </Button>
                    ) : null
                  }
                />
              ) : (
                Object.keys(itemsByDay)
                  .sort()
                  .map((dateKey) => {
                    const dt = new Date(`${dateKey}T00:00:00`);
                    return (
                      <div key={dateKey} className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`num text-[12px] font-bold px-2.5 py-0.5 rounded-full ${
                              dateKey === todayKey
                                ? 'bg-accent text-white'
                                : 'bg-subtle text-ink'
                            }`}
                          >
                            {dateKey === todayKey ? 'Today · ' : ''}
                            {dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                          </span>
                          <span className="h-px flex-1 bg-line/70" />
                        </div>
                        <div className="space-y-2">
                          {itemsByDay[dateKey].map(renderAgendaRow)}
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          )}
        </Card>

        {/* Right Selected Day Inspector + Multi-Calendar Quick Toggle */}
        <div className="lg:col-span-3 space-y-4 lg:sticky lg:top-[84px]">
          <Card padding="md" className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-accent">
                  {selectedKey === todayKey ? 'Today' : 'Selected Day'}
                </div>
                <h3 className="text-[15.5px] font-bold text-ink truncate">
                  {new Date(`${selectedKey}T00:00:00`).toLocaleDateString('en-IN', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                  })}
                </h3>
              </div>
              {isOAuth && (
                <button
                  type="button"
                  onClick={() => openCreateModal(selectedKey)}
                  title="Add event on this day"
                  aria-label="Add event on selected day"
                  className="w-8 h-8 rounded-xl bg-accent text-white inline-flex items-center justify-center shrink-0 hover:bg-accent-hover transition-colors shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {selectedDayItems.length === 0 ? (
              <div className="py-6 text-center space-y-1.5">
                <CalendarIcon className="w-6 h-6 text-ink-muted mx-auto" />
                <p className="text-[12.5px] font-semibold text-ink">Free day</p>
                <p className="text-[11.5px] text-ink-muted">Nothing scheduled on this date.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-0.5">
                {selectedDayItems.map(renderAgendaRow)}
              </div>
            )}
          </Card>

          {/* Quick Calendar Selector (when multiple Google calendars exist) */}
          {isOAuth && calendars.length > 0 && (
            <Card padding="md" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-[12.5px] font-bold text-ink">Google Calendars</h4>
                <Link to="/settings?tab=calendar" className="text-[11px] font-semibold text-accent hover:underline">
                  Manage
                </Link>
              </div>
              <div className="space-y-1.5">
                {calendars.map((cal) => {
                  const checked = (connection?.selectedCalendarIds || []).includes(cal.id);
                  return (
                    <label
                      key={cal.id}
                      className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-subtle/60 cursor-pointer select-none text-[12.5px]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCalendarVisibility(cal.id)}
                        className="w-3.5 h-3.5 rounded accent-blue-600"
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cal.backgroundColor || '#2563EB' }}
                      />
                      <span className="truncate font-medium text-ink">{cal.summary}</span>
                    </label>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      </div>
      </div>

      <EventModal
        isOpen={eventModal.open}
        onClose={() => setEventModal({ open: false, event: null, defaultDate: selectedKey })}
        event={eventModal.event}
        defaultDate={eventModal.defaultDate}
        calendars={calendars}
        defaultCalendarId={connection?.defaultCalendarId || 'primary'}
        onSave={handleSaveEvent}
        onDelete={handleDeleteEvent}
        saving={savingEvent}
      />
    </PageContainer>
  );
};

export default Calendar;
