import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
// Layout & Global Chrome
import Navbar from './components/layout/Navbar';
import LevelUpModal from './components/gamification/LevelUpModal';
import { ToastProvider, useToast } from './context/ToastContext';
import NativePageTransition from './components/navigation/NativePageTransition';
import CommandPalette from './components/ui/CommandPalette';
import QuickAddModal from './components/ui/QuickAddModal';
import NotificationBridge from './components/notifications/NotificationBridge';
import JarvisVoiceOverlay from './components/voice/JarvisVoiceOverlay';
import AndroidSuperpowersBridge from './components/android/AndroidSuperpowersBridge';
import AppLockGate from './components/auth/AppLockGate';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { syncStatusBar, hideSplashScreen, registerHardwareBackButton } from './utils/native';
import { initOfflineSync, SYNC_DONE_EVENT } from './utils/offlineQueue';
import { getConfiguredApiBase } from './services/api';

// Lazy Load Pages
const Home = lazy(() => import('./pages/Home'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Financial = lazy(() => import('./pages/Financial'));
const Habits = lazy(() => import('./pages/Habits'));
const Routine = lazy(() => import('./pages/Routine'));
const HealthDashboard = lazy(() => import('./pages/HealthDashboard'));
const AssetWatcher = lazy(() => import('./pages/AssetWatcher'));
const Review = lazy(() => import('./pages/Review'));
const Notes = lazy(() => import('./pages/Notes'));
const Calendar = lazy(() => import('./pages/Calendar'));
const Projects = lazy(() => import('./pages/Projects'));
const Settings = lazy(() => import('./pages/Settings'));
const JarvisHistory = lazy(() => import('./pages/JarvisHistory'));
const ActivityTimeline = lazy(() => import('./pages/ActivityTimeline'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const About = lazy(() => import('./pages/About'));
const Pricing = lazy(() => import('./pages/Pricing'));
const Contact = lazy(() => import('./pages/Contact'));
const NotFound = lazy(() => import('./pages/NotFound'));

const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="w-9 h-9 border-[3px] border-line border-t-accent rounded-full animate-spin" />
  </div>
);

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
        <Route path="/login" element={!isAuthenticated ? <NativePageTransition><Login /></NativePageTransition> : <Navigate to="/" />} />
        <Route path="/signup" element={!isAuthenticated ? <NativePageTransition><Signup /></NativePageTransition> : <Navigate to="/" />} />
        <Route path="/about" element={<NativePageTransition><About /></NativePageTransition>} />
        <Route path="/pricing" element={<NativePageTransition><Pricing /></NativePageTransition>} />
        <Route path="/contact" element={<NativePageTransition><Contact /></NativePageTransition>} />

        <Route path="/" element={<NativePageTransition>{isAuthenticated ? <Dashboard /> : <Home />}</NativePageTransition>} />
        <Route path="/transactions" element={isAuthenticated ? <NativePageTransition><Financial /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/habits" element={isAuthenticated ? <NativePageTransition><Habits /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/routine" element={isAuthenticated ? <NativePageTransition><Routine /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/health" element={isAuthenticated ? <NativePageTransition><HealthDashboard /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/assets" element={isAuthenticated ? <NativePageTransition><AssetWatcher /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/goals" element={<Navigate to="/routine?tab=goals" replace />} />
        <Route path="/review" element={isAuthenticated ? <NativePageTransition><Review /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/notes" element={isAuthenticated ? <NativePageTransition><Notes /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/calendar" element={isAuthenticated ? <NativePageTransition><Calendar /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/projects" element={isAuthenticated ? <NativePageTransition><Projects /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/jarvis" element={isAuthenticated ? <NativePageTransition><JarvisHistory /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/activity" element={isAuthenticated ? <NativePageTransition><ActivityTimeline /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="/settings" element={isAuthenticated ? <NativePageTransition><Settings /></NativePageTransition> : <Navigate to="/login" />} />
        <Route path="*" element={<NativePageTransition><NotFound /></NativePageTransition>} />
      </Routes>
    </AnimatePresence>
  );
};

const ShellContainer = ({ isAuthenticated, children }) => (
  <div
    className={`flex flex-col min-h-[100dvh] bg-canvas text-ink overflow-x-clip md:overflow-x-visible transition-[background-color] duration-200 ${
      isAuthenticated
        ? 'lg:pl-[76px] pb-[calc(6.25rem+env(safe-area-inset-bottom,0px))] md:pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-0'
        : ''
    }`}
  >
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-accent focus:text-white focus:text-[13.5px] focus:font-bold focus:shadow-xl"
    >
      Skip to main content
    </a>
    {children}
  </div>
);

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('token'));
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [newLevel, setNewLevel] = useState(1);

  // Unified Command Palette (Ctrl+K) + Single Tabbed Quick Add Modal
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteMode, setPaletteMode] = useState('search');
  const [jarvisOpen, setJarvisOpen] = useState(false);
  const [quickAddState, setQuickAddState] = useState({ open: false, tab: 'expense' });

  const openQuickAdd = (tab = 'expense') => {
    setQuickAddState({ open: true, tab: typeof tab === 'string' ? tab : 'expense' });
  };

  useEffect(() => {
    const handleGlobalKeys = (e) => {
      if (!isAuthenticated) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteMode('search');
        setPaletteOpen((prev) => !prev);
      } else if (e.altKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setJarvisOpen((prev) => !prev);
      }
    };
    const handleOpenPalette = () => {
      setPaletteMode('search');
      setPaletteOpen(true);
    };
    const handleOpenAskAi = () => {
      setPaletteMode('ask');
      setPaletteOpen(true);
    };
    const handleOpenJarvis = () => setJarvisOpen(true);
    const handleOpenQuickAdd = (e) => openQuickAdd(e?.detail?.tab || 'expense');

    window.addEventListener('keydown', handleGlobalKeys);
    window.addEventListener('lifeos-open-command-palette', handleOpenPalette);
    window.addEventListener('lifeos-open-ask-ai', handleOpenAskAi);
    window.addEventListener('lifeos-open-jarvis', handleOpenJarvis);
    window.addEventListener('lifeos-open-quick-add', handleOpenQuickAdd);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeys);
      window.removeEventListener('lifeos-open-command-palette', handleOpenPalette);
      window.removeEventListener('lifeos-open-ask-ai', handleOpenAskAi);
      window.removeEventListener('lifeos-open-jarvis', handleOpenJarvis);
      window.removeEventListener('lifeos-open-quick-add', handleOpenQuickAdd);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    const handleAuthChange = () => setIsAuthenticated(!!localStorage.getItem('token'));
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
              <AppLockGate>
              <ShellContainer isAuthenticated={isAuthenticated}>
                {isAuthenticated && (
                  <Navbar onQuickAdd={(tab) => openQuickAdd(tab || 'expense')} />
                )}

                {showLevelUp && (
                  <LevelUpModal level={newLevel} onClose={() => setShowLevelUp(false)} />
                )}

                {isAuthenticated && (
                  <CommandPalette
                    isOpen={paletteOpen}
                    initialMode={paletteMode}
                    onClose={() => {
                      setPaletteOpen(false);
                      setPaletteMode('search');
                    }}
                    onQuickAdd={(tab) => openQuickAdd(tab)}
                  />
                )}

                {isAuthenticated && <NotificationBridge />}

                {isAuthenticated && <AndroidSuperpowersBridge />}

                {isAuthenticated && (
                  <JarvisVoiceOverlay
                    isOpen={jarvisOpen}
                    onClose={() => setJarvisOpen(false)}
                  />
                )}

                {isAuthenticated && quickAddState.open && (
                  <QuickAddModal
                    isOpen={quickAddState.open}
                    initialTab={quickAddState.tab}
                    onClose={() => setQuickAddState((prev) => ({ ...prev, open: false }))}
                  />
                )}

                <main id="main-content" tabIndex={-1} className="flex-grow focus:outline-none">
                  <ErrorBoundary>
                    <Suspense fallback={<PageLoader />}>
                      <AnimatedRoutes isAuthenticated={isAuthenticated} />
                    </Suspense>
                  </ErrorBoundary>
                </main>
              </ShellContainer>
              </AppLockGate>
            </Router>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
