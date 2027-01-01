import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, Send, Loader2, ArrowUpRight, MessageSquareText,
  Mic, MicOff, AlertCircle, RotateCcw,
} from 'lucide-react';
import API from '../../services/api';
import { Haptics } from '../../utils/haptics';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';

const STARTER_QUESTIONS = [
  'Who owes me money in Khata?',
  'This month spend vs last month?',
  'My Flat total paid & remaining?',
  'Which habits dropped this week?',
  'Pending SIPs & IPO status?',
  'My health 7-day average?',
];

const TONE_CLS = {
  positive: 'bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
  negative: 'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
  accent: 'bg-[#EEF2FF] text-[#4B56EC] border-[#5B67F1]/25 dark:bg-[#5B67F1]/20 dark:text-[#A5B4FC] dark:border-[#5B67F1]/30',
  neutral: 'bg-subtle text-ink border-line',
};

const AskLifeOsPanel = ({ initialQuestion = '', onNavigate, mobile = false }) => {
  const { blurCls } = usePrivacyBlur();
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  const [question, setQuestion] = useState(initialQuestion);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsKey, setNeedsKey] = useState(false);
  const [history, setHistory] = useState([]); // latest first (up to 4)
  const [listening, setListening] = useState(false);

  const hasSpeech = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      clearTimeout(t);
      recognitionRef.current?.stop?.();
    };
  }, []);

  const ask = async (rawQ) => {
    const q = String(rawQ ?? question).trim();
    if (!q || loading) return;
    setError('');
    setNeedsKey(false);
    setLoading(true);
    Haptics.light();

    try {
      const todayKey = new Date().toLocaleDateString('en-CA');
      const res = await API.post('/ai/ask', { question: q, contextDate: todayKey });
      const entry = {
        id: `${Date.now()}`,
        question: q,
        result: res.data?.result,
        model: res.data?.model || '',
      };
      setHistory((prev) => [entry, ...prev].slice(0, 4));
      setQuestion('');
      Haptics.success();
    } catch (err) {
      const status = err?.response?.status;
      if (status === 503 && err?.response?.data?.configured === false) {
        setNeedsKey(true);
      }
      setError(err?.response?.data?.message || 'Could not answer right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuestion && initialQuestion.trim().length > 2) {
      ask(initialQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleVoice = () => {
    if (!hasSpeech) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript || '';
      if (spoken) {
        setQuestion(spoken);
        ask(spoken);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    Haptics.medium();
    rec.start();
  };

  return (
    <div className="space-y-3.5">
      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
        className={`flex items-center gap-2 p-2 rounded-2xl bg-subtle/80 border border-line focus-within:border-[#5B67F1] focus-within:ring-2 focus-within:ring-[#5B67F1]/15 transition-all ${
          mobile ? 'min-h-[52px]' : 'min-h-[46px]'
        }`}
      >
        <MessageSquareText className="w-4 h-4 text-[#5B67F1] ml-1.5 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about spend, Khata, Flat, habits, SIPs..."
          className="flex-1 min-w-0 bg-transparent text-[14px] text-ink placeholder:text-ink-muted outline-none"
        />
        {hasSpeech && (
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
            className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 transition-all tap-scale ${
              listening
                ? 'bg-rose-500 text-white animate-pulse'
                : 'bg-surface border border-line text-ink-secondary hover:text-ink'
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Ask LifeOS"
          className="h-8 px-3 rounded-xl bg-gradient-to-br from-[#4F5BEF] to-[#746CF5] text-white text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 disabled:opacity-45 tap-scale"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>

      {/* Starter Question Chips */}
      {history.length === 0 && !loading && (
        <div className="space-y-2">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink-muted px-0.5">
            Try asking (English / Hinglish / Gujarati)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQuestion(q);
                  ask(q);
                }}
                className="px-3 py-1.5 rounded-full bg-surface border border-line hover:border-[#5B67F1]/40 hover:bg-[#5B67F1]/[0.06] text-[12px] font-medium text-ink transition-colors tap-scale text-left"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="rounded-2xl bg-[#EEF2FF]/60 dark:bg-[#5B67F1]/10 border border-[#5B67F1]/20 p-4 flex items-center gap-3">
          <Loader2 className="w-4 h-4 text-[#5B67F1] animate-spin shrink-0" />
          <div className="text-[13px] font-medium text-ink">
            Analyzing your live Finance, Khata, Habits &amp; Projects...
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="rounded-2xl bg-rose-50/80 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 p-3.5 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-rose-700 dark:text-rose-300">{error}</p>
              {needsKey && (
                <Link
                  to="/settings?tab=ai"
                  onClick={() => onNavigate?.()}
                  className="inline-flex items-center gap-1 mt-1.5 text-[12px] font-semibold text-[#5B67F1] hover:underline"
                >
                  Open Settings → AI Keys <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Answers */}
      {history.length > 0 && (
        <div className="space-y-3">
          {history.map((entry, idx) => {
            const r = entry.result || {};
            return (
              <div
                key={entry.id}
                className={`rounded-2xl border p-4 space-y-3 ${
                  idx === 0
                    ? 'bg-surface border-[#5B67F1]/25 shadow-[0_8px_24px_-12px_rgba(91,103,241,0.22)]'
                    : 'bg-canvas border-line opacity-85'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5B67F1] dark:text-[#98A0FB] min-w-0">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">“{entry.question}”</span>
                  </div>
                  {idx === 0 && (
                    <button
                      type="button"
                      onClick={() => ask(entry.question)}
                      aria-label="Re-ask"
                      className="text-ink-muted hover:text-ink p-1 rounded-lg hover:bg-subtle shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div>
                  <h4 className="text-[14.5px] font-bold text-ink leading-snug">{r.headline}</h4>
                  <p className={`text-[13px] text-ink-secondary mt-1 leading-relaxed ${blurCls}`}>
                    {r.answer}
                  </p>
                </div>

                {Array.isArray(r.metrics) && r.metrics.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {r.metrics.map((m, mi) => (
                      <div
                        key={`${m.label}-${mi}`}
                        className={`px-2.5 py-1.5 rounded-xl border ${TONE_CLS[m.tone] || TONE_CLS.neutral}`}
                      >
                        <div className="text-[10px] font-semibold uppercase tracking-[0.05em] opacity-75">
                          {m.label}
                        </div>
                        <div className={`num text-[13.5px] font-bold leading-tight ${blurCls}`}>
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {Array.isArray(r.bullets) && r.bullets.length > 0 && (
                  <ul className="space-y-1.5">
                    {r.bullets.map((b, bi) => (
                      <li key={bi} className="flex items-start gap-2 text-[12.5px] text-ink-secondary leading-snug">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#5B67F1] shrink-0 mt-1.5" />
                        <span className={blurCls}>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {Array.isArray(r.links) && r.links.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {r.links.map((lnk) => (
                      <Link
                        key={`${lnk.path}-${lnk.label}`}
                        to={lnk.path}
                        onClick={() => {
                          Haptics.light();
                          onNavigate?.();
                        }}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-subtle hover:bg-[#EEF2FF] dark:hover:bg-[#5B67F1]/20 border border-line text-[11.5px] font-semibold text-ink hover:text-[#4B56EC] dark:hover:text-[#A5B4FC] transition-colors"
                      >
                        <span>{lnk.label}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AskLifeOsPanel;
