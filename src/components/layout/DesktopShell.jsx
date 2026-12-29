import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, TrendingUp, Briefcase, CalendarCheck,
  ClipboardList, Target, Activity, StickyNote, BarChart3,
  Settings, Search, Sun, Moon, Bell, Plus, ChevronRight,
  PanelLeftClose, PanelLeftOpen, LayoutGrid, Receipt, BookOpen, Repeat,
  Coins, CheckSquare
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import OfflineSyncPill from '../ui/OfflineSyncPill';

export const SIDEBAR_STORAGE_KEY = 'lifeos_sidebar_collapsed';
export const SIDEBAR_EVENT = 'lifeos-sidebar-toggle';

const NAV_GROUPS = [
  {
    label: 'Core',
    items: [
      { path: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true, shortcut: 'G D', chord: 'd' },
      { path: '/routine', label: 'Routine & Focus', icon: ClipboardList, matchTab: 'routine', shortcut: 'G R', chord: 'r' },
      { path: '/habits', label: 'Habits', icon: CalendarCheck, shortcut: 'G H', chord: 'h' },
      { path: '/routine?tab=goals', label: 'Goals', icon: Target, matchTab: 'goals', shortcut: 'G G', chord: 'g' },
    ],
  },
  {
    label: 'Wealth',
    items: [
      { path: '/transactions', label: 'Finance & Khata', icon: TrendingUp, shortcut: 'G F', chord: 'f' },
      { path: '/assets', label: 'Investments & IPOs', icon: Briefcase, shortcut: 'G A', chord: 'a' },
    ],
  },
  {
    label: 'Personal',
    items: [
      { path: '/health', label: 'Health', icon: Activity, shortcut: 'G L', chord: 'l' },
      { path: '/notes', label: 'Notes', icon: StickyNote, shortcut: 'G N', chord: 'n' },
      { path: '/review', label: 'Weekly Review', icon: BarChart3, shortcut: 'G V', chord: 'v' },
    ],
  },
];

const ALL_SHORTCUT_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const TOPBAR_SUBTABS = [
  {
    prefix: '/transactions',
    defaultTab: 'overview',
    normalizeTab: (t) => (t === 'ipo' ? 'bills' : t),
    tabs: [
      { id: 'overview', label: 'Overview', icon: LayoutGrid, to: '/transactions' },
      { id: 'transactions', label: 'Transactions', icon: Receipt, to: '/transactions?tab=transactions' },
      { id: 'budgets', label: 'Budgets', icon: Target, to: '/transactions?tab=budgets' },
      { id: 'khata', label: 'Khata', icon: BookOpen, to: '/transactions?tab=khata' },
      { id: 'bills', label: 'Bills', icon: Repeat, to: '/transactions?tab=bills' },
    ],
  },
  {
    prefix: '/assets',
    defaultTab: 'holdings',
    normalizeTab: (t) => t,
    tabs: [
      { id: 'holdings', label: 'Holdings', icon: LayoutGrid, to: '/assets' },
      { id: 'sips', label: 'SIPs', icon: Repeat, to: '/assets?tab=sips' },
      { id: 'metals', label: 'Metals', icon: Coins, to: '/assets?tab=metals' },
      { id: 'ipos', label: 'IPOs', icon: TrendingUp, to: '/assets?tab=ipos' },
    ],
  },
  {
    prefix: '/routine',
    defaultTab: 'routine',
    normalizeTab: (t) => t,
    tabs: [
      { id: 'routine', label: 'Daily Routine', icon: ClipboardList, to: '/routine' },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare, to: '/routine?tab=tasks' },
      { id: 'goals', label: 'Goals', icon: Target, to: '/routine?tab=goals' },
    ],
  },
];

