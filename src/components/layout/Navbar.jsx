import React, { useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, CalendarCheck, StickyNote,
  TrendingUp, Moon, Sun, Activity, Briefcase,
  ClipboardList, Grid, BarChart3, Bell, Settings as SettingsIcon,
  Search, BookOpen, Plus
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { Haptics } from '../../utils/haptics';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import OfflineSyncPill from '../ui/OfflineSyncPill';
import DesktopShell from './DesktopShell';

const MOBILE_PRIMARY_TABS = [
  { path: '/', label: 'Home', icon: LayoutDashboard, exact: true },
  { path: '/routine', label: 'Focus', icon: ClipboardList },
  { path: '/habits', label: 'Habits', icon: CalendarCheck },
  { path: '/transactions', label: 'Finance', icon: TrendingUp },
];

const MORE_SHEET_ITEMS = [
  { path: '/assets', label: 'Investments & IPOs', desc: 'Holdings, SIPs & Mainboard IPOs', icon: Briefcase },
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

  const isMoreActive = ['/assets', '/health', '/notes', '/review', '/settings'].some((p) =>
    location.pathname.startsWith(p)
  );

  const openCommandPalette = () => window.dispatchEvent(new Event('lifeos-open-command-palette'));

  return (
    <>
      {/* 1. DESKTOP: SOFT BLUE BENTO SHELL (72px blue icon rail + clean 64px topbar) */}
      <DesktopShell onQuickAdd={onQuickAdd} />

      {/* 2. SLIM STICKY MOBILE TOP HEADER (< lg) */}
      <header
        className="fixed top-0 left-0 right-0 z-40 lg:hidden bg-surface/90 backdrop-blur-xl border-b border-line px-4 flex items-center justify-between gap-2 print:hidden"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          height: 'calc(3.5rem + env(safe-area-inset-top, 0px))',
        }}
      >
        <Link to="/" onClick={() => Haptics.light()} className="flex items-center gap-2.5 min-w-0">
          <img src="/logo.webp" alt="LifeOS" className="w-7 h-7 rounded-lg shrink-0" />
          <span className="font-semibold text-[15px] text-ink tracking-[-0.02em] truncate">
            {pageTitle}
          </span>
        </Link>

        <div className="flex items-center gap-1 shrink-0">
          <OfflineSyncPill variant="dot" />
          <button
            type="button"
            onClick={() => { Haptics.light(); openCommandPalette(); }}
            aria-label="Search or AI Quick-Capture"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-subtle transition-colors"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>
          {onQuickAdd && (
            <button
              type="button"
              onClick={() => { Haptics.medium(); onQuickAdd(); }}
              aria-label="Quick Add"
              className="w-9 h-9 rounded-full bg-accent hover:bg-accent-hover text-white inline-flex items-center justify-center shadow-[0_4px_12px_rgba(37,99,235,0.28)] active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
            </button>
          )}
        </div>
      </header>

      {/* 3. MOBILE BOTTOM TAB BAR (< lg): Home | Focus | Habits | Finance | More */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden backdrop-blur-xl bg-surface/90 border-t border-line print:hidden"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.35rem)' }}
      >
        <div className="flex items-center justify-around px-1 pt-1.5 pb-0.5">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? location.pathname === '/'
              : location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                onClick={() => Haptics.light()}
                className={`flex flex-col items-center justify-center flex-1 min-h-[46px] gap-0.5 rounded-xl transition-colors ${
                  active ? 'text-accent' : 'text-ink-muted hover:text-ink-secondary'
                }`}
              >
                <span
                  className={`w-10 h-7 rounded-full inline-flex items-center justify-center transition-colors ${
                    active ? 'bg-accent-soft' : ''
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.25 : 1.85} />
                </span>
                <span className={`text-[10.5px] leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => { Haptics.light(); setMoreOpen(true); }}
            className={`flex flex-col items-center justify-center flex-1 min-h-[46px] gap-0.5 rounded-xl transition-colors ${
              moreOpen || isMoreActive ? 'text-accent' : 'text-ink-muted hover:text-ink-secondary'
            }`}
          >
            <span
              className={`w-10 h-7 rounded-full inline-flex items-center justify-center transition-colors ${
                moreOpen || isMoreActive ? 'bg-accent-soft' : ''
              }`}
            >
              <Grid className="w-[19px] h-[19px]" strokeWidth={moreOpen || isMoreActive ? 2.25 : 1.85} />
            </span>
            <span className={`text-[10.5px] leading-none ${moreOpen || isMoreActive ? 'font-semibold' : 'font-medium'}`}>
              More
            </span>
          </button>
        </div>
      </nav>

      {/* MOBILE "MORE" BOTTOM SHEET */}
      <ModalBottomSheet
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More"
        subtitle="All modules, theme & reminders"
      >
        <div className="space-y-4 pb-2">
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
                  className={`p-3 rounded-2xl border flex flex-col gap-2 transition-colors ${
                    active
                      ? 'bg-accent-soft border-accent/30 text-accent'
                      : 'bg-canvas border-line text-ink hover:bg-subtle'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-[10px] flex items-center justify-center ${
                      active ? 'bg-[#2563EB] text-white' : 'bg-surface border border-line text-ink-secondary'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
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
            onClick={() => { Haptics.light(); toggleTheme(); }}
            className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-subtle border border-line text-[13px] font-medium text-ink"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-warning" /> : <Moon className="w-4 h-4 text-accent" />}
            <span>{theme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}</span>
          </button>
        </div>
      </ModalBottomSheet>

      {/* Mobile header spacer */}
      <div className="lg:hidden w-full block print:hidden" style={{ height: 'calc(3.5rem + env(safe-area-inset-top, 0px))' }} />
    </>
  );
};

export default Navbar;
