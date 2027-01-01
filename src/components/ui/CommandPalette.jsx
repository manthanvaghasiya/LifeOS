import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  Search, X, ArrowRight, LayoutDashboard, ClipboardList,
  CalendarCheck, TrendingUp, BookOpen, Target, StickyNote,
  Activity, Briefcase, BarChart3, Bell, Settings, Plus,
  Moon, Sun, Users, Wallet, Loader2, Sparkles, MessageSquareText
} from 'lucide-react';
import API from '../../services/api';
import { queryClient } from '../../lib/queryClient';
import { formatCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import { Haptics } from '../../utils/haptics';
import { useKeyboardViewport } from '../../hooks/useKeyboardViewport';
import QuickCaptureBar from './QuickCaptureBar';
import AskLifeOsPanel from './AskLifeOsPanel';

const MOBILE_AI_EXAMPLES = [
  '250 fuel UPI',
  'call client 5pm',
  '15000 payment HDFC',
  'gym done',
];

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isDesktop;
};

const STATIC_COMMANDS = [
  { id: 'act-expense', group: 'Quick Actions', title: 'New Expense / Income', subtitle: 'Open Quick Add composer', icon: Plus, action: 'quick-add', tab: 'expense' },
  { id: 'act-task', group: 'Quick Actions', title: 'New Task', subtitle: 'Add action item or follow-up', icon: Target, action: 'quick-add', tab: 'task' },
  { id: 'act-note', group: 'Quick Actions', title: 'Quick Note', subtitle: 'Save idea or client chat snippet', icon: StickyNote, action: 'quick-add', tab: 'note' },
  { id: 'act-theme', group: 'Quick Actions', title: 'Toggle Dark / Light Theme', subtitle: 'Switch interface appearance', icon: Sun, action: 'toggle-theme' },
  { id: 'act-ask-ai', group: 'AI Assistant', title: 'Ask LifeOS AI', subtitle: 'Ask about spend, Khata, Flat, habits, SIPs & health', icon: MessageSquareText, action: 'toggle-ask' },
  { id: 'act-ai', group: 'AI Assistant', title: 'AI Natural Capture', subtitle: 'Type or speak English, Hindi, Hinglish, or Gujarati', icon: Sparkles, action: 'toggle-ai' },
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
const CommandPalette = ({ isOpen, onClose, onQuickAdd, initialMode = 'search' }) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const isDesktop = useIsDesktop();
  const { keyboardHeight, isKeyboardOpen } = useKeyboardViewport();
  const inputRef = useRef(null);
  const activeItemRef = useRef(null);

  const [query, setQuery] = useState('');
  const [aiMode, setAiMode] = useState(false);
  const [askMode, setAskMode] = useState(false);
  const [aiInitialQuery, setAiInitialQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Sync requested mode cleanly when palette opens
  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => {
      if (initialMode === 'ask') {
        setAskMode(true);
        setAiMode(false);
      } else if (initialMode === 'capture') {
        setAiMode(true);
        setAskMode(false);
      }
    }, 0);
    return () => clearTimeout(t);
  }, [isOpen, initialMode]);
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
    if (!isOpen || isDesktop) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen, isDesktop]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = setTimeout(() => inputRef.current?.focus(), isDesktop ? 25 : 120);
    return () => clearTimeout(timer);
  }, [isOpen, aiMode, isDesktop]);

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
    setAskMode(false);
    setAiInitialQuery('');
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
    if (item.action === 'toggle-ask') {
      setAskMode(true);
      setAiMode(false);
      return;
    }
    if (item.action === 'toggle-ai') {
      setAiMode(true);
      setAskMode(false);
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
      } else if (!aiMode && !askMode && e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (!aiMode && !askMode && e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
      } else if (!aiMode && !askMode && e.key === 'Enter' && results[safeIndex]) {
        e.preventDefault();
        executeItem(results[safeIndex]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  if (!isDesktop) {
    return (
      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 z-[100] flex flex-col justify-end"
            style={{ paddingBottom: isKeyboardOpen ? `${keyboardHeight}px` : undefined }}
          >
            {/* Scrim */}
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="fixed inset-0 bg-[#0E121B]/55 backdrop-blur-[3px] -z-10"
              onClick={() => {
                Haptics.light();
                closePalette();
              }}
            />

            {/* Draggable Tall Native Sheet */}
            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Search and AI Natural Capture"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36, mass: 0.85 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.04, bottom: 0.45 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 95 || info.velocity.y > 500) {
                  Haptics.light();
                  closePalette();
                }
              }}
              className="w-full h-[90dvh] max-h-[92dvh] bg-surface border-t border-line rounded-t-[28px] shadow-[0_-10px_40px_rgba(15,23,42,0.18)] flex flex-col overflow-hidden relative z-10 will-change-transform"
            >
              {/* Grab Handle */}
              <div className="w-full flex justify-center pt-2.5 pb-1.5 cursor-grab active:cursor-grabbing select-none shrink-0">
                <div className="w-10 h-1 rounded-full bg-line dark:bg-[#3A465F]" />
              </div>

              {/* Instant-Focus Pill Search Header + Mode Switcher */}
              <div className="px-4 pt-1 pb-3 border-b border-line space-y-2.5 shrink-0">
                <div className="flex items-center gap-2">
                  {/* 3-Way Segmented Mode Switcher: Search | Ask AI | Capture */}
                  <div className="flex-1 grid grid-cols-3 p-1 rounded-full bg-subtle border border-line min-w-0">
                    {[
                      { id: 'search', label: 'Search', icon: Search },
                      { id: 'ask', label: 'Ask AI', icon: MessageSquareText },
                      { id: 'capture', label: 'Capture', icon: Sparkles },
                    ].map((tab) => {
                      const TabIcon = tab.icon;
                      const active =
                        (tab.id === 'ask' && askMode) ||
                        (tab.id === 'capture' && aiMode && !askMode) ||
                        (tab.id === 'search' && !aiMode && !askMode);
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            Haptics.selection();
                            setAiInitialQuery('');
                            setAskMode(tab.id === 'ask');
                            setAiMode(tab.id === 'capture');
                          }}
                          className={`relative h-9 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                            active ? 'text-white' : 'text-ink-secondary'
                          }`}
                        >
                          {active && (
                            <Motion.span
                              layoutId="mobile-cmd-mode"
                              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                              className="absolute inset-0 rounded-full bg-[#5B67F1] shadow-xs"
                              aria-hidden="true"
                            />
                          )}
                          <TabIcon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                          <span className="relative z-10 truncate">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      Haptics.light();
                      closePalette();
                    }}
                    aria-label="Close search"
                    className="w-10 h-10 rounded-full bg-subtle border border-line inline-flex items-center justify-center text-ink-muted shrink-0 active:scale-90"
                  >
                    <X className="w-[18px] h-[18px]" />
                  </button>
                </div>

                {!aiMode && !askMode && (
                  <div className="h-11 px-4 rounded-full bg-subtle border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 flex items-center gap-2.5 min-w-0 transition-all">
                    <Search className="w-[17px] h-[17px] text-ink-muted shrink-0" />
                    <input
                      ref={inputRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setSelectedIndex(0);
                      }}
                      placeholder="Search expenses, notes, pages..."
                      className="flex-1 min-w-0 bg-transparent text-[14.5px] text-ink placeholder:text-ink-muted outline-none"
                    />
                    {loadingData && <Loader2 className="w-4 h-4 text-ink-muted animate-spin shrink-0" />}
                    {query && (
                      <button
                        type="button"
                        onClick={() => {
                          Haptics.light();
                          setQuery('');
                          inputRef.current?.focus();
                        }}
                        aria-label="Clear search"
                        className="w-7 h-7 rounded-full bg-surface border border-line inline-flex items-center justify-center text-ink-muted shrink-0 active:scale-90"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {/* Quick-Example AI Chips (empty query) */}
                {!aiMode && !askMode && !query.trim() && (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
                    {MOBILE_AI_EXAMPLES.map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => {
                          Haptics.light();
                          setAiInitialQuery(sample);
                          setAiMode(true);
                        }}
                        className="shrink-0 min-h-[44px] px-3.5 rounded-full bg-accent-soft/75 border border-accent/20 text-[12.5px] font-medium text-accent inline-flex items-center gap-1.5 active:scale-95 transition-all"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>“{sample}”</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Scrollable Sheet Body */}
              <div
                className="flex-1 overflow-y-auto overscroll-contain no-scrollbar [-webkit-overflow-scrolling:touch]"
                style={{
                  paddingBottom: isKeyboardOpen
                    ? '1rem'
                    : 'max(env(safe-area-inset-bottom, 0px), 1.25rem)',
                }}
              >
                {askMode ? (
                  <div className="p-4">
                    <AskLifeOsPanel mobile onNavigate={closePalette} />
                  </div>
                ) : aiMode ? (
                  <div className="p-4">
                    <QuickCaptureBar
                      key={aiInitialQuery || 'mobile-ai-empty'}
                      compact
                      mobileNative
                      autoFocus={!aiInitialQuery}
                      initialQuery={aiInitialQuery}
                      onSaved={({ entityType, data }) => {
                        Haptics.success();
                        queryClient.invalidateQueries();
                        window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType, data } }));
                        closePalette();
                      }}
                    />
                  </div>
                ) : (
                  <div className="p-3 space-y-1">
                    {results.length > 0 ? (
                      results.map((item, index) => {
                        const IconComp = item.icon;
                        const showGroupHeader = index === 0 || results[index - 1].group !== item.group;
                        return (
                          <React.Fragment key={item.id}>
                            {showGroupHeader && (
                              <div className="px-2.5 pt-3 pb-1 text-[11px] font-bold uppercase tracking-[0.06em] text-ink-muted">
                                {item.group}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                Haptics.light();
                                executeItem(item);
                              }}
                              className="w-full min-h-[54px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left text-ink hover:bg-subtle active:bg-subtle active:scale-[0.985] transition-all"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-10 h-10 rounded-xl bg-subtle border border-line/60 text-ink-secondary flex items-center justify-center shrink-0">
                                  <IconComp className="w-[18px] h-[18px]" strokeWidth={2} />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-[14.5px] font-semibold truncate">{item.title}</div>
                                  {item.subtitle && (
                                    <div className="text-[12.5px] text-ink-muted truncate">
                                      {item.subtitle}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <ArrowRight className="w-4 h-4 text-ink-muted/70 shrink-0" />
                            </button>
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <div className="py-12 px-4 text-center space-y-4">
                        <p className="text-[14px] text-ink-muted">No matches for “{query}”</p>
                        <button
                          type="button"
                          onClick={() => {
                            Haptics.medium();
                            setAiInitialQuery(query.trim());
                            setAiMode(true);
                          }}
                          className="w-full h-12 px-4 rounded-2xl bg-accent text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
                        >
                          <Sparkles className="w-[18px] h-[18px]" />
                          <span>Capture “{query}” with AI</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[8vh] sm:pt-[11vh] px-4">
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 bg-[#0B101B]/45 backdrop-blur-sm"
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
            className="relative w-full max-w-[620px] bg-white/92 dark:bg-[#141B2B]/92 backdrop-blur-2xl border border-white/80 dark:border-white/[0.1] rounded-3xl shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_32px_70px_-16px_rgba(15,23,42,0.34)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_32px_72px_-12px_rgba(0,0,0,0.78)] overflow-hidden z-10"
          >
            {/* Top Search / Ask AI / Capture Mode Input */}
            <div className="flex items-center gap-2.5 px-4 h-14 border-b border-line">
              {askMode ? (
                <MessageSquareText className="w-4 h-4 text-[#5B67F1] shrink-0" />
              ) : aiMode ? (
                <Sparkles className="w-4 h-4 text-accent shrink-0" />
              ) : (
                <Search className="w-4 h-4 text-accent shrink-0" />
              )}

              {askMode ? (
                <div className="flex-1 min-w-0">
                  <span className="text-[14px] font-semibold text-ink">Ask LifeOS</span>
                  <span className="ml-2 text-[12px] text-ink-muted hidden sm:inline">
                    Real answers from your data
                  </span>
                </div>
              ) : aiMode ? (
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

              {loadingData && !aiMode && !askMode && (
                <Loader2 className="w-4 h-4 text-ink-muted animate-spin shrink-0" />
              )}

              <button
                type="button"
                onClick={() => {
                  if (askMode) {
                    setAskMode(false);
                  } else {
                    setAskMode(true);
                    setAiMode(false);
                  }
                }}
                className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11.5px] font-semibold transition-all shrink-0 ${
                  askMode
                    ? 'bg-[#5B67F1] text-white shadow-xs'
                    : 'bg-[#EEF2FF] dark:bg-[#5B67F1]/18 text-[#4B56EC] dark:text-[#A5B4FC] hover:opacity-90'
                }`}
              >
                <MessageSquareText className="w-3 h-3" />
                <span>Ask AI</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (aiMode) {
                    setAiMode(false);
                  } else {
                    setAiMode(true);
                    setAskMode(false);
                  }
                }}
                className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11.5px] font-semibold transition-all shrink-0 ${
                  aiMode
                    ? 'bg-accent text-white shadow-xs'
                    : 'bg-accent-soft text-accent hover:opacity-90'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Capture</span>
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
            {askMode ? (
              <div className="p-4 max-h-[62vh] overflow-y-auto">
                <AskLifeOsPanel onNavigate={closePalette} />
              </div>
            ) : aiMode ? (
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
