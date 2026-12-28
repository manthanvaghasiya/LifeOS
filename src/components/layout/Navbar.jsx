import React, { useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, CalendarCheck, StickyNote,
  TrendingUp, Moon, Sun, Activity, Briefcase, Zap,
  ClipboardList, Grid, BarChart3, Bell, Settings as SettingsIcon,
  Search, BookOpen, Sparkles, LayoutPanelLeft
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { Haptics } from '../../utils/haptics';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import DesktopShell from './DesktopShell';

const CLASSIC_NAV_ITEMS = [
  { path: '/', label: 'Home', icon: LayoutDashboard },
  { path: '/health', label: 'Health', icon: Activity },
  { path: '/assets', label: 'Assets', icon: Briefcase },
  { path: '/routine', label: 'Focus', icon: ClipboardList },
  { path: '/habits', label: 'Habits', icon: CalendarCheck },
  { path: '/transactions', label: 'Finance', icon: TrendingUp },
  { path: '/notes', label: 'Notes', icon: StickyNote },
];

const MOBILE_PRIMARY_TABS = [
  { path: '/', label: 'Home', icon: LayoutDashboard },
  { path: '/routine', label: 'Focus', icon: ClipboardList },
  { path: '/habits', label: 'Habits', icon: CalendarCheck },
  { path: '/transactions', label: 'Finance', icon: TrendingUp },
];

const MORE_SHEET_ITEMS = [
  { path: '/transactions?tab=khata', label: 'Business Khata', desc: 'Party credit & debit ledger', icon: BookOpen },
  { path: '/notes', label: 'Notes & Leads', desc: 'Ideas & lead chat notes', icon: StickyNote },
  { path: '/health', label: 'Health', desc: 'Calories, steps & weight', icon: Activity },
  { path: '/assets', label: 'Investments', desc: 'Groww, ICICI, SIPs & IPOs', icon: Briefcase },
  { path: '/review', label: 'Reports', desc: 'Weekly scorecard & exports', icon: BarChart3 },
  { path: '/settings?tab=reminders', label: 'Reminders', desc: 'Daily native alarms', icon: Bell },
  { path: '/settings', label: 'Settings', desc: 'Profile, backup & theme', icon: SettingsIcon },
];

const resolvePageTitle = (pathname, search) => {
  const tab = new URLSearchParams(search).get('tab');
  if (pathname === '/') return 'Overview';
  if (pathname.startsWith('/routine')) {
    if (tab === 'tasks') return 'Tasks';
    if (tab === 'goals') return 'Goals';
    return 'My Day & Focus';
  }
  if (pathname.startsWith('/transactions')) {
    if (tab === 'khata') return 'Business Khata';
    if (tab === 'budgets') return 'Budgets';
    if (tab === 'ipo') return 'Recurring Bills';
    return 'Finance';
  }
  if (pathname.startsWith('/assets')) return 'Investments';
  if (pathname.startsWith('/habits')) return 'Habits';
  if (pathname.startsWith('/health')) return 'Health';
  if (pathname.startsWith('/notes')) return 'Notes & Leads';
  if (pathname.startsWith('/review')) return 'Reports & Analytics';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'LifeOS';
};

// Reusable named Studio / Classic switch pill
const UiStyleSwitch = ({ uiStyle, onSelect, compact = false }) => (
  <div
    role="group"
    aria-label="Switch UI style"
    className="inline-flex items-center p-0.5 rounded-[9px] border border-line bg-canvas shrink-0"
  >
    <button
      type="button"
      onClick={() => { Haptics.selection(); onSelect('minimal'); }}
      className={`inline-flex items-center gap-1 rounded-[7px] font-medium transition-colors ${
        compact ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1 text-[11.5px]'
      } ${
        uiStyle === 'minimal'
          ? 'bg-surface text-ink shadow-xs border border-line'
          : 'text-muted hover:text-ink border border-transparent'
      }`}
      title="Studio UI — Minimal SaaS Sidebar"
    >
      <LayoutPanelLeft className="w-3 h-3" />
      <span>Studio</span>
    </button>
    <button
      type="button"
      onClick={() => { Haptics.selection(); onSelect('classic'); }}
      className={`inline-flex items-center gap-1 rounded-[7px] font-medium transition-colors ${
        compact ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1 text-[11.5px]'
      } ${
        uiStyle === 'classic'
          ? 'bg-blue-600 text-white shadow-xs border border-blue-600'
          : 'text-muted hover:text-ink border border-transparent'
      }`}
      title="Classic UI — Floating Pill Navbar & Ambient Glow"
    >
      <Sparkles className="w-3 h-3" />
      <span>Classic</span>
    </button>
  </div>
);

const Navbar = ({ onQuickAdd }) => {
  const location = useLocation();
  const themeContext = useTheme();
  const { theme, toggleTheme, uiStyle, setUiStyle } = themeContext || {
    theme: 'light',
    toggleTheme: () => {},
    uiStyle: 'minimal',
    setUiStyle: () => {},
  };
  const { user } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);

  const initials = user?.name && user.name !== 'User' ? user.name.trim().charAt(0).toUpperCase() : 'U';
  const xpPercent = user?.requiredXP ? Math.min(((user.currentXP || 0) / user.requiredXP) * 100, 100) : 0;

  const currentTab = useMemo(() => new URLSearchParams(location.search).get('tab'), [location.search]);
  const pageTitle = useMemo(() => resolvePageTitle(location.pathname, location.search), [location.pathname, location.search]);

  const isClassicActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const isMoreActive = ['/notes', '/health', '/assets', '/review', '/settings'].some((p) =>
    location.pathname.startsWith(p)
  ) || (location.pathname.startsWith('/transactions') && currentTab === 'khata');

  const openCommandPalette = () => window.dispatchEvent(new Event('lifeos-open-command-palette'));
  const isClassic = uiStyle === 'classic';

  return (
    <>
      {/* =================================================================
          1A. DESKTOP: CLASSIC FLOATING PILL NAVBAR
      ================================================================= */}
      {isClassic && (
        <header className="fixed top-0 left-0 right-0 z-40 w-full pt-4 px-6 hidden lg:block pointer-events-none print:hidden">
          <div className="max-w-7xl mx-auto pointer-events-auto">
            <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border border-white/30 dark:border-slate-800/70 shadow-lg shadow-slate-200/30 dark:shadow-black/30 rounded-2xl px-4 py-2.5 flex justify-between items-center gap-3">
              <Link to="/" className="flex items-center gap-2.5 shrink-0">
                <img src="/logo.webp" alt="LifeOS" className="w-9 h-9 rounded-xl shadow-md object-cover" />
                <div className="flex flex-col">
                  <span className="text-[17px] font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                    Life<span className="text-blue-600 dark:text-blue-400">OS</span>
                  </span>
                  <span className="text-[9.5px] font-medium text-slate-500 uppercase tracking-wider mt-0.5">
                    Design your life
                  </span>
                </div>
              </Link>

              <nav className="flex items-center gap-0.5 bg-slate-100/70 dark:bg-slate-950/60 p-1 rounded-full border border-slate-200/60 dark:border-slate-800/60 overflow-x-auto no-scrollbar">
                {CLASSIC_NAV_ITEMS.map(({ path, label, icon }) => {
                  const active = isClassicActive(path);
                  return (
                    <Link
                      key={path}
                      to={path}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap transition-all ${
                        active
                          ? 'text-blue-600 bg-white dark:bg-blue-900/30 dark:text-blue-400 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800'
                      }`}
                    >
                      {React.createElement(icon, { size: 15 })}
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="hidden 2xl:flex flex-col items-end min-w-[96px]">
                  <div className="flex items-center gap-1 mb-1">
                    <Zap size={10} className="text-amber-500 fill-amber-500" />
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Lvl {user?.level || 1}</span>
                  </div>
                  <div className="w-24 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 rounded-full" style={{ width: `${xpPercent}%` }} />
                  </div>
                </div>

                <UiStyleSwitch uiStyle={uiStyle} onSelect={setUiStyle} compact />

                <button
                  type="button"
                  onClick={openCommandPalette}
                  className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-400 transition-colors"
                  title="Search (Ctrl+K)"
                  aria-label="Open Global Search (Ctrl+K)"
                >
                  <Search size={18} />
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-400 transition-colors"
                  aria-label="Toggle theme"
                >
                  {theme === 'dark' ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-indigo-600" />}
                </button>

                <Link to="/settings" className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 p-[2px] shadow-md">
                  <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center">
                    <span className="font-bold text-xs text-blue-600 dark:text-blue-400">{initials}</span>
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* =================================================================
          1B. DESKTOP: SOFT INDIGO BENTO SHELL (Default Studio/Bento View)
      ================================================================= */}
      {!isClassic && <DesktopShell onQuickAdd={onQuickAdd} />}

      {/* =================================================================
          2. MOBILE TOP APP BAR (< lg)
      ================================================================= */}
      <header
        className="fixed top-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-xl border-b border-line lg:hidden px-3.5 flex items-center justify-between gap-2 print:hidden"
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 0.5rem)',
          height: 'calc(3.5rem + env(safe-area-inset-top, 0px))',
        }}
      >
        <Link to="/" onClick={() => Haptics.light()} className="flex items-center gap-2 min-w-0">
          <img src="/logo.webp" alt="LifeOS" className="w-7 h-7 rounded-lg shrink-0" />
          <span className="font-semibold text-[14px] text-ink tracking-[-0.02em] truncate">
            {isClassic ? 'LifeOS' : pageTitle}
          </span>
        </Link>

        <div className="flex items-center gap-1 shrink-0">
          <UiStyleSwitch uiStyle={uiStyle} onSelect={setUiStyle} compact />
          <button
            type="button"
            onClick={() => { Haptics.light(); toggleTheme(); }}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-subtle"
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <Sun className="w-[17px] h-[17px]" /> : <Moon className="w-[17px] h-[17px]" />}
          </button>
          <Link
            to="/settings"
            onClick={() => Haptics.light()}
            className="w-8 h-8 bg-accent-soft text-accent rounded-full flex items-center justify-center text-[11.5px] font-semibold"
            aria-label="Profile & settings"
          >
            {initials}
          </Link>
        </div>
      </header>

      {/* =================================================================
          3. MOBILE BOTTOM NAVIGATION (< lg)
      ================================================================= */}
      {isClassic ? (
        <nav
          aria-label="Mobile navigation"
          className="fixed left-3 right-3 z-40 lg:hidden select-none pointer-events-none print:hidden"
          style={{ bottom: 'max(env(safe-area-inset-bottom, 0px), 0.75rem)' }}
        >
          <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-2xl shadow-slate-950/20 rounded-[2rem] px-2 py-1.5 flex items-center justify-between pointer-events-auto">
            {MOBILE_PRIMARY_TABS.map((item) => {
              const Icon = item.icon;
              const active = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => Haptics.light()}
                  className="flex flex-col items-center justify-center py-1 flex-1 active:scale-90 transition-transform"
                >
                  <div className={`px-4 py-1.5 rounded-full transition-all ${active ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30' : 'text-slate-500'}`}>
                    <Icon size={19} strokeWidth={active ? 2.4 : 2} />
                  </div>
                  <span className={`text-[10px] font-bold mt-1 ${active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => { Haptics.light(); setMoreOpen(true); }}
              className="flex flex-col items-center justify-center py-1 flex-1 active:scale-90 transition-transform"
            >
              <div className={`px-4 py-1.5 rounded-full transition-all ${moreOpen || isMoreActive ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30' : 'text-slate-500'}`}>
                <Grid size={19} strokeWidth={moreOpen || isMoreActive ? 2.4 : 2} />
              </div>
              <span className={`text-[10px] font-bold mt-1 ${moreOpen || isMoreActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}>
                More
              </span>
            </button>
          </div>
        </nav>
      ) : (
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-surface/95 backdrop-blur-xl border-t border-line print:hidden"
          style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.35rem)' }}
        >
          <div className="flex items-center justify-around px-1 pt-1.5">
            {MOBILE_PRIMARY_TABS.map((item) => {
              const Icon = item.icon;
              const active = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => Haptics.light()}
                  className={`flex flex-col items-center justify-center flex-1 min-h-[44px] gap-0.5 rounded-xl transition-colors ${active ? 'text-accent' : 'text-muted'}`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.8} />
                  <span className="text-[10.5px] font-medium">{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => { Haptics.light(); setMoreOpen(true); }}
              className={`flex flex-col items-center justify-center flex-1 min-h-[44px] gap-0.5 rounded-xl transition-colors ${moreOpen || isMoreActive ? 'text-accent' : 'text-muted'}`}
            >
              <Grid className="w-5 h-5" strokeWidth={moreOpen || isMoreActive ? 2.2 : 1.8} />
              <span className="text-[10.5px] font-medium">More</span>
            </button>
          </div>
        </nav>
      )}

      {/* MOBILE "MORE" BOTTOM SHEET */}
      <ModalBottomSheet isOpen={moreOpen} onClose={() => setMoreOpen(false)} title="More" subtitle="Quick access to all LifeOS modules">
        <div className="grid grid-cols-2 gap-2.5 pb-2">
          {MORE_SHEET_ITEMS.map((item) => {
            const Icon = item.icon;
            const base = item.path.split('?')[0];
            const active = location.pathname.startsWith(base) && (!item.path.includes('?tab=') || location.search.includes(item.path.split('?')[1]));
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => { Haptics.light(); setMoreOpen(false); }}
                className={`p-3.5 rounded-[12px] border flex flex-col gap-2 transition-colors ${
                  active ? 'bg-accent-soft border-accent/30 text-accent' : 'bg-canvas border-line text-ink hover:bg-subtle'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${active ? 'bg-accent/15 text-accent' : 'bg-surface border border-line text-muted'}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[13px] font-semibold leading-tight text-ink">{item.label}</div>
                  <div className="text-[11px] text-muted mt-0.5 leading-snug">{item.desc}</div>
                </div>
              </Link>
            );
          })}
        </div>
      </ModalBottomSheet>

      {/* Spacers for fixed headers */}
      <div className="lg:hidden w-full block print:hidden" style={{ height: 'calc(3.5rem + env(safe-area-inset-top, 0px))' }} />
      {isClassic && <div className="hidden lg:block w-full h-24 print:hidden" />}
    </>
  );
};

export default Navbar;
