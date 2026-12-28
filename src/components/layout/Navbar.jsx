import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, CalendarCheck, StickyNote,
  TrendingUp, Moon, Sun, Zap, Activity, Briefcase,
  ClipboardList, Grid, BarChart3, Bell, Settings as SettingsIcon, Search
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { Haptics } from '../../utils/haptics';
import ModalBottomSheet from '../ui/ModalBottomSheet';

const NavItem = ({ path, label, icon, isActive, isMobile, onClick }) => {
  if (isMobile) {
    const content = (
      <>
        <div
          className={`relative px-4 py-1.5 rounded-full transition-all duration-200 flex items-center justify-center ${
            isActive
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 scale-105'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          {React.createElement(icon, { size: 20, strokeWidth: isActive ? 2.4 : 2 })}
        </div>
        <span
          className={`text-[10px] font-bold tracking-tight mt-1 transition-colors ${
            isActive
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          {label}
        </span>
      </>
    );

    if (onClick) {
      return (
        <button
          type="button"
          onClick={() => {
            Haptics.light();
            onClick();
          }}
          className="relative flex flex-col items-center justify-center py-1 flex-1 select-none transition-transform duration-100 active:scale-90"
        >
          {content}
        </button>
      );
    }

    return (
      <Link
        to={path}
        onClick={() => Haptics.light()}
        className="relative flex flex-col items-center justify-center py-1 flex-1 select-none transition-transform duration-100 active:scale-90"
      >
        {content}
      </Link>
    );
  }

  return (
    <Link
      to={path}
      className={`relative flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200 group ${
        isActive
          ? 'text-blue-600 bg-blue-50/80 dark:bg-blue-900/20 dark:text-blue-400'
          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800'
      }`}
    >
      {React.createElement(icon, { size: 17, className: `transition-colors ${isActive ? 'fill-blue-600/20 dark:fill-blue-400/20' : ''}` })}
      <span className="relative">
        {label}
        <span className={`absolute -bottom-1 left-0 h-[2px] bg-blue-600 dark:bg-blue-400 rounded-full transition-all duration-300 ease-out ${isActive ? 'w-full' : 'w-0'}`} />
      </span>
    </Link>
  );
};

const Navbar = () => {
  const location = useLocation();
  const themeContext = useTheme();
  const { theme, toggleTheme } = themeContext || { theme: 'light', toggleTheme: () => {} };
  const { user } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);

  const initials = user?.name && user.name !== 'User' ? user.name.charAt(0).toUpperCase() : 'U';
  const xpPercent = user?.requiredXP ? Math.min((user.currentXP / user.requiredXP) * 100, 100) : 0;

  const navItems = [
    { path: '/', label: 'Home', icon: LayoutDashboard },
    { path: '/health', label: 'Health', icon: Activity },
    { path: '/assets', label: 'Assets', icon: Briefcase },
    { path: '/routine', label: 'Focus', icon: ClipboardList },
    { path: '/habits', label: 'Habits', icon: CalendarCheck },
    { path: '/transactions', label: 'Finance', icon: TrendingUp },
    { path: '/notes', label: 'Notes', icon: StickyNote },
  ];

  // Authentic Flutter Material 3 5-tab mobile bottom bar (zero horizontal scroll!)
  const mobilePrimaryTabs = [
    { path: '/', label: 'Home', icon: LayoutDashboard },
    { path: '/routine', label: 'Focus', icon: ClipboardList },
    { path: '/habits', label: 'Habits', icon: CalendarCheck },
    { path: '/transactions', label: 'Finance', icon: TrendingUp },
  ];

  const moreSheetItems = [
    { path: '/notes', label: 'Notes & Leads', desc: 'Ideas & lead chat notes', icon: StickyNote, color: 'bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300' },
    { path: '/health', label: 'Health', desc: 'Calories, steps & weight', icon: Activity, color: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300' },
    { path: '/assets', label: 'Asset Watcher', desc: 'Gold, metals & asset history', icon: Briefcase, color: 'bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-300' },
    { path: '/review', label: 'Weekly Review', desc: 'Scorecard, PDF & CSV reports', icon: BarChart3, color: 'bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-300' },
    { path: '/settings?tab=reminders', label: 'Reminders', desc: 'Daily native alarms & alerts', icon: Bell, color: 'bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-300' },
    { path: '/settings', label: 'Settings', desc: 'Profile, backup & theme', icon: SettingsIcon, color: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
  ];

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path.split('?')[0]);
  };

  const isMoreActive = ['/notes', '/health', '/assets', '/review', '/settings'].some((p) =>
    location.pathname.startsWith(p)
  );

  return (
    <>
      {/* DESKTOP HEADER */}
      <header className="fixed top-0 left-0 right-0 z-40 w-full pt-4 px-6 hidden lg:block pointer-events-none print:hidden">
        <div className="max-w-7xl mx-auto pointer-events-auto">
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-white/20 dark:border-slate-800/50 shadow-lg shadow-slate-200/20 dark:shadow-black/20 rounded-2xl px-4 py-3 flex justify-between items-center transition-all duration-300">
            <Link to="/" className="flex items-center gap-3 group shrink-0">
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 shadow-md group-hover:shadow-blue-500/30 transition-all duration-300 flex items-center justify-center overflow-hidden">
                <img src="/logo.webp" alt="LifeOS" className="w-full h-full object-cover scale-105 group-hover:scale-110 transition-transform duration-300" />
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                  Life<span className="text-blue-600 dark:text-blue-400">OS</span>
                </span>
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Design your life
                </span>
              </div>
            </Link>

            <nav className="flex items-center gap-0.5 bg-slate-100/50 dark:bg-slate-950/50 p-1 rounded-full border border-slate-200/50 dark:border-slate-800/50 overflow-x-auto no-scrollbar">
              {navItems.map((item) => (
                <NavItem key={item.path} {...item} isActive={isActive(item.path)} isMobile={false} />
              ))}
            </nav>

            <div className="flex items-center gap-4 shrink-0">
              <div className="group relative flex flex-col items-end min-w-[110px] cursor-help hidden xl:flex">
                <div className="absolute -bottom-10 right-0 w-max opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 pointer-events-none z-50">
                  <div className="bg-slate-800 text-white text-[10px] font-bold px-2 py-1 rounded shadow-xl border border-slate-700">
                    {(user?.requiredXP || 100) - (user?.currentXP || 0)} XP to Level {(user?.level || 1) + 1}
                  </div>
                </div>
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="bg-amber-100 dark:bg-amber-900/30 p-0.5 rounded-full">
                    <Zap size={10} className="text-amber-500 fill-amber-500 animate-pulse" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Lvl {user?.level || 1}</span>
                  <span className="text-[10px] text-slate-400 font-medium tabular-nums">
                    {user?.currentXP || 0}/{user?.requiredXP || 100}
                  </span>
                </div>
                <div className="w-28 h-2 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 rounded-full transition-all duration-1000" style={{ width: `${xpPercent}%` }} />
                </div>
              </div>

              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('lifeos-open-command-palette'))}
                className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-400 transition-all active:scale-95"
                title="Search (Ctrl+K)"
                aria-label="Open Global Search (Ctrl+K)"
              >
                <Search size={19} />
              </button>

              <button
                onClick={toggleTheme}
                className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-400 transition-all active:scale-95"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun size={19} className="text-amber-400" /> : <Moon size={19} className="text-indigo-600" />}
              </button>

              <Link to="/settings" className="relative group">
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 p-[2px] shadow-md">
                  <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden">
                    <span className="font-bold text-sm text-transparent bg-clip-text bg-gradient-to-br from-blue-600 to-indigo-600 select-none">
                      {initials}
                    </span>
                  </div>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* MOBILE TOP APP BAR (Flutter AppBar with Safe-Area support) */}
      <header
        className="fixed top-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 lg:hidden px-4 flex items-center justify-between transition-colors duration-300 shadow-sm print:hidden"
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 0.5rem)',
          height: 'calc(3.5rem + env(safe-area-inset-top, 0px))',
        }}
      >
        <Link to="/" onClick={() => Haptics.light()} className="flex items-center gap-2 select-none active:scale-95 transition-transform">
          <img src="/logo.webp" alt="LifeOS" className="w-8 h-8 rounded-lg" />
          <span className="font-bold text-lg text-slate-900 dark:text-white tracking-tight">LifeOS</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/settings?tab=reminders"
            onClick={() => Haptics.light()}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 active:scale-90 transition-transform"
            aria-label="Reminders"
          >
            <Bell size={18} />
          </Link>
          <button
            onClick={() => {
              Haptics.light();
              toggleTheme();
            }}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 active:scale-90 transition-transform"
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-indigo-600" />}
          </button>
          <Link
            to="/settings"
            onClick={() => Haptics.light()}
            className="w-9 h-9 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold text-sm border border-blue-200 dark:border-blue-800 active:scale-90 transition-transform"
          >
            {initials}
          </Link>
        </div>
      </header>

      {/* FLUTTER MATERIAL 3 MOBILE BOTTOM NAVIGATION BAR (5 Crisp Tabs) */}
      <nav
        className="fixed left-3 right-3 z-40 lg:hidden select-none pointer-events-none print:hidden"
        style={{ bottom: 'max(env(safe-area-inset-bottom, 0px), 0.75rem)' }}
      >
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-2xl shadow-slate-950/20 rounded-[2rem] px-2 py-1.5 flex items-center justify-between pointer-events-auto">
          {mobilePrimaryTabs.map((item) => (
            <NavItem key={item.path} {...item} isActive={isActive(item.path)} isMobile={true} />
          ))}
          <NavItem
            label="More"
            icon={Grid}
            isActive={moreOpen || isMoreActive}
            isMobile={true}
            onClick={() => setMoreOpen(true)}
          />
        </div>
      </nav>

      {/* FLUTTER MODAL BOTTOM SHEET FOR "MORE" APPS */}
      <ModalBottomSheet
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="LifeOS Apps"
        subtitle="Quick access to all tools"
      >
        <div className="grid grid-cols-2 gap-3 pb-2">
          {moreSheetItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => {
                  Haptics.light();
                  setMoreOpen(false);
                }}
                className={`p-4 rounded-2xl border flex flex-col gap-2.5 transition-all active:scale-95 ${
                  active
                    ? 'bg-indigo-50/70 dark:bg-indigo-900/20 border-indigo-300 dark:border-indigo-700'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.color}`}>
                  <Icon size={20} />
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white leading-tight">{item.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{item.desc}</div>
                </div>
              </Link>
            );
          })}
        </div>
      </ModalBottomSheet>

      {/* Safe-Area Spacers */}
      <div className="lg:hidden w-full block print:hidden" style={{ height: 'calc(3.5rem + env(safe-area-inset-top, 0px))' }} />
      <div className="hidden lg:block h-24 w-full print:hidden" />
    </>
  );
};

export default Navbar;
