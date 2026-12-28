import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, Trash2, Pencil, Save, X, CheckCircle2, Landmark,
  Calendar, Repeat, Loader2, ArrowRight, AlertCircle, Banknote, Briefcase
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { useToast } from '../../context/ToastContext';

const getCurrentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const IpoRecurringSection = ({ bankAccounts = [], expenseCategories = [], onTransactionCreated }) => {
  const toast = useToast();
  const currentMonthStr = getCurrentMonthStr();
  const todayDay = new Date().getDate();
  const defaultBank = bankAccounts[0] || '';

  const [recurring, setRecurring] = useState([]);
  const [sipCount, setSipCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [showRecForm, setShowRecForm] = useState(false);
  const [editRecId, setEditRecId] = useState(null);
  const [recForm, setRecForm] = useState({
    title: '', kind: 'bill', amount: '', category: 'Bills',
    scope: 'personal', paymentMode: 'Bank',
    bankAccountName: defaultBank, dayOfMonth: '5', notes: ''
  });
  const [savingRec, setSavingRec] = useState(false);
  const [confirmingRecId, setConfirmingRecId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const recRes = await API.get('/recurring');
      const all = Array.isArray(recRes.data) ? recRes.data : [];
      setSipCount(all.filter((r) => r.kind === 'sip').length);
      setRecurring(all.filter((r) => r.kind !== 'sip'));
    } catch (err) {
      console.error('Failed to load recurring bills:', err);
      toast.error('Failed to load recurring bills.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const active = recurring.filter((r) => r.isActive);
    const duePending = active.filter((r) => r.lastLoggedMonth !== currentMonthStr);
    const billTotal = active
      .filter((r) => r.kind === 'bill' || r.kind === 'subscription')
      .reduce((s, r) => s + r.amount, 0);
    const incomeTotal = active
      .filter((r) => r.kind === 'income')
      .reduce((s, r) => s + r.amount, 0);
    return { duePendingCount: duePending.length, billTotal, incomeTotal };
  }, [recurring, currentMonthStr]);

  const resetRecForm = () => {
    setEditRecId(null);
    setRecForm({
      title: '', kind: 'bill', amount: '', category: 'Bills',
      scope: 'personal', paymentMode: 'Bank',
      bankAccountName: defaultBank, dayOfMonth: '5', notes: ''
    });
    setShowRecForm(false);
  };

  const handleSaveRec = async (e) => {
    e.preventDefault();
    if (!recForm.title.trim() || !recForm.amount || Number(recForm.amount) <= 0 || savingRec) return;
    setSavingRec(true);
    try {
      const payload = {
        ...recForm,
        title: recForm.title.trim(),
        amount: Number(recForm.amount),
        dayOfMonth: Number(recForm.dayOfMonth) || 1,
        bankAccountName: recForm.paymentMode === 'Bank' ? (recForm.bankAccountName || defaultBank) : null
      };
      if (editRecId) {
        const res = await API.put(`/recurring/${editRecId}`, payload);
        setRecurring((prev) => prev.map((r) => (r._id === editRecId ? res.data : r)));
        toast.success('Recurring item updated.');
      } else {
        const res = await API.post('/recurring', payload);
        setRecurring((prev) => [...prev, res.data]);
        toast.success('Recurring bill added.');
      }
      resetRecForm();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to save recurring item.');
    } finally {
      setSavingRec(false);
    }
  };

  const startEditRec = (item) => {
    setEditRecId(item._id);
    setRecForm({
      title: item.title || '',
      kind: item.kind || 'bill',
      amount: String(item.amount || ''),
      category: item.category || 'Bills',
      scope: item.scope || 'personal',
      paymentMode: item.paymentMode || 'Bank',
      bankAccountName: item.bankAccountName || defaultBank,
      dayOfMonth: String(item.dayOfMonth || 1),
      notes: item.notes || ''
    });
    setShowRecForm(true);
  };

  const handleConfirmRec = async (item) => {
    setConfirmingRecId(item._id);
    try {
      const res = await API.post(`/recurring/${item._id}/confirm`, { month: currentMonthStr });
      setRecurring((prev) => prev.map((r) => (r._id === item._id ? res.data.item : r)));
      if (res.data.transaction && onTransactionCreated) {
        onTransactionCreated(res.data.transaction);
      }
      toast.success(`Logged "${item.title}" to Finance!`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to log recurring transaction.');
    } finally {
      setConfirmingRecId(null);
    }
  };

  const handleDeleteRec = async (id) => {
    if (!window.confirm('Delete this recurring bill?')) return;
    try {
      await API.delete(`/recurring/${id}`);
      setRecurring((prev) => prev.filter((r) => r._id !== id));
      toast.success('Deleted.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete.');
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900/60 rounded-[2rem] border border-slate-200 dark:border-slate-800 p-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        <p className="text-sm font-medium">Loading Recurring Bills...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Clean link banner to the single home for IPOs & SIPs */}
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-[2rem] p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-white/15 shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black leading-tight">
              IPOs &amp; SIP Schedules moved to Investor Cockpit
            </h3>
            <p className="text-xs sm:text-sm text-indigo-100 mt-0.5">
              Track Groww &amp; ICICI Direct holdings, Gold/Silver ETFs, Mainboard IPOs, and {sipCount} SIP {sipCount === 1 ? 'schedule' : 'schedules'} in one place.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/assets?tab=ipos"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-indigo-700 text-xs font-black shadow-sm hover:bg-indigo-50 transition"
          >
            <span>Mainboard IPOs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/assets?tab=sips"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 text-white border border-white/25 text-xs font-bold hover:bg-white/25 transition"
          >
            <span>SIP Schedules</span>
          </Link>
        </div>
      </div>

      {/* Regular Non-SIP Recurring Bills, Subscriptions & Income */}
      <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[2rem] overflow-hidden shadow-sm">
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl text-indigo-600 dark:text-indigo-400">
                <Repeat className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white leading-tight">
                  Recurring Bills &amp; Subscriptions
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  1-click &ldquo;Confirm &amp; Log&rdquo; each month on the due date
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => { resetRecForm(); setShowRecForm((v) => !v); }}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold shadow-sm hover:opacity-90 transition w-fit"
            >
              {showRecForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showRecForm ? 'Close' : 'Add Bill'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800/40">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Bills &amp; Subscriptions
              </div>
              <div className="text-xl font-black text-rose-900 dark:text-rose-200 mt-0.5">
                {formatCurrency(stats.billTotal)}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/40">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Recurring Income
              </div>
              <div className="text-xl font-black text-emerald-900 dark:text-emerald-200 mt-0.5">
                {formatCurrency(stats.incomeTotal)}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Pending This Month
              </div>
              <div className="text-xl font-black text-amber-900 dark:text-amber-200 mt-0.5">
                {stats.duePendingCount}
              </div>
            </div>
          </div>

          {showRecForm && (
            <form
              onSubmit={handleSaveRec}
              className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Title (e.g. WiFi Bill, Rent, SaaS)"
                  value={recForm.title}
                  onChange={(e) => setRecForm({ ...recForm, title: e.target.value })}
                  className="sm:col-span-2 px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
                />
                <select
                  value={recForm.kind}
                  onChange={(e) => {
                    const k = e.target.value;
                    setRecForm((prev) => ({
                      ...prev,
                      kind: k,
                      category: k === 'income' ? 'Salary' : 'Bills'
                    }));
                  }}
                  className="px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="bill">Monthly Bill</option>
                  <option value="subscription">Subscription</option>
                  <option value="income">Recurring Income</option>
                </select>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  placeholder="Amount ₹"
                  value={recForm.amount}
                  onChange={(e) => setRecForm({ ...recForm, amount: e.target.value })}
                  className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <select
                  value={recForm.category}
                  onChange={(e) => setRecForm({ ...recForm, category: e.target.value })}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                >
                  {expenseCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  <option value="Salary">Salary</option>
                  <option value="Business">Business</option>
                </select>

                <select
                  value={recForm.scope}
                  onChange={(e) => setRecForm({ ...recForm, scope: e.target.value })}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="personal">Personal</option>
                  <option value="business">Business</option>
                </select>

                <select
                  value={recForm.paymentMode}
                  onChange={(e) => setRecForm({ ...recForm, paymentMode: e.target.value })}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="Bank">Bank</option>
                  <option value="Cash">Cash</option>
                </select>

                {recForm.paymentMode === 'Bank' && bankAccounts.length > 0 ? (
                  <select
                    value={recForm.bankAccountName}
                    onChange={(e) => setRecForm({ ...recForm, bankAccountName: e.target.value })}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                  >
                    {bankAccounts.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="Bank (optional)"
                    disabled={recForm.paymentMode !== 'Bank'}
                    value={recForm.bankAccountName}
                    onChange={(e) => setRecForm({ ...recForm, bankAccountName: e.target.value })}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none disabled:opacity-40"
                  />
                )}

                <input
                  type="number"
                  min="1"
                  max="31"
                  required
                  placeholder="Day (1-31)"
                  value={recForm.dayOfMonth}
                  onChange={(e) => setRecForm({ ...recForm, dayOfMonth: e.target.value })}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
                  title="Due day of month (1-31)"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={resetRecForm} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRec}
                  className="flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-60"
                >
                  {savingRec ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{editRecId ? 'Update' : 'Save Bill'}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {recurring.length > 0 ? recurring.map((item) => {
            const isLoggedThisMonth = item.lastLoggedMonth === currentMonthStr;
            const isDueToday = !isLoggedThisMonth && item.dayOfMonth === todayDay;
            const isOverdue = !isLoggedThisMonth && item.dayOfMonth < todayDay;

            return (
              <div
                key={item._id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                  isLoggedThisMonth ? 'bg-emerald-50/30 dark:bg-emerald-900/10' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">{item.title}</span>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {item.kind}
                    </span>
                    {item.scope === 'business' && (
                      <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300">
                        Business
                      </span>
                    )}
                    {isLoggedThisMonth ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Logged ({currentMonthStr})
                      </span>
                    ) : isOverdue ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                        <AlertCircle className="w-3.5 h-3.5" /> Due Day {item.dayOfMonth} (Overdue)
                      </span>
                    ) : isDueToday ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                        <Calendar className="w-3.5 h-3.5" /> Due Today!
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                        <Calendar className="w-3 h-3" /> Day {item.dayOfMonth} every month
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500">
                    <span className="text-slate-900 dark:text-slate-200 font-black">{formatCurrency(item.amount)}</span>
                    <span className="inline-flex items-center gap-1">
                      {item.paymentMode === 'Cash' ? <Banknote className="w-3 h-3" /> : <Landmark className="w-3 h-3" />}
                      {item.paymentMode === 'Bank' ? (item.bankAccountName || 'Bank') : 'Cash'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isLoggedThisMonth && (
                    <button
                      type="button"
                      onClick={() => handleConfirmRec(item)}
                      disabled={confirmingRecId === item._id}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 disabled:opacity-60"
                    >
                      {confirmingRecId === item._id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>Confirm &amp; Log</span>
                    </button>
                  )}
                  <button type="button" onClick={() => startEditRec(item)} className="p-2 text-slate-400 hover:text-indigo-600 rounded-lg">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => handleDeleteRec(item._id)} className="p-2 text-slate-400 hover:text-rose-600 rounded-lg">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          }) : (
            <div className="p-10 text-center text-xs font-semibold text-slate-400">
              No recurring bills or subscriptions added yet. SIP schedules live in the Investor Cockpit (/assets?tab=sips).
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default IpoRecurringSection;
