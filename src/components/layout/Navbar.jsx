import React, { useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard, CalendarCheck, CalendarDays, StickyNote,
  TrendingUp, Moon, Sun, Activity, Briefcase,
  ClipboardList, Grid, BarChart3, Bell, Settings as SettingsIcon,
  Search, BookOpen, Plus, FolderKanban, Home, CheckSquare, User as UserIcon
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useKeyboardViewport } from '../../hooks/useKeyboardViewport';
import { Haptics } from '../../utils/haptics';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import OfflineSyncPill from '../ui/OfflineSyncPill';
import DesktopShell from './DesktopShell';

const MotionSpan = motion.span;
const MotionButton = motion.button;

// Public/auth routes where bottom nav must stay hidden
const HIDE_BOTTOM_NAV_PREFIXES = ['/login', '/signup', '/about', '/pricing', '/contact'];

// Flagship Flutter 5-slot mobile bar (< 768px): Home | Tasks | + | Calendar | Profile
const FLUTTER_LEFT_TABS = [
  { path: '/', match: (p) => p === '/', label: 'Home', icon: Home },
  { path: '/routine?tab=tasks', match: (p, s) => p.startsWith('/routine') && (!s.includes('tab=goals')), label: 'Tasks', icon: CheckSquare },
];

const FLUTTER_RIGHT_TABS = [
  { path: '/calendar', match: (p) => p.startsWith('/calendar'), label: 'Calendar', icon: CalendarDays },
];

// Existing tablet bar (768px–1023px) preserved untouched
const LEFT_TABS = [
  { path: '/', label: 'Home', icon: LayoutDashboard, exact: true },
  { path: '/transactions', label: 'Finance', icon: TrendingUp },
];

const RIGHT_TABS = [
  { path: '/habits', label: 'Habits', icon: CalendarCheck },
];

