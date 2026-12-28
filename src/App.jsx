import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
// Non-lazy Layout Components (Always needed)
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import LevelUpModal from './components/gamification/LevelUpModal';
import { ToastProvider, useToast } from './context/ToastContext';
import NativePageTransition from './components/navigation/NativePageTransition';
import CommandPalette from './components/ui/CommandPalette';
import QuickSpendModal from './components/dashboard/QuickSpendModal';
import OfflineSyncPill from './components/ui/OfflineSyncPill';
import { syncStatusBar, hideSplashScreen, registerHardwareBackButton } from './utils/native';
import { initOfflineSync, SYNC_DONE_EVENT } from './utils/offlineQueue';
import { getConfiguredApiBase } from './services/api';

// ⚡ Lazy Load Pages (Commercial Performance Optimization)
const Home = lazy(() => import('./pages/Home'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Financial = lazy(() => import('./pages/Financial'));
const Habits = lazy(() => import('./pages/Habits'));
const Routine = lazy(() => import('./pages/Routine'));
const HealthDashboard = lazy(() => import('./pages/HealthDashboard'));
const AssetWatcher = lazy(() => import('./pages/AssetWatcher'));
const Review = lazy(() => import('./pages/Review'));
const Notes = lazy(() => import('./pages/Notes'));
const Settings = lazy(() => import('./pages/Settings'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const About = lazy(() => import('./pages/About'));
const Pricing = lazy(() => import('./pages/Pricing'));
const Contact = lazy(() => import('./pages/Contact'));
const NotFound = lazy(() => import('./pages/NotFound'));

// Minimal Loader for Suspense
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="w-10 h-10 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
  </div>
);

// Bridges React Router & ThemeContext with native Capacitor StatusBar, SplashScreen & Android Back Button
const NativeShellBridge = () => {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const pathRef = useRef(location.pathname);

  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    syncStatusBar(theme);
  }, [theme]);

  useEffect(() => {
    hideSplashScreen();
    const cleanupOffline = initOfflineSync(getConfiguredApiBase());
    // Revalidate React Query caches automatically after offline queue flushes
    const handleSynced = () => queryClient.invalidateQueries();
    window.addEventListener(SYNC_DONE_EVENT, handleSynced);
    const cleanupBack = registerHardwareBackButton(
      navigate,
      () => pathRef.current,
      () => toast.info('Press back again to exit LifeOS')
    );
    return () => {
      window.removeEventListener(SYNC_DONE_EVENT, handleSynced);
      cleanupBack?.();
      cleanupOffline?.();
    };
  }, [navigate, toast]);

  return null;
};

const AnimatedRoutes = ({ isAuthenticated }) => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Public Routes */}
        <Route path="/login" element={!isAuthenticated ? <NativePageTransition><Login /></NativePageTransition> : <Navigate to="/" />} />
        <Route path="/signup" element={!isAuthenticated ? <NativePageTransition><Signup /></NativePageTransition> : <Navigate to="/" />} />

        {/* Public Marketing Routes */}
        <Route path="/about" element={<NativePageTransition><About /></NativePageTransition>} />
        <Route path="/pricing" element={<NativePageTransition><Pricing /></NativePageTransition>} />
        <Route path="/contact" element={<NativePageTransition><Contact /></NativePageTransition>} />

        {/* Protected Routes */}
        <Route path="/" element={<NativePageTransition>{isAuthenticated ? <Dashboard /> : <Home />}</NativePageTransition>} />
        <Route path="/transactions" element={isAuthenticated ? <NativePageTransition><Financial /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/habits" element={isAuthenticated ? <NativePageTransition><Habits /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/routine" element={isAuthenticated ? <NativePageTransition><Routine /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/health" element={isAuthenticated ? <NativePageTransition><HealthDashboard /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/assets" element={isAuthenticated ? <NativePageTransition><AssetWatcher /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/goals" element={<Navigate to="/routine?tab=goals" replace />} />
        <Route path="/review" element={isAuthenticated ? <NativePageTransition><Review /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/notes" element={isAuthenticated ? <NativePageTransition><Notes /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/settings" element={isAuthenticated ? <NativePageTransition><Settings /></NativePageTransition> : <Navigate to="/login" />} />

        {/* Catch-all — 404 */}
        <Route path="*" element={<NativePageTransition><NotFound /></NativePageTransition>} />
      </Routes>
    </AnimatePresence>
  );
};

const ShellContainer = ({ isAuthenticated, children }) => {
  const { uiStyle } = useTheme();
  const isClassic = uiStyle === 'classic';
  return (
    <div
      className={`flex flex-col min-h-[100dvh] bg-bento-canvas text-ink transition-[padding-left,background-color] duration-200 ease-out ${
        isAuthenticated && !isClassic ? 'lg:pl-[96px]' : ''
      }`}
      style={{
        paddingBottom: isAuthenticated
          ? 'calc(4.75rem + env(safe-area-inset-bottom, 0px))'
          : undefined,
      }}
    >
      {children}
    </div>
  );
};

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('token'));

  // --- GAMIFICATION STATE ---
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [newLevel, setNewLevel] = useState(1);

  // --- GLOBAL COMMAND PALETTE (Ctrl+K) & QUICK EXPENSE ---
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [globalQuickSpend, setGlobalQuickSpend] = useState(false);

  useEffect(() => {
    const handleGlobalKeys = (e) => {
      if (!isAuthenticated) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    const handleOpenPalette = () => setPaletteOpen(true);

    window.addEventListener('keydown', handleGlobalKeys);
    window.addEventListener('lifeos-open-command-palette', handleOpenPalette);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeys);
      window.removeEventListener('lifeos-open-command-palette', handleOpenPalette);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    const handleAuthChange = () => {
      setIsAuthenticated(!!localStorage.getItem('token'));
    };

    // Listen for Level Up Event
    const handleLevelUp = (e) => {
      setNewLevel(e.detail.level);
      setShowLevelUp(true);
    };

    window.addEventListener('authChange', handleAuthChange);
    window.addEventListener('levelUp', handleLevelUp);

    return () => {
      window.removeEventListener('authChange', handleAuthChange);
      window.removeEventListener('levelUp', handleLevelUp);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <Router>
            <NativeShellBridge />
            <ShellContainer isAuthenticated={isAuthenticated}>
              {isAuthenticated && (
                <Navbar onQuickAdd={() => setGlobalQuickSpend(true)} />
              )}

              {/* GLOBAL LEVEL UP MODAL */}
              {showLevelUp && (
                <LevelUpModal level={newLevel} onClose={() => setShowLevelUp(false)} />
              )}

              {/* GLOBAL COMMAND PALETTE (Ctrl+K / Cmd+K) */}
              {isAuthenticated && (
                <CommandPalette
                  isOpen={paletteOpen}
                  onClose={() => setPaletteOpen(false)}
                  onQuickExpense={() => setGlobalQuickSpend(true)}
                />
              )}

              {globalQuickSpend && (
                <QuickSpendModal
                  onClose={() => setGlobalQuickSpend(false)}
                  onSuccess={() => {
                    setGlobalQuickSpend(false);
                  }}
                />
              )}

              <main className="flex-grow">
                <Suspense fallback={<PageLoader />}>
                  <AnimatedRoutes isAuthenticated={isAuthenticated} />
                </Suspense>
              </main>

              {isAuthenticated && <Footer />}
              <OfflineSyncPill />
            </ShellContainer>
          </Router>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
