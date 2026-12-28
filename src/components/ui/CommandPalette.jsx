import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, X, ArrowRight, LayoutDashboard, ClipboardList,
  CalendarCheck, TrendingUp, BookOpen, Target, StickyNote,
  Activity, Briefcase, BarChart3, Bell, Settings, Plus,
  Moon, Sun, Users, Wallet, Loader2
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';

const STATIC_COMMANDS = [
  { id: 'act-expense', group: 'Quick Actions', title: 'Add Expense / Income', subtitle: 'Open Quick Add transaction modal', icon: Plus, action: 'quick-expense' },
  { id: 'act-theme', group: 'Quick Actions', title: 'Toggle Dark / Light Theme', subtitle: 'Switch interface appearance', icon: Sun, action: 'toggle-theme' },
  { id: 'nav-home', group: 'Pages', title: 'Dashboard', subtitle: 'Command center & daily overview', icon: LayoutDashboard, path: '/' },
  { id: 'nav-routine', group: 'Pages', title: 'Focus · Daily Routine', subtitle: 'Daily checklist & streaks', icon: ClipboardList, path: '/routine' },
  { id: 'nav-tasks', group: 'Pages', title: 'Focus · Tasks', subtitle: 'Business & goal action tasks', icon: Target, path: '/routine?tab=tasks' },
  { id: 'nav-goals', group: 'Pages', title: 'Focus · Goals', subtitle: 'Short & long term ambitions', icon: Target, path: '/routine?tab=goals' },
  { id: 'nav-habits', group: 'Pages', title: 'Habits', subtitle: 'Targets, limits & streaks', icon: CalendarCheck, path: '/habits' },
  { id: 'nav-finance', group: 'Pages', title: 'Finance & Ledger', subtitle: 'Transactions, banks & analytics', icon: TrendingUp, path: '/transactions' },
  { id: 'nav-khata', group: 'Pages', title: 'Business Khata', subtitle: 'Party credit/debit ledger', icon: BookOpen, path: '/transactions?tab=khata' },
  { id: 'nav-budgets', group: 'Pages', title: 'Monthly Budgets', subtitle: 'Category limits & 80%/100% alerts', icon: Wallet, path: '/transactions?tab=budgets' },
  { id: 'nav-ipo', group: 'Pages', title: 'Mainboard IPOs', subtitle: 'Applications, UPI mandate & allotment', icon: TrendingUp, path: '/assets?tab=ipos' },
  { id: 'nav-sips', group: 'Pages', title: 'SIP Schedules', subtitle: 'Index, Mid-Cap, Flexi-Cap & Liquid SIPs', icon: TrendingUp, path: '/assets?tab=sips' },
  { id: 'nav-notes', group: 'Pages', title: 'Notes & Lead Chats', subtitle: 'Ideas & saved messages', icon: StickyNote, path: '/notes' },
  { id: 'nav-health', group: 'Pages', title: 'Health Tracker', subtitle: 'Calories, steps & weight', icon: Activity, path: '/health' },
  { id: 'nav-assets', group: 'Pages', title: 'Investor Cockpit', subtitle: 'Groww, ICICI Direct, ETFs, SIPs & IPOs', icon: Briefcase, path: '/assets' },
  { id: 'nav-review', group: 'Pages', title: 'Weekly Review & Reports', subtitle: 'Scorecard, PDF/CSV & Leads', icon: BarChart3, path: '/review' },
  { id: 'nav-reminders', group: 'Pages', title: 'Reminders & Mobile App', subtitle: 'Native daily alerts & API URL', icon: Bell, path: '/settings?tab=reminders' },
  { id: 'nav-settings', group: 'Pages', title: 'Settings & Backup', subtitle: 'Profile, JSON backup & restore', icon: Settings, path: '/settings?tab=data' },
];

