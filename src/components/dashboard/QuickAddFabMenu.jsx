import React, { useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  Plus, X, Wallet, UserPlus, ClipboardList,
  Droplets, StickyNote, Loader2, Save
} from 'lucide-react';
import API from '../../services/api';
import { Haptics } from '../../utils/haptics';
import { useToast } from '../../context/ToastContext';

const LEAD_SOURCES = ['Cold Call', 'Upwork', 'Freelancer', 'LinkedIn #1', 'LinkedIn #2', 'Email', 'Referral', 'Other'];

const QuickAddFabMenu = ({
  onQuickExpense,
  onLogWaterOrIg,
  onLeadCreated,
  onTaskCreated,
  onNoteCreated
}) => {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [activeModal, setActiveModal] = useState(null); // 'lead' | 'task' | 'note'
  const [saving, setSaving] = useState(false);

  // Lead Form
  const [leadForm, setLeadForm] = useState({
    name: '', phone: '', source: 'Cold Call', nextFollowUpDate: '', notes: ''
  });

  // Business Task Form
  const [taskForm, setTaskForm] = useState({
    title: '', priority: 'Medium', dueDate: '', note: ''
  });

  // Quick Note Form
  const [noteForm, setNoteForm] = useState({
    title: '', content: ''
  });

  const closeAll = () => {
    setOpen(false);
    setActiveModal(null);
  };

  const actions = [
    {
      id: 'expense',
      label: 'Quick Expense',
      icon: Wallet,
      color: 'bg-rose-500 text-white',
      onClick: () => {
        setOpen(false);
        onQuickExpense?.();
      }
    },
    {
      id: 'lead',
      label: 'New Lead',
      icon: UserPlus,
      color: 'bg-emerald-500 text-white',
      onClick: () => {
        setOpen(false);
        setActiveModal('lead');
      }
    },
    {
      id: 'task',
      label: 'Business Task',
      icon: ClipboardList,
      color: 'bg-amber-500 text-white',
      onClick: () => {
        setOpen(false);
        setActiveModal('task');
      }
    },
    {
      id: 'water_ig',
      label: 'Log Water / IG',
      icon: Droplets,
      color: 'bg-sky-500 text-white',
      onClick: () => {
        setOpen(false);
        onLogWaterOrIg?.();
      }
    },
    {
      id: 'note',
      label: 'Quick Note',
      icon: StickyNote,
      color: 'bg-violet-500 text-white',
      onClick: () => {
        setOpen(false);
        setActiveModal('note');
      }
    }
  ];

  const handleSaveLead = async (e) => {
    e.preventDefault();
    if (!leadForm.name.trim() || saving) return;
    setSaving(true);
    try {
      const res = await API.post('/leads', {
        name: leadForm.name.trim(),
        phone: leadForm.phone.trim(),
        source: leadForm.source,
        stage: 'New',
        nextFollowUpDate: leadForm.nextFollowUpDate || null,
        notes: leadForm.notes.trim()
      });
      onLeadCreated?.(res.data);
      toast.success('Lead added!');
      setLeadForm({ name: '', phone: '', source: 'Cold Call', nextFollowUpDate: '', notes: '' });
      setActiveModal(null);
    } catch (err) {
      console.error(err);
      toast.error('Failed to add lead.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!taskForm.title.trim() || saving) return;
    setSaving(true);
    try {
      const res = await API.post('/routines', {
        title: taskForm.title.trim(),
        kind: 'general',
        category: 'General',
        priority: taskForm.priority,
        dueDate: taskForm.dueDate || null,
        note: taskForm.note.trim()
      });
      onTaskCreated?.(res.data);
      toast.success('Business task added!');
      setTaskForm({ title: '', priority: 'Medium', dueDate: '', note: '' });
      setActiveModal(null);
    } catch (err) {
      console.error(err);
      toast.error('Failed to add business task.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!noteForm.title.trim() || !noteForm.content.trim() || saving) return;
    setSaving(true);
    try {
      const res = await API.post('/notes', {
        title: noteForm.title.trim(),
        content: noteForm.content.trim(),
        color: 'bg-white',
        tags: ['Quick']
      });
      onNoteCreated?.(res.data);
      toast.success('Note saved!');
      setNoteForm({ title: '', content: '' });
      setActiveModal(null);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save note.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Backdrop Scrim when Speed-Dial is open */}
      <AnimatePresence>
        {open && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Speed-Dial Container (Mobile Only) */}
      <div
        className="fixed right-4 z-50 lg:hidden flex flex-col items-end gap-3"
        style={{
          bottom: 'calc(4.9rem + max(env(safe-area-inset-bottom, 0px), 0.75rem))',
        }}
      >
        <AnimatePresence>
          {open && (
            <div className="flex flex-col items-end gap-2.5 mb-1">
              {actions.map((action, idx) => {
                const Icon = action.icon;
                return (
                  <Motion.button
                    key={action.id}
                    type="button"
                    initial={{ opacity: 0, y: 16, scale: 0.85 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.85 }}
                    transition={{ delay: (actions.length - 1 - idx) * 0.03, type: 'spring', stiffness: 420, damping: 28 }}
                    onClick={() => {
                      Haptics.light();
                      action.onClick();
                    }}
                    className="flex items-center gap-2.5 active:scale-95 transition-transform"
                  >
                    <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold shadow-lg border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                      {action.label}
                    </span>
                    <span className={`w-11 h-11 rounded-2xl shadow-lg flex items-center justify-center ${action.color}`}>
                      <Icon size={19} />
                    </span>
                  </Motion.button>
                );
              })}
            </div>
          )}
        </AnimatePresence>

        {/* Primary FAB Toggle Button */}
        <button
          type="button"
          onClick={() => {
            Haptics.medium();
            setOpen((prev) => !prev);
          }}
          className={`w-14 h-14 rounded-2xl text-white shadow-xl flex items-center justify-center border border-white/20 transition-all active:scale-90 ${
            open
              ? 'bg-slate-900 dark:bg-slate-700 rotate-45'
              : 'bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-blue-600/35'
          }`}
          aria-label="Quick add menu"
        >
          <Plus size={26} strokeWidth={2.5} />
        </button>
      </div>

      {/* Quick Action Modals (Lead / Business Task / Note) */}
      <AnimatePresence>
        {activeModal && (
          <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeAll}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <Motion.div
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-t-[2rem] sm:rounded-[2rem] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-10"
              style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 1.5rem)' }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  {activeModal === 'lead' ? 'Add New Lead' : activeModal === 'task' ? 'New Business Task' : 'Quick Note'}
                </h3>
                <button type="button" onClick={closeAll} className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {activeModal === 'lead' && (
                <form onSubmit={handleSaveLead} className="space-y-3">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Lead / Client Name"
                    value={leadForm.name}
                    onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder="Phone / WhatsApp"
                      value={leadForm.phone}
                      onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                      className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
                    />
                    <select
                      value={leadForm.source}
                      onChange={(e) => setLeadForm({ ...leadForm, source: e.target.value })}
                      className="px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                    >
                      {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <input
                    type="date"
                    value={leadForm.nextFollowUpDate}
                    onChange={(e) => setLeadForm({ ...leadForm, nextFollowUpDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                    aria-label="Next follow-up date"
                  />
                  <textarea
                    rows={2}
                    placeholder="Lead chat / requirement summary..."
                    value={leadForm.notes}
                    onChange={(e) => setLeadForm({ ...leadForm, notes: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white outline-none resize-none"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Save Lead</span>
                  </button>
                </form>
              )}

              {activeModal === 'task' && (
                <form onSubmit={handleSaveTask} className="space-y-3">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="What needs to get done?"
                    value={taskForm.title}
                    onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={taskForm.priority}
                      onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                      className="px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                    >
                      <option value="High">High Priority</option>
                      <option value="Medium">Medium Priority</option>
                      <option value="Low">Low Priority</option>
                    </select>
                    <input
                      type="date"
                      value={taskForm.dueDate}
                      onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                      className="px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Optional note..."
                    value={taskForm.note}
                    onChange={(e) => setTaskForm({ ...taskForm, note: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Add Business Task</span>
                  </button>
                </form>
              )}

              {activeModal === 'note' && (
                <form onSubmit={handleSaveNote} className="space-y-3">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Note Title (e.g. Lead Chat Summary)"
                    value={noteForm.title}
                    onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
                  />
                  <textarea
                    rows={4}
                    required
                    placeholder="Write your note here..."
                    value={noteForm.content}
                    onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none resize-none"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Save Note</span>
                  </button>
                </form>
              )}
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default QuickAddFabMenu;
