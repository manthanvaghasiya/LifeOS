import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'lifeos_privacy_blur';
const CHANGE_EVENT = 'lifeos-privacy-blur-change';

const readStored = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

export function usePrivacyBlur() {
  const [hidden, setHidden] = useState(readStored);

  useEffect(() => {
    const sync = () => setHidden(readStored());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setPrivacyBlur = useCallback((nextVal) => {
    const resolved = typeof nextVal === 'function' ? nextVal(readStored()) : Boolean(nextVal);
    try {
      localStorage.setItem(STORAGE_KEY, resolved ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    setHidden(resolved);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const togglePrivacyBlur = useCallback(() => {
    setPrivacyBlur((prev) => !prev);
  }, [setPrivacyBlur]);

  return {
    hideAmounts: hidden,
    setHideAmounts: setPrivacyBlur,
    toggleHideAmounts: togglePrivacyBlur,
    blurCls: hidden
      ? 'blur-[6px] select-none transition-[filter] duration-150'
      : 'transition-[filter] duration-150',
  };
}

export default usePrivacyBlur;
