import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, X, ArrowRight, LayoutDashboard, ClipboardList,
  CalendarCheck, TrendingUp, BookOpen, Target, StickyNote,
  Activity, Briefcase, BarChart3, Bell, Settings, Plus,
  Moon, Sun, Users, Wallet, Loader2, Sparkles
} from 'lucide-react';
import API from '../../services/api';
import { queryClient } from '../../lib/queryClient';
import { formatCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import QuickCaptureBar from './QuickCaptureBar';

const STATIC_COMMANDS = [
  { id: 'act-ai', group: 'Quick Actions', title: 'AI Quick-Capture', subtitle: 'Parse English, Hindi, Hinglish, or Gujarati', icon: Sparkles, action: 'toggle-ai' },
  { id: 'act-expense', group: 'Quick Actions', title: 'Open Quick Add Modal', subtitle: 'Expense, Task, Habit Log, Note, or AI', icon: Plus, action: 'quick-add' },
  { id: 'act-theme', group: 'Quick Actions', title: 'Toggle Dark / Light Theme', subtitle: 'Switch interface appearance', icon: Sun, action: 'toggle-theme' },
  { id: 'nav-home', group: 'Pages', title: 'Dashboard', subtitle: 'Daily overview & priorities', icon: LayoutDashboard, path: '/' },
  { id: 'nav-routine', group: 'Pages', title: 'Routine & Focus', subtitle: 'Daily checklist, tasks & goals', icon: ClipboardList, path: '/routine' },
  { id: 'nav-tasks', group: 'Pages', title: 'Focus · Tasks', subtitle: 'Business & goal action tasks', icon: Target, path: '/routine?tab=tasks' },
  { id: 'nav-goals', group: 'Pages', title: 'Focus · Goals', subtitle: 'Short & long term ambitions', icon: Target, path: '/routine?tab=goals' },
  { id: 'nav-habits', group: 'Pages', title: 'Habits', subtitle: 'Targets, limits & streaks', icon: CalendarCheck, path: '/habits' },
  { id: 'nav-finance', group: 'Pages', title: 'Finance & Khata', subtitle: 'Ledger, banks & analytics', icon: TrendingUp, path: '/transactions' },
  { id: 'nav-khata', group: 'Pages', title: 'Business Khata', subtitle: 'Party credit/debit ledger', icon: BookOpen, path: '/transactions?tab=khata' },
  { id: 'nav-budgets', group: 'Pages', title: 'Monthly Budgets', subtitle: 'Category limits & alerts', icon: Wallet, path: '/transactions?tab=budgets' },
  { id: 'nav-assets', group: 'Pages', title: 'Investments & IPOs', subtitle: 'Holdings, SIPs, metals & IPOs', icon: Briefcase, path: '/assets' },
  { id: 'nav-ipo', group: 'Pages', title: 'Mainboard IPOs', subtitle: 'UPI mandate & allotment', icon: TrendingUp, path: '/assets?tab=ipos' },
  { id: 'nav-sips', group: 'Pages', title: 'SIP Schedules', subtitle: 'Recurring mutual fund SIPs', icon: TrendingUp, path: '/assets?tab=sips' },
  { id: 'nav-health', group: 'Pages', title: 'Health', subtitle: 'Calories, steps & weight', icon: Activity, path: '/health' },
  { id: 'nav-notes', group: 'Pages', title: 'Notes & Leads', subtitle: 'Ideas & saved messages', icon: StickyNote, path: '/notes' },
  { id: 'nav-review', group: 'Pages', title: 'Weekly Review', subtitle: 'Scorecard, reports & exports', icon: BarChart3, path: '/review' },
  { id: 'nav-reminders', group: 'Pages', title: 'Reminders', subtitle: 'Native daily alarms & alerts', icon: Bell, path: '/settings?tab=reminders' },
  { id: 'nav-settings', group: 'Pages', title: 'Settings & Backup', subtitle: 'Profile, theme & JSON backup', icon: Settings, path: '/settings?tab=data' },
];

/**
 * CommandPalette — unified Ctrl+K Search & AI Quick-Capture Palette.
 * Instant page jumps, live records search, and inline natural-language capture.
 */
const CommandPalette = ({ isOpen, onClose, onQuickAdd }) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const inputRef = useRef(null);

  const [query, setQuery] = useState('');
  const [aiMode, setAiMode] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loadingData, setLoadingData] = useState(false);
  const [dataCache, setDataCache] = useState({
    loaded: false,
    transactions: [],
    notes: [],
    leads: [],
    goals: [],
    habits: [],
  });

  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => clearTimeout(timer);
  }, [isOpen, aiMode]);

  useEffect(() => {
    if (!isOpen || dataCache.loaded) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingData(true);
    });
    Promise.all([
      API.get('/transactions').catch(() => ({ data: [] })),
      API.get('/notes').catch(() => ({ data: [] })),
      API.get('/leads').catch(() => ({ data: [] })),
      API.get('/goals').catch(() => ({ data: [] })),
      API.get('/habits').catch(() => ({ data: [] })),
    ])
      .then(([txRes, noteRes, leadRes, goalRes, habitRes]) => {
        if (!active) return;
        setDataCache({
          loaded: true,
          transactions: Array.isArray(txRes.data) ? txRes.data : [],
          notes: Array.isArray(noteRes.data) ? noteRes.data : [],
          leads: Array.isArray(leadRes.data) ? leadRes.data : [],
          goals: Array.isArray(goalRes.data) ? goalRes.data : [],
          habits: Array.isArray(habitRes.data) ? habitRes.data : [],
        });
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => { active = false; };
  }, [isOpen, dataCache.loaded]);

  const closePalette = () => {
    setQuery('');
    setAiMode(false);
    setSelectedIndex(0);
    onClose?.();
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    const staticMatches = STATIC_COMMANDS.filter((item) => {
      if (!q) return true;
      return `${item.title} ${item.subtitle} ${item.group}`.toLowerCase().includes(q);
    }).map((item) => ({
      ...item,
      icon: item.id === 'act-theme' ? (theme === 'dark' ? Sun : Moon) : item.icon,
    }));

    if (!q) return staticMatches.slice(0, 12);

    const txMatches = dataCache.transactions
      .filter((t) =>
        `${t.title} ${t.category} ${t.bankAccountName || ''} ${t.paymentMode || ''} ${t.amount}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6)
      .map((t) => ({
        id: `tx-${t._id}`,
        group: 'Transactions',
        title: t.title,
        subtitle: `${t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank')} · ${t.category} · ${formatCurrency(t.amount)}`,
        icon: TrendingUp,
        path: '/transactions',
      }));

    const noteMatches = dataCache.notes
      .filter((n) => `${n.title} ${n.content} ${(n.tags || []).join(' ')}`.toLowerCase().includes(q))
      .slice(0, 4)
      .map((n) => ({
        id: `note-${n._id}`,
        group: 'Notes',
        title: n.title,
        subtitle: (n.content || '').slice(0, 60),
        icon: StickyNote,
        path: '/notes',
      }));

    const leadMatches = dataCache.leads
      .filter((l) => `${l.name} ${l.source} ${l.phone || ''} ${l.notes || ''}`.toLowerCase().includes(q))
      .slice(0, 4)
      .map((l) => ({
        id: `lead-${l._id}`,
        group: 'Leads',
        title: l.name,
        subtitle: `${l.source} · ${l.stage}`,
        icon: Users,
        path: '/review',
      }));

    const goalMatches = dataCache.goals
      .filter((g) => `${g.title} ${g.type}`.toLowerCase().includes(q))
      .slice(0, 4)
      .map((g) => ({
        id: `goal-${g._id}`,
        group: 'Goals',
        title: g.title,
        subtitle: `${g.type}${g.isCompleted ? ' · Completed' : ''}`,
        icon: Target,
        path: '/routine?tab=goals',
      }));

    const habitMatches = dataCache.habits
      .filter((h) => `${h.title}`.toLowerCase().includes(q))
      .slice(0, 4)
      .map((h) => ({
        id: `habit-${h._id}`,
        group: 'Habits',
        title: h.title,
        subtitle: `${h.streak || 0}d streak`,
        icon: CalendarCheck,
        path: '/habits',
      }));

    return [...staticMatches, ...txMatches, ...leadMatches, ...noteMatches, ...goalMatches, ...habitMatches];
  }, [query, dataCache, theme]);

  const safeIndex = results.length > 0 ? Math.min(selectedIndex, results.length - 1) : 0;

  const executeItem = (item) => {
    if (!item) return;
    if (item.action === 'toggle-ai') {
      setAiMode(true);
      return;
    }
    if (item.action === 'quick-add') {
      closePalette();
      onQuickAdd?.('expense');
      return;
    }
    if (item.action === 'toggle-theme') {
      toggleTheme();
      closePalette();
      return;
    }
    if (item.path) {
      navigate(item.path);
      closePalette();
    }
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePalette();
      } else if (!aiMode && e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (!aiMode && e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
      } else if (!aiMode && e.key === 'Enter' && results[safeIndex]) {
        e.preventDefault();
        executeItem(results[safeIndex]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[8vh] sm:pt-[10vh] px-4">
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
        onClick={closePalette}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command and AI Quick-Capture Palette"
        className="relative w-full max-w-xl bg-surface border border-line rounded-2xl shadow-popover overflow-hidden z-10 animate-fade-in-up"
      >
        {/* Top Mode Bar / Search Input */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-line">
          {aiMode ? (
            <Sparkles className="w-4 h-4 text-accent shrink-0" />
          ) : (
            <Search className="w-4 h-4 text-accent shrink-0" />
          )}

          {aiMode ? (
            <div className="flex-1 text-[13.5px] font-medium text-ink">
              AI Quick-Capture
              <span className="ml-2 text-[11px] font-normal text-ink-muted hidden sm:inline">
                Expense, task, habit, or note in natural language
              </span>
            </div>
          ) : (
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              placeholder="Search, log expense, or add task..."
              className="flex-1 min-w-0 bg-transparent text-[14px] text-ink placeholder:text-ink-muted outline-none"
            />
          )}

          {loadingData && !aiMode && (
            <Loader2 className="w-4 h-4 text-ink-muted animate-spin shrink-0" />
          )}

          <button
            type="button"
            onClick={() => setAiMode((prev) => !prev)}
            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11.5px] font-medium transition-colors shrink-0 ${
              aiMode
                ? 'bg-accent text-white'
                : 'bg-accent-soft text-accent hover:opacity-90'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>{aiMode ? 'Search' : 'AI'}</span>
          </button>

          <button
            type="button"
            onClick={closePalette}
            className="w-7 h-7 rounded-lg hover:bg-subtle text-ink-muted hover:text-ink inline-flex items-center justify-center shrink-0"
            aria-label="Close palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {aiMode ? (
          <div className="p-4">
            <QuickCaptureBar
              compact
              onSaved={({ entityType, data }) => {
                queryClient.invalidateQueries();
                window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType, data } }));
                closePalette();
              }}
            />
          </div>
        ) : (
          <div className="max-h-[55vh] overflow-y-auto p-2">
            {results.length > 0 ? (
              results.map((item, index) => {
                const IconComp = item.icon;
                const isSelected = index === safeIndex;
                const showGroupHeader = index === 0 || results[index - 1].group !== item.group;

                return (
                  <React.Fragment key={item.id}>
                    {showGroupHeader && (
                      <div className="px-3 pt-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                        {item.group}
                      </div>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIndex(index)}
                      onClick={() => executeItem(item)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                        isSelected
                          ? 'bg-accent-soft text-accent'
                          : 'text-ink hover:bg-subtle'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-accent text-white'
                              : 'bg-subtle text-ink-secondary'
                          }`}
                        >
                          <IconComp className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium truncate">{item.title}</div>
                          {item.subtitle && (
                            <div className={`text-[11.5px] truncate ${isSelected ? 'text-accent/80' : 'text-ink-muted'}`}>
                              {item.subtitle}
                            </div>
                          )}
                        </div>
                      </div>
                      <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'opacity-90' : 'opacity-0'}`} />
                    </button>
                  </React.Fragment>
                );
              })
            ) : (
              <div className="py-10 text-center space-y-3">
                <p className="text-[13px] text-ink-muted">No results for &ldquo;{query}&rdquo;</p>
                <button
                  type="button"
                  onClick={() => setAiMode(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] bg-accent-soft text-accent text-[12.5px] font-medium hover:opacity-90 transition-opacity"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Try capturing with AI instead</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Footer Hints */}
        <div className="px-4 py-2 bg-subtle/60 border-t border-line flex items-center justify-between text-[10.5px] font-medium text-ink-muted">
          <div className="flex items-center gap-3">
            {aiMode ? (
              <span>Enter to parse · Esc to close</span>
            ) : (
              <>
                <span>↑↓ Navigate</span>
                <span>↵ Open</span>
                <span>Esc Close</span>
              </>
            )}
          </div>
          <span>⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
