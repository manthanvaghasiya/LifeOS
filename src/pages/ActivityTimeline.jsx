import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock, Calendar as CalendarIcon, ChevronLeft, ChevronRight, ArrowUpDown,
  Search, RefreshCw, ArrowUpRight, Wallet, BookOpen, PieChart, CheckSquare,
  Flame, ClipboardList, Target, Activity, FolderKanban, StickyNote, Settings,
  Shield, Repeat, TrendingUp, Loader2, History, Mic, RotateCcw, CheckCircle2,
} from 'lucide-react';
import API from '../services/api';
import { PageContainer, PageHeader, Card, Button, Badge } from '../components/ui/ds';
import { useToast } from '../context/ToastContext';
import { Haptics } from '../utils/haptics';

const getLocalTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const shiftDateKey = (key, deltaDays) => {
  const [y, m, d] = String(key).split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const formatDisplayDate = (key) => {
  if (!key) return 'All Days';
  const today = getLocalTodayKey();
  if (key === today) return `Today · ${new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
  if (key === shiftDateKey(today, -1)) return `Yesterday · ${new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
  return new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

const formatExactTime = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

const formatShortTime = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

const formatGap = (prevIso, currIso) => {
  const a = new Date(prevIso).getTime();
  const b = new Date(currIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return '';
  const diffSec = Math.round(Math.abs(b - a) / 1000);
  if (diffSec < 1) return '';
  if (diffSec < 60) return `+${diffSec}s`;
  const min = Math.floor(diffSec / 60);
  const sec = diffSec % 60;
  if (min < 60) return sec > 0 ? `+${min}m ${sec}s` : `+${min}m`;
  const hr = Math.floor(min / 60);
  const remMin = min % 60;
  return remMin > 0 ? `+${hr}h ${remMin}m` : `+${hr}h`;
};

const MODULE_META = {
  finance: { label: 'Finance', icon: Wallet, cls: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300' },
  khata: { label: 'Khata', icon: BookOpen, cls: 'bg-amber-500/12 text-amber-600 dark:text-amber-300' },
  budgets: { label: 'Budgets', icon: PieChart, cls: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-300' },
  bills: { label: 'Bills / SIP', icon: Repeat, cls: 'bg-teal-500/12 text-teal-600 dark:text-teal-300' },
  investments: { label: 'Portfolio', icon: TrendingUp, cls: 'bg-sky-500/12 text-sky-600 dark:text-sky-300' },
  ipos: { label: 'IPOs', icon: TrendingUp, cls: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300' },
  tasks: { label: 'Tasks', icon: CheckSquare, cls: 'bg-blue-500/12 text-blue-600 dark:text-blue-300' },
  habits: { label: 'Habits', icon: Flame, cls: 'bg-violet-500/12 text-violet-600 dark:text-violet-300' },
  routine: { label: 'Routine', icon: ClipboardList, cls: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300' },
  goals: { label: 'Goals', icon: Target, cls: 'bg-rose-500/12 text-rose-600 dark:text-rose-300' },
  health: { label: 'Health', icon: Activity, cls: 'bg-pink-500/12 text-pink-600 dark:text-pink-300' },
  projects: { label: 'My Flat', icon: FolderKanban, cls: 'bg-purple-500/12 text-purple-600 dark:text-purple-300' },
  notes: { label: 'Notes', icon: StickyNote, cls: 'bg-orange-500/12 text-orange-600 dark:text-orange-300' },
  calendar: { label: 'Calendar', icon: CalendarIcon, cls: 'bg-sky-500/12 text-sky-600 dark:text-sky-300' },
  settings: { label: 'Settings', icon: Settings, cls: 'bg-slate-500/12 text-slate-600 dark:text-slate-300' },
  auth: { label: 'Security', icon: Shield, cls: 'bg-rose-500/12 text-rose-600 dark:text-rose-300' },
  other: { label: 'System', icon: History, cls: 'bg-subtle text-ink-secondary' },
};

const METHOD_BADGE = {
  POST: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300',
  PUT: 'bg-amber-500/12 text-amber-600 dark:text-amber-300',
  PATCH: 'bg-blue-500/12 text-blue-600 dark:text-blue-300',
  DELETE: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
};

const FILTER_MODULES = [
  'all', 'finance', 'khata', 'tasks', 'habits', 'routine',
  'health', 'investments', 'ipos', 'bills', 'budgets',
  'projects', 'goals', 'notes', 'settings', 'auth',
];

const ActivityTimeline = () => {
  const toast = useToast();
  const [dateFilter, setDateFilter] = useState(getLocalTodayKey()); // '' = all days
  const [order, setOrder] = useState('asc'); // Step 1 -> N sequence by default for process tracking!
  const [moduleFilter, setModuleFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [events, setEvents] = useState([]);
  const [summary, setSummary] = useState({ total: 0, todayCount: 0, firstTime: null, lastTime: null, activeModules: 0 });
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [undoingId, setUndoingId] = useState(null);

  const handleUndo = async (ev) => {
    if (!ev?.reversible || ev.reversedAt || undoingId) return;
    if (!window.confirm(`Reverse this action?\n\n${ev.summary}`)) return;
    Haptics.medium();
    setUndoingId(ev._id);
    try {
      const res = await API.post(`/activity/${ev._id}/undo`);
      setEvents((prev) =>
        prev.map((row) =>
          row._id === ev._id
            ? { ...row, reversedAt: res.data?.event?.reversedAt || new Date().toISOString(), reversible: false }
            : row
        )
      );
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'undo' } }));
      Haptics.success();
      toast.success(res.data?.message || 'Action reversed!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not reverse this action.');
    } finally {
      setUndoingId(null);
    }
  };

  const fetchActivity = useCallback(async ({ append = false, cursor = null } = {}) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const params = {
        order,
        limit: 120,
        ...(dateFilter ? { date: dateFilter } : {}),
        ...(moduleFilter !== 'all' ? { module: moduleFilter } : {}),
        ...(methodFilter !== 'all' ? { method: methodFilter } : {}),
        ...(search.trim() ? { q: search.trim() } : {}),
        ...(append && cursor ? { before: cursor } : {}),
      };
      const res = await API.get('/activity', { params });
      const rows = Array.isArray(res.data?.events) ? res.data.events : [];
      setEvents((prev) => (append ? [...prev, ...rows] : rows));
      setHasMore(Boolean(res.data?.hasMore));
      setNextCursor(res.data?.nextCursor || null);
      if (res.data?.summary) setSummary(res.data.summary);
    } catch {
      if (!append) setEvents([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [dateFilter, order, moduleFilter, methodFilter, search]);

  useEffect(() => {
    const t = setTimeout(() => fetchActivity(), 180);
    return () => clearTimeout(t);
  }, [fetchActivity]);

  // Group events by IST dateKey when viewing All Days
  const grouped = useMemo(() => {
    const map = new Map();
    for (const ev of events) {
      const key = ev.dateKey || getLocalTodayKey();
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ev);
    }
    return Array.from(map.entries());
  }, [events]);

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Audit · Date & Time Sequence"
        title="Activity Timeline"
        subtitle="Every action across LifeOS recorded automatically with exact IST date, time, and elapsed step gaps."
        secondaryActions={
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              to="/jarvis"
              className="h-10 px-3.5 rounded-xl bg-surface border border-line text-[13px] font-semibold text-ink hover:border-accent/40 inline-flex items-center gap-1.5 transition-colors"
            >
              <Mic className="w-3.5 h-3.5 text-accent" />
              <span>Jarvis Log</span>
            </Link>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={RefreshCw}
              onClick={() => fetchActivity()}
              className="!h-10"
            >
              Refresh
            </Button>
          </div>
        }
        primaryAction={
          <Button
            leftIcon={ArrowUpDown}
            onClick={() => {
              Haptics.selection();
              setOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
            }}
            className="shrink-0"
          >
            {order === 'asc' ? 'Step 1 → N' : 'Newest First'}
          </Button>
        }
      />

      {/* Date & Sequence Control Bar (Date & Time is the MAIN factor) */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Day Switcher */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-subtle border border-line">
              <button
                type="button"
                onClick={() => {
                  Haptics.light();
                  setDateFilter((d) => shiftDateKey(d || getLocalTodayKey(), -1));
                }}
                aria-label="Previous day"
                className="w-8 h-8 rounded-lg hover:bg-surface text-ink-secondary inline-flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="num px-2.5 text-[12.5px] font-bold text-ink whitespace-nowrap">
                {formatDisplayDate(dateFilter)}
              </span>
              <button
                type="button"
                onClick={() => {
                  Haptics.light();
                  setDateFilter((d) => shiftDateKey(d || getLocalTodayKey(), 1));
                }}
                aria-label="Next day"
                className="w-8 h-8 rounded-lg hover:bg-surface text-ink-secondary inline-flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Pick exact date"
              className="num h-10 px-2.5 rounded-xl bg-subtle border border-line text-[12.5px] font-medium text-ink outline-none focus:border-accent"
            />

            <button
              type="button"
              onClick={() => setDateFilter(getLocalTodayKey())}
              className={`h-10 px-3 rounded-xl text-[12px] font-semibold border transition-colors ${
                dateFilter === getLocalTodayKey()
                  ? 'bg-accent text-white border-accent'
                  : 'bg-surface border-line text-ink-secondary hover:text-ink'
              }`}
            >
              Today
            </button>

            <button
              type="button"
              onClick={() => setDateFilter('')}
              className={`h-10 px-3 rounded-xl text-[12px] font-semibold border transition-colors ${
                dateFilter === ''
                  ? 'bg-ink text-surface border-ink'
                  : 'bg-surface border-line text-ink-secondary hover:text-ink'
              }`}
            >
              All Days
            </button>
          </div>

          {/* Search */}
          <div className="flex items-center gap-2 h-10 px-3 rounded-xl bg-subtle border border-line focus-within:border-accent flex-1 min-w-[200px] sm:max-w-xs">
            <Search className="w-4 h-4 text-ink-muted shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search action, amount, party..."
              className="w-full bg-transparent text-[13px] text-ink placeholder:text-ink-muted outline-none"
            />
          </div>
        </div>

        {/* Module & Action Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {FILTER_MODULES.map((m) => {
            const active = moduleFilter === m;
            const label = m === 'all' ? 'All Modules' : (MODULE_META[m]?.label || m);
            return (
              <button
                key={m}
                type="button"
                onClick={() => { Haptics.selection(); setModuleFilter(m); }}
                className={`h-8 px-3 rounded-full text-[11.5px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface border-line text-ink-secondary hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}

          <span className="w-px h-5 bg-line mx-1 shrink-0" />

          {['all', 'POST', 'PUT', 'DELETE'].map((mt) => {
            const active = methodFilter === mt;
            const label = mt === 'all' ? 'Any Action' : mt === 'POST' ? 'Added' : mt === 'PUT' ? 'Updated' : 'Deleted';
            return (
              <button
                key={mt}
                type="button"
                onClick={() => { Haptics.selection(); setMethodFilter(mt); }}
                className={`h-8 px-3 rounded-full text-[11.5px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-ink text-surface border-ink'
                    : 'bg-subtle border-line text-ink-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Date & Time Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card padding="md" className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            {dateFilter ? 'Actions This Day' : 'Total Logged'}
          </div>
          <div className="num text-[24px] font-bold text-ink leading-none">{summary.total}</div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">First Action</div>
          <div className="num text-[20px] font-bold text-accent leading-none">{formatShortTime(summary.firstTime)}</div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Last Action</div>
          <div className="num text-[20px] font-bold text-positive leading-none">{formatShortTime(summary.lastTime)}</div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Active Modules</div>
          <div className="num text-[24px] font-bold text-ink leading-none">{summary.activeModules}</div>
        </Card>
      </div>

      {/* Sequence Timeline Spine */}
      {loading ? (
        <Card padding="lg" className="flex items-center justify-center gap-2 py-16 text-ink-muted">
          <Loader2 className="w-6 h-6 animate-spin text-accent" />
          <span className="text-[13.5px]">Loading chronological sequence...</span>
        </Card>
      ) : grouped.length === 0 ? (
        <Card padding="lg" className="text-center space-y-2 py-14">
          <span className="w-12 h-12 rounded-2xl bg-accent-soft text-accent mx-auto inline-flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </span>
          <h2 className="text-[16px] font-bold text-ink">No actions recorded for {formatDisplayDate(dateFilter)}</h2>
          <p className="text-[13px] text-ink-muted max-w-sm mx-auto">
            Every transaction, Khata entry, habit, task, water log, note, and update you make will appear here in exact date &amp; time order.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {grouped.map(([dayKey, rows]) => (
            <section key={dayKey} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[12px] font-bold uppercase tracking-wider text-ink-muted inline-flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5 text-accent" />
                  {formatDisplayDate(dayKey)}
                </h2>
                <Badge tone="neutral" className="num">{rows.length} steps</Badge>
              </div>

              <div className="relative pl-3 sm:pl-4 space-y-2 before:content-[''] before:absolute before:left-[18px] sm:before:left-[22px] before:top-3 before:bottom-3 before:w-px before:bg-line">
                {rows.map((ev, idx) => {
                  const meta = MODULE_META[ev.module] || MODULE_META.other;
                  const Icon = meta.icon;
                  const stepNum = order === 'asc' ? idx + 1 : rows.length - idx;
                  const prevEv = idx > 0 ? rows[idx - 1] : null;
                  const gap = prevEv ? formatGap(prevEv.createdAt, ev.createdAt) : '';

                  return (
                    <div key={ev._id} className="relative pl-8 sm:pl-9">
                      {/* Sequence Node */}
                      <span
                        className={`num absolute left-0 top-3.5 w-6 h-6 rounded-full border-2 border-canvas text-[10px] font-bold inline-flex items-center justify-center shadow-xs ${meta.cls}`}
                      >
                        {stepNum}
                      </span>

                      <Card padding="sm" className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="num inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-subtle border border-line text-[11px] font-bold text-ink">
                              <Clock className="w-3 h-3 text-accent" />
                              {formatExactTime(ev.createdAt)}
                            </span>
                            {gap && (
                              <span className="num text-[10.5px] font-semibold text-ink-muted">
                                {gap}
                              </span>
                            )}
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${meta.cls}`}>
                              {meta.label}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${METHOD_BADGE[ev.method] || 'bg-subtle text-ink-muted'}`}>
                              {ev.action}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {ev.reversedAt ? (
                              <span className="h-7 px-2 rounded-lg bg-subtle text-ink-muted text-[10.5px] font-bold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Reversed
                              </span>
                            ) : ev.reversible ? (
                              <button
                                type="button"
                                disabled={undoingId === ev._id}
                                onClick={() => handleUndo(ev)}
                                className="h-7 px-2.5 rounded-lg bg-negative-soft hover:bg-negative/20 text-negative text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-60 transition-colors"
                              >
                                {undoingId === ev._id ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                                <span>Reverse</span>
                              </button>
                            ) : null}
                            {ev.route && (
                              <Link
                                to={ev.route}
                                className="h-7 px-2.5 rounded-lg bg-subtle hover:bg-line/70 text-[11px] font-semibold text-ink-secondary hover:text-ink inline-flex items-center gap-1 shrink-0 transition-colors"
                              >
                                <span>Open</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </Link>
                            )}
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5 pt-0.5">
                          <span className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 mt-0.5 ${meta.cls}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13.5px] font-semibold text-ink leading-snug break-words">
                              {ev.summary}
                            </p>
                            {ev.meta?.targetDate && ev.meta.targetDate !== ev.dateKey && (
                              <p className="num text-[11px] text-ink-muted mt-0.5">
                                Record Date: {ev.meta.targetDate}
                              </p>
                            )}
                          </div>
                        </div>
                      </Card>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          {hasMore && (
            <div className="flex justify-center pt-1">
              <Button
                variant="secondary"
                loading={loadingMore}
                onClick={() => fetchActivity({ append: true, cursor: nextCursor })}
              >
                Load Older Actions
              </Button>
            </div>
          )}
        </div>
      )}
    </PageContainer>
  );
};

export default ActivityTimeline;
