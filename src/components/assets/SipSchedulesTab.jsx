import React, { useMemo, useState, useEffect } from 'react';
import {
  Plus, Pencil, Trash2, CheckCircle2, Calendar, Landmark,
  AlertCircle, Save, X, Link2, Repeat, Clock, Loader2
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

const SipSchedulesTab = ({ sips = [], setSips, assets = [], bankAccounts = [], onAssetSynced }) => {
  const toast = useToast();
  const isDesktop = useIsDesktop();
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

  const { categoryTotals, totalMonthlySip } = useMemo(() => {
    const map = {};
    let total = 0;
    sips.filter((s) => s.isActive !== false).forEach((s) => {
      const amt = Number(s.amount) || 0;
      const key = s.fundCategory || 'Other';
      map[key] = (map[key] || 0) + amt;
      total += amt;
    });
    return {
      categoryTotals: Object.entries(map).sort((a, b) => b[1] - a[1]),
      totalMonthlySip: total,
    };
  }, [sips]);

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
      {/* Compact Category Allocation Summary Bar (lg+) */}
      {categoryTotals.length > 0 && (
        <Card padding="md" className="hidden lg:block space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-secondary">
              Monthly SIP Allocation by Category
            </span>
            <span className="num text-[13px] font-semibold text-ink">
              {formatCurrency(totalMonthlySip)} <span className="text-ink-muted font-normal">/ mo</span>
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {categoryTotals.map(([cat, total]) => {
              const share = totalMonthlySip > 0 ? Math.round((total / totalMonthlySip) * 100) : 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter((prev) => (prev === cat ? 'All' : cat))}
                  className={`text-left p-3 rounded-xl border transition-colors ${
                    categoryFilter === cat
                      ? 'bg-accent-soft border-accent/40'
                      : 'bg-subtle/60 border-line hover:border-accent/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10.5px] font-semibold text-ink-secondary">
                    <span className="truncate">{cat}</span>
                    <span className="num text-accent">{share}%</span>
                  </div>
                  <div className="num text-[15px] font-bold text-ink mt-1">
                    {formatCurrency(total)}
                  </div>
                  <div className="w-full h-1 bg-surface rounded-full overflow-hidden mt-2">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${share}%` }} />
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
                <h3 className="text-[15px] font-semibold text-ink leading-tight">
                  Recurring SIP Schedules
                </h3>
                <p className="text-[12px] text-ink-muted">
                  Index, Mid-Cap, Flexi-Cap, Liquid funds with opt-in holding sync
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
              className="hidden lg:block p-4 rounded-2xl bg-subtle/50 border border-line space-y-3.5"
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
              {['All', 'Index', 'Mid-Cap', 'Flexi-Cap', 'Liquid Fund', 'Gold/Silver ETF', 'Other'].map((cat) => (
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
                <thead className="border-b border-line bg-subtle/40">
                  <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-2.5 pl-5 pr-3 w-16">Day</th>
                    <th className="py-2.5 px-3">Scheme / Fund</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Broker</th>
                    <th className="py-2.5 px-3">Bank Mandate</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 pl-3 pr-5 text-right w-52">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredSips.map((sip) => {
                    const isLogged = sip.lastLoggedMonth === currentMonthStr;
                    const isOverdue = !isLogged && (Number(sip.dayOfMonth) || 1) < todayDay;
                    const isDueToday = !isLogged && (Number(sip.dayOfMonth) || 1) === todayDay;
                    const linked = sip.linkedAssetId ? assetById[sip.linkedAssetId] : null;
                    const brokerStyle = BROKER_BADGE_STYLES[sip.broker] || BROKER_BADGE_STYLES.Other;
                    const dayStr = String(Number(sip.dayOfMonth) || 1).padStart(2, '0');

                    return (
                      <tr
                        key={sip._id}
                        className={`group transition-colors ${
                          isLogged ? 'bg-positive-soft/20' : 'hover:bg-subtle/45'
                        }`}
                      >
                        <td className="py-3 pl-5 pr-3">
                          <div
                            className={`num w-9 h-9 rounded-xl border flex items-center justify-center text-[13px] font-bold ${
                              isLogged
                                ? 'bg-positive-soft/60 border-positive/25 text-positive'
                                : isOverdue
                                ? 'bg-negative-soft/60 border-negative/25 text-negative'
                                : isDueToday
                                ? 'bg-warning-soft/70 border-warning/30 text-warning'
                                : 'bg-subtle border-line text-ink'
                            }`}
                          >
                            {dayStr}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[13.5px] text-ink">{sip.title}</div>
                          {linked && (
                            <div className="inline-flex items-center gap-1 text-[11px] text-accent mt-0.5">
                              <Link2 className="w-3 h-3" /> Syncs → {linked.assetName}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <Badge tone="accent">{sip.fundCategory || 'Other'}</Badge>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-medium ${brokerStyle}`}>
                            {sip.broker || 'Groww'}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-secondary">
                            <Landmark className="w-3.5 h-3.5 text-ink-muted" />
                            {sip.bankAccountName || 'Bank'}
                          </span>
                        </td>
                        <td className="py-3 px-3">{renderStatus(sip)}</td>
                        <td className="py-3 px-3 text-right num text-[13.5px] font-semibold text-ink whitespace-nowrap">
                          {formatCurrency(sip.amount)}
                        </td>
                        <td className="py-3 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-1.5">
                            {!isLogged && (
                              <Button
                                size="sm"
                                variant={isOverdue || isDueToday ? 'primary' : 'secondary'}
                                loading={quickConfirmId === sip._id}
                                leftIcon={CheckCircle2}
                                onClick={() => handleClickConfirm(sip)}
                              >
                                Confirm &amp; Log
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
                          {linked && (
                            <div className="inline-flex items-center gap-1 text-accent text-[11px] mt-1">
                              <Link2 className="w-3 h-3" /> Syncs → {linked.assetName}
                            </div>
                          )}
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
                      {!isLogged && (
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
