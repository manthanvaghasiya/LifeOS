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
 * Sync native Android/iOS StatusBar icons, background, and browser theme-color meta tag
 * strictly with LifeOS Light (#F4F7FB) / Dark (#0E121B) design tokens.
 */
export const syncStatusBar = async (theme = 'light') => {
  const isDark = theme === 'dark';
  const bgHex = isDark ? '#0B0F19' : '#F4F7FB';

  // Keep PWA / Android Chrome address bar synced on web too
  if (typeof document !== 'undefined') {
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    if (metas.length === 0) {
      const meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      meta.setAttribute('content', bgHex);
      document.head.appendChild(meta);
    } else {
      metas.forEach((m) => {
        m.removeAttribute('media');
        m.setAttribute('content', bgHex);
      });
    }
  }

  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    if (getPlatformName() === 'android') {
      await StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
      await StatusBar.setBackgroundColor({ color: bgHex });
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
 * Returns a cleanup function.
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
