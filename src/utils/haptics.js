// Native-aware Haptic Engine (Capacitor Haptics on Android/iOS, Vibration API on Web)
import { Capacitor } from '@capacitor/core';
import { Haptics as CapHaptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const isNative = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

const webVibrate = (pattern) => {
  try {
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported devices
  }
};

export const Haptics = {
  light: () => {
    if (isNative()) {
      CapHaptics.impact({ style: ImpactStyle.Light }).catch(() => webVibrate(10));
    } else {
      webVibrate(10);
    }
  },

  medium: () => {
    if (isNative()) {
      CapHaptics.impact({ style: ImpactStyle.Medium }).catch(() => webVibrate(18));
    } else {
      webVibrate(18);
    }
  },

  selection: () => {
    if (isNative()) {
      CapHaptics.selectionChanged().catch(() => webVibrate(6));
    } else {
      webVibrate(6);
    }
  },

  success: () => {
    if (isNative()) {
      CapHaptics.notification({ type: NotificationType.Success }).catch(() => webVibrate([12, 40, 25]));
    } else {
      webVibrate([12, 40, 25]);
    }
  },

  error: () => {
    if (isNative()) {
      CapHaptics.notification({ type: NotificationType.Error }).catch(() => webVibrate([35, 50, 35]));
    } else {
      webVibrate([35, 50, 35]);
    }
  },
};

export default Haptics;
