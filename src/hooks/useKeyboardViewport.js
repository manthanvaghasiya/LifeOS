// File: src/hooks/useKeyboardViewport.js
import { useEffect, useState } from 'react';

/**
 * Monitors mobile virtual keyboard height cleanly via VisualViewport API
 * without forcing `overlaysContent = true` (which breaks native Android WebView resize & fixed modals).
 */
export const useKeyboardViewport = () => {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return undefined;

    const handleResize = () => {
      const vv = window.visualViewport;
      const diff = Math.max(0, window.innerHeight - (vv.height + (vv.offsetTop || 0)));
      if (diff > 120) {
        setKeyboardHeight(Math.round(diff));
        setIsKeyboardOpen(true);
      } else {
        setKeyboardHeight(0);
        setIsKeyboardOpen(false);
      }
    };

    handleResize();
    window.visualViewport.addEventListener('resize', handleResize);
    window.visualViewport.addEventListener('scroll', handleResize);

    return () => {
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('scroll', handleResize);
    };
  }, []);

  return { keyboardHeight, isKeyboardOpen };
};

export default useKeyboardViewport;
