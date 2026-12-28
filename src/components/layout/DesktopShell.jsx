import React, { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, TrendingUp, Briefcase, CalendarCheck,
  ClipboardList, Target, Activity, StickyNote, BarChart3,
  Settings, Search, Sun, Moon, Bell, Plus
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import OfflineSyncPill from '../ui/OfflineSyncPill';

const RAIL_ITEMS = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { path: '/transactions', label: 'Finance & Khata', icon: TrendingUp },
  { path: '/assets', label: 'Investments & IPOs', icon: Briefcase },
  { path: '/habits', label: 'Habits', icon: CalendarCheck },
  { path: '/routine', label: 'Routine & Focus', icon: ClipboardList, matchTab: 'routine' },
  { path: '/routine?tab=goals', label: 'Goals', icon: Target, matchTab: 'goals' },
  { path: '/health', label: 'Health', icon: Activity },
  { path: '/notes', label: 'Notes', icon: StickyNote },
  { path: '/review', label: 'Weekly Review', icon: BarChart3 },
  { path: '/settings', label: 'Settings', icon: Settings },
];

const getPageContext = (pathname, search) => {
  const tab = new URLSearchParams(search).get('tab');
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  if (pathname === '/') return { title: 'Dashboard', sub: todayLabel };
  if (pathname.startsWith('/transactions')) {
    const sub =
      tab === 'khata' ? 'Business Khata'
      : tab === 'budgets' ? 'Budgets'
      : tab === 'transactions' ? 'Transactions'
      : tab === 'bills' || tab === 'ipo' ? 'Recurring Bills'
      : 'Overview';
    return { title: 'Finance & Khata', sub };
  }
  if (pathname.startsWith('/assets')) {
    const sub =
      tab === 'sips' ? 'SIP Schedules'
      : tab === 'metals' ? 'Gold & Silver'
      : tab === 'ipos' ? 'Mainboard IPOs'
      : 'Holdings';
    return { title: 'Investments & IPOs', sub };
  }
  if (pathname.startsWith('/routine')) {
    const sub = tab === 'tasks' ? 'Tasks' : tab === 'goals' ? 'Goals' : 'Daily Routine';
    return { title: 'Routine & Focus', sub };
  }
  if (pathname.startsWith('/habits')) return { title: 'Habits', sub: 'Streaks & consistency' };
  if (pathname.startsWith('/health')) return { title: 'Health', sub: 'Daily wellness & logs' };
  if (pathname.startsWith('/notes')) return { title: 'Notes', sub: 'Ideas & client chats' };
  if (pathname.startsWith('/review')) return { title: 'Weekly Review', sub: 'Digest & reports' };
  if (pathname.startsWith('/settings')) {
    return { title: 'Settings', sub: tab === 'reminders' ? 'Reminders' : 'Preferences & backup' };
  }
  return { title: 'LifeOS', sub: todayLabel };
};

/**
 * DesktopShell — Soft Blue Bento Desktop chrome (lg+):
 * - Left 72px curved #2563EB icon rail with white active tile & tooltips
 * - Clean 64px top utility bar (page title, Ctrl+K Search/AI pill, sync pill, Light|Dark, Bell, + Quick Add)
 */