const getBreadcrumbs = (pathname, search) => {
  const tab = new URLSearchParams(search).get('tab');
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  if (pathname === '/') return { title: 'Dashboard', trail: todayLabel };
  if (pathname.startsWith('/transactions')) {
    const sub =
      tab === 'khata' ? 'Business Khata'
      : tab === 'budgets' ? 'Budgets'
      : tab === 'transactions' ? 'Transactions'
      : tab === 'bills' || tab === 'ipo' ? 'Bills'
      : 'Overview';
    return { title: 'Finance & Khata', trail: sub };
  }
  if (pathname.startsWith('/assets')) {
    const sub =
      tab === 'sips' ? 'SIP Schedules'
      : tab === 'metals' ? 'Gold & Silver'
      : tab === 'ipos' ? 'Mainboard IPOs'
      : 'Holdings';
    return { title: 'Investments', trail: sub };
  }
  if (pathname.startsWith('/routine')) {
    const sub = tab === 'tasks' ? 'Tasks' : tab === 'goals' ? 'Goals' : 'Daily Routine';
    return { title: 'Routine & Focus', trail: sub };
  }
  if (pathname.startsWith('/habits')) return { title: 'Habits', trail: 'Streaks & consistency' };
  if (pathname.startsWith('/health')) return { title: 'Health', trail: 'Daily wellness' };
  if (pathname.startsWith('/notes')) return { title: 'Notes', trail: 'Ideas & client chats' };
  if (pathname.startsWith('/review')) return { title: 'Weekly Review', trail: 'Digest & reports' };
  if (pathname.startsWith('/settings')) {
    const sub =
      tab === 'categories' ? 'Categories & Wallets'
      : tab === 'reminders' ? 'Reminders'
      : tab === 'data' ? 'Data & Backup'
      : tab === 'appearance' ? 'Appearance'
      : tab === 'security' ? 'Security'
      : tab === 'danger' ? 'Danger Zone'
      : 'Profile & XP';
    return { title: 'Settings', trail: sub };
  }
  return { title: 'LifeOS', trail: todayLabel };
};

