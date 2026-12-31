import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  Wallet, CheckSquare, CalendarCheck, StickyNote, Sparkles, Check, Loader2, Flag,
  CalendarDays, Target, ArrowLeft
} from 'lucide-react';
import API from '../../services/api';
import { queryClient } from '../../lib/queryClient';
import { useToast } from '../../context/ToastContext';
import useCategories from '../../hooks/useCategories';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { getTodayStr, getHabitTrackingType } from '../../utils/habitUtils';
import { Haptics } from '../../utils/haptics';
import { findMerchantSuggestion, rememberMerchant } from '../../utils/merchantMemory';
import { ResponsiveModal, SegmentedTabs, Button, Input, Select } from './ds';
import ModalBottomSheet from './ModalBottomSheet';
import QuickCaptureBar from './QuickCaptureBar';

const PASTEL_QUICK_TILES = [
  { id: 'task', label: 'Add Task', desc: 'To-do & priority', icon: CheckSquare, bg: 'bg-[#EEF0FF] dark:bg-[#5B67F1]/18', color: 'text-[#5B67F1] dark:text-[#98A0FB]' },
  { id: 'expense', label: 'Log Expense', desc: 'Cash, bank or income', icon: Wallet, bg: 'bg-[#ECFDF5] dark:bg-emerald-500/15', color: 'text-emerald-600 dark:text-emerald-300' },
  { id: 'note', label: 'Quick Note', desc: 'Ideas & reminders', icon: StickyNote, bg: 'bg-[#FFFBEB] dark:bg-amber-500/15', color: 'text-amber-600 dark:text-amber-300' },
  { id: 'event', label: 'Add Event', desc: 'Open Google Calendar', icon: CalendarDays, bg: 'bg-[#EFF6FF] dark:bg-sky-500/15', color: 'text-sky-600 dark:text-sky-300', route: '/calendar' },
  { id: 'habit', label: 'Log Habit', desc: 'Keep your streak alive', icon: CalendarCheck, bg: 'bg-[#F5F3FF] dark:bg-violet-500/15', color: 'text-violet-600 dark:text-violet-300' },
  { id: 'goal', label: 'Add Goal', desc: 'Track a milestone', icon: Target, bg: 'bg-[#FFF1F2] dark:bg-rose-500/15', color: 'text-rose-500 dark:text-rose-300', route: '/routine?tab=goals' },
];

const TABS = [
  { id: 'expense', label: 'Expense', icon: Wallet },
  { id: 'task', label: 'Task', icon: CheckSquare },
  { id: 'habit', label: 'Habit Log', icon: CalendarCheck },
  { id: 'note', label: 'Note', icon: StickyNote },
  { id: 'ai', label: 'AI Parse', icon: Sparkles },
];

const MOBILE_TABS = [
  { id: 'expense', label: 'Expense', icon: Wallet },
  { id: 'task', label: 'Task', icon: CheckSquare },
  { id: 'habit', label: 'Habit', icon: CalendarCheck },
  { id: 'note', label: 'Note', icon: StickyNote },
  { id: 'ai', label: 'AI Capture', icon: Sparkles },
];

const QUICK_AMOUNTS = [100, 500, 1000];

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isDesktop;
};

const notifyDataUpdated = (entityType, data) => {
  queryClient.invalidateQueries();
  window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType, data } }));
};

const SubmitHint = () => (
  <kbd className="hidden lg:inline-flex items-center gap-0.5 ml-1 px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-semibold leading-none">
    ⌘↵
  </kbd>
);

/**
 * QuickAddModal — Unified capture experience.
 * Desktop (lg+): spacious 2-column composer with smooth tab transitions & Cmd/Ctrl+Enter submit.
 * Mobile (< lg): native swipe-down ModalBottomSheet.
 */
