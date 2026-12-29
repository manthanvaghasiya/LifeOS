import React, { useState, useEffect, useRef } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Wallet, CheckSquare, CalendarCheck, StickyNote, Sparkles, Check } from 'lucide-react';
import API from '../../services/api';
import { queryClient } from '../../lib/queryClient';
import { useToast } from '../../context/ToastContext';
import useCategories from '../../hooks/useCategories';
import { getTodayStr, getHabitTrackingType } from '../../utils/habitUtils';
import { Haptics } from '../../utils/haptics';
import { ResponsiveModal, SegmentedTabs, Button, Input, Select } from './ds';
import QuickCaptureBar from './QuickCaptureBar';

const TABS = [
  { id: 'expense', label: 'Expense', icon: Wallet },
  { id: 'task', label: 'Task', icon: CheckSquare },
  { id: 'habit', label: 'Habit Log', icon: CalendarCheck },
  { id: 'note', label: 'Note', icon: StickyNote },
  { id: 'ai', label: 'AI Parse', icon: Sparkles },
];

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
  const todayStr = getTodayStr();
  const { expenseCategories, incomeCategories, bankAccounts } = useCategories();
  const formRef = useRef(null);

  const [tab, setTab] = useState(initialTab);
  const [saving, setSaving] = useState(false);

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
    if (isOpen) setTab(initialTab || 'expense');
  }, [isOpen, initialTab]);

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
      const res = await API.post('/transactions', {
        title: tx.title.trim(),
        amount: numericAmount,
        type: tx.type,
        scope: tx.scope,
        category: tx.category || activeCategories[0] || 'Other',
        paymentMode: tx.paymentMode,
        bankAccountName: tx.paymentMode === 'Bank' ? (tx.bankAccountName || bankAccounts[0] || null) : null,
        date: tx.date || todayStr,
      });
      toast.success(`${tx.type === 'income' ? 'Income' : 'Expense'} saved.`);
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
                    label="Title"
                    required
                    placeholder="e.g. Petrol, Client payment, Grocery"
                    value={tx.title}
                    onChange={(e) => setTx((prev) => ({ ...prev, title: e.target.value }))}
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
