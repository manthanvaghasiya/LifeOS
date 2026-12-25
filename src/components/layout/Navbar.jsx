import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, CalendarCheck, Target,
  StickyNote, TrendingUp, Moon, Sun, Zap, Menu, Activity, Briefcase
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { Haptics } from '../../utils/haptics';

const NavItem = ({ path, label, icon: Icon, isActive, isMobile }) => {
  if (isMobile) {
    return (
      <Link
        to={path}
        onClick={() => Haptics.light()}
        className="relative flex flex-col items-center justify-center py-1 flex-1 select-none transition-transform duration-100 active:scale-90"
      >
        <div
          className={`relative px-2.5 sm:px-4 py-1.5 rounded-full transition-all duration-200 flex items-center justify-center ${
            isActive
              ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 scale-105"
              : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          <Icon size={19} strokeWidth={isActive ? 2.5 : 2} />
        </div>
        <span
          className={`text-[10px] font-bold tracking-tight mt-1 transition-colors ${
            isActive
              ? "text-blue-600 dark:text-blue-400"
              : "text-slate-400 dark:text-slate-500"
          }`}
        >
          {label}
        </span>
      </Link>
    );
  }

  return (
    <Link
      to={path}
      className={`relative flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 group ${isActive
        ? "text-blue-600 bg-blue-50/80 dark:bg-blue-900/20 dark:text-blue-400"
        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800"
        }`}
    >
      <Icon size={18} className={`transition-colors ${isActive ? "fill-blue-600/20 dark:fill-blue-400/20" : ""}`} />

      {/* WRAP LABEL: This ensures the line is exactly under the text */}
      <span className="relative">
        {label}
        {/* ANIMATED DRAWING LINE: Width transitions from 0 to full */}
        <span className={`absolute -bottom-1 left-0 h-[2px] bg-blue-600 dark:bg-blue-400 rounded-full transition-all duration-300 ease-out ${isActive ? "w-full" : "w-0"}`}></span>
      </span>
    </Link>
  );
};

const Navbar = () => {
  const location = useLocation();
  const themeContext = useTheme();

  // Safety check for context
  const { theme, toggleTheme } = themeContext || { theme: 'light', toggleTheme: () => { } };

  const { user } = useAuth();

  // 3. [FIXED] Get First Letter of Name (Fallback to 'U' only if name is missing)
  //
  // Use ?. to safely access name while loading
  const initials = user?.name && user.name !== 'User' ? user.name.charAt(0).toUpperCase() : 'U';
  //
  // Use ?. to prevent math on null values
  const xpPercent = user?.requiredXP ? Math.min((user.currentXP / user.requiredXP) * 100, 100) : 0;

  const navItems = [
    { path: '/', label: 'Home', icon: LayoutDashboard }, // Fixed Home Link
    // { path: '/health', label: 'Health', icon: Activity },
    // { path: '/assets', label: 'Assets', icon: Briefcase },
    { path: '/routine', label: 'Routine', icon: Briefcase },
    { path: '/habits', label: 'Habits', icon: CalendarCheck },
    { path: '/goals', label: 'Goals', icon: Target },
    { path: '/transactions', label: 'Finance', icon: TrendingUp },
    { path: '/notes', label: 'Notes', icon: StickyNote },
  ];

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <>
      {/* DESKTOP HEADER */}
      <header className="fixed top-0 left-0 right-0 z-40 w-full pt-4 px-6 hidden lg:block pointer-events-none">
        <div className="max-w-7xl mx-auto pointer-events-auto">
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-white/20 dark:border-slate-800/50 shadow-lg shadow-slate-200/20 dark:shadow-black/20 rounded-2xl px-4 py-3 flex justify-between items-center transition-all duration-300">

            {/* Brand */}
            <Link to="/" className="flex items-center gap-3 group">

              {/* FIX: Size w-10 (40px) | scale-105 removes internal whitespace | object-cover fills corners */}
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 shadow-md group-hover:shadow-blue-500/30 transition-all duration-300 flex items-center justify-center overflow-hidden">
                <img
                  src="/logo.png"
                  alt="LifeOS"
                  className="w-full h-full object-cover scale-105 group-hover:scale-110 transition-transform duration-300"
                />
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

            {/* Navigation Pills */}
            <nav className="flex items-center gap-1 bg-slate-100/50 dark:bg-slate-950/50 p-1 rounded-full border border-slate-200/50 dark:border-slate-800/50">
              {navItems.map((item) => (
                <NavItem key={item.path} {...item} isActive={isActive(item.path)} isMobile={false} />
              ))}
            </nav>

            {/* Right Side: XP & Profile */}
            <div className="flex items-center gap-5">

              {/* XP Bar (Improved) */}
              <div className="group relative flex flex-col items-end min-w-[120px] cursor-help">

                {/* 1. HOVER TOOLTIP: Shows "XP Remaining" */}
                <div className="absolute -bottom-10 right-0 w-max opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 pointer-events-none z-50">
                  <div className="bg-slate-800 text-white text-[10px] font-bold px-2 py-1 rounded shadow-xl border border-slate-700">
                    {(user?.requiredXP || 100) - (user?.currentXP || 0)} XP to Level {(user?.level || 1) + 1}
                  </div>
                  {/* Little Arrow */}
                  <div className="absolute -top-1 right-6 w-2 h-2 bg-slate-800 rotate-45 border-t border-l border-slate-700"></div>
                </div>

                {/* 2. LABELS: Added icon background & better spacing */}
                <div className="flex items-center gap-2 mb-1.5 transition-transform group-hover:-translate-y-0.5 duration-300">
                  <div className="bg-amber-100 dark:bg-amber-900/30 p-0.5 rounded-full">
                    <Zap size={10} className="text-amber-500 fill-amber-500 animate-pulse" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tracking-tight">
                    Lvl {user?.level || 1}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium tabular-nums">
                    {user?.currentXP || 0} <span className="text-slate-300 dark:text-slate-600">/</span> {user?.requiredXP || 100} XP
                  </span>
                </div>

                {/* 3. BAR: Richer Gradient & Inner Shadow */}
                <div className="w-36 h-2.5 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-full overflow-hidden relative shadow-inner">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 rounded-full transition-all duration-1000 ease-out relative group-hover:brightness-110"
                    style={{ width: `${xpPercent}%` }}
                  >
                    {/* Shiny Leading Edge */}
                    <div className="absolute top-0 right-0 bottom-0 w-[2px] bg-white/60 shadow-[0_0_8px_rgba(255,255,255,0.8)]"></div>
                  </div>
                </div>
              </div>

              <div className="h-8 w-[1px] bg-slate-200 dark:bg-slate-800"></div>

              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-400 transition-all hover:rotate-12 active:scale-95"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun size={20} className="text-amber-400" /> : <Moon size={20} className="text-indigo-600" />}
              </button>

              {/* Profile */}
              {/* Profile */}
              <Link to="/settings" className="relative group">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 p-[2px] shadow-lg shadow-blue-500/20 group-hover:shadow-blue-500/40 transition-all">
                  <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden">
                    {user?.avatar ? (
                      <img src={user.avatar} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      /* FIX: Display First Letter of Name */
                      <span className="font-bold text-lg text-transparent bg-clip-text bg-gradient-to-br from-blue-600 to-indigo-600 select-none">
                        {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                      </span>
                    )}
                  </div>
                </div>
              </Link>

            </div>
          </div>
        </div>
      </header>

      {/* MOBILE HEADER (Top AppBar with Safe-Area support) */}
      <header
        className="fixed top-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 lg:hidden px-4 flex items-center justify-between transition-colors duration-300 shadow-sm"
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 0.5rem)',
          height: 'calc(3.5rem + env(safe-area-inset-top, 0px))',
        }}
      >
        <Link
          to="/"
          onClick={() => Haptics.light()}
          className="flex items-center gap-2 select-none active:scale-95 transition-transform"
        >
          <img src="/logo.png" alt="LifeOS" className="w-8 h-8 rounded-lg" />
          <span className="font-bold text-lg text-slate-900 dark:text-white tracking-tight">LifeOS</span>
        </Link>

        <div className="flex items-center gap-2.5">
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

      {/* MOBILE BOTTOM DOCK (Flutter NavigationBar with Safe Area) */}
      <nav
        className="fixed left-3 right-3 z-50 lg:hidden select-none pointer-events-none"
        style={{ bottom: 'max(env(safe-area-inset-bottom, 0px), 0.75rem)' }}
      >
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-2xl shadow-slate-950/20 rounded-[2rem] px-2 sm:px-3 py-1.5 flex items-center justify-between pointer-events-auto">
          {navItems.map((item) => (
            <NavItem key={item.path} {...item} isActive={isActive(item.path)} isMobile={true} />
          ))}
        </div>
      </nav>

      {/* Spacers to prevent content from falling behind fixed headers */}
      <div
        className="lg:hidden w-full block"
        style={{ height: 'calc(3.5rem + env(safe-area-inset-top, 0px))' }}
      />
      <div className="hidden lg:block h-24 w-full" />
    </>
  );
};

export default Navbar;
