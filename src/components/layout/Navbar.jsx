import React, { useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard, CalendarCheck, CalendarDays, StickyNote,
  TrendingUp, Moon, Sun, Activity, Briefcase,
  ClipboardList, Grid, BarChart3, Bell, Settings as SettingsIcon,
  Search, BookOpen, Plus, FolderKanban
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { Haptics } from '../../utils/haptics';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import OfflineSyncPill from '../ui/OfflineSyncPill';
import DesktopShell from './DesktopShell';

const MotionSpan = motion.span;

// 5-slot flagship Material 3 / Cupertino dock: Home | Finance | + | Habits | More
const LEFT_TABS = [
  { path: '/', label: 'Home', icon: LayoutDashboard, exact: true },
  { path: '/transactions', label: 'Finance', icon: TrendingUp },
];

const RIGHT_TABS = [
  { path: '/habits', label: 'Habits', icon: CalendarCheck },
];

const MORE_SHEET_ITEMS = [
  { path: '/projects', label: 'My Flat', desc: 'Flat cost book, works & contractors', icon: FolderKanban },
  { path: '/calendar', label: 'Calendar', desc: 'Google Calendar, tasks & SIP dates', icon: CalendarDays },
  { path: '/routine', label: 'Routine & Focus', desc: 'Daily blocks, tasks & goals', icon: ClipboardList },
  { path: '/assets', label: 'Investments & IPOs', desc: 'Holdings, SIPs & mandates', icon: Briefcase },
  { path: '/transactions?tab=khata', label: 'Business Khata', desc: 'Party credit & debit ledger', icon: BookOpen },
  { path: '/health', label: 'Health', desc: 'Calories, steps & weight', icon: Activity },
  { path: '/notes', label: 'Notes', desc: 'Ideas & client chats', icon: StickyNote },
  { path: '/review', label: 'Weekly Review', desc: 'Digest, heatmap & reports', icon: BarChart3 },
  { path: '/settings?tab=reminders', label: 'Reminders', desc: 'Daily native alarms', icon: Bell },
  { path: '/settings', label: 'Settings', desc: 'Profile, wallets & backup', icon: SettingsIcon },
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
  const [moreOpen, setMoreOpen] = useState(false);

  const pageTitle = useMemo(
    () => resolvePageTitle(location.pathname, location.search),
    [location.pathname, location.search]
  );

  const isMoreActive = ['/projects', '/calendar', '/routine', '/assets', '/health', '/notes', '/review', '/settings'].some((p) =>
    location.pathname.startsWith(p)
  );

  const logoSrc = theme === 'dark' ? '/logo-white.webp' : '/logo.webp';
  const openCommandPalette = () => window.dispatchEvent(new Event('lifeos-open-command-palette'));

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

      {/* 2. COMPACT TRANSLUCENT MOBILE TOP APP BAR (52px + pt-safe, < lg) */}
      <header
        className="fixed top-0 left-0 right-0 z-40 lg:hidden bg-surface/88 backdrop-blur-xl border-b border-line px-4 flex items-center justify-between gap-2 print:hidden"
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

      {/* 3. FLAGSHIP MATERIAL 3 / CUPERTINO BOTTOM DOCK (< lg): Home | Finance | + | Habits | More */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden backdrop-blur-xl bg-surface/92 border-t border-line shadow-[0_-6px_24px_rgba(15,23,42,0.05)] print:hidden"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.3rem)' }}
      >
        <div className="flex items-center justify-around px-1.5 pt-1 pb-0.5">
          {LEFT_TABS.map(renderTabLink)}

          {/* Centered Tactile + Quick Capture Trigger */}
          <div className="flex items-center justify-center flex-1">
            <button
              type="button"
              onClick={() => { Haptics.medium(); onQuickAdd?.(); }}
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

      {/* MOBILE "MORE" BOTTOM SHEET GRID */}
      <ModalBottomSheet
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More"
        subtitle="All LifeOS modules, alarms & theme"
      >
        <div className="space-y-4">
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
                  className={`p-3.5 rounded-2xl border flex flex-col gap-2.5 transition-all active:scale-[0.97] ${
                    active
                      ? 'bg-accent-soft border-accent/30 text-accent'
                      : 'bg-canvas border-line text-ink hover:bg-subtle'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-[11px] flex items-center justify-center ${
                      active ? 'bg-accent text-white shadow-xs' : 'bg-surface border border-line text-ink-secondary'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" />
                  </div>
                  <div>
                    <div className="text-[13px] font-semibold leading-tight text-ink">{item.label}</div>
                    <div className="text-[11px] text-ink-muted mt-0.5 leading-snug">{item.desc}</div>
                  </div>
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => { Haptics.selection(); toggleTheme(); }}
            className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-subtle border border-line text-[13px] font-semibold text-ink active:scale-[0.98] transition-transform"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-warning" /> : <Moon className="w-4 h-4 text-accent" />}
            <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </button>
        </div>
      </ModalBottomSheet>

      {/* Mobile Header Spacer */}
      <div
        className="lg:hidden w-full block print:hidden"
        style={{ height: 'calc(52px + env(safe-area-inset-top, 0px))' }}
      />
    </>
  );
};

export default Navbar;
