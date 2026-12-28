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
  habit: { label: 'Habit Log', icon: CalendarCheck, badge: 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300' },
  note: { label: 'Note', icon: StickyNote, badge: 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300' },
};

const EXAMPLES = {
  transaction: ['450 petrol UPI personal', '15000 client payment HDFC business'],
  task: ['client proposal follow-up tomorrow 11am', 'kal 10am GST return urgent'],
};

const QuickCaptureBar = ({
  preferredMode = 'any',
  compact = false,
  onApplyToForm,
  onSaved,
  placeholder = 'Type or speak: "450 petrol UPI" or "follow-up kal 11am"',
}) => {
  const toast = useToast();
  const [text, setText] = useState('');
  const [voiceLang, setVoiceLang] = useState('en-IN');
  const [listening, setListening] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [parsed, setParsed] = useState(null);
  const [configError, setConfigError] = useState('');
  const recognitionRef = useRef(null);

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
  const hints = EXAMPLES[preferredMode] || [...EXAMPLES.transaction.slice(0, 1), ...EXAMPLES.task.slice(0, 1)];

  return (
    <div className={`rounded-2xl border border-indigo-200/80 dark:border-indigo-800/60 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 dark:from-indigo-950/30 dark:via-slate-900 dark:to-violet-950/20 ${compact ? 'p-3' : 'p-3.5'} space-y-2.5`}>
      {/* Top label + voice language selector */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          <Sparkles size={13} />
          <span>AI Quick-Capture</span>
          <span className="hidden sm:inline text-[9px] font-bold text-slate-400 normal-case tracking-normal">
            EN · HI · Hinglish · ગુજરાતી
          </span>
        </div>

        <div className="flex items-center gap-0.5 bg-white/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-lg p-0.5">
          {VOICE_LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setVoiceLang(l.code)}
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold transition ${
                voiceLang === l.code
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title={`Voice language: ${l.code}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Input Row */}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/30"
        />
        <button
          type="button"
          onClick={toggleVoice}
          className={`p-2 rounded-xl border transition shrink-0 ${
            listening
              ? 'bg-rose-500 text-white border-rose-500 animate-pulse'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
          }`}
          title={listening ? 'Stop listening' : `Speak (${voiceLang})`}
          aria-label={listening ? 'Stop voice input' : 'Start voice input'}
        >
          {listening ? <MicOff size={16} /> : <Mic size={16} />}
        </button>
        <button
          type="button"
          onClick={() => parseInput()}
          disabled={!text.trim() || parsing}
          className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 transition active:scale-95"
        >
          {parsing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          <span>Parse</span>
        </button>
      </div>

      {/* Hint Chips */}
      {!parsed && !configError && (
        <div className="flex flex-wrap gap-1.5">
          {hints.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setText(sample);
                parseInput(sample);
              }}
              className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 transition"
            >
              “{sample}”
            </button>
          ))}
        </div>
      )}

      {/* Missing API Key Banner (Honest, Zero Fake Fallback) */}
      {configError && (
        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/60 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span>{configError}</span>
        </div>
      )}

      {/* Strict Structured Preview Card + 1-Tap Confirm */}
      {parsed && meta && (
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800/70 shadow-sm space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${meta.badge}`}>
                <MetaIcon size={11} /> {meta.label}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px] font-bold uppercase text-slate-500">
                {parsed.detectedLanguage}
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                {Math.round((parsed.confidence || 0) * 100)}%
              </span>
            </div>
            <button
              type="button"
              onClick={() => setParsed(null)}
              className="p-1 text-slate-400 hover:text-slate-600 rounded"
              aria-label="Clear preview"
            >
              <X size={13} />
            </button>
          </div>

          {/* Payload Detail Chips */}
          {parsed.entityType === 'transaction' && parsed.transaction && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-800 dark:text-slate-100">
              <span className={parsed.transaction.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}>
                {parsed.transaction.type === 'income' ? '+' : '-'}{formatCurrency(parsed.transaction.amount)}
              </span>
              <span>{parsed.transaction.title}</span>
              <span className="text-[11px] text-slate-500 font-semibold">
                {parsed.transaction.category} · {parsed.transaction.scope} · {parsed.transaction.paymentMode}
                {parsed.transaction.bankAccountName ? ` (${parsed.transaction.bankAccountName})` : ''} · {parsed.transaction.date}
              </span>
            </div>
          )}

          {parsed.entityType === 'task' && parsed.task && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-800 dark:text-slate-100">
              <span>{parsed.task.title}</span>
              <span className="text-[11px] text-slate-500 font-semibold">
                {parsed.task.priority}{parsed.task.isUrgent ? ' · Urgent' : ''} · Due {parsed.task.dueDate}
                {parsed.task.dueTime ? ` (${parsed.task.dueTime})` : ''}
              </span>
            </div>
          )}

          {parsed.entityType === 'habit' && parsed.habit && (
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {parsed.habit.habitTitle}
              <span className="ml-2 text-[11px] text-slate-500 font-semibold">
                {parsed.habit.value != null ? `Value: ${parsed.habit.value}` : parsed.habit.completed ? 'Done' : 'Not done'} · {parsed.habit.date}
                {!parsed.habit.habitId ? ' (no matching habit — saves as note)' : ''}
              </span>
            </div>
          )}

          {parsed.entityType === 'note' && parsed.note && (
            <div className="text-xs">
              <div className="font-bold text-slate-900 dark:text-white">{parsed.note.title}</div>
              <div className="text-[11px] text-slate-500 line-clamp-2">{parsed.note.content}</div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={confirming}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow-sm active:scale-95 transition"
            >
              {confirming ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
              <span>Confirm &amp; Save</span>
            </button>
            {canFillForm && (
              <button
                type="button"
                onClick={() => {
                  onApplyToForm(parsed);
                  setParsed(null);
                }}
                className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition"
              >
                <ArrowDownToLine size={12} />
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
