import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles, Mic, MicOff, Loader2, Check, X,
  Wallet, BookOpen, CheckSquare, CalendarCheck, StickyNote,
  ArrowDownToLine, AlertCircle, FolderKanban,
  Activity, ClipboardList, Target, Camera,
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/helpers';
import { Haptics } from '../../utils/haptics';
import ReceiptScannerModal from './ReceiptScannerModal';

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
  transaction: {
    label: 'Transaction',
    icon: Wallet,
    badge: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300',
  },
  khata: {
    label: 'Khata',
    icon: BookOpen,
    badge: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300',
  },
  task: {
    label: 'Task',
    icon: CheckSquare,
    badge: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300',
  },
  habit: {
    label: 'Habit Log',
    icon: CalendarCheck,
    badge: 'bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300',
  },
  health: {
    label: 'Health',
    icon: Activity,
    badge: 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300',
  },
  routine: {
    label: 'Routine',
    icon: ClipboardList,
    badge: 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300',
  },
  goal: {
    label: 'Goal',
    icon: Target,
    badge: 'bg-fuchsia-100 dark:bg-fuchsia-900/40 text-fuchsia-700 dark:text-fuchsia-300',
  },
  note: {
    label: 'Note',
    icon: StickyNote,
    badge: 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300',
  },
};

const KHATA_TYPE_LABEL = {
  receivable: 'You Gave (Will Get)',
  payable: 'You Owe (Will Give)',
  payment_in: 'Received Payment',
  payment_out: 'Paid Out',
};

const EXAMPLES = {
  transaction: ['chai 20 cash, petrol 500 icici', '15000 client payment HDFC business'],
  task: ['call Raj 11am, email invoice kal', 'kal 10am GST return urgent'],
  any: ['chai 20 cash, petrol 500 icici, call Raj 11am', 'got 5000 from Ramesh khata'],
};

