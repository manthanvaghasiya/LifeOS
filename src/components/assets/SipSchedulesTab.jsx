import React, { useMemo, useState } from 'react';
import {
  Plus, Pencil, Trash2, CheckCircle2, Calendar, Landmark,
  AlertCircle, Save, X, Loader2, Link2, Repeat
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/helpers';
import {
  BROKER_BADGE_STYLES,
  FUND_CATEGORIES,
  SIP_BROKERS,
  getLocalMonthStr,
} from './assetConstants';
import ConfirmSipModal from './ConfirmSipModal';

const SipSchedulesTab = ({ sips = [], setSips, assets = [], bankAccounts = [], onAssetSynced }) => {
  const toast = useToast();
  const currentMonthStr = getLocalMonthStr();
  const todayDay = new Date().getDate();
  const defaultBank = bankAccounts[0] || '';

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [brokerFilter, setBrokerFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [quickConfirmId, setQuickConfirmId] = useState(null);

  const [form, setForm] = useState({
    title: '',
    amount: '',
    fundCategory: 'Index',
    broker: 'Groww',
    linkedAssetId: '',
    investmentType: 'SIP',
    bankAccountName: defaultBank,
    dayOfMonth: '5',
    notes: '',
  });

  const assetById = useMemo(() => {
    const map = {};
    assets.forEach((a) => { map[a._id] = a; });
    return map;
  }, [assets]);

  const categoryTotals = useMemo(() => {
    const map = {};
    sips.filter((s) => s.isActive !== false).forEach((s) => {
      const key = s.fundCategory || 'Other';
      map[key] = (map[key] || 0) + (Number(s.amount) || 0);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [sips]);

  const filteredSips = useMemo(() => {
    return sips.filter((s) => {
      if (categoryFilter !== 'All' && (s.fundCategory || 'Other') !== categoryFilter) return false;
      if (brokerFilter !== 'All' && (s.broker || 'Groww') !== brokerFilter) return false;
      return true;
    });
  }, [sips, categoryFilter, brokerFilter]);

  const resetForm = () => {
    setEditId(null);
    setForm({
      title: '',
      amount: '',
      fundCategory: 'Index',
      broker: 'Groww',
      linkedAssetId: '',
      investmentType: 'SIP',
      bankAccountName: defaultBank,
      dayOfMonth: '5',
      notes: '',
    });
    setShowForm(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.amount || Number(form.amount) <= 0 || saving) return;
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        kind: 'sip',
        amount: Number(form.amount),
        category: 'Investment',
        investmentType: form.investmentType || 'SIP',
        fundCategory: form.fundCategory,
        broker: form.broker,
        linkedAssetId: form.linkedAssetId || null,
        scope: 'personal',
        paymentMode: 'Bank',
        bankAccountName: form.bankAccountName || defaultBank || null,
        dayOfMonth: Number(form.dayOfMonth) || 1,
        notes: form.notes.trim(),
      };
      if (editId) {
        const res = await API.put(`/recurring/${editId}`, payload);
        setSips((prev) => prev.map((s) => (s._id === editId ? res.data : s)));
        toast.success('SIP schedule updated.');
      } else {
        const res = await API.post('/recurring', payload);
        setSips((prev) => [...prev, res.data]);
        toast.success('SIP schedule added.');
      }
      resetForm();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to save SIP.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (sip) => {
    setEditId(sip._id);
    setForm({
      title: sip.title || '',
      amount: String(sip.amount || ''),
      fundCategory: sip.fundCategory || 'Other',
      broker: sip.broker || 'Groww',
      linkedAssetId: sip.linkedAssetId || '',
      investmentType: sip.investmentType || 'SIP',
      bankAccountName: sip.bankAccountName || defaultBank,
      dayOfMonth: String(sip.dayOfMonth || 5),
      notes: sip.notes || '',
    });
    setShowForm(true);
  };

  const handleConfirm = async (sip, payload) => {
    try {
      const res = await API.post(`/recurring/${sip._id}/confirm`, payload);
      setSips((prev) => prev.map((s) => (s._id === sip._id ? res.data.item : s)));
      if (res.data.updatedAsset && onAssetSynced) {
        onAssetSynced(res.data.updatedAsset);
      }
      toast.success(
        res.data.updatedAsset
          ? `Logged "${sip.title}" & synced holding!`
          : `Logged "${sip.title}" to Finance!`
      );
      return true;
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to log SIP.');
      return false;
    }
  };

  const handleClickConfirm = async (sip) => {
    if (sip.linkedAssetId && assetById[sip.linkedAssetId]) {
      setConfirmTarget(sip);
      return;
    }
    setQuickConfirmId(sip._id);
    await handleConfirm(sip, { month: currentMonthStr, syncHolding: false });
    setQuickConfirmId(null);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this SIP schedule?')) return;
    try {
      await API.delete(`/recurring/${id}`);
      setSips((prev) => prev.filter((s) => s._id !== id));
      toast.success('SIP deleted.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete SIP.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Category Summary Chips */}
      {categoryTotals.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {categoryTotals.map(([cat, total]) => (
            <div
              key={cat}
              className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                {cat}
              </div>
              <div className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(total)}<span className="text-[10px] font-semibold text-slate-400"> /mo</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Toolbar & Add Form */}
      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400">
                <Repeat size={18} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">Recurring SIP Schedules</h3>
                <p className="text-xs text-slate-500">Index, Mid-Cap, Flexi-Cap, Liquid funds with opt-in holding sync</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (showForm) resetForm();
                else setShowForm(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold shadow-sm w-fit"
            >
              {showForm ? <X size={14} /> : <Plus size={14} />}
              <span>{showForm ? 'Close' : 'Add SIP'}</span>
            </button>
          </div>

          {showForm && (
            <form
              onSubmit={handleSave}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  required
                  type="text"
                  placeholder="SIP Name (e.g. UTI Nifty 50 Index)"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="sm:col-span-2 px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
                />
                <input
                  required
                  type="number"
                  min="1"
                  step="any"
                  placeholder="Amount ₹"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
                />
                <input
                  required
                  type="number"
                  min="1"
                  max="31"
                  placeholder="Due Day (1-31)"
                  value={form.dayOfMonth}
                  onChange={(e) => setForm({ ...form, dayOfMonth: e.target.value })}
                  className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <select
                  value={form.fundCategory}
                  onChange={(e) => setForm({ ...form, fundCategory: e.target.value })}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                >
                  {FUND_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>

                <select
                  value={form.broker}
                  onChange={(e) => setForm({ ...form, broker: e.target.value })}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                >
                  {SIP_BROKERS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>

                {bankAccounts.length > 0 ? (
                  <select
                    value={form.bankAccountName}
                    onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                  >
                    {bankAccounts.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="Bank Mandate (e.g. Kotak)"
                    value={form.bankAccountName}
                    onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
                  />
                )}

                <select
                  value={form.linkedAssetId}
                  onChange={(e) => setForm({ ...form, linkedAssetId: e.target.value })}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                  title="Optional: auto-sync into a holding on Confirm & Log"
                >
                  <option value="">No holding sync</option>
                  {assets.map((a) => (
                    <option key={a._id} value={a._id}>Sync → {a.assetName}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={resetForm} className="px-4 py-2 text-xs font-bold text-slate-500">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-60"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>{editId ? 'Update SIP' : 'Save SIP'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {['All', 'Index', 'Mid-Cap', 'Flexi-Cap', 'Liquid Fund', 'Gold/Silver ETF', 'Other'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition ${
                    categoryFilter === cat
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <select
              value={brokerFilter}
              onChange={(e) => setBrokerFilter(e.target.value)}
              className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="All">All Brokers</option>
              {SIP_BROKERS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
        </div>

        {/* SIP List */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filteredSips.length > 0 ? filteredSips.map((sip) => {
            const isLogged = sip.lastLoggedMonth === currentMonthStr;
            const isOverdue = !isLogged && sip.dayOfMonth < todayDay;
            const isDueToday = !isLogged && sip.dayOfMonth === todayDay;
            const linked = sip.linkedAssetId ? assetById[sip.linkedAssetId] : null;
            const brokerStyle = BROKER_BADGE_STYLES[sip.broker] || BROKER_BADGE_STYLES.Other;

            return (
              <div
                key={sip._id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                  isLogged ? 'bg-emerald-50/30 dark:bg-emerald-900/10' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">{sip.title}</span>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${brokerStyle}`}>
                      {sip.broker || 'Groww'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                      {sip.fundCategory || 'Other'}
                    </span>
                    {isLogged ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 size={12} /> Logged ({currentMonthStr})
                      </span>
                    ) : isOverdue ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                        <AlertCircle size={12} /> Day {sip.dayOfMonth} (Overdue)
                      </span>
                    ) : isDueToday ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                        <Calendar size={12} /> Due Today!
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                        <Calendar size={12} /> Day {sip.dayOfMonth}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500">
                    <span className="font-black text-slate-900 dark:text-white">{formatCurrency(sip.amount)}</span>
                    <span className="inline-flex items-center gap-1">
                      <Landmark size={12} /> {sip.bankAccountName || 'Bank'}
                    </span>
                    {linked && (
                      <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 text-[11px] font-bold">
                        <Link2 size={12} /> Syncs → {linked.assetName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isLogged && (
                    <button
                      type="button"
                      onClick={() => handleClickConfirm(sip)}
                      disabled={quickConfirmId === sip._id}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm active:scale-95 disabled:opacity-60"
                    >
                      {quickConfirmId === sip._id ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                      <span>Confirm &amp; Log</span>
                    </button>
                  )}
                  <button type="button" onClick={() => startEdit(sip)} className="p-2 text-slate-400 hover:text-indigo-600 rounded-lg">
                    <Pencil size={14} />
                  </button>
                  <button type="button" onClick={() => handleDelete(sip._id)} className="p-2 text-slate-400 hover:text-rose-600 rounded-lg">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          }) : (
            <div className="p-10 text-center text-xs font-semibold text-slate-400">
              No SIP schedules yet. Add your Index, Mid-Cap, Flexi-Cap, or Liquid fund SIPs above.
            </div>
          )}
        </div>
      </div>

      <ConfirmSipModal
        sip={confirmTarget}
        linkedAsset={confirmTarget?.linkedAssetId ? assetById[confirmTarget.linkedAssetId] : null}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirm}
      />
    </div>
  );
};

export default SipSchedulesTab;
