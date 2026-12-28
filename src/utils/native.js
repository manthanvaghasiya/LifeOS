import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

export const isNativeApp = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const getPlatformName = () => {
  try {
    return Capacitor.getPlatform();
  } catch {
    return 'web';
  }
};

/**
 * Sync native Android/iOS status bar icons & color to match LifeOS light/dark theme.
 */
export const syncStatusBar = async (theme = 'light') => {
  if (!isNativeApp()) return;
  try {
    const isDark = theme === 'dark';
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    if (getPlatformName() === 'android') {
      await StatusBar.setBackgroundColor({ color: isDark ? '#0f172a' : '#ffffff' });
    }
  } catch {
    // Ignore on unsupported webviews
  }
};

/**
 * Smoothly dismiss native splash screen after app shell mounts.
 */
export const hideSplashScreen = async () => {
  if (!isNativeApp()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore
  }
};

/**
 * Register Android hardware back button handling (similar to Flutter PopScope).
 * Returns an async cleanup function.
 */
export const registerHardwareBackButton = (navigate, getPathname, onExitAttempt) => {
  if (!isNativeApp()) return () => {};

  let lastBackPress = 0;
  let listenerHandle = null;

  CapApp.addListener('backButton', ({ canGoBack }) => {
    const path = getPathname();
    if (path !== '/' && path !== '/login' && canGoBack) {
      navigate(-1);
      return;
    }

    if (path !== '/' && path !== '/login') {
      navigate('/');
      return;
    }

    const now = Date.now();
    if (now - lastBackPress < 2000) {
      CapApp.exitApp();
    } else {
      lastBackPress = now;
      if (onExitAttempt) onExitAttempt();
    }
  })
    .then((handle) => {
      listenerHandle = handle;
    })
    .catch(() => {});

  return () => {
    if (listenerHandle?.remove) {
      listenerHandle.remove();
    }
  };
};