const QuickCaptureBar = ({
  preferredMode = 'any',
  compact = false,
  mobileNative = false,
  autoFocus = false,
  initialQuery = '',
  onApplyToForm,
  onSaved,
  placeholder = 'Type or speak multiple items: "chai 20 cash, petrol 500 icici, call Raj 11am"',
}) => {
  const toast = useToast();
  const [text, setText] = useState(initialQuery);
  const [voiceLang, setVoiceLang] = useState('en-IN');
  const [listening, setListening] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [parsedItems, setParsedItems] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(() => new Set());
  const [configError, setConfigError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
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

  const setItemsAndSelectAll = (items) => {
    setParsedItems(items);
    setSelectedIdx(new Set(items.map((_, i) => i)));
  };

  const parseInput = async (overrideText) => {
    const query = (overrideText !== undefined ? overrideText : text).trim();
    if (!query || parsing) return;
    setParsing(true);
    setConfigError('');
    setParsedItems([]);
    setSelectedIdx(new Set());
    try {
      let items = [];
      try {
        const res = await API.post('/ai/multi-capture', {
          text: query,
          contextDate: getLocalToday(),
          preferredMode,
        });
        if (Array.isArray(res.data?.items) && res.data.items.length > 0) {
          items = res.data.items;
        }
      } catch (multiErr) {
        if (multiErr?.response?.status === 404 || multiErr?.response?.status === 405) {
          const single = await API.post('/ai/quick-capture', {
            text: query,
            contextDate: getLocalToday(),
            preferredMode,
          });
          if (single.data?.parsed) items = [single.data.parsed];
        } else {
          throw multiErr;
        }
      }
      if (items.length > 0) {
        Haptics.light();
        setItemsAndSelectAll(items);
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

  const toggleSelect = (idx) => {
    Haptics.selection();
    setSelectedIdx((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const removeItem = (idx) => {
    setParsedItems((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIdx((prev) => {
      const next = new Set();
      prev.forEach((i) => {
        if (i < idx) next.add(i);
        else if (i > idx) next.add(i - 1);
      });
      return next;
    });
  };

  const saveOneItem = async (item) => {
    const type = item.entityType;
    if (type === 'transaction' && item.transaction) {
      const tx = item.transaction;
      const res = await API.post('/transactions', {
        title: tx.title,
        amount: Number(tx.amount),
        type: tx.type,
        scope: tx.scope,
        category: tx.category,
        paymentMode: tx.paymentMode,
        bankAccountName: tx.paymentMode === 'Bank' ? (tx.bankAccountName || null) : null,
        projectId: tx.projectId || null,
        date: tx.date,
      });
      return { entityType: 'transaction', data: res.data, label: tx.title };
    }

    if (type === 'khata' && item.khata) {
      const kh = item.khata;
      let partyId = kh.partyId;
      if (!partyId) {
        const createdParty = await API.post('/khata', {
          name: kh.partyName,
          partyType: 'client',
        });
        partyId = createdParty.data?._id;
      }
      if (!partyId) throw new Error('Could not resolve Khata party.');
      const res = await API.post(`/khata/${partyId}/entries`, {
        entryType: kh.entryType,
        amount: Number(kh.amount),
        date: kh.date || getLocalToday(),
        note: kh.note || '',
        recordInFinance: Boolean(kh.recordInFinance),
        paymentMode: kh.paymentMode || 'Bank',
        bankAccountName: kh.paymentMode === 'Bank' ? (kh.bankAccountName || null) : null,
      });
      return { entityType: 'khata', data: res.data, label: kh.partyName };
    }

    if (type === 'task' && item.task) {
      const tk = item.task;
      const res = await API.post('/tasks', {
        title: tk.title,
        priority: tk.priority,
        isUrgent: Boolean(tk.isUrgent),
        dueDate: tk.dueDate,
        linkedGoal: tk.linkedGoalId || null,
      });
      return { entityType: 'task', data: res.data, label: tk.title };
    }

    if (type === 'habit' && item.habit) {
      const hb = item.habit;
      if (!hb.habitId) {
        const res = await API.post('/notes', {
          title: `Habit log: ${hb.habitTitle}`,
          content: `${hb.text || text}${hb.value != null ? ` (${hb.value})` : ''}`,
          tags: ['habit'],
        });
        return { entityType: 'note', data: res.data, label: hb.habitTitle };
      }
      const res = await API.put(`/habits/${hb.habitId}/log`, {
        date: hb.date || getLocalToday(),
        value: hb.value ?? null,
        text: hb.text || '',
        completed: hb.completed,
      });
      return { entityType: 'habit', data: res.data, label: hb.habitTitle };
    }

    if (type === 'health' && item.health) {
      const hl = item.health;
      const dateKey = hl.date || getLocalToday();
      const currentRes = await API.get(`/health/today?date=${encodeURIComponent(dateKey)}`).catch(() => ({ data: {} }));
      const cur = currentRes.data || {};
      const payload = { date: dateKey };
      if (hl.waterAddMl && hl.waterAddMl > 0) {
        payload.waterMl = (Number(cur.waterMl) || 0) + Number(hl.waterAddMl);
      }
      if (hl.sleepHours != null && hl.sleepHours > 0) payload.sleepHours = Number(hl.sleepHours);
      if (hl.steps != null && hl.steps > 0) payload.totalSteps = Number(hl.steps);
      if (hl.weight != null && hl.weight > 0) payload.weight = Number(hl.weight);
      if (hl.workoutMin && hl.workoutMin > 0) {
        const existingWorkouts = Array.isArray(cur.workouts) ? cur.workouts : [];
        payload.workouts = [
          ...existingWorkouts,
          {
            type: hl.workoutType || 'Gym',
            title: hl.note || `${hl.workoutType || 'Workout'} Session`,
            durationMin: Number(hl.workoutMin),
            intensity: 'Moderate',
          },
        ];
      }
      const res = await API.post('/health/today', payload);
      return { entityType: 'health', data: res.data, label: item.summary || 'Health log' };
    }

    if (type === 'routine' && item.routine) {
      const rt = item.routine;
      if (!rt.routineId) {
        const res = await API.post('/tasks', {
          title: rt.routineTitle,
          priority: 'Medium',
          dueDate: rt.date || getLocalToday(),
        });
        return { entityType: 'task', data: res.data, label: rt.routineTitle };
      }
      const res = await API.put(`/routines/${rt.routineId}/toggle`, { date: rt.date || getLocalToday() });
      return { entityType: 'routine', data: res.data, label: rt.routineTitle };
    }

    if (type === 'goal' && item.goal) {
      const gl = item.goal;
      const res = await API.post('/goals', {
        title: gl.title,
        type: gl.type || 'Short Term',
        lifeArea: gl.lifeArea || 'General',
        deadline: gl.type === 'Life Development' ? null : (gl.deadline || getLocalToday()),
        notes: gl.notes || '',
      });
      return { entityType: 'goal', data: res.data, label: gl.title };
    }

    if (type === 'note' && item.note) {
      const nt = item.note;
      const res = await API.post('/notes', {
        title: nt.title,
        content: nt.content,
        tags: nt.tags || [],
      });
      return { entityType: 'note', data: res.data, label: nt.title };
    }

    throw new Error('Parsed item payload is incomplete.');
  };

  const handleConfirmSaveAll = async () => {
    const targets = parsedItems.filter((_, idx) => selectedIdx.has(idx));
    if (targets.length === 0 || confirming) return;
    setConfirming(true);
    let okCount = 0;
    let lastSaved = null;
    const failed = [];

    for (const item of targets) {
      try {
        lastSaved = await saveOneItem(item);
        okCount += 1;
      } catch (err) {
        failed.push(item.summary || err.response?.data?.message || 'item');
      }
    }

    if (okCount > 0) {
      Haptics.success();
      if (okCount === 1 && lastSaved) {
        toast.success(`Saved ${lastSaved.entityType}: ${lastSaved.label}`);
      } else {
        toast.success(`Saved ${okCount} items in 1 tap!`);
      }
      if (onSaved) onSaved(lastSaved || { entityType: 'batch', count: okCount });
    }
    if (failed.length > 0) {
      toast.error(`Failed to save ${failed.length}: ${failed[0]}`);
    }

    if (failed.length === 0) {
      setText('');
      setParsedItems([]);
      setSelectedIdx(new Set());
    }
    setConfirming(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      parseInput();
    }
  };

  const singleItem = parsedItems.length === 1 ? parsedItems[0] : null;
  const canFillForm =
    Boolean(onApplyToForm && singleItem) &&
    ((preferredMode === 'transaction' && singleItem.entityType === 'transaction') ||
      (preferredMode === 'task' && singleItem.entityType === 'task'));
  const hints = EXAMPLES[preferredMode] || EXAMPLES.any;
  const selectedCount = parsedItems.reduce((n, _, i) => (selectedIdx.has(i) ? n + 1 : n), 0);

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
          <span>AI Multi-Capture</span>
          {!mobileNative && (
            <span className="hidden sm:inline text-[9px] font-semibold text-ink-muted normal-case tracking-normal">
              Finance, Khata, Tasks, Health, Routine, Goals
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              Haptics.light();
              setScannerOpen(true);
            }}
            title="Scan bill or receipt photo with AI"
            className={`inline-flex items-center gap-1 rounded-xl bg-surface border border-line text-ink-secondary hover:text-[#5B67F1] hover:border-[#5B67F1]/40 font-semibold transition-all tap-scale ${
              mobileNative ? 'px-2.5 h-8 text-[11px]' : 'px-2 py-1 text-[10px]'
            }`}
          >
            <Camera size={12} />
            <span>Scan Bill</span>
          </button>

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
              ? 'h-12 px-4 rounded-2xl text-[14.5px] font-medium'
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

      {/* Mobile full-width Parse button */}
      {mobileNative && parsedItems.length === 0 && (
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
          <span>{parsing ? 'Splitting items...' : 'Parse with AI'}</span>
        </button>
      )}

      {/* Hint Chips */}
      {parsedItems.length === 0 && !configError && (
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
                mobileNative ? 'min-h-[40px] px-3.5 text-[12px] font-medium' : 'text-[10.5px] font-medium px-2.5 py-1'
              }`}
            >
              “{sample}”
            </button>
          ))}
        </div>
      )}

      {/* Missing API Key Banner */}
      {configError && (
        <div className="flex items-start gap-2 p-3 rounded-2xl bg-warning-soft border border-warning/30 text-[12px] font-medium text-warning">
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>{configError}</span>
        </div>
      )}

      {/* Multi-Item Preview Stack + 1-Tap Confirm All */}
      {parsedItems.length > 0 && (
        <div className="p-3 rounded-2xl bg-surface border border-accent/35 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
              {parsedItems.length === 1 ? 'Ready to Save' : `${parsedItems.length} Items Detected`}
            </span>
            <button
              type="button"
              onClick={() => { setParsedItems([]); setSelectedIdx(new Set()); }}
              className="text-[11px] font-semibold text-ink-muted hover:text-ink"
            >
              Clear
            </button>
          </div>

          <div className="divide-y divide-line/80 rounded-xl border border-line/80 overflow-hidden bg-subtle/30">
            {parsedItems.map((item, idx) => {
              const meta = ENTITY_META[item.entityType] || ENTITY_META.note;
              const MetaIcon = meta.icon;
              const checked = selectedIdx.has(idx);

              return (
                <div
                  key={`${item.entityType}-${idx}`}
                  className={`p-3 flex items-start gap-2.5 transition-opacity ${checked ? 'opacity-100' : 'opacity-45'}`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(idx)}
                    aria-label={checked ? 'Exclude item' : 'Include item'}
                    className={`mt-0.5 w-5 h-5 rounded-md border-[1.75px] shrink-0 inline-flex items-center justify-center transition-colors ${
                      checked ? 'bg-accent border-accent text-white' : 'border-line bg-surface'
                    }`}
                  >
                    {checked && <Check size={12} strokeWidth={3} />}
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${meta.badge}`}>
                        <MetaIcon size={10} /> {meta.label}
                      </span>
                      {item.transaction?.projectId && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-[9.5px] font-bold uppercase">
                          <FolderKanban size={10} /> Project Linked
                        </span>
                      )}
                      {item.khata && !item.khata.partyId && (
                        <span className="px-1.5 py-0.5 rounded bg-subtle text-[9.5px] font-semibold text-ink-muted">
                          New party
                        </span>
                      )}
                    </div>

                    {item.entityType === 'transaction' && item.transaction && (
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[13.5px] font-semibold text-ink truncate">{item.transaction.title}</span>
                          <span className={`text-[14.5px] font-bold num shrink-0 ${item.transaction.type === 'income' ? 'text-positive' : 'text-negative'}`}>
                            {item.transaction.type === 'income' ? '+' : '-'}{formatCurrency(item.transaction.amount)}
                          </span>
                        </div>
                        <div className="text-[11px] text-ink-secondary">
                          {item.transaction.category} · {item.transaction.scope} · {item.transaction.paymentMode}
                          {item.transaction.bankAccountName ? ` (${item.transaction.bankAccountName})` : ''} · {item.transaction.date}
                        </div>
                      </div>
                    )}

                    {item.entityType === 'khata' && item.khata && (
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[13.5px] font-semibold text-ink truncate">{item.khata.partyName}</span>
                          <span className={`text-[14.5px] font-bold num shrink-0 ${
                            item.khata.entryType === 'payment_in' || item.khata.entryType === 'receivable'
                              ? 'text-positive'
                              : 'text-negative'
                          }`}>
                            {formatCurrency(item.khata.amount)}
                          </span>
                        </div>
                        <div className="text-[11px] text-ink-secondary">
                          {KHATA_TYPE_LABEL[item.khata.entryType] || item.khata.entryType}
                          {item.khata.recordInFinance ? ` · Also logs in ${item.khata.bankAccountName || item.khata.paymentMode}` : ' · Khata only'}
                        </div>
                      </div>
                    )}

                    {item.entityType === 'task' && item.task && (
                      <div>
                        <div className="text-[13.5px] font-semibold text-ink">{item.task.title}</div>
                        <div className="text-[11px] text-ink-secondary">
                          {item.task.priority}{item.task.isUrgent ? ' · Urgent' : ''} · Due {item.task.dueDate}
                          {item.task.dueTime ? ` (${item.task.dueTime})` : ''}
                        </div>
                      </div>
                    )}

                    {item.entityType === 'habit' && item.habit && (
                      <div>
                        <div className="text-[13.5px] font-semibold text-ink">{item.habit.habitTitle}</div>
                        <div className="text-[11px] text-ink-secondary">
                          {item.habit.value != null ? `Value: ${item.habit.value}` : item.habit.completed ? 'Done' : 'Not done'} · {item.habit.date}
                          {!item.habit.habitId ? ' (saves as note)' : ''}
                        </div>
                      </div>
                    )}

                    {item.entityType === 'health' && item.health && (
                      <div>
                        <div className="text-[13.5px] font-semibold text-ink">{item.summary}</div>
                        <div className="text-[11px] text-ink-secondary">
                          {[
                            item.health.waterAddMl ? `+${item.health.waterAddMl}ml water` : null,
                            item.health.sleepHours ? `${item.health.sleepHours}h sleep` : null,
                            item.health.steps ? `${item.health.steps} steps` : null,
                            item.health.workoutMin ? `${item.health.workoutMin}m ${item.health.workoutType || 'workout'}` : null,
                            item.health.weight ? `${item.health.weight} kg` : null,
                          ].filter(Boolean).join(' · ')} · {item.health.date}
                        </div>
                      </div>
                    )}

                    {item.entityType === 'routine' && item.routine && (
                      <div>
                        <div className="text-[13.5px] font-semibold text-ink">{item.routine.routineTitle}</div>
                        <div className="text-[11px] text-ink-secondary">
                          {item.routine.routineId ? 'Toggle daily block' : 'Saves as task'} · {item.routine.date}
                        </div>
                      </div>
                    )}

                    {item.entityType === 'goal' && item.goal && (
                      <div>
                        <div className="text-[13.5px] font-semibold text-ink">{item.goal.title}</div>
                        <div className="text-[11px] text-ink-secondary">
                          {item.goal.type}{item.goal.lifeArea ? ` · ${item.goal.lifeArea}` : ''}{item.goal.deadline ? ` · Due ${item.goal.deadline}` : ''}
                        </div>
                      </div>
                    )}

                    {item.entityType === 'note' && item.note && (
                      <div>
                        <div className="text-[13.5px] font-semibold text-ink">{item.note.title}</div>
                        <div className="text-[11.5px] text-ink-secondary line-clamp-2">{item.note.content}</div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="w-7 h-7 -mt-0.5 -mr-1 inline-flex items-center justify-center text-ink-muted hover:text-ink rounded-full hover:bg-subtle shrink-0"
                    aria-label="Remove item"
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className={`flex items-center gap-2 pt-0.5 ${mobileNative ? 'flex-col' : 'flex-wrap'}`}>
            <button
              type="button"
              onClick={handleConfirmSaveAll}
              disabled={confirming || selectedCount === 0}
              className={`flex items-center justify-center gap-1.5 bg-positive hover:opacity-95 disabled:opacity-50 text-white font-semibold shadow-sm active:scale-[0.98] transition-all ${
                mobileNative ? 'w-full h-12 rounded-2xl text-[14px]' : 'px-4 py-2 rounded-xl text-xs'
              }`}
            >
              {confirming ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              <span>
                {selectedCount <= 1 ? 'Confirm & Save' : `Confirm & Save All (${selectedCount})`}
              </span>
            </button>
            {canFillForm && (
              <button
                type="button"
                onClick={() => {
                  onApplyToForm(singleItem);
                  setParsedItems([]);
                  setSelectedIdx(new Set());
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

      <ReceiptScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onSaved={(tx) => {
          onSaved?.({ entityType: 'transaction', data: tx, label: tx?.title });
        }}
      />
    </div>
  );
};

export default QuickCaptureBar;
