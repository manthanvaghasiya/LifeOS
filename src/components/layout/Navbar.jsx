import React, { useState, useMemo, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, CalendarCheck, CalendarDays, StickyNote,
  TrendingUp, Moon, Sun, Activity, Briefcase, Target,
  ClipboardList, Grid, BarChart3, Bell, Settings as SettingsIcon,
  Search, BookOpen, Plus, FolderKanban, Home, CheckSquare,
  Wallet, LayoutGrid, Eye, EyeOff, Sparkles, ChevronRight, Mic, Clock,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useKeyboardViewport } from '../../hooks/useKeyboardViewport';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';
import { Haptics } from '../../utils/haptics';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import OfflineSyncPill from '../ui/OfflineSyncPill';
import DesktopShell from './DesktopShell';

const MotionSpan = motion.span;
const MotionButton = motion.button;
const MotionNav = motion.nav;

// Public/auth routes where bottom nav must stay hidden
const HIDE_BOTTOM_NAV_PREFIXES = ['/login', '/signup', '/about', '/pricing', '/contact'];

// Routes with their own native mobile safe-area header (hide Navbar top header & spacer on < md)
const NATIVE_MOBILE_HEADER_ROUTES = ['/', '/review', '/settings', '/health'];

// Flagship floating capsule 5-slot mobile dock (< 768px): Home | Tasks | + | Finance | Menu
const FLUTTER_LEFT_TABS = [
  { path: '/', match: (p) => p === '/', label: 'Home', icon: Home },
  {
    path: '/routine?tab=tasks',
    match: (p, s) => p.startsWith('/routine') && s.includes('tab=tasks'),
    label: 'Tasks',
    icon: CheckSquare,
  },
];

const FLUTTER_RIGHT_TABS = [
  {
    path: '/transactions',
    match: (p) => p.startsWith('/transactions'),
    label: 'Finance',
    icon: Wallet,
  },
];

// Existing tablet bar (768px–1023px) preserved untouched
const LEFT_TABS = [
  { path: '/', label: 'Home', icon: LayoutDashboard, exact: true },
  { path: '/transactions', label: 'Finance', icon: TrendingUp },
];

const RIGHT_TABS = [
  { path: '/habits', label: 'Habits', icon: CalendarCheck },
];

