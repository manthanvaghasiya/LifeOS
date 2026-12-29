import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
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
  { id: 'act-expense', group: 'Quick Actions', title: 'New Expense / Income', subtitle: 'Open Quick Add composer', icon: Plus, action: 'quick-add', tab: 'expense' },
  { id: 'act-task', group: 'Quick Actions', title: 'New Task', subtitle: 'Add action item or follow-up', icon: Target, action: 'quick-add', tab: 'task' },
  { id: 'act-note', group: 'Quick Actions', title: 'Quick Note', subtitle: 'Save idea or client chat snippet', icon: StickyNote, action: 'quick-add', tab: 'note' },
  { id: 'act-theme', group: 'Quick Actions', title: 'Toggle Dark / Light Theme', subtitle: 'Switch interface appearance', icon: Sun, action: 'toggle-theme' },
  { id: 'act-ai', group: 'AI Natural Capture', title: 'AI Natural Capture', subtitle: 'Type or speak English, Hindi, Hinglish, or Gujarati', icon: Sparkles, action: 'toggle-ai' },
  { id: 'nav-home', group: 'Jump To', title: 'Dashboard', subtitle: 'Daily overview & priorities', icon: LayoutDashboard, path: '/', shortcut: 'G D' },
  { id: 'nav-routine', group: 'Jump To', title: 'Routine & Focus', subtitle: 'Daily timeline, tasks & goals', icon: ClipboardList, path: '/routine', shortcut: 'G R' },
  { id: 'nav-habits', group: 'Jump To', title: 'Habits', subtitle: 'Targets, limits & streaks', icon: CalendarCheck, path: '/habits', shortcut: 'G H' },
  { id: 'nav-goals', group: 'Jump To', title: 'Goals', subtitle: 'Short & long term ambitions', icon: Target, path: '/routine?tab=goals', shortcut: 'G G' },
  { id: 'nav-finance', group: 'Jump To', title: 'Finance & Khata', subtitle: 'Ledger, banks & analytics', icon: TrendingUp, path: '/transactions', shortcut: 'G F' },
  { id: 'nav-khata', group: 'Jump To', title: 'Business Khata', subtitle: 'Party credit & debit ledger', icon: BookOpen, path: '/transactions?tab=khata' },
  { id: 'nav-budgets', group: 'Jump To', title: 'Monthly Budgets', subtitle: 'Category limits & alerts', icon: Wallet, path: '/transactions?tab=budgets' },
  { id: 'nav-assets', group: 'Jump To', title: 'Investments & IPOs', subtitle: 'Holdings, SIPs, metals & IPOs', icon: Briefcase, path: '/assets', shortcut: 'G A' },
  { id: 'nav-ipo', group: 'Jump To', title: 'Mainboard IPOs', subtitle: 'UPI mandate & allotment', icon: TrendingUp, path: '/assets?tab=ipos' },
  { id: 'nav-sips', group: 'Jump To', title: 'SIP Schedules', subtitle: 'Recurring mutual fund SIPs', icon: TrendingUp, path: '/assets?tab=sips' },
  { id: 'nav-health', group: 'Jump To', title: 'Health', subtitle: 'Calories, steps & weight', icon: Activity, path: '/health', shortcut: 'G L' },
  { id: 'nav-notes', group: 'Jump To', title: 'Notes & Leads', subtitle: 'Ideas & saved messages', icon: StickyNote, path: '/notes', shortcut: 'G N' },
  { id: 'nav-review', group: 'Jump To', title: 'Weekly Review', subtitle: 'Scorecard, reports & exports', icon: BarChart3, path: '/review', shortcut: 'G V' },
  { id: 'nav-reminders', group: 'Jump To', title: 'Reminders', subtitle: 'Native daily alarms & alerts', icon: Bell, path: '/settings?tab=reminders' },
  { id: 'nav-settings', group: 'Jump To', title: 'Settings & Backup', subtitle: 'Profile, theme & JSON backup', icon: Settings, path: '/settings?tab=data', shortcut: 'G S' },
];

const Keycap = ({ children }) => (
  <kbd className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md bg-surface border border-line text-[10px] font-semibold text-ink-secondary shadow-[0_1px_0_var(--border-subtle)] leading-none">
    {children}
  </kbd>
);

/**
 * CommandPalette — Raycast-grade Spotlight modal (⌘K / Ctrl+K) unifying navigation,
 * live records search, Quick Actions, and AI Natural Capture.
 */