const CommandPalette = ({ isOpen, onClose, onQuickExpense }) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const inputRef = useRef(null);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loadingData, setLoadingData] = useState(false);
  const [dataCache, setDataCache] = useState({
    loaded: false,
    transactions: [],
    notes: [],
    leads: [],
    goals: [],
    habits: []
  });

  // Reset search & focus input when opened
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => clearTimeout(timer);
  }, [isOpen]);

  // Lazy-load live searchable records when palette opens
  useEffect(() => {
    if (!isOpen || dataCache.loaded) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingData(true);
    });
    Promise.all([
      API.get('/transactions').catch(() => ({ data: [] })),
      API.get('/notes').catch(() => ({ data: [] })),
      API.get('/leads').catch(() => ({ data: [] })),
      API.get('/goals').catch(() => ({ data: [] })),
      API.get('/habits').catch(() => ({ data: [] }))
    ])
      .then(([txRes, noteRes, leadRes, goalRes, habitRes]) => {
        if (!active) return;
        setDataCache({
          loaded: true,
          transactions: Array.isArray(txRes.data) ? txRes.data : [],
          notes: Array.isArray(noteRes.data) ? noteRes.data : [],
          leads: Array.isArray(leadRes.data) ? leadRes.data : [],
          goals: Array.isArray(goalRes.data) ? goalRes.data : [],
          habits: Array.isArray(habitRes.data) ? habitRes.data : []
        });
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, dataCache.loaded]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    const staticMatches = STATIC_COMMANDS.filter((item) => {
      if (!q) return true;
      return `${item.title} ${item.subtitle} ${item.group}`.toLowerCase().includes(q);
    }).map((item) => ({
      ...item,
      icon: item.id === 'act-theme' ? (theme === 'dark' ? Sun : Moon) : item.icon
    }));

    if (!q) {
      return staticMatches.slice(0, 12);
    }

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
        path: '/transactions'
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
        path: '/notes'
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
        path: '/review'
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
        path: '/goals'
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
        path: '/habits'
      }));

    return [...staticMatches, ...txMatches, ...leadMatches, ...noteMatches, ...goalMatches, ...habitMatches];
  }, [query, dataCache, theme]);

  const safeIndex = results.length > 0 ? Math.min(selectedIndex, results.length - 1) : 0;

  const executeItem = (item) => {
    if (!item) return;
    if (item.action === 'quick-expense') {
      onClose();
      setQuery('');
      onQuickExpense?.();
      return;
    }
    if (item.action === 'toggle-theme') {
      toggleTheme();
      onClose();
      setQuery('');
      return;
    }
    if (item.path) {
      navigate(item.path);
      onClose();
      setQuery('');
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        setQuery('');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[safeIndex]) {
        e.preventDefault();
        executeItem(results[safeIndex]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
        onClick={() => { onClose(); setQuery(''); }}
      />

      {/* Palette Dialog */}
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150">
        {/* Search Bar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <Search className="w-5 h-5 text-indigo-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search pages, Kotak transactions, notes, leads, goals..."
            className="flex-1 bg-transparent text-sm sm:text-base font-semibold text-slate-900 dark:text-white placeholder-slate-400 outline-none"
          />
          {loadingData && <Loader2 className="w-4 h-4 text-slate-400 animate-spin shrink-0" />}
          <button
            type="button"
            onClick={() => { onClose(); setQuery(''); }}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-2 custom-scrollbar">
          {results.length > 0 ? (
            results.map((item, index) => {
              const IconComp = item.icon;
              const isSelected = index === safeIndex;
              const showGroupHeader = index === 0 || results[index - 1].group !== item.group;

              return (
                <React.Fragment key={item.id}>
                  {showGroupHeader && (
                    <div className="px-3 pt-2.5 pb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(index)}
                    onClick={() => executeItem(item)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left transition ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`p-2 rounded-lg shrink-0 ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300'
                      }`}>
                        <IconComp className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{item.title}</div>
                        {item.subtitle && (
                          <div className={`text-[11px] truncate ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                    </div>
                    <ArrowRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white opacity-90' : 'opacity-0'}`} />
                  </button>
                </React.Fragment>
              );
            })
          ) : (
            <div className="py-12 text-center text-sm font-medium text-slate-400">
              No results for &ldquo;{query}&rdquo;
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] font-bold text-slate-400">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <span>Ctrl + K</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
