import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Delete, ShieldCheck, LogOut, Loader2, Fingerprint } from 'lucide-react';
import API from '../../services/api';
import { Haptics } from '../../utils/haptics';
import {
  isBiometricEnabled,
  promptBiometricUnlock,
  abortPendingBiometric,
} from '../../utils/biometricLock';

const PinLockScreen = ({ user, pinLength = 4, pinEnabled = true, onUnlock, onUsePassword }) => {
  const targetLen = pinLength === 6 ? 6 : 4;
  const userId = user?._id || user?.id || null;
  const bioEnabled = isBiometricEnabled(userId) || isBiometricEnabled();

  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [shaking, setShaking] = useState(false);
  const autoPromptedRef = useRef(false);
  const waitingFocusRetryRef = useRef(false);
  const bioBusyRef = useRef(false);
  const verifyingRef = useRef(false);

  const firstName = user?.name && user.name !== 'User' ? user.name.trim().split(' ')[0] : 'Manthan';
  const initial = firstName.charAt(0).toUpperCase();

  useEffect(() => { bioBusyRef.current = bioBusy; }, [bioBusy]);
  useEffect(() => { verifyingRef.current = verifying; }, [verifying]);

  const triggerFingerprint = useCallback(async ({ silentIfBlocked = false } = {}) => {
    if (!bioEnabled || bioBusyRef.current || verifyingRef.current) return;
    bioBusyRef.current = true;
    setBioBusy(true);
    setError('');
    try {
      const res = await promptBiometricUnlock(user);
      if (res?.authenticated) {
        waitingFocusRetryRef.current = false;
        Haptics.success();
        onUnlock?.();
        return;
      }
      if (res?.aborted) return;
      if (res?.cancelled) {
        // Browser often blocks auto WebAuthn when tab wasn't focused yet — retry once on focus/click
        if (silentIfBlocked) {
          waitingFocusRetryRef.current = true;
        }
        return;
      }
      if (res?.message) {
        setError(res.message);
      }
    } finally {
      bioBusyRef.current = false;
      setBioBusy(false);
    }
  }, [bioEnabled, user, onUnlock]);

  // Launch Fingerprint / Windows Hello immediately on frame 0 (no 220ms artificial delay)
  useEffect(() => {
    if (!bioEnabled || autoPromptedRef.current) return undefined;
    autoPromptedRef.current = true;
    const raf = requestAnimationFrame(() => {
      if (document.hasFocus()) {
        triggerFingerprint({ silentIfBlocked: true });
      } else {
        waitingFocusRetryRef.current = true;
      }
    });
    const onFocus = () => {
      if (waitingFocusRetryRef.current && !bioBusyRef.current && !verifyingRef.current) {
        waitingFocusRetryRef.current = false;
        triggerFingerprint({ silentIfBlocked: false });
      }
    };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('focus', onFocus);
      abortPendingBiometric();
    };
  }, [bioEnabled, triggerFingerprint]);

  const submitPin = useCallback(async (candidate) => {
    if (verifying) return;
    setVerifying(true);
    setError('');
    try {
      const res = await API.post('/auth/pin/verify', { pin: candidate });
      if (res.data?.unlocked) {
        Haptics.success();
        onUnlock?.();
        return;
      }
      setPin('');
      setError('Incorrect PIN.');
    } catch (err) {
      Haptics.error();
      setShaking(true);
      setTimeout(() => setShaking(false), 450);
      setPin('');
      if (err.response?.data?.forcePasswordLogin) {
        setError(err.response?.data?.message || 'Too many wrong attempts.');
        setTimeout(() => onUsePassword?.(), 1400);
      } else {
        setError(err.response?.data?.message || 'Wrong PIN. Try again.');
      }
    } finally {
      setVerifying(false);
    }
  }, [verifying, onUnlock, onUsePassword]);

  const handleDigit = useCallback((d) => {
    if (!pinEnabled || verifying || pin.length >= targetLen) return;
    // Cancel pending Windows Hello prompt cleanly if user prefers typing PIN
    if (bioBusyRef.current) abortPendingBiometric();
    waitingFocusRetryRef.current = false;
    Haptics.selection();
    setError('');
    const next = `${pin}${d}`;
    setPin(next);
    if (next.length === targetLen) {
      submitPin(next);
    }
  }, [pinEnabled, verifying, pin, targetLen, submitPin]);

  const handleBackspace = useCallback(() => {
    if (!pinEnabled || verifying || pin.length === 0) return;
    Haptics.light();
    setError('');
    setPin((prev) => prev.slice(0, -1));
  }, [pinEnabled, verifying, pin.length]);

  // Laptop keyboard support (0-9 + Backspace + Enter/Space for instant fingerprint)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if ((e.key === 'Enter' || e.key === ' ') && bioEnabled && pin.length === 0) {
        e.preventDefault();
        triggerFingerprint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace, bioEnabled, pin.length, triggerFingerprint]);

  return (
    <div
      className="fixed inset-0 z-[99999] flex flex-col items-center justify-between px-6 py-10 bg-gradient-to-b from-[#0F1423] via-[#151D33] to-[#1A2138] text-white select-none"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 32px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)',
      }}
    >
      {/* Top Shield Badge */}
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.08] border border-white/10 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
        <ShieldCheck className="w-3.5 h-3.5 text-[#7B83F8]" />
        LifeOS Locked
      </div>

      {/* Center Identity + Fingerprint / PIN */}
      <div className="flex flex-col items-center text-center space-y-5 w-full max-w-xs">
        <div className="w-[74px] h-[74px] rounded-full border-2 border-white/25 bg-gradient-to-br from-[#5B67F1] to-[#7B83F8] flex items-center justify-center overflow-hidden shadow-xl">
          {user?.avatar ? (
            <img src={user.avatar} alt={firstName} className="w-full h-full object-cover" />
          ) : (
            <span className="text-[28px] font-bold">{initial}</span>
          )}
        </div>

        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.02em]">
            Welcome back, {firstName}
          </h1>
          <p className="text-[13px] text-slate-400 mt-1">
            {bioEnabled && pinEnabled
              ? `Use Face / Fingerprint or enter your ${targetLen}-digit PIN`
              : bioEnabled
              ? 'Use Face or Fingerprint to unlock'
              : `Enter your ${targetLen}-digit PIN to unlock`}
          </p>
        </div>

        {/* Instant Fingerprint Primary Button */}
        {bioEnabled && (
          <button
            type="button"
            disabled={bioBusy || verifying}
            onClick={triggerFingerprint}
            className={`inline-flex items-center justify-center gap-2.5 px-5 rounded-full bg-gradient-to-r from-[#5B67F1] to-[#7579F7] hover:opacity-95 active:scale-95 text-white font-semibold shadow-[0_10px_28px_-6px_rgba(91,103,241,0.58)] transition-all disabled:opacity-60 ${
              pinEnabled ? 'h-11 text-[13.5px]' : 'h-14 text-[15px] w-full max-w-[240px]'
            }`}
          >
            {bioBusy ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Fingerprint className={pinEnabled ? 'w-[18px] h-[18px]' : 'w-6 h-6'} />
            )}
            <span>{bioBusy ? 'Touch fingerprint sensor...' : 'Unlock with Face / Fingerprint'}</span>
          </button>
        )}

        {/* Masked PIN Dots (only when PIN is enabled) */}
        {pinEnabled && (
          <>
            <div
              className={`flex items-center justify-center gap-4 py-1.5 ${shaking ? 'animate-pulse' : ''}`}
              aria-label={`Entered ${pin.length} of ${targetLen} digits`}
            >
              {Array.from({ length: targetLen }).map((_, idx) => {
                const filled = idx < pin.length;
                return (
                  <span
                    key={idx}
                    className={`w-4 h-4 rounded-full transition-all duration-150 ${
                      error
                        ? 'bg-rose-500 scale-95'
                        : filled
                        ? 'bg-[#7B83F8] scale-110 shadow-[0_0_12px_rgba(123,131,248,0.65)]'
                        : 'bg-white/15 border border-white/25'
                    }`}
                  />
                );
              })}
            </div>

            <div className="h-5 flex items-center justify-center">
              {verifying ? (
                <span className="inline-flex items-center gap-1.5 text-[12.5px] text-slate-300">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking PIN...
                </span>
              ) : error ? (
                <span className="text-[12.5px] font-semibold text-rose-400">{error}</span>
              ) : null}
            </div>

            {/* 3x4 Tactile Numpad */}
            <div className="grid grid-cols-3 gap-x-6 gap-y-4 w-full max-w-[264px] pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  disabled={verifying || bioBusy}
                  className="num h-[62px] rounded-full bg-white/[0.07] hover:bg-white/[0.14] active:bg-[#5B67F1] active:scale-95 text-[24px] font-semibold text-white transition-all duration-100 border border-white/[0.08]"
                >
                  {digit}
                </button>
              ))}
              {bioEnabled ? (
                <button
                  type="button"
                  onClick={triggerFingerprint}
                  disabled={verifying || bioBusy}
                  aria-label="Unlock with Fingerprint"
                  className="h-[62px] rounded-full bg-[#5B67F1]/20 hover:bg-[#5B67F1]/35 active:scale-95 inline-flex items-center justify-center text-[#98A0FB] border border-[#5B67F1]/35 transition-all duration-100"
                >
                  <Fingerprint className="w-7 h-7" />
                </button>
              ) : (
                <div />
              )}
              <button
                type="button"
                onClick={() => handleDigit('0')}
                disabled={verifying || bioBusy}
                className="num h-[62px] rounded-full bg-white/[0.07] hover:bg-white/[0.14] active:bg-[#5B67F1] active:scale-95 text-[24px] font-semibold text-white transition-all duration-100 border border-white/[0.08]"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                disabled={verifying || pin.length === 0}
                aria-label="Backspace"
                className="h-[62px] rounded-full hover:bg-white/[0.1] active:scale-95 inline-flex items-center justify-center text-slate-300 disabled:opacity-30 transition-all duration-100"
              >
                <Delete className="w-6 h-6" />
              </button>
            </div>
          </>
        )}

        {!pinEnabled && error && (
          <div className="text-[12.5px] font-semibold text-rose-400">{error}</div>
        )}
      </div>

      {/* Footer Password Fallback */}
      <button
        type="button"
        onClick={onUsePassword}
        className="inline-flex items-center gap-2 text-[13px] font-semibold text-slate-300 hover:text-white transition-colors px-4 py-2 rounded-full hover:bg-white/[0.08]"
      >
        <LogOut className="w-4 h-4" />
        <span>Use Email &amp; Password instead</span>
      </button>
    </div>
  );
};

export default PinLockScreen;