const DesktopShell = ({ onQuickAdd }) => {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme() || { theme: 'light', toggleTheme: () => {} };

  const currentTab = useMemo(
    () => new URLSearchParams(location.search).get('tab'),
    [location.search]
  );

  const pageContext = useMemo(
    () => getPageContext(location.pathname, location.search),
    [location.pathname, location.search]
  );

  const isRailActive = (item) => {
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

  const mainRailItems = RAIL_ITEMS.slice(0, -1);
  const settingsItem = RAIL_ITEMS[RAIL_ITEMS.length - 1];

  return (
    <>
      {/* LEFT CURVED INDIGO ICON RAIL (72px wide) */}
      <aside
        aria-label="Primary sidebar"
        className="hidden lg:flex flex-col items-center justify-between fixed top-3 bottom-3 left-3 w-[72px] z-40 rounded-[28px] bg-[#2563EB] py-5 shadow-[0_14px_38px_rgba(37,99,235,0.28)] select-none print:hidden"
      >
        <Link
          to="/"
          title="LifeOS"
          aria-label="LifeOS Home"
          className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors shrink-0"
        >
          <img
            src="/logo.webp"
            alt="LifeOS"
            className="w-6 h-6 object-contain brightness-0 invert"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        </Link>

        <nav aria-label="Main modules" className="flex flex-col items-center gap-1 xl:gap-1.5 my-auto py-1">
          {mainRailItems.map((item) => {
            const Icon = item.icon;
            const active = isRailActive(item);
            return (
              <div key={item.path} className="relative group">
                <Link
                  to={item.path}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`w-10 h-10 xl:w-11 xl:h-11 rounded-2xl flex items-center justify-center transition-all duration-150 ${
                    active
                      ? 'bg-white text-[#2563EB] shadow-md scale-[1.03]'
                      : 'text-white/80 hover:text-white hover:bg-white/15 active:scale-95'
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.25 : 1.9} />
                </Link>
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-[56px] top-1/2 -translate-y-1/2 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#141522] text-white text-[11px] font-medium shadow-lg z-50">
                  {item.label}
                </span>
              </div>
            );
          })}
        </nav>

        {/* Pinned bottom Settings */}
        <div className="relative group shrink-0">
          {(() => {
            const Icon = settingsItem.icon;
            const active = isRailActive(settingsItem);
            return (
              <>
                <Link
                  to={settingsItem.path}
                  title={settingsItem.label}
                  aria-label={settingsItem.label}
                  aria-current={active ? 'page' : undefined}
                  className={`w-10 h-10 xl:w-11 xl:h-11 rounded-2xl flex items-center justify-center transition-all duration-150 ${
                    active
                      ? 'bg-white text-[#2563EB] shadow-md'
                      : 'text-white/80 hover:text-white hover:bg-white/15 active:scale-95'
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.25 : 1.9} />
                </Link>
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-[56px] top-1/2 -translate-y-1/2 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#141522] text-white text-[11px] font-medium shadow-lg z-50">
                  {settingsItem.label}
                </span>
              </>
            );
          })()}
        </div>
      </aside>

      {/* CLEAN 64PX TOP UTILITY BAR */}
      <header className="hidden lg:flex items-center justify-between gap-4 fixed top-0 left-[96px] right-0 z-30 h-16 px-6 xl:px-8 bg-[#F4F7FB]/85 dark:bg-[#0E121B]/85 backdrop-blur-xl border-b border-transparent transition-colors print:hidden">
        {/* Left: Crisp Page Title & Subtle Context */}
        <div className="flex items-baseline gap-2.5 min-w-0 shrink-0 whitespace-nowrap">
          <span className="text-[16px] font-bold tracking-tight text-[#141522] dark:text-white">
            {pageContext.title}
          </span>
          <span className="text-[12px] font-medium text-ink-muted hidden xl:inline">
            {pageContext.sub}
          </span>
        </div>

        {/* Center: Rounded-full Search & AI Quick-Capture Trigger Pill */}
        <button
          type="button"
          onClick={openCommandPalette}
          className="flex-1 min-w-[200px] max-w-md h-10 px-4 rounded-full bg-white dark:bg-[#161C29] border border-slate-200/70 dark:border-slate-800/75 shadow-[0_4px_20px_rgba(20,21,34,0.03)] flex items-center justify-between gap-3 text-[13px] text-ink-muted hover:border-[#2563EB]/45 transition-colors"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search size={14.5} className="text-[#2563EB] shrink-0" />
            <span className="truncate">Search, log expense, or add task...</span>
          </span>
          <kbd className="hidden xl:inline-flex px-2 py-0.5 rounded-full bg-[#EEF3FB] dark:bg-[#1D2638] text-[10px] font-semibold text-ink-secondary shrink-0">
            Ctrl K
          </kbd>
        </button>

        {/* Right: Sync Pill + Light|Dark + Bell + Dark #141522 + Quick Add */}
        <div className="flex items-center gap-2 shrink-0">
          <OfflineSyncPill variant="inline" />

          <div
            role="group"
            aria-label="Theme mode"
            className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#161C29] border border-slate-200/70 dark:border-slate-800/75 shadow-xs"
          >
            <button
              type="button"
              onClick={() => theme === 'dark' && toggleTheme()}
              aria-label="Light mode"
              className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors ${
                theme === 'light'
                  ? 'bg-[#EEF3FB] text-[#141522]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sun size={13} />
            </button>
            <button
              type="button"
              onClick={() => theme === 'light' && toggleTheme()}
              aria-label="Dark mode"
              className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors ${
                theme === 'dark'
                  ? 'bg-[#1D2638] text-white'
                  : 'text-slate-400 hover:text-[#141522]'
              }`}
            >
              <Moon size={13} />
            </button>
          </div>

          <Link
            to="/settings?tab=reminders"
            aria-label="Reminders and notifications"
            title="Reminders"
            className="w-9 h-9 rounded-full bg-white dark:bg-[#161C29] border border-slate-200/70 dark:border-slate-800/75 flex items-center justify-center text-ink-secondary hover:text-[#2563EB] transition-colors"
          >
            <Bell size={15.5} />
          </Link>

          {onQuickAdd && (
            <button
              type="button"
              onClick={onQuickAdd}
              className="h-9 px-4 rounded-full bg-[#141522] dark:bg-[#2563EB] hover:opacity-90 text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-[0_6px_16px_rgba(20,21,34,0.16)] transition-all active:scale-95 whitespace-nowrap"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>Quick Add</span>
            </button>
          )}
        </div>
      </header>

      <div className="hidden lg:block h-16 w-full print:hidden" />
    </>
  );
};

export default DesktopShell;
