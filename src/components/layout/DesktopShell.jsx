import React, { useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, TrendingUp, Briefcase, CalendarCheck,
  ClipboardList, Target, Activity, StickyNote, Settings,
  Search, Sun, Moon, Bell, Download, Plus, Loader2,
  LayoutGrid, BookOpen, Repeat, Coins, CheckSquare
} from 'lucide-react';
import API from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';

const RAIL_ITEMS = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { path: '/transactions', label: 'Finance', icon: TrendingUp },
  { path: '/assets', label: 'Assets & IPOs', icon: Briefcase },
  { path: '/habits', label: 'Habits', icon: CalendarCheck },
  { path: '/routine', label: 'Routines', icon: ClipboardList, matchTab: 'routine' },
  { path: '/routine?tab=goals', label: 'Goals', icon: Target, matchTab: 'goals' },
  { path: '/health', label: 'Health', icon: Activity },
  { path: '/notes', label: 'Notes & Leads', icon: StickyNote },
  { path: '/settings', label: 'Settings', icon: Settings },
];

// Contextual page-wise sub-navigation tabs rendered in the top utility bar
const PAGE_TABS_MAP = [
  {
    prefix: '/transactions',
    defaultTab: 'overview',
    tabs: [
      { id: 'overview', label: 'Overview & Ledger', shortLabel: 'Overview', path: '/transactions', icon: LayoutGrid },
      { id: 'khata', label: 'Business Khata', shortLabel: 'Khata', path: '/transactions?tab=khata', icon: BookOpen },
      { id: 'budgets', label: 'Budgets', shortLabel: 'Budgets', path: '/transactions?tab=budgets', icon: Target },
      { id: 'ipo', label: 'Recurring Bills', shortLabel: 'Bills', path: '/transactions?tab=ipo', icon: TrendingUp },
    ],
  },
  {
    prefix: '/assets',
    defaultTab: 'holdings',
    tabs: [
      { id: 'holdings', label: 'Holdings', shortLabel: 'Holdings', path: '/assets', icon: LayoutGrid },
      { id: 'sips', label: 'SIP Schedules', shortLabel: 'SIPs', path: '/assets?tab=sips', icon: Repeat },
      { id: 'metals', label: 'Gold & Silver', shortLabel: 'Metals', path: '/assets?tab=metals', icon: Coins },
      { id: 'ipos', label: 'Mainboard IPOs', shortLabel: 'IPOs', path: '/assets?tab=ipos', icon: TrendingUp },
    ],
  },
  {
    prefix: '/routine',
    defaultTab: 'routine',
    tabs: [
      { id: 'routine', label: 'Daily Routine', shortLabel: 'Routine', path: '/routine', icon: ClipboardList },
      { id: 'tasks', label: 'Tasks', shortLabel: 'Tasks', path: '/routine?tab=tasks', icon: CheckSquare },
      { id: 'goals', label: 'Goals', shortLabel: 'Goals', path: '/routine?tab=goals', icon: Target },
    ],
  },
];

const getPageContext = (pathname) => {
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  if (pathname === '/') return { title: 'Overview', sub: todayLabel };
  if (pathname.startsWith('/habits')) return { title: 'Habits', sub: 'Streaks & daily check-ins' };
  if (pathname.startsWith('/health')) return { title: 'Health', sub: 'Daily wellness & logs' };
  if (pathname.startsWith('/notes')) return { title: 'Notes & Leads', sub: 'Ideas & follow-ups' };
  if (pathname.startsWith('/review')) return { title: 'Weekly Review', sub: 'Insights & reports' };
  if (pathname.startsWith('/settings')) return { title: 'Settings', sub: 'Preferences & backup' };
  return { title: 'LifeOS', sub: todayLabel };
};