const CommandPalette = ({ isOpen, onClose, onQuickAdd }) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const inputRef = useRef(null);
  const activeItemRef = useRef(null);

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
    const timer = setTimeout(() => inputRef.current?.focus(), 25);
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
      return `${item.title} ${item.subtitle} ${item.group} ${item.shortcut || ''}`.toLowerCase().includes(q);
    }).map((item) => ({
      ...item,
      icon: item.id === 'act-theme' ? (theme === 'dark' ? Sun : Moon) : item.icon,
    }));

    if (!q) return staticMatches.slice(0, 14);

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

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'nearest' });
  }, [safeIndex, isOpen]);

  const executeItem = (item) => {
    if (!item) return;
    if (item.action === 'toggle-ai') {
      setAiMode(true);
      return;
    }
    if (item.action === 'quick-add') {
      closePalette();
      onQuickAdd?.(item.tab || 'expense');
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

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[8vh] sm:pt-[11vh] px-4">
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[3px]"
            onClick={closePalette}
          />

          <Motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command and AI Quick-Capture Palette"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[620px] bg-surface border border-line rounded-2xl shadow-popover overflow-hidden z-10"
          >
            {/* Top Search / AI Mode Input */}
            <div className="flex items-center gap-3 px-4 h-14 border-b border-line">
              {aiMode ? (
                <Sparkles className="w-4 h-4 text-accent shrink-0" />
              ) : (
                <Search className="w-4 h-4 text-accent shrink-0" />
              )}

              {aiMode ? (
                <div className="flex-1 min-w-0">
                  <span className="text-[14px] font-semibold text-ink">AI Natural Capture</span>
                  <span className="ml-2 text-[12px] text-ink-muted hidden sm:inline">
                    Expense, task, habit, or note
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
                  placeholder="Jump to a page, search records, or run an action..."
                  className="flex-1 min-w-0 bg-transparent text-[14.5px] text-ink placeholder:text-ink-muted outline-none"
                />
              )}

              {loadingData && !aiMode && (
                <Loader2 className="w-4 h-4 text-ink-muted animate-spin shrink-0" />
              )}

              <button
                type="button"
                onClick={() => setAiMode((prev) => !prev)}
                className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11.5px] font-semibold transition-all shrink-0 ${
                  aiMode
                    ? 'bg-accent text-white shadow-xs'
                    : 'bg-accent-soft text-accent hover:opacity-90'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>{aiMode ? 'Search' : 'AI'}</span>
              </button>

              <button
                type="button"
                onClick={closePalette}
                className="w-7 h-7 rounded-lg hover:bg-subtle text-ink-muted hover:text-ink inline-flex items-center justify-center shrink-0 transition-colors"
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
              <div className="max-h-[54vh] overflow-y-auto p-2">
                {results.length > 0 ? (
                  results.map((item, index) => {
                    const IconComp = item.icon;
                    const isSelected = index === safeIndex;
                    const showGroupHeader = index === 0 || results[index - 1].group !== item.group;

                    return (
                      <React.Fragment key={item.id}>
                        {showGroupHeader && (
                          <div className="px-3 pt-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-ink-muted">
                            {item.group}
                          </div>
                        )}
                        <button
                          ref={isSelected ? activeItemRef : null}
                          type="button"
                          onMouseEnter={() => setSelectedIndex(index)}
                          onClick={() => executeItem(item)}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-[10px] text-left transition-colors ${
                            isSelected
                              ? 'bg-accent-soft text-accent'
                              : 'text-ink hover:bg-subtle'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? 'bg-accent text-white shadow-xs'
                                  : 'bg-subtle text-ink-secondary'
                              }`}
                            >
                              <IconComp className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-medium truncate">{item.title}</div>
                              {item.subtitle && (
                                <div className={`text-[11.5px] truncate ${isSelected ? 'text-accent/80' : 'text-ink-muted'}`}>
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.shortcut && (
                              <span className="hidden sm:inline-flex items-center gap-0.5">
                                {item.shortcut.split(' ').map((k) => (
                                  <Keycap key={k}>{k}</Keycap>
                                ))}
                              </span>
                            )}
                            <ArrowRight className={`w-3.5 h-3.5 transition-opacity ${isSelected ? 'opacity-90' : 'opacity-0'}`} />
                          </div>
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
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] bg-accent-soft text-accent text-[12.5px] font-semibold hover:opacity-90 transition-opacity"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Capture &ldquo;{query}&rdquo; with AI</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Raycast Keycap Footer */}
            <div className="px-4 py-2.5 bg-subtle/60 border-t border-line flex items-center justify-between text-[11px] font-medium text-ink-muted">
              <div className="flex items-center gap-3">
                {aiMode ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Keycap>↵</Keycap> Parse
                    <Keycap>Esc</Keycap> Close
                  </span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <Keycap>↑</Keycap><Keycap>↓</Keycap> Navigate
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Keycap>↵</Keycap> Open
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Keycap>Esc</Keycap> Close
                    </span>
                  </>
                )}
              </div>
              <span className="inline-flex items-center gap-1">
                <Keycap>⌘</Keycap><Keycap>K</Keycap>
              </span>
            </div>
          </Motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CommandPalette;