// Grouped Modules Hub for the Mobile Bottom Sheet (< 768px)
const MOBILE_MODULE_GROUPS = [
  {
    title: 'Money & Wealth',
    items: [
      { path: '/transactions', label: 'Finance', icon: TrendingUp, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
      { path: '/transactions?tab=khata', label: 'Khata', icon: BookOpen, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
      { path: '/assets', label: 'Assets', icon: Briefcase, tile: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
      { path: '/projects', label: 'My Flat', icon: FolderKanban, tile: 'bg-indigo-50 text-[#5B67F1] dark:bg-[#5B67F1]/18 dark:text-[#98A0FB]' },
    ],
  },
  {
    title: 'Focus & Growth',
    items: [
      { path: '/routine', label: 'Routine', icon: ClipboardList, tile: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300' },
      { path: '/habits', label: 'Habits', icon: CalendarCheck, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
      { path: '/routine?tab=goals', label: 'Goals', icon: Target, tile: 'bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300' },
      { path: '/calendar', label: 'Calendar', icon: CalendarDays, tile: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300' },
    ],
  },
  {
    title: 'Life & System',
    items: [
      { path: '/health', label: 'Health', icon: Activity, tile: 'bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300' },
      { path: '/notes', label: 'Notes', icon: StickyNote, tile: 'bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-300' },
      { path: '/review', label: 'Review', icon: BarChart3, tile: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300' },
      { path: '/settings?tab=reminders', label: 'Alarms', icon: Bell, tile: 'bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300' },
    ],
  },
];

// Flat list preserved for tablet (md) bottom sheet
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

const resolvePageMeta = (pathname, search) => {
  const tab = new URLSearchParams(search).get('tab');
  if (pathname === '/') return { eyebrow: 'HOME', title: 'Dashboard' };
  if (pathname.startsWith('/routine')) {
    if (tab === 'tasks') return { eyebrow: 'FOCUS', title: 'Tasks' };
    if (tab === 'goals') return { eyebrow: 'GROWTH', title: 'Goals' };
    return { eyebrow: 'FOCUS', title: 'Routine' };
  }
  if (pathname.startsWith('/transactions')) {
    if (tab === 'khata') return { eyebrow: 'FINANCE', title: 'Khata' };
    if (tab === 'budgets') return { eyebrow: 'FINANCE', title: 'Budgets' };
    if (tab === 'bills' || tab === 'ipo') return { eyebrow: 'FINANCE', title: 'Bills' };
    if (tab === 'reconcile') return { eyebrow: 'FINANCE', title: 'AI Check' };
    return { eyebrow: 'WEALTH', title: 'Finance' };
  }
  if (pathname.startsWith('/assets')) {
    if (tab === 'sips') return { eyebrow: 'INVESTMENTS', title: 'SIPs' };
    if (tab === 'metals') return { eyebrow: 'INVESTMENTS', title: 'Metals' };
    if (tab === 'ipos') return { eyebrow: 'INVESTMENTS', title: 'IPOs' };
    if (tab === 'simulator') return { eyebrow: 'INVESTMENTS', title: 'Simulator' };
    return { eyebrow: 'WEALTH', title: 'Investments' };
  }
  if (pathname.startsWith('/habits')) return { eyebrow: 'GROWTH', title: 'Habits' };
  if (pathname.startsWith('/health')) return { eyebrow: 'WELLNESS', title: 'Health' };
  if (pathname.startsWith('/notes')) return { eyebrow: 'WORKSPACE', title: 'Notes' };
  if (pathname.startsWith('/projects')) return { eyebrow: 'WEALTH', title: 'My Flat' };
  if (pathname.startsWith('/calendar')) return { eyebrow: 'SCHEDULE', title: 'Calendar' };
  if (pathname.startsWith('/review')) return { eyebrow: 'INSIGHTS', title: 'Weekly Review' };
  if (pathname.startsWith('/jarvis')) return { eyebrow: 'JARVIS AI', title: 'History & Undo' };
  if (pathname.startsWith('/activity')) return { eyebrow: 'AUDIT', title: 'Activity Timeline' };
  if (pathname.startsWith('/settings')) return { eyebrow: 'SYSTEM', title: 'Settings' };
  return { eyebrow: 'LIFEOS', title: 'LifeOS' };
};

const isModuleItemActive = (pathname, search, path) => {
  const [base, query] = path.split('?');
  if (!pathname.startsWith(base)) return false;
  if (query) return search.includes(query);
  if (base === '/transactions') return !search.includes('tab=khata');
  if (base === '/routine') return !search.includes('tab=goals') && !search.includes('tab=tasks');
  if (base === '/settings') return !search.includes('tab=reminders');
  return true;
};

const Navbar = ({ onQuickAdd }) => {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme() || { theme: 'light', toggleTheme: () => {} };
  const { user } = useAuth() || {};
  const { isKeyboardOpen } = useKeyboardViewport();
  const { hideAmounts, toggleHideAmounts } = usePrivacyBlur();
  const [moreOpen, setMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Scroll-aware frosted glass header elevation on mobile inner routes
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const pageMeta = useMemo(
    () => resolvePageMeta(location.pathname, location.search),
    [location.pathname, location.search]
  );

  const hasNativeMobileHeader = NATIVE_MOBILE_HEADER_ROUTES.some(
    (route) => route === '/' ? location.pathname === '/' : location.pathname.startsWith(route)
  );

  const hideMobileBottomNav =
    isKeyboardOpen ||
    HIDE_BOTTOM_NAV_PREFIXES.some((prefix) => location.pathname.startsWith(prefix));

  // Highlight "Menu" when the sheet is open OR on any secondary module route not pinned on the dock
  const isMobileMenuActive =
    moreOpen ||
    ['/projects', '/calendar', '/assets', '/habits', '/health', '/notes', '/review', '/settings'].some((p) =>
      location.pathname.startsWith(p)
    ) ||
    (location.pathname.startsWith('/routine') && !location.search.includes('tab=tasks'));

  const isMoreActive = ['/projects', '/calendar', '/routine', '/assets', '/health', '/notes', '/review', '/settings'].some((p) =>
    location.pathname.startsWith(p)
  );

  const level = Number(user?.level) || 1;
  const currentXP = Number(user?.currentXP) || 0;
  const requiredXP = Math.max(1, Number(user?.requiredXP) || 100);
  const xpPct = Math.min(100, Math.round((currentXP / requiredXP) * 100));
  const userName = user?.name && user.name !== 'User' ? user.name.trim() : 'LifeOS User';
  const userInitial = userName.charAt(0).toUpperCase();
  const logoSrc = theme === 'dark' ? '/logo-white.webp' : '/logo.webp';
  const openCommandPalette = () => window.dispatchEvent(new Event('lifeos-open-command-palette'));

  const renderFlutterTab = (item) => {
    const Icon = item.icon;
    const active = !moreOpen && item.match(location.pathname, location.search);
    return (
      <Link
        key={item.path}
        to={item.path}
        aria-current={active ? 'page' : undefined}
        onClick={() => Haptics.selection()}
        className={`relative flex flex-col items-center justify-center flex-1 h-full gap-[3px] transition-colors tap-scale ${
          active
            ? 'text-[#4B56EC] dark:text-[#969DFF]'
            : 'text-[#7C859B] dark:text-[#7E89A6]'
        }`}
      >
        <span className="relative w-12 h-[30px] rounded-full inline-flex items-center justify-center">
          {active && (
            <MotionSpan
              layoutId="flutter-dock-pill"
              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
              className="absolute inset-0 rounded-full bg-[#5B67F1]/[0.12] dark:bg-[#5B67F1]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
              aria-hidden="true"
            />
          )}
          <Icon className="w-[19px] h-[19px] relative z-10" strokeWidth={active ? 2.35 : 1.9} />
        </span>
        <span className={`text-[10.5px] leading-none tracking-[-0.01em] ${active ? 'font-bold' : 'font-medium'}`}>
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

      {/* 2. SCROLL-AWARE FROSTED MOBILE TOP APP BAR (hidden on mobile routes with native headers) */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 ${
          hasNativeMobileHeader
            ? 'hidden md:flex lg:hidden'
            : 'flex lg:hidden'
        } px-3.5 items-center justify-between gap-2 transition-[background-color,border-color,box-shadow] duration-200 print:hidden ${
          scrolled
            ? 'bg-white/88 dark:bg-[#0B0F19]/88 backdrop-blur-2xl border-b border-[#0B0F19]/[0.07] dark:border-white/[0.08] shadow-[0_10px_28px_-16px_rgba(11,15,25,0.18)]'
            : 'bg-[#F4F5F8]/82 dark:bg-[#0B0F19]/80 backdrop-blur-xl border-b border-[#0B0F19]/[0.04] dark:border-white/[0.05]'
        }`}
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          height: 'calc(56px + env(safe-area-inset-top, 0px))',
        }}
      >
        <Link
          to="/"
          onClick={() => Haptics.light()}
          className="flex items-center gap-2.5 min-w-0 tap-scale"
        >
          <span className="w-9 h-9 rounded-[12px] bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.06] dark:border-white/[0.08] shadow-[0_2px_8px_-3px_rgba(11,15,25,0.12)] inline-flex items-center justify-center shrink-0">
            <img src={logoSrc} alt="LifeOS" className="w-5 h-5 object-contain" />
          </span>
          <span className="flex flex-col min-w-0 leading-tight">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.09em] text-ink-muted truncate">
              {pageMeta.eyebrow}
            </span>
            <span className="font-bold text-[15.5px] text-[#0B0F19] dark:text-white tracking-[-0.025em] truncate">
              {pageMeta.title}
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <OfflineSyncPill variant="dot" />

          {/* Global Privacy Blur Eye Toggle (Mobile Subpages) */}
          <button
            type="button"
            onClick={() => { Haptics.selection(); toggleHideAmounts(); }}
            aria-label={hideAmounts ? 'Show money numbers' : 'Hide money numbers'}
            aria-pressed={hideAmounts}
            className={`w-9 h-9 rounded-full border inline-flex items-center justify-center transition-all tap-scale ${
              hideAmounts
                ? 'bg-[#0B0F19] border-[#0B0F19] text-white dark:bg-[#5B67F1] dark:border-[#5B67F1]'
                : 'bg-white/90 dark:bg-[#141926]/90 border-[#0B0F19]/[0.06] dark:border-white/[0.08] text-[#0B0F19] dark:text-white shadow-[0_1px_3px_rgba(11,15,25,0.05)]'
            }`}
          >
            {hideAmounts ? <EyeOff className="w-[16px] h-[16px]" strokeWidth={2.1} /> : <Eye className="w-[16px] h-[16px]" strokeWidth={2.1} />}
          </button>

          {/* Search / AI Capture Trigger */}
          <button
            type="button"
            onClick={() => { Haptics.light(); openCommandPalette(); }}
            aria-label="Search or AI Quick-Capture"
            className="w-9 h-9 rounded-full bg-white/90 dark:bg-[#141926]/90 border border-[#0B0F19]/[0.06] dark:border-white/[0.08] shadow-[0_1px_3px_rgba(11,15,25,0.05)] inline-flex items-center justify-center text-[#0B0F19] dark:text-white transition-all tap-scale"
          >
            <Search className="w-[16px] h-[16px]" strokeWidth={2.1} />
          </button>
        </div>
      </header>

      {/* 3A. FLOATING GLASS CAPSULE BOTTOM DOCK (< 768px / md:hidden) */}
      <AnimatePresence>
        {!hideMobileBottomNav && (
          <>
            {/* Soft Bottom Edge Gradient Scrim so scrolled content melts cleanly under the island */}
            <div
              aria-hidden="true"
              className="fixed bottom-0 left-0 right-0 h-24 z-30 pointer-events-none md:hidden bg-gradient-to-t from-[#F4F5F8]/90 via-[#F4F5F8]/40 to-transparent dark:from-[#0B0F19]/92 dark:via-[#0B0F19]/40 print:hidden"
            />

            <MotionNav
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 28, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              aria-label="Mobile navigation"
              className="fixed left-3 right-3 z-40 md:hidden rounded-[30px] bg-white/84 dark:bg-[#111726]/86 backdrop-blur-2xl backdrop-saturate-150 border border-[#0B0F19]/[0.07] dark:border-white/[0.11] m-dock-glass print:hidden"
              style={{
                bottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)',
                height: '66px',
              }}
            >
              <div className="flex items-center justify-between h-full px-1.5">
                {FLUTTER_LEFT_TABS.map(renderFlutterTab)}

                {/* Center Elevated Tactile + Orb */}
                <div className="flex items-center justify-center flex-1 relative">
                  <span
                    aria-hidden="true"
                    className="absolute -top-3 w-12 h-12 rounded-full bg-[#5B67F1]/28 dark:bg-[#5B67F1]/38 blur-xl pointer-events-none"
                  />
                  <MotionButton
                    type="button"
                    whileTap={{ scale: 0.89 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                    onClick={() => { Haptics.medium(); onQuickAdd?.('menu'); }}
                    aria-label="Quick Add"
                    className="relative z-10 w-[54px] h-[54px] -mt-6 rounded-full bg-gradient-to-br from-[#4F5BEF] via-[#5B67F1] to-[#7A6FF8] text-white inline-flex items-center justify-center m-fab-orb ring-[1px] ring-inset ring-white/30"
                  >
                    <Plus className="w-[25px] h-[25px]" strokeWidth={2.5} />
                  </MotionButton>
                </div>

                {FLUTTER_RIGHT_TABS.map(renderFlutterTab)}

                {/* Hub / Modules Drawer Trigger */}
                <button
                  type="button"
                  aria-expanded={moreOpen}
                  aria-label="Open all modules and profile"
                  onClick={() => { Haptics.selection(); setMoreOpen(true); }}
                  className={`relative flex flex-col items-center justify-center flex-1 h-full gap-[3px] transition-colors tap-scale ${
                    isMobileMenuActive
                      ? 'text-[#4B56EC] dark:text-[#969DFF]'
                      : 'text-[#7C859B] dark:text-[#7E89A6]'
                  }`}
                >
                  <span className="relative w-12 h-[30px] rounded-full inline-flex items-center justify-center">
                    {isMobileMenuActive && (
                      <MotionSpan
                        layoutId="flutter-dock-pill"
                        transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-[#5B67F1]/[0.12] dark:bg-[#5B67F1]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                        aria-hidden="true"
                      />
                    )}
                    <LayoutGrid className="w-[19px] h-[19px] relative z-10" strokeWidth={isMobileMenuActive ? 2.35 : 1.9} />
                  </span>
                  <span className={`text-[10.5px] leading-none tracking-[-0.01em] ${isMobileMenuActive ? 'font-bold' : 'font-medium'}`}>
                    Menu
                  </span>
                </button>
              </div>
            </MotionNav>
          </>
        )}
      </AnimatePresence>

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

      {/* CONTROL CENTER & MODULES BOTTOM SHEET */}
      <ModalBottomSheet
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="LifeOS Hub"
        subtitle={user?.email || 'Jump anywhere or toggle controls'}
      >
        {/* Mobile (< md): Grouped Flagship Hub */}
        <div className="md:hidden space-y-4">
          {/* Obsidian Identity Card + Live XP Progress */}
          <Link
            to="/settings"
            onClick={() => { Haptics.light(); setMoreOpen(false); }}
            className="block rounded-[24px] bg-gradient-to-br from-[#0F1526] via-[#151C31] to-[#1D2542] text-white p-4 border border-white/[0.08] shadow-[0_14px_30px_-14px_rgba(11,15,25,0.55)] tap-scale"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-[16px] bg-gradient-to-br from-[#5B67F1] to-[#7A6FF8] inline-flex items-center justify-center font-bold text-[17px] shrink-0 overflow-hidden ring-1 ring-white/20">
                  {user?.avatar ? (
                    <img src={user.avatar} alt={userName} className="w-full h-full object-cover" />
                  ) : (
                    userInitial
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[15px] font-bold tracking-[-0.01em] truncate">{userName}</div>
                  <div className="num text-[11.5px] text-white/65 truncate flex items-center gap-1 mt-0.5">
                    <Sparkles className="w-3 h-3 text-[#98A0FB]" />
                    <span>Level {level} · {currentXP}/{requiredXP} XP</span>
                  </div>
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-white/10 inline-flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4 text-white/80" />
              </span>
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#5B67F1] to-[#98A0FB] transition-all duration-300"
                style={{ width: `${Math.max(xpPct, 4)}%` }}
              />
            </div>
          </Link>

          {/* Featured Jarvis Hands-Free Voice Launcher */}
          <button
            type="button"
            onClick={() => {
              Haptics.medium();
              setMoreOpen(false);
              window.dispatchEvent(new Event('lifeos-open-jarvis'));
            }}
            className="w-full rounded-[20px] bg-gradient-to-r from-[#4F5BEF] via-[#5B67F1] to-[#0EA5E9] text-white px-4 py-3 flex items-center justify-between gap-3 shadow-[0_12px_26px_-10px_rgba(91,103,241,0.6)] tap-scale"
          >
            <div className="flex items-center gap-3 min-w-0 text-left">
              <span className="w-10 h-10 rounded-2xl bg-white/20 border border-white/25 inline-flex items-center justify-center shrink-0">
                <Mic className="w-5 h-5" strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold leading-tight">Jarvis Voice Mode</div>
                <div className="text-[11px] text-white/80 truncate">Hands-free EN / HI / GU commands &amp; live Q&amp;A</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-white/90 shrink-0" />
          </button>

          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/jarvis"
              onClick={() => {
                Haptics.light();
                setMoreOpen(false);
              }}
              className="rounded-2xl bg-[#F4F5F8] dark:bg-white/[0.05] border border-[#0B0F19]/[0.06] dark:border-white/[0.08] px-3 py-2.5 flex items-center justify-between gap-1.5 text-[12px] font-semibold text-[#0B0F19] dark:text-white tap-scale min-w-0"
            >
              <span className="truncate">Jarvis Undo</span>
              <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            </Link>
            <Link
              to="/activity"
              onClick={() => {
                Haptics.light();
                setMoreOpen(false);
              }}
              className="rounded-2xl bg-[#F4F5F8] dark:bg-white/[0.05] border border-[#0B0F19]/[0.06] dark:border-white/[0.08] px-3 py-2.5 flex items-center justify-between gap-1.5 text-[12px] font-semibold text-[#0B0F19] dark:text-white tap-scale min-w-0"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Clock className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="truncate">Activity Log</span>
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            </Link>
          </div>

          {/* 3-Tile Quick Control Center Strip */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => { Haptics.selection(); toggleTheme(); }}
              className="rounded-[18px] bg-canvas border border-line px-2 py-2.5 flex flex-col items-center gap-1.5 tap-scale transition-colors"
            >
              <span className="w-8 h-8 rounded-xl bg-surface border border-line inline-flex items-center justify-center">
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-500" />
                ) : (
                  <Moon className="w-4 h-4 text-[#5B67F1]" />
                )}
              </span>
              <span className="text-[11px] font-semibold text-ink">
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { Haptics.selection(); toggleHideAmounts(); }}
              className={`rounded-[18px] border px-2 py-2.5 flex flex-col items-center gap-1.5 tap-scale transition-colors ${
                hideAmounts
                  ? 'bg-[#0B0F19] border-[#0B0F19] text-white dark:bg-[#5B67F1] dark:border-[#5B67F1]'
                  : 'bg-canvas border-line text-ink'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-xl inline-flex items-center justify-center ${
                  hideAmounts ? 'bg-white/15' : 'bg-surface border border-line'
                }`}
              >
                {hideAmounts ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4 text-ink-secondary" />}
              </span>
              <span className="text-[11px] font-semibold">
                {hideAmounts ? 'Hidden' : 'Privacy'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                Haptics.light();
                setMoreOpen(false);
                openCommandPalette();
              }}
              className="rounded-[18px] bg-canvas border border-line px-2 py-2.5 flex flex-col items-center gap-1.5 tap-scale transition-colors"
            >
              <span className="w-8 h-8 rounded-xl bg-surface border border-line inline-flex items-center justify-center">
                <Search className="w-4 h-4 text-[#5B67F1]" />
              </span>
              <span className="text-[11px] font-semibold text-ink">AI Search</span>
            </button>
          </div>

          {/* Grouped Module Sections */}
          <div className="space-y-3.5">
            {MOBILE_MODULE_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2">
                <div className="px-1 text-[10.5px] font-bold uppercase tracking-[0.09em] text-ink-muted">
                  {group.title}
                </div>
                <div className="grid grid-cols-3 min-[360px]:grid-cols-4 gap-2">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isModuleItemActive(location.pathname, location.search, item.path);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => { Haptics.light(); setMoreOpen(false); }}
                        className={`py-2.5 px-1.5 rounded-[18px] border flex flex-col items-center text-center gap-1.5 transition-all tap-scale ${
                          active
                            ? 'bg-[#5B67F1]/[0.10] dark:bg-[#5B67F1]/22 border-[#5B67F1]/35 text-[#4B56EC] dark:text-[#98A0FB]'
                            : 'bg-canvas border-line text-ink'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-[14px] flex items-center justify-center ${
                            active
                              ? 'bg-[#5B67F1] text-white shadow-[0_6px_14px_-4px_rgba(91,103,241,0.5)]'
                              : item.tile
                          }`}
                        >
                          <Icon className="w-[18px] h-[18px]" strokeWidth={2.05} />
                        </div>
                        <span className="text-[11px] font-semibold leading-tight truncate w-full">
                          {item.label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Compact Account / Settings Link */}
          <Link
            to="/settings"
            onClick={() => { Haptics.light(); setMoreOpen(false); }}
            className="w-full h-11 px-4 rounded-2xl bg-subtle border border-line flex items-center justify-between text-[13px] font-semibold text-ink tap-scale"
          >
            <span className="inline-flex items-center gap-2.5">
              <SettingsIcon className="w-4 h-4 text-ink-secondary" />
              <span>All Settings, Security &amp; Backup</span>
            </span>
            <ChevronRight className="w-4 h-4 text-ink-muted" />
          </Link>
        </div>

        {/* Tablet (md): Preserved Grid Layout */}
        <div className="hidden md:block space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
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
                  className={`p-3.5 rounded-2xl border flex items-start gap-2.5 transition-all tap-scale ${
                    active
                      ? 'bg-accent-soft border-accent/35 text-accent'
                      : 'bg-canvas border-line text-ink hover:bg-subtle'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                      active ? 'bg-accent text-white shadow-xs' : (item.tile || 'bg-surface border border-line text-ink-secondary')
                    }`}
                  >
                    <Icon className="w-[19px] h-[19px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold leading-tight text-ink truncate">{item.label}</div>
                    <div className="text-[11px] text-ink-muted mt-0.5 leading-snug">{item.desc}</div>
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

      {/* Mobile Header Spacer (properly hidden on routes with their own native header!) */}
      <div
        className={`${
          hasNativeMobileHeader ? 'hidden md:block lg:hidden' : 'block lg:hidden'
        } w-full print:hidden`}
        style={{ height: 'calc(56px + env(safe-area-inset-top, 0px))' }}
      />
    </>
  );
};

export default Navbar;