const DesktopShell = ({ onQuickAdd }) => {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme() || { theme: 'light', toggleTheme: () => {} };
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const currentTab = useMemo(
    () => new URLSearchParams(location.search).get('tab'),
    [location.search]
  );

  const activePageTabs = useMemo(
    () => PAGE_TABS_MAP.find((entry) => location.pathname.startsWith(entry.prefix)) || null,
    [location.pathname]
  );

  const pageContext = useMemo(
    () => getPageContext(location.pathname),
    [location.pathname]
  );

  const resolvedTabId = activePageTabs
    ? (activePageTabs.tabs.some((t) => t.id === currentTab) ? currentTab : activePageTabs.defaultTab)
    : null;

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

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await API.get('/users/backup');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lifeos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Backup exported.');
    } catch {
      toast.error('Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const openCommandPalette = () => {
    window.dispatchEvent(new CustomEvent('lifeos-open-command-palette'));
  };

  const bottomItem = RAIL_ITEMS[RAIL_ITEMS.length - 1];
  const mainRailItems = RAIL_ITEMS.slice(0, -1);

  return (
    <>
      {/* LEFT CURVED INDIGO ICON RAIL (72px wide) */}
      <aside
        aria-label="Primary sidebar"
        className="hidden lg:flex flex-col items-center justify-between fixed top-3 bottom-3 left-3 w-[72px] z-40 rounded-[28px] bg-[#6C6CE5] py-5 shadow-[0_14px_38px_rgba(108,108,229,0.28)] select-none print:hidden"
      >
        {/* Brand mark */}
        <Link
          to="/"
          className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors shrink-0"
          title="LifeOS"
          aria-label="LifeOS Home"
        >
          <img
            src="/logo.webp"
            alt="LifeOS"
            className="w-6 h-6 object-contain brightness-0 invert"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        </Link>

        {/* Main navigation icons */}
        <nav aria-label="Main modules" className="flex flex-col items-center gap-2 my-auto">
          {mainRailItems.map((item) => {
            const Icon = item.icon;
            const active = isRailActive(item);
            return (
              <div key={item.path} className="relative group">
                <Link
                  to={item.path}
                  aria-label={item.label}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-150 ${
                    active
                      ? 'bg-white text-[#6C6CE5] shadow-md scale-[1.03]'
                      : 'text-white/80 hover:text-white hover:bg-white/15'
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.3 : 1.9} />
                </Link>
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-[56px] top-1/2 -translate-y-1/2 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#141522] text-white text-[11px] font-medium shadow-lg z-50">
                  {item.label}
                </span>
              </div>
            );
          })}
        </nav>

        {/* Bottom Settings icon */}
        <div className="relative group shrink-0">
          {(() => {
            const Icon = bottomItem.icon;
            const active = isRailActive(bottomItem);
            return (
              <>
                <Link
                  to={bottomItem.path}
                  aria-label={bottomItem.label}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-150 ${
                    active
                      ? 'bg-white text-[#6C6CE5] shadow-md'
                      : 'text-white/80 hover:text-white hover:bg-white/15'
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.3 : 1.9} />
                </Link>
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-[56px] top-1/2 -translate-y-1/2 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#141522] text-white text-[11px] font-medium shadow-lg z-50">
                  {bottomItem.label}
                </span>
              </>
            );
          })()}
        </div>
      </aside>

      {/* TOP UTILITY BAR (Contextual page tabs + Search + Actions, no duplicate Settings) */}
      <header className="hidden lg:flex items-center justify-between gap-4 fixed top-0 left-[96px] right-0 z-30 h-[72px] px-6 xl:px-8 bg-[#F5F6FA]/85 dark:bg-[#0F111A]/85 backdrop-blur-xl border-b border-slate-200/45 dark:border-slate-800/55 print:hidden">
        {/* Left: Dynamic Page-Wise Tabs OR Crisp Context Heading */}
        <div className="min-w-0 shrink flex items-center">
          {activePageTabs ? (
            <nav
              aria-label="Page sections"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-white dark:bg-[#171A26] border border-slate-200/65 dark:border-slate-800/75 shadow-[0_4px_18px_rgba(20,21,34,0.03)] overflow-x-auto no-scrollbar max-w-full"
            >
              {activePageTabs.tabs.map((tab) => {
                const Icon = tab.icon;
                const active = resolvedTabId === tab.id;
                return (
                  <Link
                    key={tab.id}
                    to={tab.path}
                    className={`inline-flex items-center gap-1.5 px-3 xl:px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold transition-all whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#141522] dark:bg-[#6C6CE5] text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-[#141522] dark:hover:text-white hover:bg-[#F1F2FA] dark:hover:bg-[#202436]'
                    }`}
                  >
                    <Icon size={13.5} strokeWidth={active ? 2.2 : 1.9} />
                    <span className="hidden xl:inline">{tab.label}</span>
                    <span className="xl:hidden">{tab.shortLabel}</span>
                  </Link>
                );
              })}
            </nav>
          ) : (
            <div className="flex items-baseline gap-2.5 whitespace-nowrap">
              <span className="text-[15px] font-bold tracking-tight text-[#141522] dark:text-white">
                {pageContext.title}
              </span>
              <span className="text-[12px] font-medium text-slate-400 dark:text-slate-500 hidden xl:inline">
                {pageContext.sub}
              </span>
            </div>
          )}
        </div>

        {/* Center: Rounded-full Search / Command Pill */}
        <button
          type="button"
          onClick={openCommandPalette}
          className="flex-1 min-w-[180px] max-w-[340px] 2xl:max-w-md h-10 px-4 rounded-full bg-white dark:bg-[#171A26] border border-slate-200/65 dark:border-slate-800/75 shadow-[0_4px_20px_rgba(20,21,34,0.03)] flex items-center justify-between gap-2.5 text-[13px] text-slate-400 hover:border-[#6C6CE5]/45 transition-colors"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search size={14.5} className="text-[#6C6CE5] shrink-0" />
            <span className="truncate">Search or type command...</span>
          </span>
          <kbd className="hidden 2xl:inline text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F1F2FA] dark:bg-[#202436] text-slate-500 dark:text-slate-400 shrink-0">
            Ctrl K
          </kbd>
        </button>

        {/* Right: Light/Dark Pill + Reminders Bell + Export + Quick Add */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Segmented Light | Dark Pill */}
          <div
            role="group"
            aria-label="Theme mode"
            className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#171A26] border border-slate-200/65 dark:border-slate-800/75 shadow-[0_2px_10px_rgba(20,21,34,0.03)]"
          >
            <button
              type="button"
              onClick={() => theme === 'dark' && toggleTheme()}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-all ${
                theme === 'light'
                  ? 'bg-[#F1F2FA] text-[#141522]'
                  : 'text-slate-400 hover:text-white'
              }`}
              aria-label="Light mode"
            >
              <Sun size={12.5} />
              <span className="hidden 2xl:inline">Light</span>
            </button>
            <button
              type="button"
              onClick={() => theme === 'light' && toggleTheme()}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-all ${
                theme === 'dark'
                  ? 'bg-[#202436] text-white'
                  : 'text-slate-400 hover:text-[#141522]'
              }`}
              aria-label="Dark mode"
            >
              <Moon size={12.5} />
              <span className="hidden 2xl:inline">Dark</span>
            </button>
          </div>

          <Link
            to="/settings?tab=reminders"
            aria-label="Notifications and reminders"
            title="Reminders"
            className="w-9 h-9 rounded-full bg-white dark:bg-[#171A26] border border-slate-200/65 dark:border-slate-800/75 shadow-[0_2px_10px_rgba(20,21,34,0.03)] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#6C6CE5] transition-colors"
          >
            <Bell size={15.5} />
          </Link>

          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="h-9 px-3 xl:px-3.5 rounded-full bg-[#F1F2FA] dark:bg-[#202436] text-[#6C6CE5] dark:text-[#9898F5] hover:bg-[#E5E7F8] dark:hover:bg-[#2A2F46] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
            title="Export JSON Backup"
          >
            {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13.5} />}
            <span className="hidden xl:inline">Export</span>
          </button>

          {onQuickAdd && (
            <button
              type="button"
              onClick={onQuickAdd}
              className="h-9 px-4 rounded-full bg-[#141522] dark:bg-[#6C6CE5] hover:opacity-90 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 shadow-[0_6px_16px_rgba(20,21,34,0.16)] transition-all active:scale-95 whitespace-nowrap"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>Quick Add</span>
            </button>
          )}
        </div>
      </header>

      {/* Top spacer for desktop top utility bar */}
      <div className="hidden lg:block h-[72px] w-full print:hidden" />
    </>
  );
};

export default DesktopShell;
