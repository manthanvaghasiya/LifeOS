import React, { useMemo, useState, useEffect } from 'react';
import {
  Plus, Pencil, Trash2, CheckCircle2, Calendar, Landmark,
  AlertCircle, Save, X, Repeat, Clock, Loader2, RotateCcw
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/helpers';
import { Card, Badge, Button, Input, Select, EmptyState } from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { Haptics } from '../../utils/haptics';
import {
  BROKER_BADGE_STYLES,
  FUND_CATEGORIES,
  SIP_BROKERS,
  formatQty,
  getHoldingMetrics,
  getLocalMonthStr,
} from './assetConstants';
import ConfirmSipModal from './ConfirmSipModal';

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

const SipSchedulesTab = ({ sips = [], setSips, assets = [], bankAccounts = [], selectedMonth = '', onAssetSynced }) => {
  const toast = useToast();
  const isDesktop = useIsDesktop();
  const currentMonthStr = selectedMonth || getLocalMonthStr();
  const todayDay = new Date().getDate();
  const defaultBank = bankAccounts[0] || '';

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [brokerFilter, setBrokerFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [quickConfirmId, setQuickConfirmId] = useState(null);
  const [undoingId, setUndoingId] = useState(null);

  const handleUnconfirmSip = async (sip) => {
    if (!sip?._id || undoingId) return;
    if (!window.confirm(`Reverse "${sip.title}" log for ${currentMonthStr}?\nThis deletes the logged transaction and resets this SIP to pending.`)) {
      return;
    }
    setUndoingId(sip._id);
    Haptics.medium();
    try {
      const res = await API.post(`/recurring/${sip._id}/unconfirm`, { month: currentMonthStr });
      if (res.data?.item) {
        setSips((prev) => prev.map((s) => (s._id === sip._id ? res.data.item : s)));
      }
      if (res.data?.updatedAsset) onAssetSynced?.(res.data.updatedAsset);
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction' } }));
      Haptics.success();
      toast.success(`Reversed "${sip.title}" for ${currentMonthStr}!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not reverse SIP log.');
    } finally {
      setUndoingId(null);
    }
  };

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

  const { categoryTotals, totalMonthlySip, mfTotals } = useMemo(() => {
    const map = {};
    let total = 0;
    let inv = 0;
    let val = 0;
    const seen = new Set();
    sips.filter((s) => s.isActive !== false).forEach((s) => {
      const amt = Number(s.amount) || 0;
      const key = s.fundCategory || 'Other';
      if (!map[key]) {
        map[key] = { cat: key, total: 0, items: [] };
      }
      map[key].total += amt;
      map[key].items.push(s);
      total += amt;
      if (s.linkedAssetId && assetById[s.linkedAssetId] && !seen.has(s.linkedAssetId)) {
        seen.add(s.linkedAssetId);
        const m = getHoldingMetrics(assetById[s.linkedAssetId]);
        inv += m.invested;
        val += m.currentValue;
      }
    });
    const pnl = inv > 0 ? val - inv : 0;
    const pnlPct = inv > 0 ? (pnl / inv) * 100 : 0;
    const entries = Object.values(map)
      .map((entry) => {
        const sortedItems = [...entry.items].sort(
          (a, b) => (Number(a.dayOfMonth) || 1) - (Number(b.dayOfMonth) || 1)
        );
        const brokers = [...new Set(sortedItems.map((i) => i.broker || 'Groww'))];
        const banks = [...new Set(sortedItems.map((i) => i.bankAccountName || 'Bank'))];
        const allLogged = sortedItems.every((i) => i.lastLoggedMonth === currentMonthStr);
        const hasOverdue = sortedItems.some(
          (i) => i.lastLoggedMonth !== currentMonthStr && (Number(i.dayOfMonth) || 1) < todayDay
        );
        const hasDueToday = sortedItems.some(
          (i) => i.lastLoggedMonth !== currentMonthStr && (Number(i.dayOfMonth) || 1) === todayDay
        );
        const primaryDay = Number(sortedItems[0]?.dayOfMonth) || 1;
        return {
          ...entry,
          items: sortedItems,
          brokers,
          banks,
          allLogged,
          hasOverdue,
          hasDueToday,
          primaryDay,
          loggedCount: sortedItems.filter((i) => i.lastLoggedMonth === currentMonthStr).length,
        };
      })
      .sort((a, b) => b.total - a.total || a.primaryDay - b.primaryDay);

    return {
      categoryTotals: entries,
      totalMonthlySip: total,
      mfTotals: { invested: inv, value: val, pnl, pnlPct, hasCost: inv > 0 },
    };
  }, [sips, assetById, currentMonthStr, todayDay]);

  const filteredSips = useMemo(() => {
    return [...sips]
      .filter((s) => {
        if (categoryFilter !== 'All' && (s.fundCategory || 'Other') !== categoryFilter) return false;
        if (brokerFilter !== 'All' && (s.broker || 'Groww') !== brokerFilter) return false;
        return true;
      })
      .sort((a, b) => (Number(a.dayOfMonth) || 1) - (Number(b.dayOfMonth) || 1));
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
    const ok = await handleConfirm(sip, { month: currentMonthStr, syncHolding: false });
    if (ok) Haptics.success();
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

  const renderStatus = (sip) => {
    const isLogged = sip.lastLoggedMonth === currentMonthStr;
    const day = Number(sip.dayOfMonth) || 1;
    if (isLogged) {
      return (
        <Badge tone="success">
          <CheckCircle2 className="w-3 h-3" /> Logged
        </Badge>
      );
    }
    if (day < todayDay) {
      return (
        <Badge tone="danger">
          <AlertCircle className="w-3 h-3" /> Overdue
        </Badge>
      );
    }
    if (day === todayDay) {
      return (
        <Badge tone="warning">
          <Clock className="w-3 h-3" /> Due Today
        </Badge>
      );
    }
    return (
      <Badge tone="neutral" className="num">
        <Calendar className="w-3 h-3" /> Due {day}
      </Badge>
    );
  };

  return (
    <div className="space-y-4">
      {/* Monthly SIP Allocation by Category (with Category, Broker, Bank Mandate & Status) */}
      {categoryTotals.length > 0 && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-secondary">
                Monthly SIP Allocation by Category
              </span>
              <p className="text-[11.5px] text-ink-muted mt-0.5">
                Category, broker, bank mandate &amp; monthly debit status · tap a card to filter
              </p>
            </div>
            <span className="num text-[13.5px] font-bold text-ink">
              {formatCurrency(totalMonthlySip)} <span className="text-ink-muted font-normal text-[12px]">/ mo</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {categoryTotals.map((entry) => {
              const share = totalMonthlySip > 0 ? Math.round((entry.total / totalMonthlySip) * 100) : 0;
              const isSelected = categoryFilter === entry.cat;
              const brokerLabel = entry.brokers.join(', ');
              const primaryBrokerStyle =
                BROKER_BADGE_STYLES[entry.brokers[0]] || BROKER_BADGE_STYLES.Other;
              const bankLabel = entry.banks.join(', ');

              const statusBadge = entry.allLogged ? (
                <Badge tone="success">
                  <CheckCircle2 className="w-3 h-3" /> Logged
                </Badge>
              ) : entry.hasOverdue ? (
                <Badge tone="danger">
                  <AlertCircle className="w-3 h-3" /> Overdue
                </Badge>
              ) : entry.hasDueToday ? (
                <Badge tone="warning">
                  <Clock className="w-3 h-3" /> Due Today
                </Badge>
              ) : (
                <Badge tone="neutral" className="num">
                  <Calendar className="w-3 h-3" /> Due {entry.primaryDay}
                </Badge>
              );

              return (
                <button
                  key={entry.cat}
                  type="button"
                  onClick={() => setCategoryFilter((prev) => (prev === entry.cat ? 'All' : entry.cat))}
                  className={`text-left p-3.5 rounded-2xl border transition-all space-y-2.5 ${
                    isSelected
                      ? 'bg-accent-soft/70 border-accent shadow-xs ring-1 ring-accent/20'
                      : 'bg-subtle/50 border-line hover:border-accent/40 hover:bg-surface'
                  }`}
                >
                  {/* Top: Category + Share & Amount */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-bold text-ink truncate">
                        {entry.cat}
                      </span>
                      <span className="num text-[11px] font-semibold text-accent bg-accent-soft px-2 py-0.5 rounded-full shrink-0">
                        {share}%
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="num text-[18px] font-bold text-ink leading-none">
                        {formatCurrency(entry.total)}
                        <span className="text-[11px] font-medium text-ink-muted ml-0.5">/mo</span>
                      </span>
                      <span className="text-[10.5px] font-medium text-ink-muted num">
                        {entry.items.length} {entry.items.length === 1 ? 'SIP' : 'SIPs'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-surface rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full transition-all"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>

                  {/* Metadata: Broker, Bank Mandate, Status */}
                  <div className="pt-2 border-t border-line/70 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink-muted font-medium">Broker</span>
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold leading-none ${primaryBrokerStyle}`}
                      >
                        {brokerLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink-muted font-medium">Bank Mandate</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-ink truncate">
                        <Landmark className="w-3 h-3 text-ink-muted shrink-0" />
                        <span className="truncate">{bankLabel}</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-ink-muted font-medium">Status</span>
                      {statusBadge}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Main Console Card */}
      <Card className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-line space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                <Repeat className="w-4 h-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[15px] font-bold text-ink leading-tight">
                    Mutual Funds (SIP)
                  </h3>
                  <span className="num text-[11px] font-semibold text-ink-muted bg-subtle border border-line px-1.5 py-0.5 rounded-md">
                    {sips.length}
                  </span>
                  {totalMonthlySip > 0 && (
                    <span className="num text-[11px] font-semibold text-accent bg-accent-soft px-2 py-0.5 rounded-full">
                      SIP {formatCurrency(totalMonthlySip)}/mo
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-ink-muted mt-0.5">
                  AMFI NAV · Direct Growth plans
                  {mfTotals.hasCost && (
                    <span className="num ml-2 text-ink-secondary">
                      · Invested <strong className="text-ink">{formatCurrency(mfTotals.invested)}</strong> · Value{' '}
                      <strong className="text-ink">{formatCurrency(mfTotals.value)}</strong>{' '}
                      <span className={mfTotals.pnl >= 0 ? 'text-positive font-semibold' : 'text-negative font-semibold'}>
                        ({mfTotals.pnl >= 0 ? '+' : '−'}{formatCurrency(Math.abs(mfTotals.pnl))}, {mfTotals.pnl >= 0 ? '+' : ''}{mfTotals.pnlPct.toFixed(2)}%)
                      </span>
                    </span>
                  )}
                </p>
              </div>
            </div>

            <Button
              variant={showForm ? 'secondary' : 'primary'}
              leftIcon={showForm ? X : Plus}
              onClick={() => {
                if (showForm) resetForm();
                else setShowForm(true);
              }}
            >
              {showForm ? 'Close' : 'Add SIP'}
            </Button>
          </div>

          {showForm && (
            <form
              onSubmit={handleSave}
              className="hidden lg:block p-4 rounded-2xl glass-well space-y-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <Input
                    label="Fund / SIP Name"
                    required
                    placeholder="e.g. UTI Nifty 50 Index"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
                <Input
                  label="Amount (₹)"
                  required
                  type="number"
                  min="1"
                  step="any"
                  placeholder="0"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  inputClassName="num"
                />
                <Input
                  label="Due Day (1–31)"
                  required
                  type="number"
                  min="1"
                  max="31"
                  value={form.dayOfMonth}
                  onChange={(e) => setForm({ ...form, dayOfMonth: e.target.value })}
                  inputClassName="num"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Select
                  label="Category"
                  value={form.fundCategory}
                  onChange={(e) => setForm({ ...form, fundCategory: e.target.value })}
                  options={FUND_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
                <Select
                  label="Broker"
                  value={form.broker}
                  onChange={(e) => setForm({ ...form, broker: e.target.value })}
                  options={SIP_BROKERS.map((b) => ({ value: b, label: b }))}
                />
                {bankAccounts.length > 0 ? (
                  <Select
                    label="Bank Mandate"
                    value={form.bankAccountName || defaultBank}
                    onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
                    options={bankAccounts.map((b) => ({ value: b, label: b }))}
                  />
                ) : (
                  <Input
                    label="Bank Mandate"
                    placeholder="e.g. Kotak"
                    value={form.bankAccountName}
                    onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
                  />
                )}
                <Select
                  label="Sync Holding (Opt)"
                  value={form.linkedAssetId}
                  onChange={(e) => setForm({ ...form, linkedAssetId: e.target.value })}
                  options={[
                    { value: '', label: 'No holding sync' },
                    ...assets.map((a) => ({ value: a._id, label: `Sync → ${a.assetName}` })),
                  ]}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <Button variant="secondary" onClick={resetForm}>Cancel</Button>
                <Button type="submit" loading={saving} leftIcon={Save}>
                  {editId ? 'Update SIP' : 'Save SIP'}
                </Button>
              </div>
            </form>
          )}

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {['All', 'Large-Cap', 'Mid-Cap', 'Flexi-Cap', 'Small-Cap', 'Index', 'Liquid Fund', 'Other'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`h-8 px-3 rounded-full text-[11.5px] font-medium whitespace-nowrap border transition-colors ${
                    categoryFilter === cat
                      ? 'bg-ink text-surface border-ink'
                      : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-accent/40'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <select
              value={brokerFilter}
              onChange={(e) => setBrokerFilter(e.target.value)}
              aria-label="Filter by broker"
              className="h-8 px-3 rounded-[9px] bg-subtle border border-line text-[12px] font-medium text-ink outline-none"
            >
              <option value="All">All Brokers</option>
              {SIP_BROKERS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
        </div>

        {/* Desktop Table */}
        {filteredSips.length > 0 ? (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-line/70 bg-white/75 dark:bg-[#161E30]/75">
                  <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-2.5 pl-5 pr-3">Mutual Fund / Scheme</th>
                    <th className="py-2.5 px-3 text-right">Units &amp; Avg NAV</th>
                    <th className="py-2.5 px-3 text-right">Live NAV</th>
                    <th className="py-2.5 px-3 text-right">Invested</th>
                    <th className="py-2.5 px-3 text-right">Current Value</th>
                    <th className="py-2.5 px-3 text-right">Total P&amp;L</th>
                    <th className="py-2.5 px-3 text-right">SIP / Due</th>
                    <th className="py-2.5 pl-3 pr-5 text-right w-44">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredSips.map((sip) => {
                    const isLogged = sip.lastLoggedMonth === currentMonthStr;
                    const isOverdue = !isLogged && (Number(sip.dayOfMonth) || 1) < todayDay;
                    const isDueToday = !isLogged && (Number(sip.dayOfMonth) || 1) === todayDay;
                    const linked = sip.linkedAssetId ? assetById[sip.linkedAssetId] : null;
                    const m = linked ? getHoldingMetrics(linked) : null;
                    const isGain = m ? m.pnl >= 0 : true;
                    const dayStr = String(Number(sip.dayOfMonth) || 1).padStart(2, '0');

                    return (
                      <tr
                        key={sip._id}
                        className={`group transition-colors ${
                          isLogged ? 'bg-positive-soft/20' : 'hover:bg-subtle/45'
                        }`}
                      >
                        <td className="py-3 pl-5 pr-3">
                          <div className="flex flex-col gap-1 min-w-0 max-w-[320px]">
                            <span className="text-[13.5px] font-semibold text-ink truncate" title={sip.title}>
                              {sip.title}
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {linked?.tickerOrIsin && (
                                <span className="text-[10px] font-mono text-ink-muted bg-subtle px-1.5 py-0.5 rounded">
                                  {linked.tickerOrIsin}
                                </span>
                              )}
                              <span className="text-[10.5px] text-ink-muted">
                                Direct Growth · {sip.fundCategory || 'Other'}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {m ? (
                            <>
                              <div className="num text-[13px] font-medium text-ink">
                                {formatQty(m.qty, linked.unitType || 'units')}
                              </div>
                              <div className="num text-[11px] text-ink-muted">
                                {m.avgBuyPrice ? `Avg ${formatCurrency(m.avgBuyPrice)}` : 'Avg —'}
                              </div>
                            </>
                          ) : (
                            <span className="text-[11px] text-ink-muted">Not linked</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right num text-[13px] font-medium text-ink whitespace-nowrap">
                          {m?.unitPrice ? formatCurrency(m.unitPrice) : '—'}
                        </td>

                        <td className="py-3 px-3 text-right num text-[13px] text-ink-secondary whitespace-nowrap">
                          {m?.hasCostBasis ? formatCurrency(m.invested) : '—'}
                        </td>

                        <td className="py-3 px-3 text-right num text-[13.5px] font-semibold text-ink whitespace-nowrap">
                          {m ? formatCurrency(m.currentValue) : '—'}
                        </td>

                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {m?.hasCostBasis ? (
                            <div className="inline-flex flex-col items-end">
                              <span className={`num text-[13px] font-semibold ${isGain ? 'text-positive' : 'text-negative'}`}>
                                {isGain ? '+' : '−'}{formatCurrency(Math.abs(m.pnl))}
                              </span>
                              <span
                                className={`num text-[10.5px] font-semibold px-1.5 py-0.5 rounded leading-none mt-0.5 ${
                                  isGain ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative'
                                }`}
                              >
                                {isGain ? '+' : ''}{m.pnlPct.toFixed(2)}%
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-ink-muted">—</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex flex-col items-end gap-0.5">
                            <span className="num text-[12.5px] font-bold text-accent">
                              {formatCurrency(sip.amount)}
                            </span>
                            <span className="num text-[10.5px] text-ink-muted">
                              Day {dayStr}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-1.5">
                            {isLogged ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={undoingId === sip._id}
                                leftIcon={RotateCcw}
                                onClick={() => handleUnconfirmSip(sip)}
                              >
                                Undo
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant={isOverdue || isDueToday ? 'primary' : 'secondary'}
                                loading={quickConfirmId === sip._id}
                                leftIcon={CheckCircle2}
                                onClick={() => handleClickConfirm(sip)}
                              >
                                Confirm
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEdit(sip)}
                              aria-label={`Edit ${sip.title}`}
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100 transition-all"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(sip._id)}
                              aria-label={`Delete ${sip.title}`}
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100 transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Rows (< lg) */}
            <div className="lg:hidden divide-y divide-line">
              {filteredSips.map((sip) => {
                const isLogged = sip.lastLoggedMonth === currentMonthStr;
                const isOverdue = !isLogged && (Number(sip.dayOfMonth) || 1) < todayDay;
                const isDueToday = !isLogged && (Number(sip.dayOfMonth) || 1) === todayDay;
                const linked = sip.linkedAssetId ? assetById[sip.linkedAssetId] : null;
                const brokerStyle = BROKER_BADGE_STYLES[sip.broker] || BROKER_BADGE_STYLES.Other;
                const dayStr = String(Number(sip.dayOfMonth) || 1).padStart(2, '0');

                return (
                  <div
                    key={sip._id}
                    className={`p-3.5 space-y-2.5 ${isLogged ? 'bg-positive-soft/20' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`num w-11 h-11 rounded-2xl border flex flex-col items-center justify-center leading-none shrink-0 ${
                            isLogged
                              ? 'bg-positive-soft/70 border-positive/25 text-positive'
                              : isOverdue
                              ? 'bg-negative-soft/70 border-negative/25 text-negative'
                              : isDueToday
                              ? 'bg-warning-soft/70 border-warning/30 text-warning'
                              : 'bg-subtle border-line text-ink'
                          }`}
                        >
                          <span className="text-[14px] font-bold">{dayStr}</span>
                          <span className="text-[8.5px] uppercase font-semibold opacity-75 mt-0.5">Day</span>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-ink truncate">{sip.title}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-semibold leading-none ${brokerStyle}`}>
                              {sip.broker || 'Groww'}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                              <Landmark className="w-3 h-3" /> {sip.bankAccountName || 'Bank'}
                            </span>
                            {renderStatus(sip)}
                          </div>
                          {linked && (() => {
                            const lm = getHoldingMetrics(linked);
                            const lg = lm.pnl >= 0;
                            return (
                              <div className="num text-[11px] text-ink-muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span>{formatQty(lm.qty, linked.unitType || 'units')}</span>
                                <span>Val <strong className="text-ink">{formatCurrency(lm.currentValue)}</strong></span>
                                {lm.hasCostBasis && (
                                  <span className={lg ? 'text-positive font-semibold' : 'text-negative font-semibold'}>
                                    {lg ? '+' : '−'}{formatCurrency(Math.abs(lm.pnl))} ({lg ? '+' : ''}{lm.pnlPct.toFixed(1)}%)
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                      <span className="num text-[15px] font-bold text-ink shrink-0">
                        {formatCurrency(sip.amount)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pl-14">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => { Haptics.light(); startEdit(sip); }}
                          aria-label={`Edit ${sip.title}`}
                          className="w-9 h-9 rounded-full inline-flex items-center justify-center text-ink-muted bg-subtle active:scale-90 transition-transform"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(sip._id)}
                          aria-label={`Delete ${sip.title}`}
                          className="w-9 h-9 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-negative bg-subtle active:scale-90 transition-transform"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {isLogged ? (
                        <button
                          type="button"
                          disabled={undoingId === sip._id}
                          onClick={() => handleUnconfirmSip(sip)}
                          className="min-h-[40px] px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 bg-negative-soft text-negative border border-negative/25 disabled:opacity-60 active:scale-95 transition-all"
                        >
                          {undoingId === sip._id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                          <span>Undo Log</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={quickConfirmId === sip._id}
                          onClick={() => { Haptics.light(); handleClickConfirm(sip); }}
                          className={`min-h-[40px] px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 active:scale-95 transition-all ${
                            isOverdue || isDueToday ? 'bg-accent text-white shadow-xs' : 'bg-accent-soft text-accent'
                          }`}
                        >
                          {quickConfirmId === sip._id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>Confirm &amp; Log</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <EmptyState
            icon={Repeat}
            title="No SIP schedules yet"
            description="Add your Index, Mid-Cap, Flexi-Cap, or Liquid fund SIPs to track monthly debit dates."
            action={
              <Button leftIcon={Plus} onClick={() => setShowForm(true)}>
                Add SIP
              </Button>
            }
          />
        )}
      </Card>

      {/* Mobile Add/Edit SIP Bottom Sheet (< lg only) */}
      {!isDesktop && (
        <ModalBottomSheet
          isOpen={showForm}
          onClose={resetForm}
          title={editId ? 'Edit SIP Schedule' : 'Add SIP Schedule'}
          subtitle="Track debit dates with opt-in holding sync"
          footer={
            <div className="w-full flex items-center gap-2">
              <Button variant="secondary" onClick={resetForm} className="flex-1 min-h-[44px]">Cancel</Button>
              <Button type="submit" form="mobile-sip-form" loading={saving} leftIcon={Save} className="flex-1 min-h-[44px]">
                {editId ? 'Update' : 'Save SIP'}
              </Button>
            </div>
          }
        >
          <form id="mobile-sip-form" onSubmit={handleSave} className="space-y-3.5">
            <Input
              label="Fund / SIP Name"
              required
              placeholder="e.g. UTI Nifty 50 Index"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                label="Amount (₹)"
                required
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                placeholder="0"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                inputClassName="num"
              />
              <Input
                label="Due Day (1–31)"
                required
                type="number"
                min="1"
                max="31"
                value={form.dayOfMonth}
                onChange={(e) => setForm({ ...form, dayOfMonth: e.target.value })}
                inputClassName="num"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Select
                label="Category"
                value={form.fundCategory}
                onChange={(e) => setForm({ ...form, fundCategory: e.target.value })}
                options={FUND_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
              <Select
                label="Broker"
                value={form.broker}
                onChange={(e) => setForm({ ...form, broker: e.target.value })}
                options={SIP_BROKERS.map((b) => ({ value: b, label: b }))}
              />
            </div>
            {bankAccounts.length > 0 ? (
              <Select
                label="Bank Mandate"
                value={form.bankAccountName || defaultBank}
                onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
                options={bankAccounts.map((b) => ({ value: b, label: b }))}
              />
            ) : (
              <Input
                label="Bank Mandate"
                placeholder="e.g. Kotak"
                value={form.bankAccountName}
                onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
              />
            )}
            <Select
              label="Sync Holding (Optional)"
              value={form.linkedAssetId}
              onChange={(e) => setForm({ ...form, linkedAssetId: e.target.value })}
              options={[
                { value: '', label: 'No holding sync' },
                ...assets.map((a) => ({ value: a._id, label: `Sync → ${a.assetName}` })),
              ]}
            />
          </form>
        </ModalBottomSheet>
      )}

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