const readCollapsedInitial = () => {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

/**
 * DesktopShell — Laptop / Desktop (lg+) precision collapsible sidebar + 56px 3-zone sticky header.
 * Strictly desktop-only (`hidden lg:flex`); `< lg` mobile/Capacitor Android layouts stay untouched.
 */
const DesktopShell = ({ onQuickAdd }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme() || { theme: 'light', toggleTheme: () => {} };
  const { user } = useAuth() || {};

  const [collapsed, setCollapsed] = useState(readCollapsedInitial);
  const [scrolled, setScrolled] = useState(false);
  const chordTimerRef = useRef(null);
  const waitingForGTargetRef = useRef(false);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next)); } catch { /* ignore */ }
      window.dispatchEvent(new CustomEvent(SIDEBAR_EVENT, { detail: { collapsed: next } }));
      return next;
    });
  };

  // Scroll-aware header hairline & elevation
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Global `G` + key Linear-style navigation chords (desktop only, ignores inputs)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;

      const key = e.key.toLowerCase();
      if (waitingForGTargetRef.current) {
        clearTimeout(chordTimerRef.current);
        waitingForGTargetRef.current = false;
        const match = ALL_SHORTCUT_ITEMS.find((i) => i.chord === key);
        if (match) {
          e.preventDefault();
          navigate(match.path);
          return;
        }
        if (key === 's') {
          e.preventDefault();
          navigate('/settings');
          return;
        }
      }

      if (key === 'g') {
        waitingForGTargetRef.current = true;
        clearTimeout(chordTimerRef.current);
        chordTimerRef.current = setTimeout(() => {
          waitingForGTargetRef.current = false;
        }, 900);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(chordTimerRef.current);
    };
  }, [navigate]);

  const currentTab = useMemo(
    () => new URLSearchParams(location.search).get('tab'),
    [location.search]
  );

  const breadcrumbs = useMemo(
    () => getBreadcrumbs(location.pathname, location.search),
    [location.pathname, location.search]
  );

  const activeSubtabGroup = useMemo(() => {
    const group = TOPBAR_SUBTABS.find(
      (g) => location.pathname === g.prefix || location.pathname.startsWith(`${g.prefix}/`)
    );
    if (!group) return null;
    const raw = group.normalizeTab(currentTab);
    const activeId = group.tabs.some((t) => t.id === raw) ? raw : group.defaultTab;
    return { ...group, activeId };
  }, [location.pathname, currentTab]);

  const isActive = (item) => {
    const base = item.path.split('?')[0];
    if (item.exact) return location.pathname === '/';
    if (location.pathname !== base && !location.pathname.startsWith(`${base}/`)) return false;
    if (item.matchTab && base === '/routine') {
      if (item.matchTab === 'goals') return currentTab === 'goals';
      return (currentTab || 'routine') !== 'goals';
    }
    return true;
  };

  const openCommandPalette = () => {
    window.dispatchEvent(new CustomEvent('lifeos-open-command-palette'));
  };

  const level = Number(user?.level) || 1;
  const currentXP = Number(user?.currentXP) || 0;
  const requiredXP = Math.max(1, Number(user?.requiredXP) || 100);
  const xpPct = Math.min(100, Math.round((currentXP / requiredXP) * 100));
  const userName = user?.name && user.name !== 'User' ? user.name.trim() : 'Account';
  const userInitial = userName.charAt(0).toUpperCase();
  const isSettingsActive = location.pathname.startsWith('/settings');

  return (
    <>
      {/* PRECISION COLLAPSIBLE SIDEBAR (240px expanded / 68px collapsed) */}
      <aside
        aria-label="Primary sidebar"
        className={`hidden lg:flex flex-col fixed top-0 bottom-0 left-0 z-40 bg-surface border-r border-line transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] select-none print:hidden ${
          collapsed ? 'w-[68px]' : 'w-[240px]'
        }`}
      >
        {/* Top Brand Row + Subtle Collapse Toggle */}
        <div
          className={`h-14 shrink-0 flex items-center border-b border-line/70 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <Link
            to="/"
            title="LifeOS"
            className="flex items-center gap-2.5 min-w-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
          >
            <img
              src={theme === 'dark' ? '/logo-white.webp' : '/logo.webp'}
              alt="LifeOS"
              className="w-7 h-7 object-contain shrink-0 transition-transform duration-150 group-hover:scale-105"
            />
            {!collapsed && (
              <span className="text-[15px] font-bold tracking-[-0.025em] text-ink truncate">
                LifeOS
              </span>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Nav Groups (balanced density so 768px-tall laptops never crowd) */}
        <nav
          aria-label="Main modules"
          className={`flex-1 py-2.5 space-y-3 overflow-y-auto no-scrollbar ${
            collapsed ? 'px-2 overflow-visible' : 'px-3'
          }`}
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-0.5">
              {!collapsed ? (
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  {group.label}
                </div>
              ) : (
                <div className="h-px bg-line/70 mx-2 my-1.5" aria-hidden="true" />
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <div key={item.path} className="relative group/item">
                    <Link
                      to={item.path}
                      aria-label={item.label}
                      aria-current={active ? 'page' : undefined}
                      className={`relative flex items-center rounded-[10px] text-[13px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        collapsed
                          ? 'justify-center w-11 h-9 mx-auto'
                          : 'gap-2.5 px-2.5 h-[34px]'
                      } ${
                        active
                          ? 'bg-accent-soft text-accent font-semibold'
                          : 'text-ink-secondary font-medium hover:text-ink hover:bg-subtle'
                      }`}
                    >
                      {active && !collapsed && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent"
                        />
                      )}
                      <Icon
                        className={`w-[17px] h-[17px] shrink-0 transition-transform duration-150 ${
                          active ? 'text-accent' : 'text-ink-muted group-hover/item:text-ink'
                        }`}
                        strokeWidth={active ? 2.2 : 1.85}
                      />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          <kbd className="opacity-0 group-hover/item:opacity-100 text-[9.5px] font-semibold text-ink-muted px-1 py-0.5 rounded bg-surface/80 border border-line/70 transition-opacity">
                            {item.shortcut}
                          </kbd>
                        </>
                      )}
                    </Link>

                    {/* Collapsed Hover Tooltip with Keyboard Chord */}
                    {collapsed && (
                      <div className="pointer-events-none opacity-0 group-hover/item:opacity-100 translate-x-1 group-hover/item:translate-x-0 transition-all duration-150 absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 z-50 flex items-center gap-2 whitespace-nowrap px-2.5 py-1.5 rounded-lg bg-[#141522] text-white text-[11.5px] font-medium shadow-popover">
                        <span>{item.label}</span>
                        <kbd className="px-1.5 py-0.5 rounded bg-white/15 text-[9.5px] font-semibold text-white/90 tracking-wide">
                          {item.shortcut}
                        </kbd>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Compact Bottom Dock (Profile XP + Settings + Theme + Expand) */}
        <div className={`shrink-0 border-t border-line/70 py-2.5 space-y-1.5 ${collapsed ? 'px-2' : 'px-3'}`}>
          {collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="w-11 h-9 mx-auto rounded-[10px] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          {/* Settings + Theme Row */}
          {collapsed ? (
            <>
              <div className="relative group/item">
                <Link
                  to="/settings"
                  aria-label="Settings"
                  aria-current={isSettingsActive ? 'page' : undefined}
                  className={`w-11 h-9 mx-auto rounded-[10px] flex items-center justify-center transition-colors ${
                    isSettingsActive ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <Settings className="w-[17px] h-[17px]" />
                </Link>
                <div className="pointer-events-none opacity-0 group-hover/item:opacity-100 absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 z-50 flex items-center gap-2 whitespace-nowrap px-2.5 py-1.5 rounded-lg bg-[#141522] text-white text-[11.5px] font-medium shadow-popover">
                  <span>Settings</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-white/15 text-[9.5px] font-semibold">G S</kbd>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                aria-label="Toggle theme"
                className="w-11 h-9 mx-auto rounded-[10px] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-[17px] h-[17px]" /> : <Moon className="w-[17px] h-[17px]" />}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1">
                <Link
                  to="/settings"
                  aria-current={isSettingsActive ? 'page' : undefined}
                  className={`flex-1 flex items-center gap-2.5 px-2.5 h-[34px] rounded-[10px] text-[13px] transition-colors ${
                    isSettingsActive
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-ink-secondary font-medium hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <Settings className="w-[16px] h-[16px] shrink-0" />
                  <span className="truncate">Settings</span>
                </Link>

                <button
                  type="button"
                  onClick={toggleTheme}
                  title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                  aria-label="Toggle theme"
                  className="w-[34px] h-[34px] rounded-[10px] inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
                >
                  {theme === 'dark' ? <Sun className="w-[16px] h-[16px]" /> : <Moon className="w-[16px] h-[16px]" />}
                </button>
              </div>

              {/* Compact Profile & XP Mini-Card */}
              <Link
                to="/settings?tab=profile"
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-subtle/75 hover:bg-subtle border border-line/70 transition-colors"
              >
                <span className="w-7 h-7 rounded-lg bg-accent text-white text-[12px] font-bold inline-flex items-center justify-center shrink-0">
                  {userInitial}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-ink truncate">{userName}</span>
                    <span className="num text-[10px] font-semibold text-accent shrink-0">Lv {level}</span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-surface overflow-hidden mt-1">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-300"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                </div>
              </Link>
            </>
          )}
        </div>
      </aside>

      {/* ULTRA-CLEAN 56PX STICKY TOP HEADER (Module Tabs Left + Compact Search & Actions Right) */}
      <header
        className={`hidden lg:flex items-center justify-between gap-4 fixed top-0 right-0 z-30 h-14 px-6 xl:px-8 backdrop-blur-xl border-b transition-[left,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] print:hidden ${
          collapsed ? 'left-[68px]' : 'left-[240px]'
        } ${
          scrolled
            ? 'bg-canvas/90 border-line shadow-[0_4px_20px_rgba(15,23,42,0.04)]'
            : 'bg-canvas/70 border-transparent'
        }`}
      >
        {/* Left: Module Sub-Tabs (Finance / Investments / Routine) OR Breadcrumbs */}
        <div className="flex items-center gap-1.5 min-w-0">
          {activeSubtabGroup ? (
            <nav
              aria-label="Section tabs"
              className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-surface/90 border border-line shadow-xs overflow-x-auto no-scrollbar"
            >
              {activeSubtabGroup.tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeSubtabGroup.activeId === tab.id;
                return (
                  <Link
                    key={tab.id}
                    to={tab.to}
                    aria-current={active ? 'page' : undefined}
                    className={`relative h-8 px-3 rounded-[9px] inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      active
                        ? 'bg-accent-soft text-accent border border-accent/15 font-semibold shadow-xs'
                        : 'text-ink-secondary border border-transparent font-medium hover:text-ink hover:bg-subtle/70'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </Link>
                );
              })}
            </nav>
          ) : (
            <>
              <span className="text-[14px] font-semibold tracking-[-0.015em] text-ink truncate">
                {breadcrumbs.title}
              </span>
              {breadcrumbs.trail && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                  <span className="text-[13px] font-medium text-ink-muted truncate">
                    {breadcrumbs.trail}
                  </span>
                </>
              )}
            </>
          )}
        </div>

        {/* Right: Compact Search ⌘K + Sync Pill + Bell + Primary + Quick Add */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={openCommandPalette}
            aria-label="Open command and AI capture palette"
            title="Search or run AI command (Ctrl+K)"
            className="h-9 px-3 rounded-full bg-surface border border-line hover:border-accent/45 shadow-xs inline-flex items-center gap-2 text-[12.5px] text-ink-muted hover:text-ink transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Search className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="hidden xl:inline whitespace-nowrap">Search...</span>
            <kbd className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-subtle border border-line text-[10px] font-semibold text-ink-secondary shrink-0">
              ⌘K
            </kbd>
          </button>

          <OfflineSyncPill variant="inline" />

          <Link
            to="/settings?tab=reminders"
            aria-label="Reminders and notifications"
            title="Reminders"
            className="w-9 h-9 rounded-full bg-surface border border-line hover:border-accent/40 hover:text-accent text-ink-secondary inline-flex items-center justify-center transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Bell className="w-4 h-4" />
          </Link>

          {onQuickAdd && (
            <button
              type="button"
              onClick={onQuickAdd}
              className="h-9 px-3.5 rounded-full bg-accent hover:bg-accent-hover text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-[0_4px_14px_rgba(37,99,235,0.28)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>Quick Add</span>
            </button>
          )}
        </div>
      </header>

      {/* Desktop Top Header Spacer */}
      <div className="hidden lg:block h-14 w-full print:hidden" />
    </>
  );
};

export default DesktopShell;
