import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import PinLockScreen from './PinLockScreen';
import {
  PIN_ENABLED_KEY,
  PIN_LENGTH_KEY,
  PIN_TIMEOUT_KEY,
  PIN_UNLOCKED_SESSION_KEY,
  LOCK_NOW_EVENT,
  markPinSessionUnlocked,
  clearPinSessionUnlocked,
  syncPinLocalMeta,
} from '../../utils/pinLock';
import { isBiometricEnabled } from '../../utils/biometricLock';

const isLocalhost = () =>
  typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);

const AppLockGate = ({ children }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const hiddenAtRef = useRef(0);

  const userId = user?._id || user?.id || null;
  const pinEnabled = Boolean(
    user?.hasPin || (isAuthenticated && localStorage.getItem(PIN_ENABLED_KEY) === '1')
  );
  const bioEnabled = Boolean(
    isAuthenticated && (isBiometricEnabled(userId) || isBiometricEnabled())
  );
  const lockEnabled = pinEnabled || bioEnabled;
  const pinLength = user?.appPinLength || Number(localStorage.getItem(PIN_LENGTH_KEY)) || 4;
  const timeoutSec =
    user?.appLockTimeoutSec !== undefined
      ? Number(user.appLockTimeoutSec) || 0
      : Number(localStorage.getItem(PIN_TIMEOUT_KEY)) || 0;

  // Check sessionStorage synchronously on mount — skip automatic lock on localhost dev!
  const [locked, setLocked] = useState(() => {
    if (!isAuthenticated || isLocalhost()) return false;
    const enabled = localStorage.getItem(PIN_ENABLED_KEY) === '1' || isBiometricEnabled();
    const unlockedThisSession = sessionStorage.getItem(PIN_UNLOCKED_SESSION_KEY) === '1';
    return enabled && !unlockedThisSession;
  });

  useEffect(() => {
    syncPinLocalMeta(user);
  }, [user]);

  const lockApp = useCallback(() => {
    if (!isAuthenticated || !lockEnabled) return;
    clearPinSessionUnlocked();
    setLocked(true);
  }, [isAuthenticated, lockEnabled]);

  // Listen for manual "Lock App Now" button from Settings
  useEffect(() => {
    const onLockNow = () => lockApp();
    window.addEventListener(LOCK_NOW_EVENT, onLockNow);
    return () => window.removeEventListener(LOCK_NOW_EVENT, onLockNow);
  }, [lockApp]);

  // Auto-lock when app goes to background & returns after timeoutSec (disabled on localhost dev)
  useEffect(() => {
    if (!isAuthenticated || !lockEnabled || isLocalhost()) return undefined;
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else if (hiddenAtRef.current > 0) {
        const elapsedSec = (Date.now() - hiddenAtRef.current) / 1000;
        hiddenAtRef.current = 0;
        if (elapsedSec >= timeoutSec) {
          lockApp();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isAuthenticated, lockEnabled, timeoutSec, lockApp]);

  const handleUnlock = () => {
    markPinSessionUnlocked();
    setLocked(false);
  };

  const handleUsePassword = () => {
    clearPinSessionUnlocked();
    setLocked(false);
    logout();
    navigate('/login', { replace: true });
  };

  if (isAuthenticated && lockEnabled && locked) {
    return (
      <PinLockScreen
        user={user}
        pinLength={pinLength}
        pinEnabled={pinEnabled}
        onUnlock={handleUnlock}
        onUsePassword={handleUsePassword}
      />
    );
  }

  return children;
};

export default AppLockGate;
