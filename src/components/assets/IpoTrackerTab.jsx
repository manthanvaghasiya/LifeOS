import React, { useMemo, useState } from 'react';
import {
  TrendingUp, Plus, Pencil, Trash2, Save, X, Loader2,
  Landmark, ArrowUpRight, Lock, UserCheck
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/helpers';
import {
  APPLICANT_PRESETS,
  BROKER_BADGE_STYLES,
  IPO_BROKERS,
  IPO_STATUSES,
  IPO_STATUS_STYLES,
  MANDATE_STATUSES,
  MANDATE_STATUS_STYLES,
  toDateInput,
} from './assetConstants';

const createEmptyForm = (defaultBank) => ({
  companyName: '',
  issueType: 'Mainboard',
  status: 'Applied',
  mandateStatus: 'Pending',
  broker: 'Groww',
  applicantName: 'Self',
  applicationRef: '',
  openDate: '',
  closeDate: '',
  allotmentDate: '',
  listingDate: '',
  lotSize: '',
  lotsApplied: '1',
  bidPrice: '',
  amountBlocked: '',
  upiBank: defaultBank,
  listingPrice: '',
  notes: '',
});

const IpoTrackerTab = ({ ipos = [], setIpos, bankAccounts = [] }) => {
  const toast = useToast();
  const defaultBank = bankAccounts[0] || '';

  const [statusFilter, setStatusFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(() => createEmptyForm(defaultBank));
  const [saving, setSaving] = useState(false);
  const [loggingId, setLoggingId] = useState(null);

  // Strict UPI Mandate Locked KPI: status === 'Applied' && mandateStatus === 'Approved / Locked'
  const stats = useMemo(() => {
    const locked = ipos
      .filter((i) => i.status === 'Applied' && i.mandateStatus === 'Approved / Locked')
      .reduce((s, i) => s + (Number(i.amountBlocked) || 0), 0);
    const totalGain = ipos
      .filter((i) => i.realizedGainLoss !== null && i.realizedGainLoss !== undefined)
      .reduce((s, i) => s + (Number(i.realizedGainLoss) || 0), 0);
    const allottedCount = ipos.filter((i) => i.status === 'Allotted' || i.status === 'Listed').length;
    return { locked, totalGain, allottedCount };
  }, [ipos]);

  const filteredIpos = useMemo(() => {
    if (statusFilter === 'All') return ipos;
    return ipos.filter((i) => i.status === statusFilter);
  }, [ipos, statusFilter]);

  const autoCalcBlocked =
    Number(form.lotSize) > 0 && Number(form.lotsApplied) > 0 && Number(form.bidPrice) > 0
      ? Math.round(Number(form.lotSize) * Number(form.lotsApplied) * Number(form.bidPrice))
      : '';

  const resetForm = () => {
    setEditId(null);
    setForm(createEmptyForm(defaultBank));
    setShowForm(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.companyName.trim() || saving) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        companyName: form.companyName.trim(),
        applicantName: form.applicantName.trim() || 'Self',
        applicationRef: form.applicationRef.trim(),
        upiBank: form.upiBank || defaultBank,
        amountBlocked: form.amountBlocked || autoCalcBlocked || 0,
      };
      if (editId) {
        const res = await API.put(`/ipos/${editId}`, payload);
        setIpos((prev) => prev.map((i) => (i._id === editId ? res.data : i)));
        toast.success('IPO updated.');
      } else {
        const res = await API.post('/ipos', payload);
        setIpos((prev) => [res.data, ...prev]);
        toast.success('IPO added.');
      }
      resetForm();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to save IPO.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (ipo) => {
    setEditId(ipo._id);
    setForm({
      companyName: ipo.companyName || '',
      issueType: ipo.issueType || 'Mainboard',
      status: ipo.status || 'Applied',
      mandateStatus: ipo.mandateStatus || 'Pending',
      broker: ipo.broker || 'Groww',
      applicantName: ipo.applicantName || 'Self',
      applicationRef: ipo.applicationRef || '',
      openDate: toDateInput(ipo.openDate),
      closeDate: toDateInput(ipo.closeDate),
      allotmentDate: toDateInput(ipo.allotmentDate),
      listingDate: toDateInput(ipo.listingDate),
      lotSize: ipo.lotSize ? String(ipo.lotSize) : '',
      lotsApplied: ipo.lotsApplied ? String(ipo.lotsApplied) : '1',
      bidPrice: ipo.bidPrice ? String(ipo.bidPrice) : '',
      amountBlocked: ipo.amountBlocked ? String(ipo.amountBlocked) : '',
      upiBank: ipo.upiBank || defaultBank,
      listingPrice: ipo.listingPrice !== null && ipo.listingPrice !== undefined ? String(ipo.listingPrice) : '',
      notes: ipo.notes || '',
    });
    setShowForm(true);
  };

  const handleQuickUpdate = async (ipo, patch) => {
    try {
      const res = await API.put(`/ipos/${ipo._id}`, patch);
      setIpos((prev) => prev.map((i) => (i._id === ipo._id ? res.data : i)));
      toast.success(`${ipo.companyName} updated.`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to update IPO.');
    }
  };

  const handleLogGain = async (ipo) => {
    setLoggingId(ipo._id);
    try {
      const res = await API.post(`/ipos/${ipo._id}/log-gain`, {
        bankAccountName: ipo.upiBank || defaultBank,
      });
      setIpos((prev) => prev.map((i) => (i._id === ipo._id ? res.data.ipo : i)));
      toast.success('Listing gain/loss recorded in Finance!');
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Could not log gain/loss.');
    } finally {
      setLoggingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this IPO entry?')) return;
    try {
      await API.delete(`/ipos/${id}`);
      setIpos((prev) => prev.filter((i) => i._id !== id));
      toast.success('IPO deleted.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete IPO.');
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <TrendingUp size={18} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">Mainboard &amp; SME IPO Tracker</h3>
              <p className="text-xs text-slate-500">UPI mandate lock status, family applicants, allotment &amp; listing gain/loss</p>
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
            <span>{showForm ? 'Close' : 'Add IPO'}</span>
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1">
              <Lock size={11} /> UPI Mandate Locked
            </div>
            <div className="text-xl font-black text-amber-900 dark:text-amber-200 mt-0.5">
              {formatCurrency(stats.locked)}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Allotted / Listed</div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">{stats.allottedCount}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/40">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Realized Listing Gain/Loss</div>
            <div className={`text-xl font-black mt-0.5 ${stats.totalGain >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-400'}`}>
              {stats.totalGain >= 0 ? '+' : '-'}{formatCurrency(Math.abs(stats.totalGain))}
            </div>
          </div>
        </div>

        {/* Add/Edit Form */}
        {showForm && (
          <form
            onSubmit={handleSave}
            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                required
                type="text"
                placeholder="Company Name (e.g. NTPC Green)"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="sm:col-span-2 px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
              />
              <select
                value={form.issueType}
                onChange={(e) => setForm({ ...form, issueType: e.target.value })}
                className="px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="Mainboard">Mainboard</option>
                <option value="SME">SME</option>
              </select>
              <select
                value={form.broker}
                onChange={(e) => setForm({ ...form, broker: e.target.value })}
                className="px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
              >
                {IPO_BROKERS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
              >
                {IPO_STATUSES.map((s) => <option key={s} value={s}>Result: {s}</option>)}
              </select>
              <select
                value={form.mandateStatus}
                onChange={(e) => setForm({ ...form, mandateStatus: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
              >
                {MANDATE_STATUSES.map((m) => <option key={m} value={m}>UPI: {m}</option>)}
              </select>
              <div>
                <input
                  type="text"
                  list="applicant-presets"
                  placeholder="Applicant (Self, Father...)"
                  value={form.applicantName}
                  onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
                />
                <datalist id="applicant-presets">
                  {APPLICANT_PRESETS.map((p) => <option key={p} value={p} />)}
                </datalist>
              </div>
              <input
                type="text"
                placeholder="Application Ref / PAN tag"
                value={form.applicationRef}
                onChange={(e) => setForm({ ...form, applicationRef: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { key: 'openDate', label: 'Open Date' },
                { key: 'closeDate', label: 'Close Date' },
                { key: 'allotmentDate', label: 'Allotment' },
                { key: 'listingDate', label: 'Listing Date' },
              ].map((f) => (
                <label key={f.key} className="space-y-1 block">
                  <span className="text-[10px] font-bold uppercase text-slate-400">{f.label}</span>
                  <input
                    type="date"
                    value={form[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    className="w-full px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <input
                type="number"
                min="0"
                placeholder="Lot Size"
                value={form.lotSize}
                onChange={(e) => setForm({ ...form, lotSize: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
              />
              <input
                type="number"
                min="0"
                placeholder="Lots"
                value={form.lotsApplied}
                onChange={(e) => setForm({ ...form, lotsApplied: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
              />
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Bid Price ₹"
                value={form.bidPrice}
                onChange={(e) => setForm({ ...form, bidPrice: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
              />
              <input
                type="number"
                min="0"
                step="any"
                placeholder={autoCalcBlocked ? `Auto: ₹${autoCalcBlocked}` : 'Applied Amt ₹'}
                value={form.amountBlocked}
                onChange={(e) => setForm({ ...form, amountBlocked: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
              />
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Listing Price ₹"
                value={form.listingPrice}
                onChange={(e) => setForm({ ...form, listingPrice: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {bankAccounts.length > 0 ? (
                <select
                  value={form.upiBank}
                  onChange={(e) => setForm({ ...form, upiBank: e.target.value })}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                >
                  {bankAccounts.map((b) => <option key={b} value={b}>UPI Bank: {b}</option>)}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="UPI Bank (e.g. Kotak)"
                  value={form.upiBank}
                  onChange={(e) => setForm({ ...form, upiBank: e.target.value })}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
                />
              )}
              <input
                type="text"
                placeholder="Notes (GMP, registrar link, strategy...)"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="sm:col-span-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={resetForm} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-60"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                <span>{editId ? 'Update IPO' : 'Save IPO'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {['All', ...IPO_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition ${
                statusFilter === st
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* IPO Cards */}
      <div className="p-4 sm:p-5">
        {filteredIpos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredIpos.map((ipo) => {
              const stStyle = IPO_STATUS_STYLES[ipo.status] || IPO_STATUS_STYLES.Watchlist;
              const mStyle = MANDATE_STATUS_STYLES[ipo.mandateStatus] || MANDATE_STATUS_STYLES.Pending;
              const bStyle = BROKER_BADGE_STYLES[ipo.broker] || BROKER_BADGE_STYLES.Other;
              const hasGain = ipo.realizedGainLoss !== null && ipo.realizedGainLoss !== undefined;

              return (
                <div
                  key={ipo._id}
                  className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="font-black text-base text-slate-900 dark:text-white">{ipo.companyName}</h4>
                        <span className="text-[9px] uppercase font-black px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          {ipo.issueType}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${bStyle}`}>
                          {ipo.broker || 'Groww'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-semibold text-slate-500">
                        {ipo.amountBlocked > 0 && (
                          <span className="font-black text-slate-900 dark:text-slate-100">{formatCurrency(ipo.amountBlocked)}</span>
                        )}
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold">
                          <UserCheck size={10} className="text-indigo-500" /> {ipo.applicantName || 'Self'}
                        </span>
                        {ipo.applicationRef && (
                          <span className="text-[10px] font-mono text-slate-400">#{ipo.applicationRef}</span>
                        )}
                        {ipo.upiBank && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold">
                            <Landmark size={10} className="text-indigo-500" /> {ipo.upiBank}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => startEdit(ipo)} className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg">
                        <Pencil size={14} />
                      </button>
                      <button type="button" onClick={() => handleDelete(ipo._id)} className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Key Dates */}
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-slate-500">
                    {ipo.openDate && <span>Open: {formatDate(ipo.openDate)}</span>}
                    {ipo.closeDate && <span>Close: {formatDate(ipo.closeDate)}</span>}
                    {ipo.allotmentDate && <span className="text-indigo-600 dark:text-indigo-400 font-bold">Allotment: {formatDate(ipo.allotmentDate)}</span>}
                    {ipo.listingDate && <span className="text-amber-600 dark:text-amber-400 font-bold">Listing: {formatDate(ipo.listingDate)}</span>}
                  </div>

                  {ipo.notes && <p className="text-xs text-slate-500 italic">{ipo.notes}</p>}

                  {/* Quick Result & Mandate Status Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={ipo.status}
                        onChange={(e) => handleQuickUpdate(ipo, { status: e.target.value })}
                        className={`px-2 py-1 rounded-lg border text-[10px] font-bold outline-none cursor-pointer ${stStyle}`}
                        title="Allotment Result"
                      >
                        {IPO_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <select
                        value={ipo.mandateStatus || 'Pending'}
                        onChange={(e) => handleQuickUpdate(ipo, { mandateStatus: e.target.value })}
                        className={`px-2 py-1 rounded-lg border text-[10px] font-bold outline-none cursor-pointer ${mStyle}`}
                        title="UPI Mandate Lock Status"
                      >
                        {MANDATE_STATUSES.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      {hasGain && (
                        <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${
                          ipo.realizedGainLoss >= 0
                            ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300'
                        }`}>
                          {ipo.realizedGainLoss >= 0 ? '+' : '-'}{formatCurrency(Math.abs(ipo.realizedGainLoss))}
                        </span>
                      )}
                      {hasGain && ipo.realizedGainLoss !== 0 && !ipo.linkedTransactionId && (
                        <button
                          type="button"
                          onClick={() => handleLogGain(ipo)}
                          disabled={loggingId === ipo._id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold disabled:opacity-60"
                        >
                          <ArrowUpRight size={12} /> Log
                        </button>
                      )}
                      {ipo.linkedTransactionId && (
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">✓ Synced</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-10 text-center text-xs font-semibold text-slate-400">
            No IPOs tracked in this view. Click &ldquo;Add IPO&rdquo; to track Mainboard/SME applications &amp; UPI mandates.
          </div>
        )}
      </div>
    </div>
  );
};

export default IpoTrackerTab;
