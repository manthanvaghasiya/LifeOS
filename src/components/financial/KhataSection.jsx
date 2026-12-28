import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  BookOpen, Plus, Search, Phone, MessageCircle, Trash2, Pencil,
  CheckCircle2, ArrowDownLeft, ArrowUpRight, Landmark, Banknote,
  Calendar, Loader2, X, AlertCircle, Save
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { useToast } from '../../context/ToastContext';

const ENTRY_META = {
  receivable: {
    label: 'You Will Get (+)',
    short: 'Billed / Gave',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
    amtClass: 'text-emerald-600 dark:text-emerald-400',
    sign: '+',
  },
  payable: {
    label: 'You Will Give (-)',
    short: 'Vendor Bill',
    badgeClass: 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
    amtClass: 'text-rose-600 dark:text-rose-400',
    sign: '-',
  },
  payment_in: {
    label: 'Payment Received',
    short: 'Received',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60',
    amtClass: 'text-indigo-600 dark:text-indigo-400',
    sign: '↓',
  },
  payment_out: {
    label: 'Payment Paid',
    short: 'Paid',
    badgeClass: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
    amtClass: 'text-amber-600 dark:text-amber-400',
    sign: '↑',
  },
};

const getTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const KhataSection = ({ bankAccounts = [], onTransactionCreated }) => {
  const toast = useToast();
  const todayKey = getTodayKey();
  const defaultBank = bankAccounts[0] || '';

  const [parties, setParties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPartyId, setSelectedPartyId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // all | get | give | settled | client | vendor

  // Party Create / Edit Form
  const [showPartyForm, setShowPartyForm] = useState(false);
  const [editingPartyId, setEditingPartyId] = useState(null);
  const [partyForm, setPartyForm] = useState({
    name: '', phone: '', partyType: 'client', notes: '',
    openingAmount: '', openingType: 'receivable', openingDueDate: ''
  });
  const [savingParty, setSavingParty] = useState(false);
  const partyLockRef = useRef(false);

  // Add Entry Form
  const [entryForm, setEntryForm] = useState({
    entryType: 'receivable',
    amount: '',
    date: todayKey,
    dueDate: '',
    note: '',
    recordInFinance: true,
    paymentMode: 'Bank',
    bankAccountName: defaultBank
  });
  const [savingEntry, setSavingEntry] = useState(false);

  // Settle Bar State
  const [settleMode, setSettleMode] = useState('Bank');
  const [settleBank, setSettleBank] = useState(defaultBank);
  const [settling, setSettling] = useState(false);

  const effectiveEntryBank = entryForm.bankAccountName || defaultBank;
  const effectiveSettleBank = settleBank || defaultBank;

  const fetchParties = useCallback(async () => {
    try {
      const res = await API.get('/khata');
      const list = Array.isArray(res.data) ? res.data : [];
      setParties(list);
      setSelectedPartyId((prev) => {
        if (prev && list.some((p) => p._id === prev)) return prev;
        return list[0]?._id || null;
      });
    } catch (err) {
      console.error('Failed to fetch khata:', err);
      toast.error('Failed to load Business Khata.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchParties();
  }, [fetchParties]);

  // Summary stats across all parties
  const stats = useMemo(() => {
    let totalGet = 0;
    let totalGive = 0;
    let overdueCount = 0;

    parties.forEach((p) => {
      if (p.balance > 0) totalGet += p.balance;
      else if (p.balance < 0) totalGive += Math.abs(p.balance);

      if (p.nextDueDate && Math.abs(p.balance) > 0.009) {
        const dueKey = new Date(p.nextDueDate).toISOString().split('T')[0];
        if (dueKey < todayKey) overdueCount += 1;
      }
    });

    return {
      totalGet: Math.round(totalGet * 100) / 100,
      totalGive: Math.round(totalGive * 100) / 100,
      net: Math.round((totalGet - totalGive) * 100) / 100,
      overdueCount
    };
  }, [parties, todayKey]);

  const filteredParties = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return parties.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.notes || '').toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (filterMode === 'get') return p.balance > 0;
      if (filterMode === 'give') return p.balance < 0;
      if (filterMode === 'settled') return Math.abs(p.balance) <= 0.009;
      if (filterMode === 'client') return p.partyType === 'client';
      if (filterMode === 'vendor') return p.partyType === 'vendor';
      return true;
    });
  }, [parties, searchTerm, filterMode]);

  const selectedParty = useMemo(
    () => parties.find((p) => p._id === selectedPartyId) || null,
    [parties, selectedPartyId]
  );

  // Party CRUD
  const resetPartyForm = () => {
    setEditingPartyId(null);
    setPartyForm({
      name: '', phone: '', partyType: 'client', notes: '',
      openingAmount: '', openingType: 'receivable', openingDueDate: ''
    });
    setShowPartyForm(false);
  };

  const handleSaveParty = async (e) => {
    e.preventDefault();
    if (!partyForm.name.trim() || partyLockRef.current) return;
    partyLockRef.current = true;
    setSavingParty(true);

    try {
      if (editingPartyId) {
        const res = await API.put(`/khata/${editingPartyId}`, {
          name: partyForm.name.trim(),
          phone: partyForm.phone.trim(),
          partyType: partyForm.partyType,
          notes: partyForm.notes.trim(),
        });
        setParties((prev) => prev.map((p) => (p._id === editingPartyId ? res.data : p)));
        toast.success('Party updated.');
      } else {
        const res = await API.post('/khata', {
          name: partyForm.name.trim(),
          phone: partyForm.phone.trim(),
          partyType: partyForm.partyType,
          notes: partyForm.notes.trim(),
          openingAmount: partyForm.openingAmount ? Number(partyForm.openingAmount) : 0,
          openingType: partyForm.openingType,
          openingDueDate: partyForm.openingDueDate || null,
        });
        setParties((prev) => [res.data, ...prev]);
        setSelectedPartyId(res.data._id);
        toast.success('Party added to Khata.');
      }
      resetPartyForm();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to save party.');
    } finally {
      partyLockRef.current = false;
      setSavingParty(false);
    }
  };

  const handleEditParty = (party) => {
    setEditingPartyId(party._id);
    setPartyForm({
      name: party.name || '',
      phone: party.phone || '',
      partyType: party.partyType || 'client',
      notes: party.notes || '',
      openingAmount: '',
      openingType: 'receivable',
      openingDueDate: ''
    });
    setShowPartyForm(true);
  };

  const handleDeleteParty = async (id) => {
    if (!window.confirm('Delete this party and all its Khata entries?')) return;
    try {
      await API.delete(`/khata/${id}`);
      setParties((prev) => {
        const next = prev.filter((p) => p._id !== id);
        if (selectedPartyId === id) setSelectedPartyId(next[0]?._id || null);
        return next;
      });
      toast.success('Party deleted.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete party.');
    }
  };

  // Entry CRUD
  const handleAddEntry = async (e) => {
    e.preventDefault();
    if (!selectedParty || !entryForm.amount || Number(entryForm.amount) <= 0 || savingEntry) return;
    setSavingEntry(true);

    const isPayment = entryForm.entryType === 'payment_in' || entryForm.entryType === 'payment_out';
    try {
      const res = await API.post(`/khata/${selectedParty._id}/entries`, {
        entryType: entryForm.entryType,
        amount: Number(entryForm.amount),
        date: entryForm.date || todayKey,
        dueDate: !isPayment ? (entryForm.dueDate || null) : null,
        note: entryForm.note.trim(),
        recordInFinance: isPayment ? entryForm.recordInFinance : false,
        paymentMode: entryForm.paymentMode,
        bankAccountName: entryForm.paymentMode === 'Bank' ? effectiveEntryBank : null
      });

      setParties((prev) => prev.map((p) => (p._id === selectedParty._id ? res.data.party : p)));
      if (res.data.transaction && onTransactionCreated) {
        onTransactionCreated(res.data.transaction);
      }
      setEntryForm((prev) => ({ ...prev, amount: '', dueDate: '', note: '' }));
      toast.success(
        res.data.transaction
          ? 'Payment recorded in Khata & Finance!'
          : 'Khata entry added.'
      );
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to add entry.');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleSettle = async () => {
    if (!selectedParty || Math.abs(selectedParty.balance) <= 0.009 || settling) return;
    setSettling(true);
    try {
      const res = await API.post(`/khata/${selectedParty._id}/settle`, {
        paymentMode: settleMode,
        bankAccountName: settleMode === 'Bank' ? effectiveSettleBank : null,
        date: todayKey,
        recordInFinance: true,
        note: `Settled via ${settleMode === 'Bank' ? (effectiveSettleBank || 'Bank') : 'Cash'}`
      });
      setParties((prev) => prev.map((p) => (p._id === selectedParty._id ? res.data.party : p)));
      if (res.data.transaction && onTransactionCreated) {
        onTransactionCreated(res.data.transaction);
      }
      toast.success(`Settled & logged in ${settleMode === 'Bank' ? (effectiveSettleBank || 'Bank') : 'Cash'}!`);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to settle party.');
    } finally {
      setSettling(false);
    }
  };

  const handleDeleteEntry = async (entryId) => {
    if (!selectedParty || !window.confirm('Remove this entry from the Khata statement?')) return;
    try {
      const res = await API.delete(`/khata/${selectedParty._id}/entries/${entryId}`);
      setParties((prev) => prev.map((p) => (p._id === selectedParty._id ? res.data : p)));
      toast.success('Entry removed.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to remove entry.');
    }
  };

  const sanitizePhoneForWa = (phone = '') => phone.replace(/[^\d]/g, '');

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900/60 rounded-[2rem] border border-slate-200 dark:border-slate-800 p-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        <p className="text-sm font-medium">Loading Business Khata...</p>
      </div>
    );
  }

  const isPaymentEntry = entryForm.entryType === 'payment_in' || entryForm.entryType === 'payment_out';

  return (
    <div className="space-y-6 animate-fade-in">

      {/* SUMMARY KPI STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900/60 border border-emerald-200/70 dark:border-emerald-900/40 rounded-[1.75rem] p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              You Will Get (+)
            </span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-300">
            {formatCurrency(stats.totalGet)}
          </div>
          <p className="text-[11px] font-medium text-slate-400 mt-1">Total receivable from clients</p>
        </div>

        <div className="bg-white dark:bg-slate-900/60 border border-rose-200/70 dark:border-rose-900/40 rounded-[1.75rem] p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              You Will Give (-)
            </span>
            <ArrowUpRight className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-700 dark:text-rose-300">
            {formatCurrency(stats.totalGive)}
          </div>
          <p className="text-[11px] font-medium text-slate-400 mt-1">Total payable to vendors</p>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-[1.75rem] p-5 shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">
              Net Khata Balance
            </span>
            <BookOpen className="w-4 h-4 text-indigo-300" />
          </div>
          <div className={`text-2xl sm:text-3xl font-black ${stats.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
            {stats.net >= 0 ? '+' : '-'}{formatCurrency(Math.abs(stats.net))}
          </div>
          <p className="text-[11px] font-medium text-indigo-200/80 mt-1">
            {parties.length} {parties.length === 1 ? 'party' : 'parties'}
            {stats.overdueCount > 0 ? ` · ${stats.overdueCount} overdue` : ''}
          </p>
        </div>
      </div>

      {/* ADD / EDIT PARTY FORM */}
      {showPartyForm && (
        <form
          onSubmit={handleSaveParty}
          className="bg-white dark:bg-slate-900/80 border border-indigo-200 dark:border-indigo-900/60 rounded-[2rem] p-5 sm:p-6 shadow-lg space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              {editingPartyId ? 'Edit Party Details' : 'Add Client / Vendor to Khata'}
            </h3>
            <button type="button" onClick={resetPartyForm} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Party / Client / Vendor Name"
              value={partyForm.name}
              onChange={(e) => setPartyForm({ ...partyForm, name: e.target.value })}
              className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            <input
              type="text"
              placeholder="Phone / WhatsApp (optional)"
              value={partyForm.phone}
              onChange={(e) => setPartyForm({ ...partyForm, phone: e.target.value })}
              className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            <select
              value={partyForm.partyType}
              onChange={(e) => setPartyForm({ ...partyForm, partyType: e.target.value })}
              className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="client">Client</option>
              <option value="vendor">Vendor</option>
              <option value="other">Other</option>
            </select>
          </div>

          {!editingPartyId && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Opening Balance ₹ (optional)"
                value={partyForm.openingAmount}
                onChange={(e) => setPartyForm({ ...partyForm, openingAmount: e.target.value })}
                className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none"
              />
              <select
                value={partyForm.openingType}
                onChange={(e) => setPartyForm({ ...partyForm, openingType: e.target.value })}
                className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="receivable">You Will Get (+)</option>
                <option value="payable">You Will Give (-)</option>
              </select>
              <input
                type="date"
                value={partyForm.openingDueDate}
                onChange={(e) => setPartyForm({ ...partyForm, openingDueDate: e.target.value })}
                className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 outline-none"
                aria-label="Opening balance due date"
              />
            </div>
          )}

          <input
            type="text"
            placeholder="Notes (project, GST/invoice ref, terms...)"
            value={partyForm.notes}
            onChange={(e) => setPartyForm({ ...partyForm, notes: e.target.value })}
            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none"
          />

          <div className="flex justify-end gap-2">
            <button type="button" onClick={resetPartyForm} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingParty}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md disabled:opacity-60"
            >
              {savingParty ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{editingPartyId ? 'Update Party' : 'Save Party'}</span>
            </button>
          </div>
        </form>
      )}

      {/* MAIN TWO-COLUMN KHATA WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* LEFT: PARTY LIST */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[2rem] overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-500" />
                Khata Parties
              </h3>
              <button
                type="button"
                onClick={() => { resetPartyForm(); setShowPartyForm(true); }}
                className="flex items-center gap-1 px-3 py-1.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold hover:opacity-90 transition"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search client or vendor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'get', label: 'To Get' },
                { id: 'give', label: 'To Give' },
                { id: 'client', label: 'Clients' },
                { id: 'vendor', label: 'Vendors' },
                { id: 'settled', label: 'Settled' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap border transition ${
                    filterMode === f.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto custom-scrollbar">
            {filteredParties.length > 0 ? filteredParties.map((party) => {
              const isSelected = party._id === selectedPartyId;
              const isOverdue = party.nextDueDate && Math.abs(party.balance) > 0.009 &&
                new Date(party.nextDueDate).toISOString().split('T')[0] < todayKey;

              return (
                <button
                  key={party._id}
                  type="button"
                  onClick={() => setSelectedPartyId(party._id)}
                  className={`w-full text-left p-4 flex items-center justify-between gap-3 transition ${
                    isSelected
                      ? 'bg-indigo-50/80 dark:bg-indigo-900/20 border-l-4 border-indigo-600'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 border-l-4 border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {party.name}
                      </span>
                      <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                        {party.partyType}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[10px] font-medium text-slate-400">
                      <span>{party.entries?.length || 0} entries</span>
                      {isOverdue && (
                        <span className="text-rose-600 dark:text-rose-400 font-bold flex items-center gap-0.5">
                          <AlertCircle className="w-3 h-3" /> Overdue
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {Math.abs(party.balance) <= 0.009 ? (
                      <span className="text-xs font-bold text-slate-400">Settled</span>
                    ) : party.balance > 0 ? (
                      <>
                        <div className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                          +{formatCurrency(party.balance)}
                        </div>
                        <div className="text-[9px] font-bold uppercase text-emerald-500">Get</div>
                      </>
                    ) : (
                      <>
                        <div className="text-sm font-black text-rose-600 dark:text-rose-400">
                          -{formatCurrency(Math.abs(party.balance))}
                        </div>
                        <div className="text-[9px] font-bold uppercase text-rose-500">Give</div>
                      </>
                    )}
                  </div>
                </button>
              );
            }) : (
              <div className="p-10 text-center space-y-2">
                <p className="text-xs font-semibold text-slate-400">No parties yet.</p>
                <button
                  type="button"
                  onClick={() => { resetPartyForm(); setShowPartyForm(true); }}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  + Add your first client or vendor
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: SELECTED PARTY STATEMENT & CONTROLS */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[2rem] overflow-hidden shadow-sm">
          {selectedParty ? (
            <>
              {/* Party Header */}
              <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-black text-slate-900 dark:text-white">
                        {selectedParty.name}
                      </h3>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {selectedParty.partyType}
                      </span>
                    </div>
                    {selectedParty.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{selectedParty.notes}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      {selectedParty.phone && (
                        <>
                          <a
                            href={`tel:${selectedParty.phone}`}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 px-2.5 py-1 rounded-lg hover:bg-indigo-100 transition"
                          >
                            <Phone className="w-3 h-3" /> {selectedParty.phone}
                          </a>
                          <a
                            href={`https://wa.me/${sanitizePhoneForWa(selectedParty.phone)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2.5 py-1 rounded-lg hover:bg-emerald-100 transition"
                          >
                            <MessageCircle className="w-3 h-3" /> WhatsApp
                          </a>
                        </>
                      )}
                      {selectedParty.nextDueDate && Math.abs(selectedParty.balance) > 0.009 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 px-2.5 py-1 rounded-lg">
                          <Calendar className="w-3 h-3" /> Due: {formatDate(selectedParty.nextDueDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditParty(selectedParty)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 transition"
                      aria-label="Edit party"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteParty(selectedParty._id)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 transition"
                      aria-label="Delete party"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 1-Click Settle -> Record in Finance Bar */}
                {Math.abs(selectedParty.balance) > 0.009 ? (
                  <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    selectedParty.balance > 0
                      ? 'bg-emerald-50/70 dark:bg-emerald-900/15 border-emerald-200 dark:border-emerald-800/50'
                      : 'bg-rose-50/70 dark:bg-rose-900/15 border-rose-200 dark:border-rose-800/50'
                  }`}>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {selectedParty.balance > 0 ? 'Pending to Receive' : 'Pending to Pay'}
                      </span>
                      <div className={`text-2xl font-black ${
                        selectedParty.balance > 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                      }`}>
                        {selectedParty.balance > 0 ? '+' : '-'}{formatCurrency(Math.abs(selectedParty.balance))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={settleMode}
                        onChange={(e) => setSettleMode(e.target.value)}
                        className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                      >
                        <option value="Bank">Bank</option>
                        <option value="Cash">Cash</option>
                      </select>
                      {settleMode === 'Bank' && bankAccounts.length > 0 && (
                        <select
                          value={effectiveSettleBank}
                          onChange={(e) => setSettleBank(e.target.value)}
                          className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                        >
                          {bankAccounts.map((b) => <option key={b} value={b}>{b}</option>)}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={handleSettle}
                        disabled={settling}
                        className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold shadow-md hover:opacity-90 active:scale-95 transition disabled:opacity-60"
                      >
                        {settling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>Settle → Record in Finance</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    All settled! Zero pending balance with {selectedParty.name}.
                  </div>
                )}

                {/* Add Entry / Partial Payment Form */}
                <form
                  onSubmit={handleAddEntry}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(ENTRY_META).map(([key, meta]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setEntryForm((prev) => ({ ...prev, entryType: key }))}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                          entryForm.entryType === key
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {meta.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      required
                      placeholder="Amount ₹"
                      value={entryForm.amount}
                      onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })}
                      className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
                    />
                    <input
                      type="date"
                      value={entryForm.date}
                      onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                      className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                    />
                    {!isPaymentEntry ? (
                      <input
                        type="date"
                        value={entryForm.dueDate}
                        onChange={(e) => setEntryForm({ ...entryForm, dueDate: e.target.value })}
                        title="Due date (optional)"
                        className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                        aria-label="Due date"
                      />
                    ) : (
                      <select
                        value={entryForm.paymentMode}
                        onChange={(e) => setEntryForm({ ...entryForm, paymentMode: e.target.value })}
                        className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                      >
                        <option value="Bank">Bank</option>
                        <option value="Cash">Cash</option>
                      </select>
                    )}
                    <button
                      type="submit"
                      disabled={savingEntry}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition disabled:opacity-60 flex items-center justify-center gap-1.5"
                    >
                      {savingEntry ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                      <span>Add Entry</span>
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="text"
                      placeholder="Note (e.g. Advance for website, Invoice #12...)"
                      value={entryForm.note}
                      onChange={(e) => setEntryForm({ ...entryForm, note: e.target.value })}
                      className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white outline-none"
                    />
                    {isPaymentEntry && (
                      <div className="flex flex-wrap items-center gap-2">
                        {entryForm.paymentMode === 'Bank' && bankAccounts.length > 0 && (
                          <select
                            value={effectiveEntryBank}
                            onChange={(e) => setEntryForm({ ...entryForm, bankAccountName: e.target.value })}
                            className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                          >
                            {bankAccounts.map((b) => <option key={b} value={b}>{b}</option>)}
                          </select>
                        )}
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={entryForm.recordInFinance}
                            onChange={(e) => setEntryForm({ ...entryForm, recordInFinance: e.target.checked })}
                            className="rounded accent-indigo-600"
                          />
                          Record in Finance
                        </label>
                      </div>
                    )}
                  </div>
                </form>
              </div>

              {/* Statement Table */}
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                      <th className="p-4">Date</th>
                      <th className="p-4">Entry</th>
                      <th className="p-4">Details</th>
                      <th className="p-4 text-right">Amount</th>
                      <th className="p-4 text-right">Running Bal</th>
                      <th className="p-4 text-center">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {selectedParty.entries?.length > 0 ? selectedParty.entries.map((entry) => {
                      const meta = ENTRY_META[entry.entryType] || ENTRY_META.receivable;
                      return (
                        <tr key={entry._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition">
                          <td className="p-4 whitespace-nowrap font-semibold text-slate-600 dark:text-slate-300">
                            {formatDate(entry.date)}
                            {entry.dueDate && (
                              <div className="text-[10px] text-amber-600 dark:text-amber-400">
                                Due {formatDate(entry.dueDate)}
                              </div>
                            )}
                          </td>
                          <td className="p-4 whitespace-nowrap">
                            <span className={`px-2 py-1 rounded-lg border text-[10px] font-bold ${meta.badgeClass}`}>
                              {meta.short}
                            </span>
                          </td>
                          <td className="p-4 text-slate-700 dark:text-slate-200 max-w-[200px]">
                            <div className="font-semibold truncate">{entry.note || '—'}</div>
                            {(entry.paymentMode || entry.linkedTransactionId) && (
                              <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                                {entry.paymentMode === 'Cash'
                                  ? <Banknote className="w-3 h-3" />
                                  : <Landmark className="w-3 h-3" />}
                                <span>{entry.paymentMode === 'Bank' ? (entry.bankAccountName || 'Bank') : entry.paymentMode}</span>
                                {entry.linkedTransactionId && (
                                  <span className="text-indigo-500 font-bold">· Synced</span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className={`p-4 text-right font-black whitespace-nowrap ${meta.amtClass}`}>
                            {meta.sign} {formatCurrency(entry.amount)}
                          </td>
                          <td className={`p-4 text-right font-bold whitespace-nowrap ${
                            entry.runningBalance > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : entry.runningBalance < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-400'
                          }`}>
                            {entry.runningBalance === 0
                              ? '₹0'
                              : `${entry.runningBalance > 0 ? '+' : '-'}${formatCurrency(Math.abs(entry.runningBalance))}`}
                          </td>
                          <td className="p-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(entry._id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition"
                              aria-label="Delete entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    }) : (
                      <tr>
                        <td colSpan={6} className="p-10 text-center text-slate-400 font-medium">
                          No entries yet. Use the form above to add a bill or partial payment.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="p-16 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-500">
                <BookOpen className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Start Your Business Khata</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Keep client receivables and vendor payables separate from personal spending, track partial payments, and settle straight into Kotak / HDFC / Cash in one click.
              </p>
              <button
                type="button"
                onClick={() => { resetPartyForm(); setShowPartyForm(true); }}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md transition"
              >
                + Add First Party
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default KhataSection;
