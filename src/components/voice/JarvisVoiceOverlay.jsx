import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic, MicOff, X, Volume2, VolumeX, Sparkles, Send, Check,
  RotateCcw, Repeat, ArrowUpRight, Loader2, ShieldCheck, Zap, History,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import API from '../../services/api';
import { queryClient } from '../../lib/queryClient';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import { playLifeOsChime } from '../../utils/notificationSound';
import {
  getLocalToday,
  detectVoiceIntent,
  saveAiItem,
  undoAiSavedItem,
  appendJarvisHistory,
} from '../../utils/aiActionExecutor';

const MotionDiv = motion.div;

const VOICE_LANGS = [
  { code: 'en-IN', label: 'EN/HI' },
  { code: 'hi-IN', label: 'हिं' },
  { code: 'gu-IN', label: 'ગુજ' },
];

const QUICK_PHRASES = [
  'chai 40 cash, drank 500ml water',
  'Who owes me money in Khata?',
  'This month spend vs last month?',
  'call Ganesh at 5pm urgent',
  'gym 45 min, weight 72.4',
];

const STATE_META = {
  idle: {
    label: 'Tap the orb & speak',
    ring: 'from-[#5B67F1] via-[#6366F1] to-[#38BDF8]',
    glow: 'rgba(91,103,241,0.45)',
    dot: 'bg-[#818CF8]',
  },
  listening: {
    label: 'Listening...',
    ring: 'from-[#38BDF8] via-[#22D3EE] to-[#5B67F1]',
    glow: 'rgba(34,211,238,0.6)',
    dot: 'bg-cyan-400 animate-pulse',
  },
  thinking: {
    label: 'Thinking...',
    ring: 'from-[#A78BFA] via-[#6366F1] to-[#EC4899]',
    glow: 'rgba(167,139,250,0.55)',
    dot: 'bg-violet-400 animate-pulse',
  },
  speaking: {
    label: 'Speaking...',
    ring: 'from-[#34D399] via-[#2DD4BF] to-[#38BDF8]',
    glow: 'rgba(52,211,153,0.55)',
    dot: 'bg-emerald-400 animate-pulse',
  },
  confirm: {
    label: 'Ready to save',
    ring: 'from-[#FBBF24] via-[#F59E0B] to-[#5B67F1]',
    glow: 'rgba(251,191,36,0.45)',
    dot: 'bg-amber-400',
  },
};

const getNativeVoicePlugin = () => {
  try {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable?.('VoiceRecognizer')) {
      return Capacitor.Plugins?.VoiceRecognizer || null;
    }
  } catch {
    // ignore
  }
  return null;
};

const isNativeAndroid = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