const MORE_SHEET_ITEMS = [
  { path: '/transactions', label: 'Finance', desc: 'Cashflow & ledger', icon: TrendingUp, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  { path: '/transactions?tab=khata', label: 'Khata', desc: 'Credit & debit book', icon: BookOpen, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  { path: '/projects', label: 'My Flat', desc: 'Flat costs & works', icon: FolderKanban, tile: 'bg-indigo-50 text-[#5B67F1] dark:bg-[#5B67F1]/18 dark:text-[#98A0FB]' },
  { path: '/assets', label: 'Investments', desc: 'Holdings, SIPs & IPO', icon: Briefcase, tile: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  { path: '/habits', label: 'Habits', desc: 'Daily streaks', icon: CalendarCheck, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  { path: '/routine', label: 'Routine', desc: 'Blocks & goals', icon: ClipboardList, tile: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300' },
  { path: '/health', label: 'Health', desc: 'Sleep, water & steps', icon: Activity, tile: 'bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300' },
  { path: '/notes', label: 'Notes', desc: 'Ideas & quick memos', icon: StickyNote, tile: 'bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-300' },
  { path: '/review', label: 'Review', desc: 'Weekly digest', icon: BarChart3, tile: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300' },
  { path: '/settings?tab=reminders', label: 'Reminders', desc: 'Native alarms', icon: Bell, tile: 'bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300' },
  { path: '/settings', label: 'Settings', desc: 'Profile & AI keys', icon: SettingsIcon, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300' },
  { path: '/calendar', label: 'Calendar', desc: 'Google sync', icon: CalendarDays, tile: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300' },
];

const resolvePageTitle = (pathname, search) => {
  const tab = new URLSearchParams(search).get('tab');
  if (pathname === '/') return 'Dashboard';
  if (pathname.startsWith('/routine')) {
    if (tab === 'tasks') return 'Tasks';
    if (tab === 'goals') return 'Goals';
    return 'Focus';
  }
  if (pathname.startsWith('/transactions')) {
    if (tab === 'khata') return 'Khata';
    if (tab === 'budgets') return 'Budgets';
    if (tab === 'bills' || tab === 'ipo') return 'Bills';
    return 'Finance';
  }
  if (pathname.startsWith('/assets')) return 'Investments';
  if (pathname.startsWith('/habits')) return 'Habits';
  if (pathname.startsWith('/health')) return 'Health';
  if (pathname.startsWith('/notes')) return 'Notes';
  if (pathname.startsWith('/projects')) return 'My Flat';
  if (pathname.startsWith('/calendar')) return 'Calendar';
  if (pathname.startsWith('/review')) return 'Weekly Review';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'LifeOS';
};

const Navbar = ({ onQuickAdd }) => {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme() || { theme: 'light', toggleTheme: () => {} };
  const { user } = useAuth() || {};
  const { isKeyboardOpen } = useKeyboardViewport();
  const [moreOpen, setMoreOpen] = useState(false);

  const pageTitle = useMemo(
    () => resolvePageTitle(location.pathname, location.search),
    [location.pathname, location.search]
  );

  const hideMobileBottomNav =
    isKeyboardOpen ||
    HIDE_BOTTOM_NAV_PREFIXES.some((prefix) => location.pathname.startsWith(prefix));

  const isMoreActive = ['/projects', '/calendar', '/routine', '/assets', '/health', '/notes', '/review', '/settings'].some((p) =>
    location.pathname.startsWith(p)
  );
  const isProfileActive = ['/settings', '/transactions', '/projects', '/assets', '/habits', '/health', '/notes', '/review'].some((p) =>
    location.pathname.startsWith(p)
  );

  const userInitial = (user?.name || 'M').trim().charAt(0).toUpperCase();
  const logoSrc = theme === 'dark' ? '/logo-white.webp' : '/logo.webp';
  const openCommandPalette = () => window.dispatchEvent(new Event('lifeos-open-command-palette'));

  const renderFlutterTab = (item) => {
    const Icon = item.icon;
    const active = item.match(location.pathname, location.search);
    return (
      <Link
        key={item.path}
        to={item.path}
        aria-current={active ? 'page' : undefined}
        onClick={() => Haptics.selection()}
        className={`relative flex flex-col items-center justify-center flex-1 min-h-[52px] gap-1 transition-colors tap-scale ${
          active ? 'text-[#5B67F1] dark:text-[#8189FA]' : 'text-[#8E95A9] dark:text-[#7C86A2]'
        }`}
      >
        <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.3 : 1.9} />
        <span className={`text-[11px] leading-none tracking-[-0.01em] ${active ? 'font-semibold' : 'font-medium'}`}>
          {item.label}
        </span>
      </Link>
    );
  };

  const renderTabLink = (item) => {
    const Icon = item.icon;
    const active = item.exact
      ? location.pathname === '/'
      : location.pathname.startsWith(item.path);

    return (
      <Link
        key={item.path}
        to={item.path}
        aria-current={active ? 'page' : undefined}
        onClick={() => Haptics.selection()}
        className={`relative flex flex-col items-center justify-center flex-1 min-h-[48px] gap-0.5 rounded-xl transition-colors active:scale-95 ${
          active ? 'text-accent' : 'text-ink-muted hover:text-ink-secondary'
        }`}
      >
        <span className="relative w-12 h-7 rounded-full inline-flex items-center justify-center">
          {active && (
            <MotionSpan
              layoutId="mobile-nav-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
              className="absolute inset-0 rounded-full bg-accent-soft"
              aria-hidden="true"
            />
          )}
          <Icon className="w-[19px] h-[19px] relative z-10" strokeWidth={active ? 2.25 : 1.85} />
        </span>
        <span className={`text-[10.5px] leading-none tracking-[-0.01em] ${active ? 'font-semibold' : 'font-medium'}`}>
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <>
      {/* 1. DESKTOP SHELL (Untouched) */}
      <DesktopShell onQuickAdd={onQuickAdd} />

      {/* 2. COMPACT TRANSLUCENT MOBILE TOP APP BAR (hidden on mobile '/', '/review', '/settings', '/health' where native headers live) */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 ${
          location.pathname === '/' || location.pathname === '/review' || location.pathname === '/settings' || location.pathname === '/health'
            ? 'hidden md:flex lg:hidden'
            : 'flex lg:hidden'
        } bg-surface/88 backdrop-blur-xl border-b border-line px-4 items-center justify-between gap-2 print:hidden`}
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          height: 'calc(52px + env(safe-area-inset-top, 0px))',
        }}
      >
        <Link to="/" onClick={() => Haptics.light()} className="flex items-center gap-2.5 min-w-0 active:opacity-80">
          <img src={logoSrc} alt="LifeOS" className="w-7 h-7 object-contain shrink-0" />
          <span className="font-semibold text-[15.5px] text-ink tracking-[-0.02em] truncate">
            {pageTitle}
          </span>
        </Link>

        <div className="flex items-center gap-1 shrink-0">
          <OfflineSyncPill variant="dot" />
          <button
            type="button"
            onClick={() => { Haptics.light(); openCommandPalette(); }}
            aria-label="Search or AI Quick-Capture"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-subtle transition-colors active:scale-90"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      {/* 3A. FLUTTER-STYLE MOBILE BOTTOM NAVIGATION (< 768px / md:hidden) */}
      {!hideMobileBottomNav && (
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-surface rounded-t-[26px] m-nav-shadow border-t border-line/70 print:hidden"
          style={{
            height: 'calc(68px + env(safe-area-inset-bottom, 0px))',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          }}
        >
          <div className="flex items-center justify-around h-[68px] px-2">
            {FLUTTER_LEFT_TABS.map(renderFlutterTab)}

            {/* Center Raised 56px Indigo Gradient + FAB */}
            <div className="flex items-center justify-center flex-1">
              <MotionButton
                type="button"
                whileTap={{ scale: 0.91 }}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                onClick={() => { Haptics.medium(); onQuickAdd?.('menu'); }}
                aria-label="Quick Add"
                className="w-14 h-14 -mt-6 rounded-full bg-gradient-to-br from-[#5B67F1] to-[#746CF5] text-white inline-flex items-center justify-center m-fab-shadow ring-[5px] ring-canvas"
              >
                <Plus className="w-6 h-6" strokeWidth={2.5} />
              </MotionButton>
            </div>

            {FLUTTER_RIGHT_TABS.map(renderFlutterTab)}

            {/* Profile / Modules Drawer Trigger */}
            <button
              type="button"
              aria-expanded={moreOpen}
              onClick={() => { Haptics.selection(); setMoreOpen(true); }}
              className={`relative flex flex-col items-center justify-center flex-1 min-h-[52px] gap-1 transition-colors tap-scale ${
                moreOpen || isProfileActive ? 'text-[#5B67F1] dark:text-[#8189FA]' : 'text-[#8E95A9] dark:text-[#7C86A2]'
              }`}
            >
              <UserIcon className="w-[21px] h-[21px]" strokeWidth={moreOpen || isProfileActive ? 2.3 : 1.9} />
              <span className={`text-[11px] leading-none tracking-[-0.01em] ${moreOpen || isProfileActive ? 'font-semibold' : 'font-medium'}`}>
                Profile
              </span>
            </button>
          </div>
        </nav>
      )}

      {/* 3B. TABLET BOTTOM DOCK (768px–1023px preserved untouched) */}
      <nav
        aria-label="Tablet navigation"
        className="fixed bottom-0 left-0 right-0 z-40 hidden md:block lg:hidden backdrop-blur-xl bg-surface/92 border-t border-line shadow-[0_-6px_24px_rgba(15,23,42,0.05)] print:hidden"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.3rem)' }}
      >
        <div className="flex items-center justify-around px-1.5 pt-1 pb-0.5">
          {LEFT_TABS.map(renderTabLink)}

          {/* Centered Tactile + Quick Capture Trigger */}
          <div className="flex items-center justify-center flex-1">
            <button
              type="button"
              onClick={() => { Haptics.medium(); onQuickAdd?.('menu'); }}
              aria-label="Quick Add"
              className="w-12 h-12 -mt-3 rounded-2xl bg-accent hover:bg-accent-hover text-white inline-flex items-center justify-center shadow-[0_8px_20px_rgba(37,99,235,0.34)] ring-4 ring-surface transition-transform duration-150 active:scale-90"
            >
              <Plus className="w-5 h-5" strokeWidth={2.6} />
            </button>
          </div>

          {RIGHT_TABS.map(renderTabLink)}

          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => { Haptics.selection(); setMoreOpen(true); }}
            className={`relative flex flex-col items-center justify-center flex-1 min-h-[48px] gap-0.5 rounded-xl transition-colors active:scale-95 ${
              moreOpen || isMoreActive ? 'text-accent' : 'text-ink-muted hover:text-ink-secondary'
            }`}
          >
            <span className="relative w-12 h-7 rounded-full inline-flex items-center justify-center">
              {(moreOpen || isMoreActive) && (
                <MotionSpan
                  layoutId="mobile-nav-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute inset-0 rounded-full bg-accent-soft"
                  aria-hidden="true"
                />
              )}
              <Grid className="w-[19px] h-[19px] relative z-10" strokeWidth={moreOpen || isMoreActive ? 2.25 : 1.85} />
            </span>
            <span className={`text-[10.5px] leading-none tracking-[-0.01em] ${moreOpen || isMoreActive ? 'font-semibold' : 'font-medium'}`}>
              More
            </span>
          </button>
        </div>
      </nav>

      {/* PROFILE & MODULES BOTTOM SHEET */}
      <ModalBottomSheet
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={user?.name || 'All Modules'}
        subtitle={user?.email || 'Every LifeOS module, 1 tap away'}
      >
        <div className="space-y-4">
          {/* Midnight Navy Profile Banner (Mobile-First) */}
          <div className="md:hidden rounded-[22px] bg-[#1A2138] text-white p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#5B67F1] to-[#7579F7] inline-flex items-center justify-center font-bold text-[16px] shrink-0">
                {userInitial}
              </div>
              <div className="min-w-0">
                <div className="text-[14.5px] font-bold truncate">{user?.name || 'LifeOS User'}</div>
                <div className="num text-[11.5px] text-white/65 truncate">Level {user?.level || 1} · {user?.currentXP || 0} XP</div>
              </div>
            </div>
            <Link
              to="/settings"
              onClick={() => { Haptics.light(); setMoreOpen(false); }}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 inline-flex items-center justify-center shrink-0 tap-scale"
              aria-label="Open Settings"
            >
              <SettingsIcon className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-3 md:grid-cols-2 gap-2.5">
            {MORE_SHEET_ITEMS.map((item) => {
              const Icon = item.icon;
              const base = item.path.split('?')[0];
              const active =
                location.pathname.startsWith(base) &&
                (!item.path.includes('?tab=') || location.search.includes(item.path.split('?')[1]));
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => { Haptics.light(); setMoreOpen(false); }}
                  className={`p-3 md:p-3.5 rounded-[18px] md:rounded-2xl border flex flex-col items-center md:items-start text-center md:text-left gap-2 transition-all tap-scale ${
                    active
                      ? 'bg-accent-soft border-accent/35 text-accent'
                      : 'bg-canvas border-line text-ink hover:bg-subtle'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-[14px] flex items-center justify-center ${
                      active ? 'bg-accent text-white shadow-xs' : (item.tile || 'bg-surface border border-line text-ink-secondary')
                    }`}
                  >
                    <Icon className="w-[19px] h-[19px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] md:text-[13px] font-semibold leading-tight text-ink truncate">{item.label}</div>
                    <div className="hidden md:block text-[11px] text-ink-muted mt-0.5 leading-snug">{item.desc}</div>
                  </div>
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => { Haptics.selection(); toggleTheme(); }}
            className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-2xl bg-subtle border border-line text-[13px] font-semibold text-ink tap-scale transition-transform"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-warning" /> : <Moon className="w-4 h-4 text-accent" />}
            <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </button>
        </div>
      </ModalBottomSheet>

      {/* Mobile Header Spacer */}
      <div
        className={`${
          location.pathname === '/' ? 'hidden md:block lg:hidden' : 'block lg:hidden'
        } w-full print:hidden`}
        style={{ height: 'calc(52px + env(safe-area-inset-top, 0px))' }}
      />
    </>
  );
};

export default Navbar;
