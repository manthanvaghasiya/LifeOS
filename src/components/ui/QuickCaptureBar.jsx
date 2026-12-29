import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles, Mic, MicOff, Loader2, Check, X,
  Wallet, CheckSquare, CalendarCheck, StickyNote,
  ArrowDownToLine, AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/helpers';
import { Haptics } from '../../utils/haptics';

const getLocalToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const VOICE_LANGS = [
  { code: 'en-IN', label: 'EN/HI' },
  { code: 'hi-IN', label: 'हिं' },
  { code: 'gu-IN', label: 'ગુજ' },
];

const ENTITY_META = {
  transaction: { label: 'Transaction', icon: Wallet, badge: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' },
  task: { label: 'Task', icon: CheckSquare, badge: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300' },
  habit: { label: 'Habit Log', icon: CalendarCheck, badge: 'bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300' },
  note: { label: 'Note', icon: StickyNote, badge: 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300' },
};

const EXAMPLES = {
  transaction: ['250 fuel UPI', '15000 client payment HDFC business'],
  task: ['call client 5pm', 'kal 10am GST return urgent'],
};

const QuickCaptureBar = ({
  preferredMode = 'any',
  compact = false,
  mobileNative = false,
  autoFocus = false,
  initialQuery = '',
  onApplyToForm,
  onSaved,
  placeholder = 'Type or speak: "250 fuel UPI" or "call client 5pm"',
}) => {
  const toast = useToast();
  const [text, setText] = useState(initialQuery);
  const [voiceLang, setVoiceLang] = useState('en-IN');
  const [listening, setListening] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [parsed, setParsed] = useState(null);
  const [configError, setConfigError] = useState('');
  const recognitionRef = useRef(null);
  const inputRef = useRef(null);
  const lastAutoParsedRef = useRef('');

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  useEffect(() => {
    if (!autoFocus) return undefined;
    const t = setTimeout(() => inputRef.current?.focus(), 80);
    return () => clearTimeout(t);
  }, [autoFocus]);

  const parseInput = async (overrideText) => {
    const query = (overrideText !== undefined ? overrideText : text).trim();
    if (!query || parsing) return;
    setParsing(true);
    setConfigError('');
    setParsed(null);
    try {
      const res = await API.post('/ai/quick-capture', {
        text: query,
        contextDate: getLocalToday(),
        preferredMode,
      });
      if (res.data?.parsed) {
        Haptics.light();
        setParsed(res.data.parsed);
      }
    } catch (err) {
      const status = err.response?.status;
      if (status === 503 && err.response?.data?.configured === false) {
        setConfigError(err.response.data.message);
      } else {
        toast.error(err.response?.data?.message || 'AI parsing failed.');
      }
    } finally {
      setParsing(false);
    }
  };

  useEffect(() => {
    const trimmed = initialQuery.trim();
    if (!trimmed || lastAutoParsedRef.current === trimmed) return undefined;
    lastAutoParsedRef.current = trimmed;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setText(trimmed);
        parseInput(trimmed);
      }
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const toggleVoice = () => {
    if (!SpeechRecognition) {
      toast.warning('Voice input is not supported on this browser. Try Chrome or Edge.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = voiceLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          setText(transcript.trim());
          parseInput(transcript.trim());
        }
      };
      rec.onerror = (event) => {
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          toast.error(`Voice error: ${event.error}`);
        }
        setListening(false);
      };
      rec.onend = () => setListening(false);

      recognitionRef.current = rec;
      Haptics.medium();
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      toast.error('Could not start microphone.');
    }
  };

  const handleConfirmSave = async () => {
    if (!parsed || confirming) return;
    setConfirming(true);
    try {
      const type = parsed.entityType;
      let savedRecord = null;

      if (type === 'transaction' && parsed.transaction) {
        const tx = parsed.transaction;
        const res = await API.post('/transactions', {
          title: tx.title,
          amount: Number(tx.amount),
          type: tx.type,
          scope: tx.scope,
          category: tx.category,
          paymentMode: tx.paymentMode,
          bankAccountName: tx.paymentMode === 'Bank' ? (tx.bankAccountName || null) : null,
          date: tx.date,
        });
        savedRecord = res.data;
        toast.success(`Saved ${tx.type}: ${tx.title} (${formatCurrency(tx.amount)})`);
      } else if (type === 'task' && parsed.task) {
        const tk = parsed.task;
        const res = await API.post('/tasks', {
          title: tk.title,
          priority: tk.priority,
          isUrgent: Boolean(tk.isUrgent),
          dueDate: tk.dueDate,
          linkedGoal: tk.linkedGoalId || null,
        });
        savedRecord = res.data;
        toast.success(`Task added: ${tk.title}`);
      } else if (type === 'habit' && parsed.habit) {
        const hb = parsed.habit;
        if (!hb.habitId) {
          toast.warning(`No matching habit found for "${hb.habitTitle}". Saving as a note instead.`);
          const res = await API.post('/notes', {
            title: `Habit log: ${hb.habitTitle}`,
            content: `${hb.text || text}${hb.value != null ? ` (${hb.value})` : ''}`,
            tags: ['habit'],
          });
          savedRecord = res.data;
        } else {
          const res = await API.put(`/habits/${hb.habitId}/log`, {
            date: hb.date || getLocalToday(),
            value: hb.value ?? null,
            text: hb.text || '',
            completed: hb.completed,
          });
          savedRecord = res.data;
          toast.success(`Habit logged: ${hb.habitTitle}`);
        }
      } else if (type === 'note' && parsed.note) {
        const nt = parsed.note;
        const res = await API.post('/notes', {
          title: nt.title,
          content: nt.content,
          tags: nt.tags || [],
        });
        savedRecord = res.data;
        toast.success(`Note saved: ${nt.title}`);
      } else {
        throw new Error('Parsed payload is incomplete.');
      }

      Haptics.medium();
      setText('');
      setParsed(null);
      if (onSaved) onSaved({ entityType: type, data: savedRecord });
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to save item.');
    } finally {
      setConfirming(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      parseInput();
    }
  };

  const meta = parsed ? (ENTITY_META[parsed.entityType] || ENTITY_META.note) : null;
  const MetaIcon = meta?.icon;
  const canFillForm =
    Boolean(onApplyToForm && parsed) &&
    ((preferredMode === 'transaction' && parsed.entityType === 'transaction') ||
      (preferredMode === 'task' && parsed.entityType === 'task'));
  const hints = EXAMPLES[preferredMode] || ['250 fuel UPI', 'call client 5pm', '15000 payment HDFC'];

  return (
    <div
      className={`rounded-2xl border border-line bg-subtle/60 ${
        mobileNative ? 'p-3.5 space-y-3.5' : compact ? 'p-3 space-y-2.5' : 'p-3.5 space-y-2.5'
      }`}
    >
      {/* Top label + voice language selector */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent">
          <Sparkles size={13} />
          <span>AI Capture</span>
          {!mobileNative && (
            <span className="hidden sm:inline text-[9px] font-semibold text-ink-muted normal-case tracking-normal">
              EN · HI · Hinglish · ગુજરાતી
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 bg-surface border border-line rounded-xl p-0.5">
          {VOICE_LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => {
                Haptics.selection();
                setVoiceLang(l.code);
              }}
              className={`rounded-[9px] font-semibold transition-all ${
                mobileNative ? 'px-2.5 h-8 text-[11px]' : 'px-1.5 py-0.5 text-[10px]'
              } ${
                voiceLang === l.code
                  ? 'bg-accent text-white shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
              title={`Voice language: ${l.code}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Input Row */}
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`flex-1 min-w-0 bg-surface border border-line text-ink placeholder:text-ink-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all ${
            mobileNative
              ? 'h-12 px-4 rounded-2xl text-[15px] font-medium'
              : 'px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold'
          }`}
        />
        <button
          type="button"
          onClick={toggleVoice}
          className={`border transition-all shrink-0 inline-flex items-center justify-center active:scale-95 ${
            mobileNative ? 'w-12 h-12 rounded-2xl' : 'p-2 rounded-xl'
          } ${
            listening
              ? 'bg-negative text-white border-negative animate-pulse'
              : 'bg-surface text-ink-secondary border-line hover:border-accent/50'
          }`}
          title={listening ? 'Stop listening' : `Speak (${voiceLang})`}
          aria-label={listening ? 'Stop voice input' : 'Start voice input'}
        >
          {listening ? <MicOff size={mobileNative ? 19 : 16} /> : <Mic size={mobileNative ? 19 : 16} />}
        </button>
        {!mobileNative && (
          <button
            type="button"
            onClick={() => parseInput()}
            disabled={!text.trim() || parsing}
            className="px-3 py-2 bg-accent hover:bg-accent-hover disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 transition active:scale-95"
          >
            {parsing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            <span>Parse</span>
          </button>
        )}
      </div>

      {/* Mobile full-width Parse button for thumb ergonomics */}
      {mobileNative && !parsed && (
        <button
          type="button"
          onClick={() => {
            Haptics.light();
            parseInput();
          }}
          disabled={!text.trim() || parsing}
          className="w-full h-12 bg-accent hover:bg-accent-hover disabled:opacity-45 text-white rounded-2xl text-[14px] font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
        >
          {parsing ? <Loader2 size={17} className="animate-spin" /> : <Sparkles size={17} />}
          <span>{parsing ? 'Understanding...' : 'Parse with AI'}</span>
        </button>
      )}

      {/* Hint Chips */}
      {!parsed && !configError && (
        <div className={mobileNative ? 'flex gap-2 overflow-x-auto no-scrollbar pb-0.5' : 'flex flex-wrap gap-1.5'}>
          {hints.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                Haptics.light();
                setText(sample);
                parseInput(sample);
              }}
              className={`shrink-0 rounded-full bg-surface border border-line text-ink-secondary hover:border-accent/60 hover:text-accent transition-all active:scale-95 ${
                mobileNative ? 'min-h-[44px] px-4 text-[12.5px] font-medium' : 'text-[10.5px] font-medium px-2.5 py-1'
              }`}
            >
              “{sample}”
            </button>
          ))}
        </div>
      )}

      {/* Missing API Key Banner (Honest, Zero Fake Fallback) */}
      {configError && (
        <div className="flex items-start gap-2 p-3 rounded-2xl bg-warning-soft border border-warning/30 text-[12px] font-medium text-warning">
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>{configError}</span>
        </div>
      )}

      {/* Strict Structured Preview Card + 1-Tap Confirm */}
      {parsed && meta && (
        <div className="p-3.5 rounded-2xl bg-surface border border-accent/35 shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase ${meta.badge}`}>
                <MetaIcon size={11} /> {meta.label}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-subtle text-[10px] font-semibold uppercase text-ink-muted">
                {parsed.detectedLanguage}
              </span>
              <span className="text-[10.5px] font-semibold text-ink-muted num">
                {Math.round((parsed.confidence || 0) * 100)}%
              </span>
            </div>
            <button
              type="button"
              onClick={() => setParsed(null)}
              className="w-8 h-8 -mt-1 -mr-1 inline-flex items-center justify-center text-ink-muted hover:text-ink rounded-full hover:bg-subtle transition"
              aria-label="Clear preview"
            >
              <X size={15} />
            </button>
          </div>

          {/* Payload Detail Chips */}
          {parsed.entityType === 'transaction' && parsed.transaction && (
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[15px] font-semibold text-ink truncate">{parsed.transaction.title}</span>
                <span className={`text-[18px] font-bold num shrink-0 ${parsed.transaction.type === 'income' ? 'text-positive' : 'text-negative'}`}>
                  {parsed.transaction.type === 'income' ? '+' : '-'}{formatCurrency(parsed.transaction.amount)}
                </span>
              </div>
              <div className="text-[12px] text-ink-secondary">
                {parsed.transaction.category} · {parsed.transaction.scope} · {parsed.transaction.paymentMode}
                {parsed.transaction.bankAccountName ? ` (${parsed.transaction.bankAccountName})` : ''} · {parsed.transaction.date}
              </div>
            </div>
          )}

          {parsed.entityType === 'task' && parsed.task && (
            <div className="space-y-1">
              <div className="text-[15px] font-semibold text-ink">{parsed.task.title}</div>
              <div className="text-[12px] text-ink-secondary">
                {parsed.task.priority}{parsed.task.isUrgent ? ' · Urgent' : ''} · Due {parsed.task.dueDate}
                {parsed.task.dueTime ? ` (${parsed.task.dueTime})` : ''}
              </div>
            </div>
          )}

          {parsed.entityType === 'habit' && parsed.habit && (
            <div className="space-y-1">
              <div className="text-[15px] font-semibold text-ink">{parsed.habit.habitTitle}</div>
              <div className="text-[12px] text-ink-secondary">
                {parsed.habit.value != null ? `Value: ${parsed.habit.value}` : parsed.habit.completed ? 'Done' : 'Not done'} · {parsed.habit.date}
                {!parsed.habit.habitId ? ' (no matching habit — saves as note)' : ''}
              </div>
            </div>
          )}

          {parsed.entityType === 'note' && parsed.note && (
            <div className="space-y-0.5">
              <div className="text-[15px] font-semibold text-ink">{parsed.note.title}</div>
              <div className="text-[12.5px] text-ink-secondary line-clamp-2">{parsed.note.content}</div>
            </div>
          )}

          <div className={`flex items-center gap-2 pt-1 ${mobileNative ? 'flex-col' : 'flex-wrap'}`}>
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={confirming}
              className={`flex items-center justify-center gap-1.5 bg-positive hover:opacity-95 disabled:opacity-60 text-white font-semibold shadow-sm active:scale-[0.98] transition-all ${
                mobileNative ? 'w-full h-12 rounded-2xl text-[14px]' : 'px-3.5 py-2 rounded-xl text-xs'
              }`}
            >
              {confirming ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              <span>Confirm &amp; Save</span>
            </button>
            {canFillForm && (
              <button
                type="button"
                onClick={() => {
                  onApplyToForm(parsed);
                  setParsed(null);
                }}
                className={`flex items-center justify-center gap-1 bg-subtle hover:bg-line/70 text-ink-secondary font-semibold transition-all ${
                  mobileNative ? 'w-full h-11 rounded-2xl text-[13px]' : 'px-3 py-2 rounded-xl text-xs'
                }`}
              >
                <ArrowDownToLine size={13} />
                <span>Fill Form</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default QuickCaptureBar;