const JarvisVoiceOverlay = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const toast = useToast();

  const [phase, setPhase] = useState('idle'); // idle | listening | thinking | speaking | confirm
  const [voiceLang, setVoiceLang] = useState('en-IN');
  const [speakReplies, setSpeakReplies] = useState(true);
  const [autoLoop, setAutoLoop] = useState(true);
  const [autoLog, setAutoLog] = useState(true);
  const [transcript, setTranscript] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [audioLevel, setAudioLevel] = useState(0); // 0..1 live mic energy
  const [pendingItems, setPendingItems] = useState([]);
  const [history, setHistory] = useState([]); // latest first
  const [errorMsg, setErrorMsg] = useState('');

  const recognitionRef = useRef(null);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const isOpenRef = useRef(isOpen);
  const autoLoopRef = useRef(autoLoop);
  const speakRef = useRef(speakReplies);
  const autoLogRef = useRef(autoLog);
  const langRef = useRef(voiceLang);
  const lastTranscriptRef = useRef('');

  useEffect(() => { isOpenRef.current = isOpen; }, [isOpen]);
  useEffect(() => { autoLoopRef.current = autoLoop; }, [autoLoop]);
  useEffect(() => { speakRef.current = speakReplies; }, [speakReplies]);
  useEffect(() => { autoLogRef.current = autoLog; }, [autoLog]);
  useEffect(() => { langRef.current = voiceLang; }, [voiceLang]);

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  // Stop live Web Audio mic meter cleanly
  const stopAudioMeter = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopSpeech = useCallback(() => {
    const nativeVoice = getNativeVoicePlugin();
    if (nativeVoice?.stopSpeaking) {
      nativeVoice.stopSpeaking().catch(() => {});
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    stopAudioMeter();
  }, [stopAudioMeter]);

  // Real microphone frequency analyzer driving the Neural Orb pulse!
  const startAudioMeter = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isOpenRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!streamRef.current) return;
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i += 1) sum += buf[i];
        const avg = sum / buf.length;
        setAudioLevel(Math.min(1, avg / 75));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Graceful fallback: orb still animates smoothly without raw audio energy
    }
  }, []);

  const startListeningRef = useRef(null);

  const speakText = useCallback((text, afterDone) => {
    const clean = String(text || '').replace(/₹/g, ' rupees ').replace(/[•*#]/g, ' ').trim();
    if (!clean || !speakRef.current) {
      afterDone?.();
      return;
    }
    const nativeVoice = getNativeVoicePlugin();
    if (nativeVoice?.speak) {
      setPhase('speaking');
      nativeVoice
        .speak({ text: clean, language: langRef.current === 'hi-IN' ? 'hi-IN' : 'en-IN' })
        .catch(() => {})
        .finally(() => {
          if (isOpenRef.current) {
            setPhase('idle');
            afterDone?.();
          }
        });
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      afterDone?.();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = langRef.current === 'hi-IN' ? 'hi-IN' : 'en-IN';
      utter.rate = 1.04;
      utter.pitch = 1.0;
      setPhase('speaking');
      utter.onend = () => {
        if (isOpenRef.current) {
          setPhase('idle');
          afterDone?.();
        }
      };
      utter.onerror = () => {
        if (isOpenRef.current) {
          setPhase('idle');
          afterDone?.();
        }
      };
      window.speechSynthesis.speak(utter);
    } catch {
      setPhase('idle');
      afterDone?.();
    }
  }, []);

  const executeItems = useCallback(async (items, rawQuery) => {
    setPhase('thinking');
    setPendingItems([]);
    const saved = [];
    const failed = [];
    for (const item of items) {
      try {
        const res = await saveAiItem(item, rawQuery);
        const logged = appendJarvisHistory({
          entityType: res.entityType,
          id: res.id,
          partyId: res.partyId,
          entryId: res.entryId,
          linkedTransactionId: res.linkedTransactionId,
          date: res.date,
          prevHealth: res.prevHealth,
          label: res.label,
          query: rawQuery,
          route: res.route,
          undoable: Boolean(res.undoable),
        });
        saved.push({ ...res, historyId: logged.historyId });
      } catch (err) {
        failed.push(item.summary || err?.message || 'item');
      }
    }

    if (saved.length > 0) {
      queryClient.invalidateQueries();
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'jarvis', count: saved.length } }));
      playLifeOsChime(saved[0].entityType === 'health' ? 'water' : saved[0].entityType === 'transaction' ? 'finance' : 'habit', 'signature');
      Haptics.success();
    }

    const spokenSummary =
      saved.length === 0
        ? 'Sorry, I could not save those items.'
        : saved.length === 1
        ? `Done! Logged ${saved[0].spokenLabel}.`
        : `Done! Logged ${saved.length} items: ${saved.slice(0, 3).map((s) => s.spokenLabel).join(', ')}.`;

    setHistory((prev) => [
      {
        id: `${Date.now()}`,
        kind: 'capture',
        query: rawQuery,
        saved,
        failed,
        reply: spokenSummary,
        undone: false,
      },
      ...prev,
    ].slice(0, 6));

    speakText(spokenSummary, () => {
      if (autoLoopRef.current && isOpenRef.current && (getNativeVoicePlugin() || SpeechRecognition)) {
        setTimeout(() => startListeningRef.current?.(), 350);
      }
    });
  }, [speakText, SpeechRecognition]);

  const handleUtterance = useCallback(async (rawText) => {
    const clean = String(rawText || '').trim();
    if (!clean) {
      setPhase('idle');
      return;
    }
    setTranscript(clean);
    setErrorMsg('');
    setPhase('thinking');
    Haptics.light();

    const intent = detectVoiceIntent(clean);

    try {
      if (intent === 'ask') {
        const res = await API.post('/ai/ask', { question: clean, contextDate: getLocalToday() });
        const ans = res.data?.result;
        if (!ans) throw new Error('No answer received.');

        playLifeOsChime('focus', 'signature');
        appendJarvisHistory({
          entityType: 'ask',
          label: ans.headline,
          query: clean,
          reply: ans.answer,
          route: '',
          undoable: false,
        });
        setHistory((prev) => [
          {
            id: `${Date.now()}`,
            kind: 'ask',
            query: clean,
            askResult: ans,
            reply: `${ans.headline}. ${ans.answer}`,
          },
          ...prev,
        ].slice(0, 6));

        speakText(`${ans.headline}. ${ans.answer}`, () => {
          if (autoLoopRef.current && isOpenRef.current && (getNativeVoicePlugin() || SpeechRecognition)) {
            setTimeout(() => startListeningRef.current?.(), 400);
          }
        });
        return;
      }

      // Action capture mode
      const res = await API.post('/ai/multi-capture', {
        text: clean,
        contextDate: getLocalToday(),
        preferredMode: 'any',
      });
      const items = Array.isArray(res.data?.items) ? res.data.items : [];
      if (items.length === 0) {
        setErrorMsg('No actionable items detected. Try phrasing it a bit more clearly.');
        setPhase('idle');
        return;
      }

      if (autoLogRef.current) {
        await executeItems(items, clean);
      } else {
        setPendingItems(items);
        setPhase('confirm');
        speakText(`Found ${items.length} ${items.length === 1 ? 'item' : 'items'}. Tap Confirm to save.`);
      }
    } catch (err) {
      const msg = err?.response?.data?.message || err.message || 'Jarvis hit an error.';
      setErrorMsg(msg);
      setPhase('idle');
      speakText('Sorry, something went wrong.');
    }
  }, [executeItems, speakText, SpeechRecognition]);

  const startListening = useCallback(async () => {
    const nativeVoice = getNativeVoicePlugin();

    // CRITICAL: On native Android APK, ALWAYS use native VoiceRecognizerPlugin (Google RecognizerIntent)
    // instead of WebView webkitSpeechRecognition (which throws SecurityException & crashes Android!)
    if (isNativeAndroid()) {
      if (!nativeVoice?.listen) {
        setErrorMsg('Voice engine unavailable on this APK. Type your command below!');
        setPhase('idle');
        return;
      }
      stopSpeech();
      stopListening();
      setErrorMsg('');
      setPendingItems([]);
      setTranscript('');
      setPhase('listening');
      Haptics.medium();
      try {
        const res = await nativeVoice.listen({
          language: langRef.current,
          prompt: 'Speak to Jarvis...',
        });
        if (!isOpenRef.current) return;
        const spoken = String(res?.text || '').trim();
        if (spoken) {
          setTranscript(spoken);
          handleUtterance(spoken);
        } else if (res?.unavailable || res?.error) {
          setErrorMsg(res.message || res.error || 'Voice input unavailable. Type below!');
          setPhase('idle');
        } else {
          setPhase('idle');
        }
      } catch {
        if (isOpenRef.current) {
          setErrorMsg('Could not open voice input. Type your command below!');
          setPhase('idle');
        }
      }
      return;
    }

    if (!SpeechRecognition) {
      setErrorMsg('Live microphone is not supported in this browser. Type your command below!');
      return;
    }
    stopSpeech();
    stopListening();
    setErrorMsg('');
    setPendingItems([]);
    lastTranscriptRef.current = '';
    setTranscript('');

    try {
      const rec = new SpeechRecognition();
      rec.lang = langRef.current;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        let interim = '';
        let finalStr = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) finalStr += chunk;
          else interim += chunk;
        }
        const combined = (finalStr || interim).trim();
        lastTranscriptRef.current = combined;
        setTranscript(combined);
      };

      rec.onerror = (event) => {
        stopAudioMeter();
        if (event.error === 'no-speech') {
          setPhase('idle');
          return;
        }
        if (event.error !== 'aborted') {
          setErrorMsg(`Mic error: ${event.error}`);
        }
        setPhase('idle');
      };

      rec.onend = () => {
        stopAudioMeter();
        recognitionRef.current = null;
        const captured = lastTranscriptRef.current.trim();
        lastTranscriptRef.current = '';
        if (captured && isOpenRef.current) {
          handleUtterance(captured);
        } else if (isOpenRef.current) {
          setPhase('idle');
        }
      };

      recognitionRef.current = rec;
      setPhase('listening');
      Haptics.medium();
      rec.start();
      startAudioMeter();
    } catch {
      setErrorMsg('Could not access microphone. Check browser permissions.');
      setPhase('idle');
    }
  }, [SpeechRecognition, stopSpeech, stopListening, stopAudioMeter, startAudioMeter, handleUtterance]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  // Auto-start listening cleanly on open; full cleanup on close
  useEffect(() => {
    if (!isOpen) {
      stopListening();
      stopSpeech();
      return undefined;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    playLifeOsChime('focus', 'gentle');

    // On native Android, let the user tap the orb once (avoids jarring popup on open & double-check stability)
    const t = setTimeout(() => {
      if (!isNativeAndroid() && SpeechRecognition) startListening();
    }, 260);

    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      stopListening();
      stopSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleOrbClick = () => {
    if (phase === 'listening') {
      stopListening();
      return;
    }
    if (phase === 'speaking') {
      stopSpeech();
      startListening();
      return;
    }
    if (phase === 'thinking') return;
    startListening();
  };

  const handleUndoTurn = async (turn) => {
    const undoables = (turn.saved || []).filter((s) => s.undoable);
    if (undoables.length === 0) return;
    let removed = 0;
    for (const s of undoables) {
      if (await undoAiSavedItem(s)) removed += 1;
    }
    if (removed > 0) {
      queryClient.invalidateQueries();
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'undo' } }));
      setHistory((prev) => prev.map((h) => (h.id === turn.id ? { ...h, undone: true } : h)));
      toast.info(`Undid ${removed} ${removed === 1 ? 'item' : 'items'}.`);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const val = manualInput.trim();
    if (!val || phase === 'thinking') return;
    setManualInput('');
    stopListening();
    stopSpeech();
    handleUtterance(val);
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const meta = STATE_META[phase] || STATE_META.idle;
  const orbScale =
    phase === 'listening'
      ? 1 + audioLevel * 0.24
      : phase === 'speaking'
      ? 1.08
      : phase === 'thinking'
      ? 1.04
      : 1;

  return createPortal(
    <AnimatePresence>
      <MotionDiv
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        role="dialog"
        aria-modal="true"
        aria-label="Jarvis Hands-Free Voice Mode"
        className="fixed inset-0 z-[10000] flex flex-col bg-[#060913]/96 backdrop-blur-2xl text-white overflow-hidden"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)',
        }}
      >
        {/* Ambient cosmic radial glow */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[18%] left-1/2 -translate-x-1/2 w-[380px] h-[380px] rounded-full blur-[90px] transition-all duration-500"
          style={{ background: meta.glow, opacity: 0.35 + audioLevel * 0.45 }}
        />

        {/* Top Control Bar */}
        <div className="relative z-10 px-4 sm:px-6 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
            <span className="text-[12.5px] font-bold tracking-[0.12em] uppercase text-white/90 truncate">
              Jarvis · LifeOS
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Language Pills */}
            <div className="flex items-center p-0.5 rounded-full bg-white/[0.08] border border-white/10">
              {VOICE_LANGS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => {
                    Haptics.selection();
                    setVoiceLang(l.code);
                  }}
                  className={`h-7 px-2 rounded-full text-[10.5px] font-bold transition-colors ${
                    voiceLang === l.code ? 'bg-[#5B67F1] text-white' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                Haptics.light();
                stopListening();
                stopSpeech();
                onClose?.();
                navigate('/jarvis');
              }}
              aria-label="Open Jarvis History and Undo page"
              title="View all Jarvis items & undo"
              className="w-8 h-8 rounded-full bg-white/[0.08] border border-white/10 text-white/80 hover:text-white inline-flex items-center justify-center transition-colors"
            >
              <History className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                Haptics.selection();
                if (speakReplies) stopSpeech();
                setSpeakReplies((v) => !v);
              }}
              aria-label={speakReplies ? 'Mute voice replies' : 'Enable voice replies'}
              className={`w-8 h-8 rounded-full border inline-flex items-center justify-center transition-colors ${
                speakReplies
                  ? 'bg-white/10 border-white/15 text-emerald-300'
                  : 'bg-white/[0.04] border-white/10 text-white/45'
              }`}
            >
              {speakReplies ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                Haptics.light();
                stopListening();
                stopSpeech();
                onClose?.();
              }}
              aria-label="Close Jarvis"
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center justify-center text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Orb + Live Transcript */}
        <div className="relative z-10 flex flex-col items-center justify-center px-6 pt-5 pb-3 shrink-0">
          <div className="relative flex items-center justify-center w-[168px] h-[168px] sm:w-[196px] sm:h-[196px]">
            {/* Outer audio-reactive ripple rings */}
            <MotionDiv
              animate={{
                scale: phase === 'listening' ? 1.15 + audioLevel * 0.42 : phase === 'speaking' ? [1.05, 1.28, 1.05] : 1.06,
                opacity: phase === 'idle' ? 0.18 : 0.38,
              }}
              transition={phase === 'speaking' ? { duration: 1.4, repeat: Infinity } : { duration: 0.12 }}
              className={`absolute inset-0 rounded-full bg-gradient-to-tr ${meta.ring} blur-md`}
            />
            <MotionDiv
              animate={{
                scale: phase === 'listening' ? 1.02 + audioLevel * 0.28 : phase === 'thinking' ? [1, 1.14, 1] : 1,
                rotate: phase === 'thinking' ? 360 : 0,
              }}
              transition={
                phase === 'thinking'
                  ? { duration: 2.2, repeat: Infinity, ease: 'linear' }
                  : { duration: 0.1 }
              }
              className={`absolute inset-4 rounded-full border border-white/25 bg-gradient-to-br ${meta.ring} opacity-35`}
            />

            {/* Main Clickable Neural Orb */}
            <MotionDiv
              animate={{ scale: orbScale }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              onClick={handleOrbClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleOrbClick(); }}
              aria-label={phase === 'listening' ? 'Stop listening' : 'Start listening'}
              className={`relative z-10 w-[108px] h-[108px] sm:w-[122px] sm:h-[122px] rounded-full bg-gradient-to-br ${meta.ring} shadow-[0_0_55px_rgba(91,103,241,0.55)] ring-2 ring-white/35 flex items-center justify-center cursor-pointer active:scale-95 transition-transform`}
            >
              {phase === 'thinking' ? (
                <Loader2 className="w-9 h-9 text-white animate-spin" />
              ) : phase === 'listening' ? (
                <Mic className="w-9 h-9 text-white drop-shadow-md" />
              ) : phase === 'speaking' ? (
                <Volume2 className="w-9 h-9 text-white drop-shadow-md" />
              ) : (
                <MicOff className="w-8 h-8 text-white/90" />
              )}
            </MotionDiv>
          </div>

          <div className="text-[12.5px] font-bold uppercase tracking-[0.14em] text-white/75 mt-2">
            {meta.label}
          </div>

          <div className="min-h-[44px] max-w-lg text-center mt-2 px-2">
            {transcript ? (
              <p className="text-[17px] sm:text-[19px] font-semibold text-white leading-snug">
                “{transcript}”
              </p>
            ) : (
              <p className="text-[13px] text-white/50">
                Try: “chai 40 cash, drank 500ml water, call Ganesh 5pm”
              </p>
            )}
          </div>

          {/* Mode Toggle Pills: Auto-Log + Continuous Loop */}
          <div className="flex items-center gap-2 mt-2.5 flex-wrap justify-center">
            <button
              type="button"
              onClick={() => { Haptics.selection(); setAutoLog((v) => !v); }}
              className={`h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                autoLog
                  ? 'bg-emerald-500/18 border-emerald-400/40 text-emerald-300'
                  : 'bg-white/[0.06] border-white/15 text-white/70'
              }`}
            >
              {autoLog ? <Zap className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
              <span>{autoLog ? 'Auto-Log ON' : 'Confirm First'}</span>
            </button>

            <button
              type="button"
              onClick={() => { Haptics.selection(); setAutoLoop((v) => !v); }}
              className={`h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                autoLoop
                  ? 'bg-cyan-500/18 border-cyan-400/40 text-cyan-300'
                  : 'bg-white/[0.06] border-white/15 text-white/70'
              }`}
            >
              <Repeat className="w-3 h-3" />
              <span>{autoLoop ? 'Hands-Free Loop' : 'Single Turn'}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="mt-2.5 px-3.5 py-2 rounded-xl bg-rose-500/18 border border-rose-400/35 text-[12px] font-medium text-rose-200 max-w-md text-center">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Middle Scrollable Feed: Confirm Cards, Live History, or Starter Chips */}
        <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 max-w-xl w-full mx-auto space-y-2.5 no-scrollbar">
          {/* Pending Confirmation Card (when Auto-Log is OFF) */}
          {phase === 'confirm' && pendingItems.length > 0 && (
            <div className="rounded-2xl bg-amber-500/12 border border-amber-400/35 p-3.5 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Confirm {pendingItems.length} {pendingItems.length === 1 ? 'item' : 'items'}
              </div>
              <div className="space-y-1.5">
                {pendingItems.map((it, idx) => (
                  <div key={idx} className="text-[13px] text-white/90 flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="truncate">{it.summary}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => executeItems(pendingItems, transcript)}
                  className="flex-1 h-9 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#060913] text-[12.5px] font-bold inline-flex items-center justify-center gap-1"
                >
                  <Check className="w-4 h-4" /> Confirm &amp; Save
                </button>
                <button
                  type="button"
                  onClick={() => { setPendingItems([]); setPhase('idle'); }}
                  className="h-9 px-4 rounded-full bg-white/10 text-white/80 text-[12.5px] font-semibold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Starter Quick Phrases (empty feed) */}
          {history.length === 0 && pendingItems.length === 0 && (
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {QUICK_PHRASES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    stopListening();
                    stopSpeech();
                    handleUtterance(p);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-[12px] font-medium text-white/85 transition-colors tap-scale"
                >
                  “{p}”
                </button>
              ))}
            </div>
          )}

          {/* Live Turn Feed */}
          {history.map((turn) => (
            <div
              key={turn.id}
              className="rounded-2xl bg-white/[0.07] border border-white/10 p-3.5 space-y-2"
            >
              <div className="text-[11.5px] text-white/55 truncate">You: “{turn.query}”</div>

              {turn.kind === 'ask' && turn.askResult ? (
                <div className="space-y-2">
                  <div className="text-[14px] font-bold text-white">{turn.askResult.headline}</div>
                  <p className="text-[12.5px] text-white/80 leading-relaxed">{turn.askResult.answer}</p>
                  {turn.askResult.metrics?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {turn.askResult.metrics.map((m, mi) => (
                        <span key={mi} className="px-2.5 py-1 rounded-xl bg-white/10 text-[11.5px] num">
                          <span className="text-white/60 mr-1">{m.label}:</span>
                          <span className="font-bold text-white">{m.value}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  {turn.askResult.links?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {turn.askResult.links.map((l) => (
                        <button
                          key={l.path}
                          type="button"
                          onClick={() => {
                            stopListening();
                            stopSpeech();
                            onClose?.();
                            navigate(l.path);
                          }}
                          className="h-7 px-2.5 rounded-full bg-[#5B67F1]/25 border border-[#5B67F1]/45 text-[11px] font-semibold text-[#C7D2FE] inline-flex items-center gap-1"
                        >
                          {l.label} <ArrowUpRight className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[12.5px] font-semibold ${turn.undone ? 'text-white/45 line-through' : 'text-emerald-300'}`}>
                      {turn.undone ? 'Undone' : `Logged ${turn.saved?.length || 0} item${turn.saved?.length === 1 ? '' : 's'}`}
                    </span>
                    {!turn.undone && turn.saved?.some((s) => s.undoable) && (
                      <button
                        type="button"
                        onClick={() => handleUndoTurn(turn)}
                        className="h-6 px-2 rounded-full bg-white/10 hover:bg-white/20 text-[10.5px] font-semibold text-white/80 inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Undo
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(turn.saved || []).map((s, si) => (
                      <span
                        key={si}
                        className={`px-2.5 py-1 rounded-xl bg-white/[0.08] text-[11.5px] font-medium ${turn.undone ? 'text-white/40 line-through' : 'text-white/90'}`}
                      >
                        ✓ {s.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Bottom Text Input Fallback */}
        <form
          onSubmit={handleManualSubmit}
          className="relative z-10 px-4 sm:px-6 pt-2.5 max-w-xl w-full mx-auto flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Or type command / question..."
            className="flex-1 h-11 px-4 rounded-full bg-white/[0.08] border border-white/15 focus:border-[#5B67F1] text-[13.5px] text-white placeholder:text-white/45 outline-none"
          />
          <button
            type="submit"
            disabled={!manualInput.trim() || phase === 'thinking'}
            aria-label="Send to Jarvis"
            className="w-11 h-11 rounded-full bg-gradient-to-br from-[#5B67F1] to-[#38BDF8] text-white inline-flex items-center justify-center shrink-0 disabled:opacity-40 tap-scale"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </MotionDiv>
    </AnimatePresence>,
    document.body
  );
};

export default JarvisVoiceOverlay;
