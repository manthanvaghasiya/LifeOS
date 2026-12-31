export const PIN_ENABLED_KEY = 'lifeos_pin_enabled';
export const PIN_LENGTH_KEY = 'lifeos_pin_length';
export const PIN_TIMEOUT_KEY = 'lifeos_pin_timeout_sec';
export const PIN_UNLOCKED_SESSION_KEY = 'lifeos_pin_unlocked';
export const LOCK_NOW_EVENT = 'lifeos-lock-app-now';

export const markPinSessionUnlocked = () => {
  try { sessionStorage.setItem(PIN_UNLOCKED_SESSION_KEY, '1'); } catch { /* ignore */ }
};

export const clearPinSessionUnlocked = () => {
  try { sessionStorage.removeItem(PIN_UNLOCKED_SESSION_KEY); } catch { /* ignore */ }
};

export const syncPinLocalMeta = (user) => {
  try {
    if (user?.hasPin) {
      localStorage.setItem(PIN_ENABLED_KEY, '1');
      localStorage.setItem(PIN_LENGTH_KEY, String(user.appPinLength === 6 ? 6 : 4));
      localStorage.setItem(PIN_TIMEOUT_KEY, String(Number(user.appLockTimeoutSec) || 0));
    } else if (user && user.hasPin === false) {
      localStorage.removeItem(PIN_ENABLED_KEY);
      localStorage.removeItem(PIN_LENGTH_KEY);
      localStorage.removeItem(PIN_TIMEOUT_KEY);
    }
  } catch { /* ignore */ }
};
