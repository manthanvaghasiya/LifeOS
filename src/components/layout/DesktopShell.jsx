import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, TrendingUp, Briefcase, CalendarCheck,
  ClipboardList, Target, Activity, StickyNote, FolderKanban,
  Settings, Search, Sun, Moon, Bell, Plus, Eye, EyeOff, Mic,
  LayoutGrid, Grid3x3, BarChart3, Receipt, BookOpen, Repeat, Coins, CheckSquare,
  User, LogOut, Sparkles, Clock
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';
import OfflineSyncPill from '../ui/OfflineSyncPill';

const MotionDiv = motion.div;
const MotionSpan = motion.span;

// Pure navigation modules inside the curved blue left icon rail
// (Calendar & Weekly Review live inside the Dashboard Spotlight card; Settings, Theme & Profile live in the top navbar)
const RAIL_ITEMS = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true, shortcut: 'G D', chord: 'd' },
  { path: '/routine', label: 'Routine & Focus', icon: ClipboardList, matchTab: 'routine', shortcut: 'G R', chord: 'r' },
  { path: '/habits', label: 'Habits', icon: CalendarCheck, shortcut: 'G H', chord: 'h' },
  { path: '/routine?tab=goals', label: 'Goals', icon: Target, matchTab: 'goals', shortcut: 'G G', chord: 'g' },
  { path: '/transactions', label: 'Finance & Khata', icon: TrendingUp, shortcut: 'G F', chord: 'f' },
  { path: '/projects', label: 'My Flat', icon: FolderKanban, shortcut: 'G P', chord: 'p' },
  { path: '/assets', label: 'Investments & IPOs', icon: Briefcase, shortcut: 'G A', chord: 'a' },
  { path: '/health', label: 'Health', icon: Activity, shortcut: 'G L', chord: 'l' },
  { path: '/notes', label: 'Notes', icon: StickyNote, shortcut: 'G N', chord: 'n' },
];

// Minimal top-bar quick workspace links (shown when route has no dedicated sub-tabs)
const QUICK_WORKSPACES = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { path: '/transactions', label: 'Finance', icon: TrendingUp },
  { path: '/assets', label: 'Investments', icon: Briefcase },
  { path: '/routine', label: 'Routine', icon: ClipboardList },
];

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
      { id: 'reconcile', label: 'AI Check', icon: Sparkles, to: '/transactions?tab=reconcile' },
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
      { id: 'simulator', label: 'Simulator', icon: Sparkles, to: '/assets?tab=simulator' },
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
  {
    prefix: '/habits',
    defaultTab: 'grid',
    normalizeTab: (t) => t,
    tabs: [
      { id: 'grid', label: 'Grid', icon: LayoutGrid, to: '/habits' },
      { id: 'matrix', label: 'Monthly Matrix', icon: Grid3x3, to: '/habits?tab=matrix' },
      { id: 'analytics', label: 'Analytics', icon: BarChart3, to: '/habits?tab=analytics' },
    ],
  },
];

/**
 * DesktopShell — Curved Soft Blue Icon Rail (pure nav) + Clean Single-Row Top Navbar
 * with workspace tabs, ⌘K command pill, Light/Dark segmented pill, Bell, Settings, Profile menu & + Quick Add.
 * Strictly desktop-only (`hidden lg:flex`); `< lg` mobile/Capacitor Android layouts stay untouched.
 */
