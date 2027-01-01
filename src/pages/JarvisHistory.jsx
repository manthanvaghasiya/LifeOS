import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic, RotateCcw, Trash2, Search, CheckSquare, Wallet, BookOpen,
  Activity, Flame, ClipboardList, Target, StickyNote, MessageSquare,
  ArrowUpRight, Sparkles, CheckCircle2, Loader2,
} from 'lucide-react';
import { PageContainer, PageHeader, Card, Button } from '../components/ui/ds';
import { useToast } from '../context/ToastContext';
import { queryClient } from '../lib/queryClient';
import { Haptics } from '../utils/haptics';
import {
  loadJarvisHistory,
  undoAiSavedItem,
  clearJarvisHistory,
  JARVIS_HISTORY_EVENT,
} from '../utils/aiActionExecutor';

const TYPE_META = {
  task: { label: 'Task', icon: CheckSquare, badge: 'bg-blue-500/12 text-blue-600 dark:text-blue-300', route: '/routine?tab=tasks' },
  transaction: { label: 'Money', icon: Wallet, badge: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300', route: '/transactions' },
  khata: { label: 'Khata', icon: BookOpen, badge: 'bg-amber-500/12 text-amber-600 dark:text-amber-300', route: '/transactions?tab=khata' },
  health: { label: 'Health', icon: Activity, badge: 'bg-sky-500/12 text-sky-600 dark:text-sky-300', route: '/health' },
  habit: { label: 'Habit', icon: Flame, badge: 'bg-violet-500/12 text-violet-600 dark:text-violet-300', route: '/habits' },
  routine: { label: 'Routine', icon: ClipboardList, badge: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300', route: '/routine' },
  goal: { label: 'Goal', icon: Target, badge: 'bg-rose-500/12 text-rose-600 dark:text-rose-300', route: '/routine?tab=goals' },
  note: { label: 'Note', icon: StickyNote, badge: 'bg-orange-500/12 text-orange-600 dark:text-orange-300', route: '/notes' },
  ask: { label: 'Q&A', icon: MessageSquare, badge: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-300', route: '' },
};

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'task', label: 'Tasks' },
  { id: 'transaction', label: 'Money' },
  { id: 'khata', label: 'Khata' },
  { id: 'health', label: 'Health' },
  { id: 'habit', label: 'Habits' },
  { id: 'routine', label: 'Routine' },
  { id: 'goal', label: 'Goals' },
  { id: 'note', label: 'Notes' },
  { id: 'ask', label: 'Q&A' },
];

const formatDayHeading = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Earlier';
  const today = new Date();
  const yest = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const key = d.toDateString();
  if (key === today.toDateString()) return 'Today';
  if (key === yest.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

const JarvisHistory = () => {
  const toast = useToast();
  const [items, setItems] = useState(() => loadJarvisHistory());
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    const sync = () => setItems(loadJarvisHistory());
    window.addEventListener(JARVIS_HISTORY_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(JARVIS_HISTORY_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const stats = useMemo(() => {
    const total = items.length;
    const undoable = items.filter((i) => i.entityType !== 'ask' && i.undoable && !i.undone).length;
    const undone = items.filter((i) => i.undone).length;
    const qna = items.filter((i) => i.entityType === 'ask').length;
    return { total, undoable, undone, qna };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== 'all' && item.entityType !== filter) return false;
      if (!q) return true;
      return `${item.label || ''} ${item.query || ''} ${item.reply || ''} ${item.entityType || ''}`.toLowerCase().includes(q);
    });
  }, [items, filter, query]);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const item of filtered) {
      const heading = formatDayHeading(item.createdAt);
      if (!map.has(heading)) map.set(heading, []);
      map.get(heading).push(item);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const handleUndo = async (item) => {
    if (!item.undoable || item.undone || busyId) return;
    Haptics.medium();
    setBusyId(item.historyId);
    const ok = await undoAiSavedItem(item);
    setBusyId(null);
    if (ok) {
      queryClient.invalidateQueries();
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'undo' } }));
      setItems(loadJarvisHistory());
      toast.success(`Undid: ${item.label}`);
    } else {
      toast.error('Could not undo — it may already be deleted or edited.');
    }
  };

  const handleClearUndone = () => {
    Haptics.light();
    setItems(clearJarvisHistory({ onlyUndone: true }));
    toast.info('Cleared undone entries.');
  };

  const handleClearAll = () => {
    if (!window.confirm('Clear your Jarvis history log? (Your actual LifeOS data stays untouched.)')) return;
    Haptics.medium();
    setItems(clearJarvisHistory({ onlyUndone: false }));
    toast.info('Jarvis log cleared.');
  };

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Jarvis AI · Audit & Undo"
        title="Jarvis Activity Log"
        subtitle="See everything Jarvis added across tasks, money, Khata, health & notes — and undo any item in 1 tap."
        primaryAction={
          <Button
            leftIcon={Mic}
            onClick={() => window.dispatchEvent(new Event('lifeos-open-jarvis'))}
          >
            Open Jarvis
          </Button>
        }
        secondaryActions={
          <div className="flex items-center gap-2">
            {stats.undone > 0 && (
              <Button variant="secondary" size="sm" onClick={handleClearUndone}>
                Clear Undone
              </Button>
            )}
            {items.length > 0 && (
              <Button variant="secondary" size="sm" leftIcon={Trash2} onClick={handleClearAll}>
                Clear Log
              </Button>
            )}
          </div>
        }
      />

      {/* Compact KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Logged', value: stats.total, color: 'text-ink' },
          { label: 'Active (Undoable)', value: stats.undoable, color: 'text-accent' },
          { label: 'Undone', value: stats.undone, color: 'text-negative' },
          { label: 'Voice Q&As', value: stats.qna, color: 'text-positive' },
        ].map((k) => (
          <Card key={k.label} padding="md" className="space-y-1">
            <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">
              {k.label}
            </div>
            <div className={`num text-[26px] font-bold leading-none ${k.color}`}>
              {k.value}
            </div>
          </Card>
        ))}
      </div>

      {/* Search + Filter Pills */}
      <Card padding="sm" className="space-y-3">
        <div className="flex items-center gap-2 h-10 px-3 rounded-xl bg-subtle border border-line focus-within:border-accent transition-colors">
          <Search className="w-4 h-4 text-ink-muted shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Jarvis tasks, expenses, spoken phrases..."
            className="w-full bg-transparent text-[13.5px] text-ink placeholder:text-ink-muted outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => { Haptics.selection(); setFilter(f.id); }}
                className={`h-8 px-3 rounded-full text-[12px] font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                  active
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface border-line text-ink-secondary hover:text-ink hover:bg-subtle'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Date-Grouped History Timeline */}
      {grouped.length === 0 ? (
        <Card padding="lg" className="text-center space-y-3 py-12">
          <span className="w-12 h-12 rounded-2xl bg-accent-soft text-accent mx-auto inline-flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </span>
          <div className="space-y-1">
            <h2 className="text-[16px] font-bold text-ink">No Jarvis activity yet</h2>
            <p className="text-[13px] text-ink-muted max-w-sm mx-auto">
              Every task, expense, Khata entry, habit, water log, note, and question Jarvis handles will appear here with 1-tap Undo.
            </p>
          </div>
          <Button
            leftIcon={Mic}
            onClick={() => window.dispatchEvent(new Event('lifeos-open-jarvis'))}
          >
            Try Jarvis Now
          </Button>
        </Card>
      ) : (
        <div className="space-y-5">
          {grouped.map(([day, rows]) => (
            <section key={day} className="space-y-2.5">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-ink-muted px-1">
                {day} ({rows.length})
              </h2>
              <div className="space-y-2">
                {rows.map((item) => {
                  const meta = TYPE_META[item.entityType] || TYPE_META.note;
                  const Icon = meta.icon;
                  const timeStr = item.createdAt
                    ? new Date(item.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
                    : '';
                  const route = item.route || meta.route;
                  const isBusy = busyId === item.historyId;

                  return (
                    <Card
                      key={item.historyId}
                      padding="sm"
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-opacity ${
                        item.undone ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${meta.badge}`}>
                          <Icon className="w-[17px] h-[17px]" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${meta.badge}`}>
                              {meta.label}
                            </span>
                            {item.undone && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-negative-soft text-negative">
                                Undone
                              </span>
                            )}
                            <span className="num text-[11px] text-ink-muted">{timeStr}</span>
                          </div>
                          <div className={`text-[14px] font-semibold text-ink mt-1 break-words ${item.undone ? 'line-through' : ''}`}>
                            {item.label || item.query}
                          </div>
                          {item.query && item.query !== item.label && (
                            <p className="text-[12px] text-ink-muted mt-0.5 truncate">
                              “{item.query}”
                            </p>
                          )}
                          {item.entityType === 'ask' && item.reply && (
                            <p className="text-[12.5px] text-ink-secondary mt-1 line-clamp-2">
                              {item.reply}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 pl-12 sm:pl-0">
                        {route && !item.undone && (
                          <Link
                            to={route}
                            className="h-9 px-3 rounded-xl bg-subtle hover:bg-line/70 text-ink text-[12px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <span>Open</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                        {item.entityType !== 'ask' && item.undoable && !item.undone && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUndo(item)}
                            className="h-9 px-3.5 rounded-xl bg-negative-soft hover:bg-negative/20 text-negative text-[12px] font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                          >
                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                            <span>Undo</span>
                          </button>
                        )}
                        {item.undone && (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-ink-muted px-2">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Reverted
                          </span>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </PageContainer>
  );
};

export default JarvisHistory;