const QuickAddModal = ({ isOpen, onClose, initialTab = 'expense', onSuccess }) => {
  const toast = useToast();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const isPhone = useMediaQuery('(max-width: 767px)');
  const todayStr = getTodayStr();
  const { expenseCategories, incomeCategories, bankAccounts } = useCategories();
  const formRef = useRef(null);
  const mobileAmountRef = useRef(null);

  const [tab, setTab] = useState(initialTab === 'menu' ? 'expense' : initialTab);
  const [phoneMenuOpen, setPhoneMenuOpen] = useState(
    () => isPhone && (!initialTab || initialTab === 'menu')
  );
  const [saving, setSaving] = useState(false);
  const [merchantAutoTag, setMerchantAutoTag] = useState('');

  // Expense / Income state
  const [tx, setTx] = useState({
    type: 'expense',
    scope: 'personal',
    title: '',
    amount: '',
    category: 'Food',
    paymentMode: 'Bank',
    bankAccountName: '',
    date: todayStr,
  });

  // Task state
  const [task, setTask] = useState({
    title: '',
    priority: 'Medium',
    dueDate: todayStr,
    isUrgent: false,
  });

  // Habit Log state
  const [habits, setHabits] = useState([]);
  const [habitsLoaded, setHabitsLoaded] = useState(false);
  const [selectedHabitId, setSelectedHabitId] = useState('');
  const [habitValue, setHabitValue] = useState('');
  const [habitNote, setHabitNote] = useState('');

  // Note state
  const [note, setNote] = useState({ title: '', content: '', tags: '' });

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab === 'menu' ? 'expense' : (initialTab || 'expense'));
      setPhoneMenuOpen(isPhone && (!initialTab || initialTab === 'menu'));
    }
  }, [isOpen, initialTab, isPhone]);

  // Fast mobile entry: focus amount field when Expense opens on touch device
  useEffect(() => {
    if (!isOpen || isDesktop || (isPhone && phoneMenuOpen) || tab !== 'expense') return undefined;
    const t = setTimeout(() => mobileAmountRef.current?.focus(), 180);
    return () => clearTimeout(t);
  }, [isOpen, isDesktop, isPhone, phoneMenuOpen, tab]);

  useEffect(() => {
    if (!isOpen || tab !== 'habit' || habitsLoaded) return undefined;
    let active = true;
    API.get('/habits')
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setHabits(list);
        setHabitsLoaded(true);
        if (list.length > 0 && !selectedHabitId) setSelectedHabitId(list[0]._id);
      })
      .catch(() => {
        if (active) setHabitsLoaded(true);
      });
    return () => { active = false; };
  }, [isOpen, tab, habitsLoaded, selectedHabitId]);

  // Global Cmd/Ctrl + Enter submit inside the open composer
  const handleComposerKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && tab !== 'ai') {
      e.preventDefault();
      formRef.current?.requestSubmit?.();
    }
  };

  const activeCategories = tx.type === 'income' ? incomeCategories : expenseCategories;
  const selectedHabit = habits.find((h) => h._id === selectedHabitId) || null;
  const selectedHabitType = selectedHabit ? getHabitTrackingType(selectedHabit) : 'boolean';

  const resetAndClose = (entityType, data) => {
    Haptics.success();
    notifyDataUpdated(entityType, data);
    onSuccess?.({ entityType, data });
    onClose?.();
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    const numericAmount = Number(tx.amount);
    if (!tx.title.trim() || !numericAmount || numericAmount <= 0 || saving) return;
    setSaving(true);
    try {
      const payload = {
        title: tx.title.trim(),
        amount: numericAmount,
        type: tx.type,
        scope: tx.scope,
        category: tx.category || activeCategories[0] || 'Other',
        paymentMode: tx.paymentMode,
        bankAccountName: tx.paymentMode === 'Bank' ? (tx.bankAccountName || bankAccounts[0] || null) : null,
        date: tx.date || todayStr,
      };
      const res = await API.post('/transactions', payload);
      rememberMerchant(payload);
      toast.success(`${tx.type === 'income' ? 'Income' : 'Expense'} saved.`);
      setMerchantAutoTag('');
      setTx({ ...tx, title: '', amount: '', date: todayStr });
      resetAndClose('transaction', res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!task.title.trim() || saving) return;
    setSaving(true);
    try {
      const res = await API.post('/tasks', {
        title: task.title.trim(),
        priority: task.priority,
        dueDate: task.dueDate || null,
        isUrgent: Boolean(task.isUrgent),
      });
      toast.success('Task added.');
      setTask({ title: '', priority: 'Medium', dueDate: todayStr, isUrgent: false });
      resetAndClose('task', res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add task.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHabit = async (e) => {
    e.preventDefault();
    if (!selectedHabit || saving) return;
    setSaving(true);
    try {
      const res =
        selectedHabitType === 'boolean' && !habitNote.trim()
          ? await API.put(`/habits/${selectedHabit._id}/toggle`, { date: todayStr })
          : await API.put(`/habits/${selectedHabit._id}/log`, {
              date: todayStr,
              value:
                selectedHabitType === 'target' || selectedHabitType === 'limit'
                  ? (habitValue === '' ? null : Number(habitValue))
                  : null,
              text: habitNote.trim(),
              completed: selectedHabitType === 'boolean' ? true : undefined,
            });
      toast.success(`Logged: ${selectedHabit.title}`);
      setHabitValue('');
      setHabitNote('');
      resetAndClose('habit', res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to log habit.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if ((!note.title.trim() && !note.content.trim()) || saving) return;
    setSaving(true);
    try {
      const parsedTags = note.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await API.post('/notes', {
        title: note.title.trim() || 'Quick Note',
        content: note.content.trim(),
        tags: parsedTags,
      });
      toast.success('Note saved.');
      setNote({ title: '', content: '', tags: '' });
      resetAndClose('note', res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAmountAdd = (delta) => {
    Haptics.light();
    setTx((prev) => {
      const current = parseFloat(prev.amount);
      const next = (Number.isFinite(current) && current > 0 ? current : 0) + delta;
      return { ...prev, amount: String(next) };
    });
  };

  // Compute mobile sticky footer CTA metadata
  const mobileCta = (() => {
    if (tab === 'expense') {
      const amt = Number(tx.amount);
      return {
        label: `Save ${tx.type === 'income' ? 'Income' : 'Expense'}${amt > 0 ? ` · ₹${amt.toLocaleString('en-IN')}` : ''}`,
        disabled: !tx.title.trim() || !amt || amt <= 0 || saving,
      };
    }
    if (tab === 'task') {
      return {
        label: 'Add Task',
        disabled: !task.title.trim() || saving,
      };
    }
    if (tab === 'habit') {
      if (!habitsLoaded || !selectedHabit) return null;
      return {
        label: selectedHabitType === 'boolean' && !habitNote.trim() ? 'Toggle Today' : 'Save Log',
        disabled: saving,
      };
    }
    if (tab === 'note') {
      return {
        label: 'Save Note',
        disabled: (!note.title.trim() && !note.content.trim()) || saving,
      };
    }
    return null;
  })();

  if (!isDesktop) {
    const showTileGrid = isPhone && phoneMenuOpen;

    const mobileFooter = !showTileGrid && mobileCta ? (
      <button
        type="submit"
        form="mobile-quick-add-form"
        disabled={mobileCta.disabled}
        className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#5B67F1] to-[#746CF5] hover:opacity-95 disabled:opacity-45 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 m-fab-shadow tap-scale transition-all"
      >
        {saving ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : <Check className="w-[18px] h-[18px]" strokeWidth={2.5} />}
        <span>{mobileCta.label}</span>
      </button>
    ) : null;

    if (showTileGrid) {
      return (
        <ModalBottomSheet
          isOpen={isOpen}
          onClose={onClose}
          title="Quick Add"
          subtitle="Choose what you want to create"
          maxHeight="max-h-[85dvh]"
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              {PASTEL_QUICK_TILES.map((tile) => {
                const IconComp = tile.icon;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => {
                      Haptics.light();
                      if (tile.route) {
                        onClose?.();
                        navigate(tile.route);
                        return;
                      }
                      setTab(tile.id);
                      setPhoneMenuOpen(false);
                    }}
                    className={`p-4 rounded-[22px] ${tile.bg} border border-black/[0.03] dark:border-white/[0.06] flex flex-col items-start text-left gap-3 tap-scale transition-transform`}
                  >
                    <span className={`w-11 h-11 rounded-[14px] bg-white/85 dark:bg-white/10 inline-flex items-center justify-center shadow-xs ${tile.color}`}>
                      <IconComp className="w-5 h-5" strokeWidth={2.2} />
                    </span>
                    <div>
                      <div className="text-[14px] font-bold text-ink leading-tight">{tile.label}</div>
                      <div className="text-[11px] text-ink-secondary mt-0.5 leading-snug">{tile.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                Haptics.selection();
                setTab('ai');
                setPhoneMenuOpen(false);
              }}
              className="w-full h-12 px-4 rounded-2xl bg-[#1A2138] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 tap-scale"
            >
              <Sparkles className="w-4 h-4 text-[#98A0FB]" />
              <span>AI Natural Capture (Gujarati / Hindi / English)</span>
            </button>
          </div>
        </ModalBottomSheet>
      );
    }

    return (
      <ModalBottomSheet
        isOpen={isOpen}
        onClose={onClose}
        title="Quick Add"
        subtitle="Log in under 4 seconds"
        footer={mobileFooter}
        maxHeight="max-h-[92dvh]"
      >
        <div className="space-y-4">
          {isPhone && (
            <button
              type="button"
              onClick={() => { Haptics.light(); setPhoneMenuOpen(true); }}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-subtle text-[12px] font-semibold text-ink-secondary tap-scale"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Actions
            </button>
          )}
          {/* Smooth Horizontal Pill Switcher with layoutId */}
          <div
            role="tablist"
            aria-label="Quick Add category"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1"
          >
            {MOBILE_TABS.map((item) => {
              const IconComp = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    Haptics.selection();
                    setTab(item.id);
                  }}
                  className={`relative shrink-0 min-h-[44px] px-3.5 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold transition-colors active:scale-[0.97] ${
                    isActive ? 'text-white' : 'bg-subtle text-ink-secondary'
                  }`}
                >
                  {isActive && (
                    <Motion.span
                      layoutId="mobile-quick-add-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-accent shadow-xs"
                    />
                  )}
                  <IconComp className="relative z-10 w-4 h-4" strokeWidth={2.2} />
                  <span className="relative z-10 whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <Motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
            >
              {/* EXPENSE / INCOME — Thumb-first */}
              {tab === 'expense' && (
                <form id="mobile-quick-add-form" onSubmit={handleSaveExpense} className="space-y-4">
                  {/* Type & Scope Switches */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="grid grid-cols-2 p-1 rounded-2xl bg-subtle border border-line">
                      {['expense', 'income'].map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            Haptics.selection();
                            setTx((prev) => ({
                              ...prev,
                              type,
                              category: (type === 'income' ? incomeCategories : expenseCategories)[0] || 'Other',
                            }));
                          }}
                          className={`min-h-[44px] rounded-xl text-[12.5px] font-semibold capitalize transition-all ${
                            tx.type === type
                              ? type === 'expense'
                                ? 'bg-surface text-negative shadow-xs border border-line'
                                : 'bg-surface text-positive shadow-xs border border-line'
                              : 'text-ink-muted'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 p-1 rounded-2xl bg-subtle border border-line">
                      {['personal', 'business'].map((scope) => (
                        <button
                          key={scope}
                          type="button"
                          onClick={() => {
                            Haptics.selection();
                            setTx((prev) => ({ ...prev, scope }));
                          }}
                          className={`min-h-[44px] rounded-xl text-[12.5px] font-semibold capitalize transition-all ${
                            tx.scope === scope
                              ? 'bg-surface text-ink shadow-xs border border-line'
                              : 'text-ink-muted'
                          }`}
                        >
                          {scope}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Oversized Centered ₹ Amount Hero */}
                  <div className="rounded-3xl bg-subtle/80 border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 px-4 py-4 transition-all">
                    <div className="flex items-center justify-center gap-1">
                      <span
                        className={`text-[28px] font-bold ${
                          tx.type === 'income' ? 'text-positive' : 'text-ink-muted'
                        }`}
                      >
                        ₹
                      </span>
                      <input
                        ref={mobileAmountRef}
                        type="text"
                        inputMode="decimal"
                        pattern="[0-9]*\.?[0-9]*"
                        placeholder="0"
                        value={tx.amount}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                          const parts = cleaned.split('.');
                          const val = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
                          setTx((prev) => ({ ...prev, amount: val }));
                        }}
                        aria-label="Amount in Rupees"
                        className="w-full max-w-[200px] bg-transparent text-center text-[38px] leading-none font-bold num text-ink placeholder:text-ink-muted/50 outline-none"
                      />
                    </div>

                    {/* 1-Tap Quick Amount Chips */}
                    <div className="mt-3.5 flex items-center justify-center gap-2">
                      {QUICK_AMOUNTS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => handleQuickAmountAdd(amt)}
                          className="min-h-[44px] px-4 rounded-full bg-surface border border-line text-[13px] font-semibold num text-ink hover:border-accent hover:text-accent active:scale-95 transition-all shadow-xs"
                        >
                          +{amt}
                        </button>
                      ))}
                      {Number(tx.amount) > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            Haptics.light();
                            setTx((prev) => ({ ...prev, amount: '' }));
                          }}
                          className="min-h-[44px] px-3 rounded-full text-[12px] font-medium text-ink-muted hover:text-negative active:scale-95 transition-all"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Horizontally Scrollable Category Pills */}
                  <div className="space-y-1.5">
                    <span className="block text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted px-0.5">
                      Category
                    </span>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
                      {activeCategories.map((cat) => {
                        const selected = tx.category === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              Haptics.selection();
                              setTx((prev) => ({ ...prev, category: cat }));
                            }}
                            className={`shrink-0 min-h-[44px] px-4 rounded-2xl text-[13px] font-semibold border transition-all active:scale-95 ${
                              selected
                                ? 'bg-accent border-accent text-white shadow-xs'
                                : 'bg-surface border-line text-ink-secondary'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Title */}
                  <div className="space-y-1.5">
                    <label htmlFor="mobile-tx-title" className="block text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted px-0.5">
                      What for?
                    </label>
                    <input
                      id="mobile-tx-title"
                      type="text"
                      required
                      placeholder="e.g. Fuel, Grocery, Client payment"
                      value={tx.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        const match = findMerchantSuggestion(val);
                        if (match && match.category) {
                          setTx((prev) => ({
                            ...prev,
                            title: val,
                            category: match.category,
                            scope: match.scope || prev.scope,
                            paymentMode: match.paymentMode || prev.paymentMode,
                            bankAccountName: match.paymentMode === 'Bank' && match.bankAccountName ? match.bankAccountName : prev.bankAccountName,
                            amount: !prev.amount && match.amount ? String(match.amount) : prev.amount,
                          }));
                          setMerchantAutoTag(`${match.category} · ${match.paymentMode === 'Bank' ? (match.bankAccountName || 'Bank') : 'Cash'}`);
                        } else {
                          setTx((prev) => ({ ...prev, title: val }));
                          if (merchantAutoTag) setMerchantAutoTag('');
                        }
                      }}
                      className="w-full h-12 px-4 rounded-2xl bg-surface border border-line text-[15px] text-ink placeholder:text-ink-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                    />
                    {merchantAutoTag && (
                      <span className="inline-block px-2 py-0.5 rounded-full bg-accent-soft text-accent text-[10.5px] font-bold">
                        Auto-filled · {merchantAutoTag}
                      </span>
                    )}
                  </div>

                  {/* Payment Mode + Date */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="grid grid-cols-2 p-1 rounded-2xl bg-subtle border border-line min-h-[52px]">
                      {[
                        { value: 'Bank', label: 'UPI' },
                        { value: 'Cash', label: 'Cash' },
                      ].map((m) => (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => {
                            Haptics.selection();
                            setTx((prev) => ({ ...prev, paymentMode: m.value }));
                          }}
                          className={`min-h-[44px] rounded-xl text-[13px] font-semibold transition-all ${
                            tx.paymentMode === m.value
                              ? 'bg-surface text-ink shadow-xs border border-line'
                              : 'text-ink-muted'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="date"
                      value={tx.date}
                      onChange={(e) => setTx((prev) => ({ ...prev, date: e.target.value }))}
                      aria-label="Transaction date"
                      className="min-h-[52px] px-3.5 rounded-2xl bg-surface border border-line text-[14px] num font-medium text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                    />
                  </div>

                  {/* Bank Account Pills */}
                  {tx.paymentMode === 'Bank' && bankAccounts.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
                      {bankAccounts.map((acc) => {
                        const selected = (tx.bankAccountName || bankAccounts[0]) === acc;
                        return (
                          <button
                            key={acc}
                            type="button"
                            onClick={() => {
                              Haptics.selection();
                              setTx((prev) => ({ ...prev, bankAccountName: acc }));
                            }}
                            className={`shrink-0 min-h-[44px] px-4 rounded-2xl text-[13px] font-semibold border transition-all active:scale-95 ${
                              selected
                                ? 'bg-accent-soft border-accent/40 text-accent'
                                : 'bg-surface border-line text-ink-secondary'
                            }`}
                          >
                            {acc}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </form>
              )}

              {/* TASK */}
              {tab === 'task' && (
                <form id="mobile-quick-add-form" onSubmit={handleSaveTask} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="mobile-task-title" className="block text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted px-0.5">
                      Task
                    </label>
                    <input
                      id="mobile-task-title"
                      type="text"
                      required
                      autoFocus
                      placeholder="e.g. Send client proposal follow-up"
                      value={task.title}
                      onChange={(e) => setTask((prev) => ({ ...prev, title: e.target.value }))}
                      className="w-full h-12 px-4 rounded-2xl bg-surface border border-line text-[15px] text-ink placeholder:text-ink-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted px-0.5">
                      Priority
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { value: 'High', activeClass: 'bg-negative-soft border-negative/40 text-negative' },
                        { value: 'Medium', activeClass: 'bg-warning-soft border-warning/40 text-warning' },
                        { value: 'Low', activeClass: 'bg-accent-soft border-accent/40 text-accent' },
                      ].map((p) => {
                        const selected = task.priority === p.value;
                        return (
                          <button
                            key={p.value}
                            type="button"
                            onClick={() => {
                              Haptics.selection();
                              setTask((prev) => ({ ...prev, priority: p.value }));
                            }}
                            className={`min-h-[44px] rounded-2xl border text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                              selected ? p.activeClass : 'bg-surface border-line text-ink-secondary'
                            }`}
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>{p.value}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="date"
                      value={task.dueDate}
                      onChange={(e) => setTask((prev) => ({ ...prev, dueDate: e.target.value }))}
                      aria-label="Due date"
                      className="h-12 px-3.5 rounded-2xl bg-surface border border-line text-[14px] num font-medium text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        Haptics.selection();
                        setTask((prev) => ({ ...prev, isUrgent: !prev.isUrgent }));
                      }}
                      className={`h-12 px-4 rounded-2xl border text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-95 ${
                        task.isUrgent
                          ? 'bg-negative-soft border-negative/40 text-negative'
                          : 'bg-surface border-line text-ink-secondary'
                      }`}
                    >
                      <span>{task.isUrgent ? 'Urgent On' : 'Mark Urgent'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* HABIT LOG */}
              {tab === 'habit' && (
                <form id="mobile-quick-add-form" onSubmit={handleSaveHabit} className="space-y-4">
                  {!habitsLoaded ? (
                    <div className="py-8 text-center text-[13px] text-ink-muted">Loading habits...</div>
                  ) : habits.length === 0 ? (
                    <div className="py-8 text-center text-[13.5px] text-ink-secondary">
                      No habits yet. Create one from the Habits tab.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <span className="block text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted px-0.5">
                          Select Habit
                        </span>
                        <div className="flex flex-col gap-1.5 max-h-[196px] overflow-y-auto no-scrollbar pr-0.5">
                          {habits.map((h) => {
                            const selected = h._id === selectedHabitId;
                            return (
                              <button
                                key={h._id}
                                type="button"
                                onClick={() => {
                                  Haptics.selection();
                                  setSelectedHabitId(h._id);
                                }}
                                className={`w-full min-h-[48px] px-4 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.985] ${
                                  selected
                                    ? 'bg-accent-soft border-accent/45 text-accent font-semibold'
                                    : 'bg-surface border-line text-ink'
                                }`}
                              >
                                <span className="text-[14px] truncate">{h.title}</span>
                                <span className="text-[11.5px] num text-ink-muted shrink-0">
                                  {h.streak || 0}d streak
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {(selectedHabitType === 'target' || selectedHabitType === 'limit') && (
                        <div className="space-y-1.5">
                          <label htmlFor="mobile-habit-val" className="block text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted px-0.5">
                            Value {selectedHabit?.unit ? `(${selectedHabit.unit})` : ''}
                          </label>
                          <input
                            id="mobile-habit-val"
                            type="text"
                            inputMode="decimal"
                            placeholder={selectedHabit?.dailyTarget ? `Target: ${selectedHabit.dailyTarget}` : 'Enter value'}
                            value={habitValue}
                            onChange={(e) => setHabitValue(e.target.value.replace(/[^0-9.]/g, ''))}
                            className="w-full h-14 px-4 rounded-2xl bg-subtle/80 border border-line text-center text-[26px] font-bold num text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all"
                          />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label htmlFor="mobile-habit-note" className="block text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted px-0.5">
                          Note (optional)
                        </label>
                        <input
                          id="mobile-habit-note"
                          type="text"
                          placeholder={selectedHabitType === 'text' ? 'e.g. 2.5L water, 25m IG' : 'Add a quick note'}
                          value={habitNote}
                          onChange={(e) => setHabitNote(e.target.value)}
                          className="w-full h-12 px-4 rounded-2xl bg-surface border border-line text-[15px] text-ink placeholder:text-ink-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                        />
                      </div>
                    </>
                  )}
                </form>
              )}

              {/* NOTE */}
              {tab === 'note' && (
                <form id="mobile-quick-add-form" onSubmit={handleSaveNote} className="space-y-3.5">
                  <input
                    type="text"
                    autoFocus
                    placeholder="Note title"
                    value={note.title}
                    onChange={(e) => setNote((prev) => ({ ...prev, title: e.target.value }))}
                    className="w-full h-12 px-4 rounded-2xl bg-surface border border-line text-[15px] font-semibold text-ink placeholder:text-ink-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                  />
                  <textarea
                    rows={4}
                    placeholder="Capture thoughts, snippets, or client chat notes..."
                    value={note.content}
                    onChange={(e) => setNote((prev) => ({ ...prev, content: e.target.value }))}
                    className="w-full px-4 py-3 rounded-2xl bg-surface border border-line text-[15px] text-ink placeholder:text-ink-muted outline-none resize-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                  />
                  <input
                    type="text"
                    placeholder="Tags (comma-separated: lead, idea)"
                    value={note.tags}
                    onChange={(e) => setNote((prev) => ({ ...prev, tags: e.target.value }))}
                    className="w-full h-12 px-4 rounded-2xl bg-surface border border-line text-[14px] text-ink placeholder:text-ink-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                  />
                </form>
              )}

              {/* AI CAPTURE */}
              {tab === 'ai' && (
                <QuickCaptureBar
                  compact
                  mobileNative
                  autoFocus
                  onSaved={({ entityType, data }) => resetAndClose(entityType, data)}
                />
              )}
            </Motion.div>
          </AnimatePresence>
        </div>
      </ModalBottomSheet>
    );
  }

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Quick Add"
      subtitle="Capture anything without leaving your workspace."
      size="lg"
    >
      <div className="space-y-5" onKeyDown={handleComposerKeyDown}>
        <SegmentedTabs
          tabs={TABS}
          activeTab={tab}
          onChange={setTab}
          layoutId="quick-add-modal-tabs"
          size="sm"
          fullWidth
          ariaLabel="Quick Add category"
        />

        <AnimatePresence mode="wait">
          <Motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
          >
            {tab === 'expense' && (
              <form ref={formRef} onSubmit={handleSaveExpense} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid grid-cols-2 p-0.5 rounded-[10px] bg-subtle border border-line">
                    {['expense', 'income'].map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() =>
                          setTx((prev) => ({
                            ...prev,
                            type,
                            category: (type === 'income' ? incomeCategories : expenseCategories)[0] || 'Other',
                          }))
                        }
                        className={`h-8 rounded-[8px] text-[12px] font-semibold capitalize transition-colors ${
                          tx.type === type
                            ? type === 'expense'
                              ? 'bg-surface text-negative shadow-xs border border-line'
                              : 'bg-surface text-positive shadow-xs border border-line'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 p-0.5 rounded-[10px] bg-subtle border border-line">
                    {['personal', 'business'].map((scope) => (
                      <button
                        key={scope}
                        type="button"
                        onClick={() => setTx((prev) => ({ ...prev, scope }))}
                        className={`h-8 rounded-[8px] text-[12px] font-semibold capitalize transition-colors ${
                          tx.scope === scope
                            ? 'bg-surface text-ink shadow-xs border border-line'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {scope}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  <Input
                    label={merchantAutoTag ? `Title · Auto (${merchantAutoTag})` : 'Title'}
                    required
                    placeholder="e.g. Petrol, Client payment, Grocery"
                    value={tx.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = findMerchantSuggestion(val);
                      if (match && match.category) {
                        setTx((prev) => ({
                          ...prev,
                          title: val,
                          category: match.category,
                          scope: match.scope || prev.scope,
                          paymentMode: match.paymentMode || prev.paymentMode,
                          bankAccountName: match.paymentMode === 'Bank' && match.bankAccountName ? match.bankAccountName : prev.bankAccountName,
                          amount: !prev.amount && match.amount ? String(match.amount) : prev.amount,
                        }));
                        setMerchantAutoTag(`${match.category} · ${match.paymentMode === 'Bank' ? (match.bankAccountName || 'Bank') : 'Cash'}`);
                      } else {
                        setTx((prev) => ({ ...prev, title: val }));
                        if (merchantAutoTag) setMerchantAutoTag('');
                      }
                    }}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Amount (₹)"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="450"
                      value={tx.amount}
                      onChange={(e) => setTx((prev) => ({ ...prev, amount: e.target.value }))}
                      inputClassName="num font-semibold"
                    />
                    <Input
                      label="Date"
                      type="date"
                      value={tx.date}
                      onChange={(e) => setTx((prev) => ({ ...prev, date: e.target.value }))}
                      inputClassName="num"
                    />
                  </div>
                </div>

                <div className={`grid grid-cols-1 gap-3.5 ${tx.paymentMode === 'Bank' && bankAccounts.length > 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
                  <Select
                    label="Category"
                    value={tx.category}
                    onChange={(e) => setTx((prev) => ({ ...prev, category: e.target.value }))}
                    options={activeCategories.map((c) => ({ value: c, label: c }))}
                  />
                  <Select
                    label="Payment Mode"
                    value={tx.paymentMode}
                    onChange={(e) => setTx((prev) => ({ ...prev, paymentMode: e.target.value }))}
                    options={[
                      { value: 'Bank', label: 'Bank / UPI' },
                      { value: 'Cash', label: 'Cash' },
                    ]}
                  />
                  {tx.paymentMode === 'Bank' && bankAccounts.length > 0 && (
                    <Select
                      label="Bank Account"
                      value={tx.bankAccountName || bankAccounts[0]}
                      onChange={(e) => setTx((prev) => ({ ...prev, bankAccountName: e.target.value }))}
                      options={bankAccounts.map((b) => ({ value: b, label: b }))}
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-line/70">
                  <span className="hidden lg:inline text-[11.5px] text-ink-muted">
                    Press ⌘/Ctrl + Enter to save quickly
                  </span>
                  <div className="flex items-center gap-2 ml-auto">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button type="submit" loading={saving} leftIcon={Check}>
                      Save {tx.type === 'income' ? 'Income' : 'Expense'}
                      <SubmitHint />
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {tab === 'task' && (
              <form ref={formRef} onSubmit={handleSaveTask} className="space-y-4">
                <Input
                  label="Task Title"
                  required
                  placeholder="e.g. Send client proposal follow-up"
                  value={task.title}
                  onChange={(e) => setTask((prev) => ({ ...prev, title: e.target.value }))}
                />

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 items-end">
                  <Select
                    label="Priority"
                    value={task.priority}
                    onChange={(e) => setTask((prev) => ({ ...prev, priority: e.target.value }))}
                    options={[
                      { value: 'High', label: 'High' },
                      { value: 'Medium', label: 'Medium' },
                      { value: 'Low', label: 'Low' },
                    ]}
                  />
                  <Input
                    label="Due Date"
                    type="date"
                    value={task.dueDate}
                    onChange={(e) => setTask((prev) => ({ ...prev, dueDate: e.target.value }))}
                    inputClassName="num"
                  />
                  <label className="h-11 md:h-10 px-3.5 rounded-[10px] border border-line bg-subtle/60 hover:bg-subtle inline-flex items-center gap-2 text-[13px] font-medium text-ink cursor-pointer select-none transition-colors">
                    <input
                      type="checkbox"
                      checked={task.isUrgent}
                      onChange={(e) => setTask((prev) => ({ ...prev, isUrgent: e.target.checked }))}
                      className="w-4 h-4 rounded accent-[var(--accent)]"
                    />
                    <span>Mark as urgent</span>
                  </label>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-line/70">
                  <span className="hidden lg:inline text-[11.5px] text-ink-muted">
                    Press ⌘/Ctrl + Enter to save quickly
                  </span>
                  <div className="flex items-center gap-2 ml-auto">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button type="submit" loading={saving} leftIcon={Check}>
                      Add Task
                      <SubmitHint />
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {tab === 'habit' && (
              <form ref={formRef} onSubmit={handleSaveHabit} className="space-y-4">
                {!habitsLoaded ? (
                  <div className="py-8 text-center text-[13px] text-ink-muted">Loading habits...</div>
                ) : habits.length === 0 ? (
                  <div className="py-8 text-center text-[13px] text-ink-secondary">
                    No habits created yet. Create your first habit on the Habits page.
                  </div>
                ) : (
                  <>
                    <div className={`grid grid-cols-1 gap-3.5 ${selectedHabitType === 'target' || selectedHabitType === 'limit' ? 'lg:grid-cols-2' : ''}`}>
                      <Select
                        label="Select Habit"
                        value={selectedHabitId}
                        onChange={(e) => setSelectedHabitId(e.target.value)}
                        options={habits.map((h) => ({ value: h._id, label: h.title }))}
                      />

                      {(selectedHabitType === 'target' || selectedHabitType === 'limit') && (
                        <Input
                          label={`Value ${selectedHabit?.unit ? `(${selectedHabit.unit})` : ''}`}
                          type="number"
                          step="0.1"
                          placeholder={selectedHabit?.dailyTarget ? `Target: ${selectedHabit.dailyTarget}` : 'Enter value'}
                          value={habitValue}
                          onChange={(e) => setHabitValue(e.target.value)}
                          inputClassName="num"
                        />
                      )}
                    </div>

                    <Input
                      label="Log Note (optional)"
                      placeholder={selectedHabitType === 'text' ? 'e.g. 2.5L water, 25m IG' : 'Optional note for today'}
                      value={habitNote}
                      onChange={(e) => setHabitNote(e.target.value)}
                    />

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-line/70">
                      <span className="hidden lg:inline text-[11.5px] text-ink-muted">
                        Press ⌘/Ctrl + Enter to log quickly
                      </span>
                      <div className="flex items-center gap-2 ml-auto">
                        <Button variant="secondary" onClick={onClose}>Cancel</Button>
                        <Button type="submit" loading={saving} leftIcon={Check}>
                          {selectedHabitType === 'boolean' && !habitNote.trim() ? 'Toggle Today' : 'Save Log'}
                          <SubmitHint />
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </form>
            )}

            {tab === 'note' && (
              <form ref={formRef} onSubmit={handleSaveNote} className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  <Input
                    label="Title"
                    placeholder="e.g. Lead call summary"
                    value={note.title}
                    onChange={(e) => setNote((prev) => ({ ...prev, title: e.target.value }))}
                  />
                  <Input
                    label="Tags (comma-separated)"
                    placeholder="lead, idea, finance"
                    value={note.tags}
                    onChange={(e) => setNote((prev) => ({ ...prev, tags: e.target.value }))}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="quick-note-content" className="block text-[12px] font-medium text-ink-secondary">
                    Content
                  </label>
                  <textarea
                    id="quick-note-content"
                    rows={4}
                    placeholder="Capture thoughts, snippets, or client chat notes..."
                    value={note.content}
                    onChange={(e) => setNote((prev) => ({ ...prev, content: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-[10px] bg-surface border border-line text-[14px] text-ink placeholder:text-ink-muted outline-none resize-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-line/70">
                  <span className="hidden lg:inline text-[11.5px] text-ink-muted">
                    Press ⌘/Ctrl + Enter to save quickly
                  </span>
                  <div className="flex items-center gap-2 ml-auto">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button type="submit" loading={saving} leftIcon={Check}>
                      Save Note
                      <SubmitHint />
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {tab === 'ai' && (
              <QuickCaptureBar
                compact
                onSaved={({ entityType, data }) => resetAndClose(entityType, data)}
              />
            )}
          </Motion.div>
        </AnimatePresence>
      </div>
    </ResponsiveModal>
  );
};

export default QuickAddModal;