const DesktopShell = ({ onQuickAdd }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme() || { theme: 'light', setTheme: () => { } };
  const { user, logout } = useAuth() || {};
  const { hideAmounts, toggleHideAmounts } = usePrivacyBlur();

  const [scrolled, setScrolled] = useState(false);
  const routeKey = `${location.pathname}${location.search}`;
  const [profileOpenFor, setProfileOpenFor] = useState(null);
  const profileOpen = profileOpenFor === routeKey;
  const setProfileOpen = (next) => {
    setProfileOpenFor((prev) => {
      const isOpen = prev === routeKey;
      const resolved = typeof next === 'function' ? next(isOpen) : next;
      return resolved ? routeKey : null;
    });
  };
  const profileRef = useRef(null);
  const chordTimerRef = useRef(null);
  const waitingForGTargetRef = useRef(false);

  // Scroll-aware header frosted surface & hairline
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close profile dropdown on outside click or Escape
  useEffect(() => {
    if (!profileOpen) return undefined;
    const onPointerDown = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpenFor(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setProfileOpenFor(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  // Global `G` + key navigation chords (desktop only, ignores inputs)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;

      const key = e.key.toLowerCase();
      if (waitingForGTargetRef.current) {
        clearTimeout(chordTimerRef.current);
        waitingForGTargetRef.current = false;
        const match = RAIL_ITEMS.find((i) => i.chord === key);
        if (match) {
          e.preventDefault();
          navigate(match.path);
          return;
        }
        if (key === 'c') {
          e.preventDefault();
          navigate('/calendar');
          return;
        }
        if (key === 'v') {
          e.preventDefault();
          navigate('/review');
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

  const handleLogout = () => {
    setProfileOpen(false);
    logout?.();
    navigate('/login');
  };

  const handleThemeSelect = (mode) => {
    if (typeof setTheme === 'function') {
      setTheme(mode);
    }
  };

  const level = Number(user?.level) || 1;
  const currentXP = Number(user?.currentXP) || 0;
  const requiredXP = Math.max(1, Number(user?.requiredXP) || 100);
  const xpPct = Math.min(100, Math.round((currentXP / requiredXP) * 100));
  const userName = user?.name && user.name !== 'User' ? user.name.trim() : 'Account';
  const userEmail = user?.email || '';
  const userAvatar = user?.avatar || '';
  const userInitial = userName.charAt(0).toUpperCase();
  const isSettingsActive = location.pathname.startsWith('/settings');
  const isRemindersActive = isSettingsActive && currentTab === 'reminders';

  return (
    <>
      {/* TOP UTILITY NAVBAR (Frosted Glass — Brand + Workspace Tabs | Centered ⌘K Search | Light/Dark Pill, Bell, Settings, Profile, + Quick Add) */}
      <header
        className={`hidden lg:flex items-center justify-between gap-4 fixed top-0 left-0 right-0 z-40 h-16 px-5 xl:px-7 backdrop-blur-2xl border-b transition-[background-color,border-color,box-shadow] duration-200 print:hidden ${
          scrolled
            ? 'bg-white/85 dark:bg-[#0B0F19]/85 border-slate-200/80 dark:border-white/10 shadow-[0_10px_30px_-14px_rgba(30,58,138,0.18)] dark:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)]'
            : 'bg-white/65 dark:bg-[#0B0F19]/70 border-slate-200/50 dark:border-white/[0.06]'
        }`}
      >
        {/* Left Zone: Brand Logo + Inline Module Sub-Tabs / Workspace Links */}
        <div className="flex items-center gap-4 min-w-0 shrink-0">
          <Link
            to="/"
            title="LifeOS Home"
            className="flex items-center gap-2 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
          >
            <img
              src={theme === 'dark' ? '/logo-white.webp' : '/logo.webp'}
              alt="LifeOS"
              className="w-7 h-7 object-contain shrink-0 transition-transform duration-150 group-hover:scale-105"
            />
            <span className="text-[15.5px] font-bold tracking-[-0.025em] text-ink hidden xl:inline">
              LifeOS
            </span>
          </Link>

          <span className="h-5 w-px bg-line/80 shrink-0" aria-hidden="true" />

          {activeSubtabGroup ? (
            <nav
              aria-label="Section tabs"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {activeSubtabGroup.tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeSubtabGroup.activeId === tab.id;
                return (
                  <Link
                    key={tab.id}
                    to={tab.to}
                    aria-current={active ? 'page' : undefined}
                    className={`relative h-8 px-2.5 xl:px-3 rounded-xl inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${active
                      ? 'text-ink font-semibold bg-surface border border-line/80 shadow-xs'
                      : 'text-ink-secondary font-medium hover:text-ink hover:bg-subtle/80'
                      }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-accent' : ''}`} />
                    <span>{tab.label}</span>
                  </Link>
                );
              })}
            </nav>
          ) : (
            <nav aria-label="Workspace navigation" className="flex items-center gap-1">
              {QUICK_WORKSPACES.map((ws) => {
                const Icon = ws.icon;
                const active = ws.exact
                  ? location.pathname === '/'
                  : location.pathname.startsWith(ws.path);
                return (
                  <Link
                    key={ws.path}
                    to={ws.path}
                    aria-current={active ? 'page' : undefined}
                    className={`h-8 px-2.5 xl:px-3 rounded-xl inline-flex items-center gap-1.5 text-[13px] whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${active
                      ? 'text-ink font-semibold bg-surface/90 border border-line/70 shadow-xs'
                      : 'text-ink-secondary font-medium hover:text-ink hover:bg-subtle/80'
                      }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-accent' : ''}`} />
                    <span>{ws.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {/* Center Zone: Sleek Rounded-Full Search / AI Command Pill */}
        <div className="flex-1 flex justify-center min-w-0 px-2">
          <button
            type="button"
            onClick={openCommandPalette}
            aria-label="Open command and AI capture palette"
            title="Search or run AI command (Ctrl+K)"
            className="w-full max-w-[300px] xl:max-w-[360px] h-9 px-3.5 rounded-full bg-surface border border-line/90 hover:border-accent/45 shadow-xs inline-flex items-center justify-between gap-2 text-[12.5px] text-ink-muted hover:text-ink transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              <span className="truncate">Search or type command...</span>
            </span>
            <kbd className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-subtle border border-line/80 text-[10px] font-semibold text-ink-secondary shrink-0">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right Zone: Light|Dark Segmented Pill + Sync + Bell + Settings + Profile + Dark Quick Add CTA */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          {/* Segmented Light | Dark Pill Toggle (in Soft Blue theme) */}
          <div
            role="group"
            aria-label="Color theme"
            className="inline-flex items-center p-0.5 h-9 rounded-full bg-surface border border-line/90 shadow-xs"
          >
            <button
              type="button"
              onClick={() => handleThemeSelect('light')}
              aria-pressed={theme !== 'dark'}
              title="Light mode"
              className={`relative h-7 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[11.5px] font-semibold transition-colors duration-150 ${theme !== 'dark' ? 'text-white' : 'text-ink-muted hover:text-ink'
                }`}
            >
              {theme !== 'dark' && (
                <MotionSpan
                  layoutId="topbar-theme-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-accent shadow-[0_2px_8px_rgba(37,99,235,0.3)]"
                />
              )}
              <Sun className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10 hidden xl:inline">Light</span>
            </button>

            <button
              type="button"
              onClick={() => handleThemeSelect('dark')}
              aria-pressed={theme === 'dark'}
              title="Dark mode"
              className={`relative h-7 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[11.5px] font-semibold transition-colors duration-150 ${theme === 'dark' ? 'text-white' : 'text-ink-muted hover:text-ink'
                }`}
            >
              {theme === 'dark' && (
                <MotionSpan
                  layoutId="topbar-theme-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-accent shadow-[0_2px_8px_rgba(37,99,235,0.35)]"
                />
              )}
              <Moon className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10 hidden xl:inline">Dark</span>
            </button>
          </div>

          <OfflineSyncPill variant="inline" />

          {/* Jarvis Hands-Free Voice Orb Trigger (Alt+J) */}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('lifeos-open-jarvis'))}
            aria-label="Open Jarvis Hands-Free Voice Mode"
            title="Jarvis Voice Mode (Alt+J)"
            className="w-9 h-9 rounded-full bg-gradient-to-br from-[#5B67F1] to-[#0EA5E9] text-white inline-flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(91,103,241,0.55)] hover:opacity-95 transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Mic className="w-4 h-4" strokeWidth={2.2} />
          </button>

          {/* Reminders / Bell */}
          {/* Global Hide/Show Amounts Privacy Toggle (Laptop & Desktop) */}
          <button
            type="button"
            onClick={toggleHideAmounts}
            aria-label={hideAmounts ? 'Show money numbers' : 'Hide money numbers'}
            title={hideAmounts ? 'Show amounts' : 'Hide / blur amounts'}
            aria-pressed={hideAmounts}
            className={`w-9 h-9 rounded-full border inline-flex items-center justify-center transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${hideAmounts
              ? 'bg-[#1A2138] border-[#1A2138] text-white dark:bg-[#5B67F1] dark:border-[#5B67F1]'
              : 'bg-surface border-line/90 hover:border-accent/40 hover:text-accent text-ink-secondary'
              }`}
          >
            {hideAmounts ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>

          <Link
            to="/settings?tab=reminders"
            aria-label="Reminders and notifications"
            title="Reminders"
            className={`w-9 h-9 rounded-full border inline-flex items-center justify-center transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${isRemindersActive
              ? 'bg-accent-soft border-accent/25 text-accent'
              : 'bg-surface border-line/90 hover:border-accent/40 hover:text-accent text-ink-secondary'
              }`}
          >
            <Bell className="w-4 h-4" />
          </Link>

          {/* Settings (moved from sidebar to top navbar) */}
          <Link
            to="/settings"
            aria-label="Settings"
            title="Settings (G S)"
            aria-current={isSettingsActive && !isRemindersActive ? 'page' : undefined}
            className={`w-9 h-9 rounded-full border inline-flex items-center justify-center transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${isSettingsActive && !isRemindersActive
              ? 'bg-accent-soft border-accent/25 text-accent'
              : 'bg-surface border-line/90 hover:border-accent/40 hover:text-accent text-ink-secondary'
              }`}
          >
            <Settings className="w-4 h-4" />
          </Link>

          {/* Profile Avatar & Popover Menu (moved from sidebar to top navbar) */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              aria-label="Open profile menu"
              aria-expanded={profileOpen}
              title={`${userName} · Lv ${level}`}
              className={`h-9 w-9 p-0 justify-center 2xl:w-auto 2xl:pl-1 2xl:pr-3 rounded-full border inline-flex items-center gap-2 transition-all duration-150 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${profileOpen
                ? 'bg-accent-soft border-accent/35 text-ink'
                : 'bg-surface border-line/90 hover:border-accent/40 text-ink'
                }`}
            >
              <span className="w-7 h-7 rounded-full bg-accent text-white text-[12px] font-bold inline-flex items-center justify-center shrink-0 overflow-hidden shadow-[0_2px_8px_rgba(37,99,235,0.28)]">
                {userAvatar ? (
                  <img src={userAvatar} alt={userName} className="w-full h-full object-cover" />
                ) : (
                  userInitial
                )}
              </span>
              <span className="hidden 2xl:inline text-[12.5px] font-semibold max-w-[100px] truncate">
                {userName.split(' ')[0]}
              </span>
            </button>

            <AnimatePresence>
              {profileOpen && (
                <MotionDiv
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                  role="menu"
                  aria-label="Profile menu"
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-surface border border-line shadow-popover p-2 z-50"
                >
                  {/* User Summary + XP Mini-Bar */}
                  <div className="px-3 py-2.5 rounded-xl bg-subtle/75 border border-line/60 mb-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-full bg-accent text-white text-[14px] font-bold inline-flex items-center justify-center shrink-0 overflow-hidden">
                        {userAvatar ? (
                          <img src={userAvatar} alt={userName} className="w-full h-full object-cover" />
                        ) : (
                          userInitial
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold text-ink truncate">{userName}</div>
                        {userEmail && (
                          <div className="text-[11px] text-ink-muted truncate">{userEmail}</div>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5">
                      <div className="flex items-center justify-between text-[10.5px] font-semibold mb-1">
                        <span className="inline-flex items-center gap-1 text-accent">
                          <Sparkles className="w-3 h-3" /> Level {level}
                        </span>
                        <span className="num text-ink-muted">{currentXP} / {requiredXP} XP</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface overflow-hidden">
                        <div
                          className="h-full rounded-full bg-accent transition-all duration-300"
                          style={{ width: `${xpPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <Link
                    to="/settings?tab=profile"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium text-ink hover:bg-subtle transition-colors"
                  >
                    <User className="w-4 h-4 text-ink-muted" />
                    <span>Profile &amp; Account</span>
                  </Link>

                  <Link
                    to="/activity"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium text-ink hover:bg-subtle transition-colors"
                  >
                    <Clock className="w-4 h-4 text-accent" />
                    <span>Activity Timeline</span>
                  </Link>

                  <Link
                    to="/jarvis"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium text-ink hover:bg-subtle transition-colors"
                  >
                    <Mic className="w-4 h-4 text-ink-muted" />
                    <span>Jarvis History &amp; Undo</span>
                  </Link>

                  <Link
                    to="/settings"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium text-ink hover:bg-subtle transition-colors"
                  >
                    <Settings className="w-4 h-4 text-ink-muted" />
                    <span>Preferences &amp; Backup</span>
                  </Link>

                  <div className="h-px bg-line/70 my-1.5 mx-1" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold text-negative hover:bg-negative-soft transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign out</span>
                  </button>
                </MotionDiv>
              )}
            </AnimatePresence>
          </div>

          {/* Primary High-Contrast Rounded-Full Quick Add CTA (mirrors reference dark pill) */}
          {onQuickAdd && (
            <button
              type="button"
              onClick={onQuickAdd}
              className="h-9 px-4 rounded-full bg-[#141522] hover:bg-[#1E2235] dark:bg-accent dark:hover:bg-accent-hover text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-[0_6px_18px_rgba(20,21,34,0.2)] dark:shadow-[0_6px_18px_rgba(37,99,235,0.32)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>Quick Add</span>
            </button>
          )}
        </div>
      </header>

      {/* CURVED BLUE LEFT ICON RAIL (Pure Navigation Icons — mirrors reference organic wave dock in Soft Blue theme) */}
      <aside
        aria-label="Primary sidebar"
        className="hidden lg:flex fixed top-16 bottom-0 left-0 w-[64px] z-30 flex-col items-center justify-center pointer-events-none select-none print:hidden"
      >
        <div className="pointer-events-auto relative flex flex-col items-center w-[64px] drop-shadow-[0_18px_36px_rgba(37,99,235,0.34)]">
          {/* Top Smooth Organic Wave Cap */}
          <svg
            width="64"
            height="42"
            viewBox="0 0 64 42"
            fill="none"
            aria-hidden="true"
            className="block -mb-px shrink-0"
          >
            <path
              d="M0 0 C0 16, 64 14, 64 42 L0 42 Z"
              fill="#3B82F6"
            />
          </svg>

          {/* Main Vertical Curved Blue Body */}
          <nav
            aria-label="Main modules"
            className="w-[64px] bg-gradient-to-b from-[#3B82F6] via-[#2563EB] to-[#1D4ED8] py-2.5 flex flex-col items-center gap-1.5"
          >
            {RAIL_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <div key={item.path} className="relative group/item">
                  <Link
                    to={item.path}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={`relative w-11 h-10 rounded-2xl flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${active
                      ? 'text-accent'
                      : 'text-white/80 hover:text-white hover:bg-white/15'
                      }`}
                  >
                    {active && (
                      <MotionSpan
                        layoutId="desktop-rail-active"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-2xl bg-white shadow-[0_8px_20px_rgba(15,23,42,0.20)]"
                      />
                    )}
                    <Icon
                      className="relative z-10 w-[19px] h-[19px] shrink-0"
                      strokeWidth={active ? 2.25 : 1.9}
                    />
                  </Link>

                  {/* Hover Tooltip with Keyboard Chord */}
                  <div className="pointer-events-none opacity-0 group-hover/item:opacity-100 translate-x-1 group-hover/item:translate-x-0 transition-all duration-150 absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 flex items-center gap-2 whitespace-nowrap px-2.5 py-1.5 rounded-lg bg-[#141522] border border-white/10 text-white text-[11.5px] font-medium shadow-popover">
                    <span>{item.label}</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-white/15 text-[9.5px] font-semibold text-white/90 tracking-wide">
                      {item.shortcut}
                    </kbd>
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Bottom Smooth Organic Wave Cap */}
          <svg
            width="64"
            height="42"
            viewBox="0 0 64 42"
            fill="none"
            aria-hidden="true"
            className="block -mt-px shrink-0"
          >
            <path
              d="M0 0 L64 0 C64 28, 0 26, 0 42 Z"
              fill="#1D4ED8"
            />
          </svg>
        </div>
      </aside>

      {/* Desktop Top Header Spacer */}
      <div className="hidden lg:block h-16 w-full print:hidden" />
    </>
  );
};

export default DesktopShell;
