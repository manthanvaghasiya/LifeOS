import React, { useMemo, useState, useEffect } from 'react';
import {
  TrendingUp, Plus, Pencil, Trash2, Save, X,
  Landmark, ArrowUpRight, Lock, UserCheck, CheckCircle2, Layers
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { Card, KpiCard, Badge, Button, Input, Select, EmptyState } from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { Haptics } from '../../utils/haptics';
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

const getIpoMonthKey = (ipo) => {
  const ref = ipo?.listingDate || ipo?.allotmentDate || ipo?.openDate || ipo?.createdAt;
  if (!ref) return '';
  const d = new Date(ref);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 7);
};

const IpoTrackerTab = ({ ipos = [], setIpos, assets = [], bankAccounts = [], selectedMonth = '', monthLabel = '' }) => {
  const toast = useToast();
  const isDesktop = useIsDesktop();
  const defaultBank = bankAccounts[0] || '';

  const [statusFilter, setStatusFilter] = useState('All');
  const [periodMode, setPeriodMode] = useState('month'); // 'month' | 'all'
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(() => createEmptyForm(defaultBank));
  const [saving, setSaving] = useState(false);
  const [loggingId, setLoggingId] = useState(null);

  // Active / Live IPOs (not sold yet — Allotted, Applied, or Watchlist) matched with live Asset price if held!
  const liveIpos = useMemo(() => {
    return ipos
      .filter((i) => ['Allotted', 'Applied', 'Watchlist'].includes(i.status))
      .map((ipo) => {
        const ref = String(ipo.applicationRef || '').toUpperCase();
        const nameKey = String(ipo.companyName || '').toLowerCase().replace(/\blimited\b|\bltd\b/g, '').trim();
        const matchedAsset = assets.find((a) => {
          const ticker = String(a.tickerOrIsin || '').toUpperCase();
          const aName = String(a.assetName || '').toLowerCase().replace(/\blimited\b|\bltd\b/g, '').trim();
          const notes = String(a.notes || '').toUpperCase();
          return (
            (ref && (ticker === ref || notes.includes(ref))) ||
            (nameKey.length >= 6 && aName.includes(nameKey.slice(0, 14)))
          );
        });
        return { ipo, asset: matchedAsset || null };
      });
  }, [ipos, assets]);

  const periodIpos = useMemo(() => {
    if (periodMode !== 'month' || !selectedMonth) return ipos;
    return ipos.filter((i) => getIpoMonthKey(i) === selectedMonth);
  }, [ipos, periodMode, selectedMonth]);

  // Strict UPI Mandate Locked KPI: status === 'Applied' && mandateStatus === 'Approved / Locked'
  const stats = useMemo(() => {
    const lockedList = periodIpos.filter(
      (i) => i.status === 'Applied' && i.mandateStatus === 'Approved / Locked'
    );
    const locked = lockedList.reduce((s, i) => s + (Number(i.amountBlocked) || 0), 0);
    const totalGain = periodIpos
      .filter((i) => i.realizedGainLoss !== null && i.realizedGainLoss !== undefined)
      .reduce((s, i) => s + (Number(i.realizedGainLoss) || 0), 0);
    const allottedCount = periodIpos.filter((i) => i.status === 'Allotted' || i.status === 'Listed').length;
    const statusCounts = { All: periodIpos.length };
    IPO_STATUSES.forEach((st) => {
      statusCounts[st] = periodIpos.filter((i) => i.status === st).length;
    });
    return { locked, lockedCount: lockedList.length, totalGain, allottedCount, statusCounts };
  }, [periodIpos]);

  const filteredIpos = useMemo(() => {
    if (statusFilter === 'All') return periodIpos;
    return periodIpos.filter((i) => i.status === statusFilter);
  }, [periodIpos, statusFilter]);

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
    <div className="space-y-4">
      {/* Mobile Compact 3-Pill Summary Strip (< lg) */}
      <div className="lg:hidden grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-surface border border-line p-3 text-center shadow-xs">
          <div className="text-[10px] font-semibold uppercase text-ink-muted">UPI Locked</div>
          <div className="num text-[14px] font-bold text-warning mt-0.5 truncate">{formatCurrency(stats.locked)}</div>
        </div>
        <div className="rounded-2xl bg-surface border border-line p-3 text-center shadow-xs">
          <div className="text-[10px] font-semibold uppercase text-ink-muted">Allotted</div>
          <div className="num text-[15px] font-bold text-accent mt-0.5">{stats.allottedCount}</div>
        </div>
        <div className="rounded-2xl bg-surface border border-line p-3 text-center shadow-xs">
          <div className="text-[10px] font-semibold uppercase text-ink-muted">Realized</div>
          <div className={`num text-[14px] font-bold mt-0.5 truncate ${stats.totalGain >= 0 ? 'text-positive' : 'text-negative'}`}>
            {stats.totalGain >= 0 ? '+' : '−'}{formatCurrency(Math.abs(stats.totalGain))}
          </div>
        </div>
      </div>

      {/* 3-Card Summary Strip (lg+) — UNTOUCHED */}
      <div className="hidden lg:grid lg:grid-cols-3 gap-4">
        <KpiCard
          label="UPI Mandate Locked"
          value={formatCurrency(stats.locked)}
          icon={Lock}
          iconTone={stats.lockedCount > 0 ? 'warning' : 'neutral'}
          sublabel={
            stats.lockedCount > 0
              ? `${stats.lockedCount} applied ${stats.lockedCount === 1 ? 'mandate' : 'mandates'} active`
              : 'No blocked capital'
          }
        />
        <KpiCard
          label="Allotted / Listed"
          value={String(stats.allottedCount)}
          icon={Layers}
          iconTone="accent"
          sublabel={`${ipos.length} total IPO applications`}
        />
        <KpiCard
          label="Realized Listing Gain / Loss"
          value={`${stats.totalGain >= 0 ? '+' : '−'}${formatCurrency(Math.abs(stats.totalGain))}`}
          icon={TrendingUp}
          iconTone={stats.totalGain >= 0 ? 'positive' : 'negative'}
          sublabel="Net closed listing P&L"
        />
      </div>

      {/* Live / Active IPOs (Currently Held / Applied / Watchlist — always visible regardless of month) */}
      {liveIpos.length > 0 && (
        <Card className="overflow-hidden border-positive/30">
          <div className="px-5 py-3 bg-positive-soft/35 border-b border-positive/20 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-positive text-white inline-flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-[14.5px] font-bold text-ink leading-tight">
                    Live IPOs (Holding / Active)
                  </h3>
                  <span className="num text-[10.5px] font-bold bg-surface border border-positive/25 text-positive px-2 py-0.5 rounded-full">
                    {liveIpos.length} active
                  </span>
                </div>
                <p className="text-[11.5px] text-ink-muted">
                  IPOs not sold yet or pending allotment — tracked live with real market value
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-line">
            {liveIpos.map(({ ipo, asset }) => {
              const qty = asset?.quantity || (ipo.lotSize * (ipo.lotsApplied || 1));
              const invested = asset?.investedAmount || ipo.amountBlocked || 0;
              const livePrice = asset?.unitPrice || null;
              const curVal = asset?.currentValue || invested;
              const pnl = asset ? curVal - invested : 0;
              const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
              const isPos = pnl >= 0;

              return (
                <div key={ipo._id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-subtle/30 transition-colors">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-bold text-ink">{ipo.companyName}</span>
                      <Badge tone="success" className="text-[10px]">
                        {ipo.status === 'Allotted' ? 'Holding · Not Sold' : ipo.status}
                      </Badge>
                      <Badge tone="neutral" className="text-[10px]">{ipo.issueType}</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-ink-muted">
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold leading-none ${BROKER_BADGE_STYLES[ipo.broker] || BROKER_BADGE_STYLES.Other}`}>
                        {ipo.broker}
                      </span>
                      {asset?.tickerOrIsin && (
                        <span className="font-mono text-[10.5px] bg-subtle px-1.5 py-0.5 rounded text-ink-secondary">
                          {asset.tickerOrIsin}
                        </span>
                      )}
                      {qty > 0 && <span className="num">{qty} shares × ₹{ipo.bidPrice}</span>}
                      {ipo.listingDate && (
                        <span className="num">
                          Listed {new Date(ipo.listingDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      )}
                    </div>
                    {ipo.notes && (
                      <p className="text-[11px] text-ink-muted">{ipo.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-5 shrink-0">
                    <div className="text-right num hidden sm:block">
                      <div className="text-[10px] font-semibold uppercase text-ink-muted">Invested</div>
                      <div className="text-[13.5px] font-semibold text-ink-secondary">{formatCurrency(invested)}</div>
                    </div>
                    {livePrice && (
                      <div className="text-right num">
                        <div className="text-[10px] font-semibold uppercase text-ink-muted">Live Price</div>
                        <div className="text-[13.5px] font-bold text-ink">{formatCurrency(livePrice)}</div>
                      </div>
                    )}
                    <div className="text-right num">
                      <div className="text-[10px] font-semibold uppercase text-ink-muted">
                        {asset ? 'Current Value' : 'Blocked'}
                      </div>
                      <div className="text-[14.5px] font-bold text-ink">{formatCurrency(curVal)}</div>
                      {asset && invested > 0 && (
                        <div className={`text-[11px] font-bold ${isPos ? 'text-positive' : 'text-negative'}`}>
                          {isPos ? '+' : '−'}{formatCurrency(Math.abs(pnl))} ({isPos ? '+' : ''}{pnlPct.toFixed(1)}%)
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => startEdit(ipo)}
                      aria-label={`Edit ${ipo.companyName}`}
                      className="w-8 h-8 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle inline-flex items-center justify-center"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Main Command Board */}
      <Card className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-line space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-warning-soft text-warning flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-ink leading-tight">
                  Mainboard &amp; SME IPO Command Board
                </h3>
                <p className="text-[12px] text-ink-muted">
                  UPI mandate lock status, family applicants, allotment &amp; listing gain/loss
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
              {showForm ? 'Close' : 'Add IPO'}
            </Button>
          </div>

          {/* Add/Edit Form (Desktop Inline) */}
          {showForm && (
            <form
              onSubmit={handleSave}
              className="hidden lg:block p-4 rounded-2xl bg-subtle/50 border border-line space-y-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <Input
                    label="Company Name"
                    required
                    placeholder="e.g. NTPC Green Energy"
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  />
                </div>
                <Select
                  label="Issue Type"
                  value={form.issueType}
                  onChange={(e) => setForm({ ...form, issueType: e.target.value })}
                  options={[
                    { value: 'Mainboard', label: 'Mainboard' },
                    { value: 'SME', label: 'SME' },
                  ]}
                />
                <Select
                  label="Broker"
                  value={form.broker}
                  onChange={(e) => setForm({ ...form, broker: e.target.value })}
                  options={IPO_BROKERS.map((b) => ({ value: b, label: b }))}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Select
                  label="Allotment Status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  options={IPO_STATUSES.map((s) => ({ value: s, label: s }))}
                />
                <Select
                  label="UPI Mandate Status"
                  value={form.mandateStatus}
                  onChange={(e) => setForm({ ...form, mandateStatus: e.target.value })}
                  options={MANDATE_STATUSES.map((m) => ({ value: m, label: m }))}
                />
                <div>
                  <Input
                    label="Applicant"
                    list="applicant-presets"
                    placeholder="Self, Father..."
                    value={form.applicantName}
                    onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
                  />
                  <datalist id="applicant-presets">
                    {APPLICANT_PRESETS.map((p) => <option key={p} value={p} />)}
                  </datalist>
                </div>
                <Input
                  label="Application Ref"
                  placeholder="Ref / PAN tag"
                  value={form.applicationRef}
                  onChange={(e) => setForm({ ...form, applicationRef: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { key: 'openDate', label: 'Open Date' },
                  { key: 'closeDate', label: 'Close Date' },
                  { key: 'allotmentDate', label: 'Allotment' },
                  { key: 'listingDate', label: 'Listing Date' },
                ].map((f) => (
                  <Input
                    key={f.key}
                    label={f.label}
                    type="date"
                    value={form[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  />
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <Input
                  label="Lot Size"
                  type="number"
                  min="0"
                  placeholder="Qty/lot"
                  value={form.lotSize}
                  onChange={(e) => setForm({ ...form, lotSize: e.target.value })}
                  inputClassName="num"
                />
                <Input
                  label="Lots"
                  type="number"
                  min="0"
                  value={form.lotsApplied}
                  onChange={(e) => setForm({ ...form, lotsApplied: e.target.value })}
                  inputClassName="num"
                />
                <Input
                  label="Bid Price (₹)"
                  type="number"
                  min="0"
                  step="any"
                  value={form.bidPrice}
                  onChange={(e) => setForm({ ...form, bidPrice: e.target.value })}
                  inputClassName="num"
                />
                <Input
                  label="Blocked (₹)"
                  type="number"
                  min="0"
                  step="any"
                  placeholder={autoCalcBlocked ? `Auto: ₹${autoCalcBlocked}` : 'Amount'}
                  value={form.amountBlocked}
                  onChange={(e) => setForm({ ...form, amountBlocked: e.target.value })}
                  inputClassName="num"
                />
                <Input
                  label="Listing Price (₹)"
                  type="number"
                  min="0"
                  step="any"
                  value={form.listingPrice}
                  onChange={(e) => setForm({ ...form, listingPrice: e.target.value })}
                  inputClassName="num"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {bankAccounts.length > 0 ? (
                  <Select
                    label="UPI Bank"
                    value={form.upiBank || defaultBank}
                    onChange={(e) => setForm({ ...form, upiBank: e.target.value })}
                    options={bankAccounts.map((b) => ({ value: b, label: b }))}
                  />
                ) : (
                  <Input
                    label="UPI Bank"
                    placeholder="e.g. Kotak"
                    value={form.upiBank}
                    onChange={(e) => setForm({ ...form, upiBank: e.target.value })}
                  />
                )}
                <div className="sm:col-span-2">
                  <Input
                    label="Notes"
                    placeholder="GMP, registrar link, strategy..."
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <Button variant="secondary" onClick={resetForm}>Cancel</Button>
                <Button type="submit" loading={saving} leftIcon={Save}>
                  {editId ? 'Update IPO' : 'Save IPO'}
                </Button>
              </div>
            </form>
          )}

          {/* Period Switcher + Pipeline Filter Chips with Counts */}
          <div className="flex flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {selectedMonth && (
              <div className="inline-flex p-0.5 rounded-full bg-subtle border border-line shrink-0">
                <button
                  type="button"
                  onClick={() => setPeriodMode('month')}
                  className={`h-7 px-3 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    periodMode === 'month' ? 'bg-accent text-white shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {monthLabel || selectedMonth}
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodMode('all')}
                  className={`h-7 px-3 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    periodMode === 'all' ? 'bg-accent text-white shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  All ({ipos.length})
                </button>
              </div>
            )}
            {['All', ...IPO_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`h-8 px-3 rounded-full text-[11.5px] font-medium whitespace-nowrap border inline-flex items-center gap-1.5 transition-colors ${
                  statusFilter === st
                    ? 'bg-ink text-surface border-ink'
                    : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-accent/40'
                }`}
              >
                <span>{st}</span>
                <span
                  className={`num text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none ${
                    statusFilter === st ? 'bg-surface/20 text-surface' : 'bg-subtle text-ink-muted'
                  }`}
                >
                  {stats.statusCounts[st] || 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Desktop Command Table / Mobile Cards */}
        {filteredIpos.length > 0 ? (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-line/70 bg-white/65 dark:bg-[#161E30]/70 backdrop-blur-xl">
                  <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-2.5 pl-4 pr-2">Company / Issue</th>
                    <th className="py-2.5 px-2">Applicant</th>
                    <th className="py-2.5 px-2">Broker / Bank</th>
                    <th className="py-2.5 px-2">Key Dates</th>
                    <th className="py-2.5 px-2 text-right">Blocked</th>
                    <th className="py-2.5 px-2">Mandate</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 px-2 text-right">G/L</th>
                    <th className="py-2.5 pl-2 pr-4 text-right w-32">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredIpos.map((ipo) => {
                    const stStyle = IPO_STATUS_STYLES[ipo.status] || IPO_STATUS_STYLES.Watchlist;
                    const mStyle = MANDATE_STATUS_STYLES[ipo.mandateStatus] || MANDATE_STATUS_STYLES.Pending;
                    const bStyle = BROKER_BADGE_STYLES[ipo.broker] || BROKER_BADGE_STYLES.Other;
                    const hasGain = ipo.realizedGainLoss !== null && ipo.realizedGainLoss !== undefined;

                    return (
                      <tr key={ipo._id} className="group hover:bg-subtle/45 transition-colors">
                        <td className="py-3 pl-4 pr-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-ink">{ipo.companyName}</span>
                            <Badge tone="neutral" className="text-[9.5px] uppercase">{ipo.issueType}</Badge>
                          </div>
                          {ipo.notes && (
                            <p className="text-[11px] text-ink-muted truncate max-w-[200px] mt-0.5" title={ipo.notes}>
                              {ipo.notes}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1 text-[12px] font-medium text-ink">
                            <UserCheck className="w-3.5 h-3.5 text-accent" />
                            {ipo.applicantName || 'Self'}
                          </div>
                          {ipo.applicationRef && (
                            <div className="text-[10px] font-mono text-ink-muted mt-0.5">#{ipo.applicationRef}</div>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-0.5 rounded-md border text-[10.5px] font-medium ${bStyle}`}>
                            {ipo.broker || 'Groww'}
                          </span>
                          {ipo.upiBank && (
                            <div className="inline-flex items-center gap-1 text-[11px] text-ink-muted mt-1 ml-1">
                              <Landmark className="w-3 h-3" /> {ipo.upiBank}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 num text-[11px] text-ink-secondary space-y-0.5 whitespace-nowrap">
                          {ipo.openDate && <div>Open {formatDate(ipo.openDate)}</div>}
                          {ipo.closeDate && <div>Close {formatDate(ipo.closeDate)}</div>}
                          {ipo.allotmentDate && <div className="text-accent font-medium">Allot {formatDate(ipo.allotmentDate)}</div>}
                          {ipo.listingDate && <div className="text-warning font-medium">List {formatDate(ipo.listingDate)}</div>}
                          {!ipo.openDate && !ipo.closeDate && !ipo.allotmentDate && !ipo.listingDate && (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right num text-[13.5px] font-semibold text-ink whitespace-nowrap">
                          {ipo.amountBlocked > 0 ? formatCurrency(ipo.amountBlocked) : '—'}
                        </td>

                        <td className="py-3 px-3">
                          <select
                            value={ipo.mandateStatus || 'Pending'}
                            onChange={(e) => handleQuickUpdate(ipo, { mandateStatus: e.target.value })}
                            aria-label={`UPI mandate status for ${ipo.companyName}`}
                            className={`h-7 px-2 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer ${mStyle}`}
                          >
                            {MANDATE_STATUSES.map((m) => (
                              <option key={m} value={m} className="bg-surface text-ink">
                                {m === 'Approved / Locked' ? 'Approved · Locked' : m}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3 px-3">
                          <select
                            value={ipo.status}
                            onChange={(e) => handleQuickUpdate(ipo, { status: e.target.value })}
                            aria-label={`Allotment status for ${ipo.companyName}`}
                            className={`h-7 px-2 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer ${stStyle}`}
                          >
                            {IPO_STATUSES.map((s) => (
                              <option key={s} value={s} className="bg-surface text-ink">{s}</option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {hasGain ? (
                            <span
                              className={`num text-[13px] font-semibold ${
                                ipo.realizedGainLoss >= 0 ? 'text-positive' : 'text-negative'
                              }`}
                            >
                              {ipo.realizedGainLoss >= 0 ? '+' : '−'}
                              {formatCurrency(Math.abs(ipo.realizedGainLoss))}
                            </span>
                          ) : (
                            <span className="text-[11.5px] text-ink-muted">—</span>
                          )}
                        </td>

                        <td className="py-3 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-1.5">
                            {hasGain && ipo.realizedGainLoss !== 0 && !ipo.linkedTransactionId && !ipo.gainRecordedManually && (
                              <Button
                                size="sm"
                                loading={loggingId === ipo._id}
                                leftIcon={ArrowUpRight}
                                onClick={() => handleLogGain(ipo)}
                              >
                                Log Gain
                              </Button>
                            )}
                            {(ipo.linkedTransactionId || ipo.gainRecordedManually) && (
                              <Badge tone="success">
                                <CheckCircle2 className="w-3 h-3" /> {ipo.gainRecordedManually && !ipo.linkedTransactionId ? 'Recorded' : 'Synced'}
                              </Badge>
                            )}
                            <button
                              type="button"
                              onClick={() => startEdit(ipo)}
                              aria-label={`Edit ${ipo.companyName}`}
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100 transition-all"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(ipo._id)}
                              aria-label={`Delete ${ipo.companyName}`}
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

            {/* Mobile & Tablet Cards (< lg) */}
            <div className="p-3.5 space-y-3 lg:hidden">
              {filteredIpos.map((ipo) => {
                const stStyle = IPO_STATUS_STYLES[ipo.status] || IPO_STATUS_STYLES.Watchlist;
                const mStyle = MANDATE_STATUS_STYLES[ipo.mandateStatus] || MANDATE_STATUS_STYLES.Pending;
                const bStyle = BROKER_BADGE_STYLES[ipo.broker] || BROKER_BADGE_STYLES.Other;
                const hasGain = ipo.realizedGainLoss !== null && ipo.realizedGainLoss !== undefined;
                const curMandateIdx = MANDATE_STATUSES.indexOf(ipo.mandateStatus || 'Pending');
                const nextMandate = MANDATE_STATUSES[(curMandateIdx + 1) % MANDATE_STATUSES.length];

                return (
                  <div
                    key={ipo._id}
                    className="p-4 rounded-2xl bg-surface border border-line shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="font-bold text-[15px] text-ink truncate">{ipo.companyName}</h4>
                          <Badge tone="neutral" className="text-[9.5px] uppercase">{ipo.issueType}</Badge>
                          <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-semibold leading-none ${bStyle}`}>
                            {ipo.broker || 'Groww'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[12px] text-ink-secondary">
                          {ipo.amountBlocked > 0 && (
                            <span className="num font-bold text-ink">{formatCurrency(ipo.amountBlocked)}</span>
                          )}
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-subtle border border-line text-[10.5px] font-medium">
                            <UserCheck className="w-3 h-3 text-accent" /> {ipo.applicantName || 'Self'}
                          </span>
                          {ipo.upiBank && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                              <Landmark className="w-3 h-3" /> {ipo.upiBank}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => { Haptics.light(); startEdit(ipo); }}
                          aria-label={`Edit ${ipo.companyName}`}
                          className="w-9 h-9 rounded-full bg-subtle text-ink-secondary inline-flex items-center justify-center active:scale-90"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ipo._id)}
                          aria-label={`Delete ${ipo.companyName}`}
                          className="w-9 h-9 rounded-full bg-subtle text-ink-muted hover:text-negative inline-flex items-center justify-center active:scale-90"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* 1-tap interactive UPI Mandate pill */}
                      <button
                        type="button"
                        onClick={() => {
                          Haptics.selection();
                          handleQuickUpdate(ipo, { mandateStatus: nextMandate });
                        }}
                        className={`min-h-[36px] px-3 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 active:scale-95 transition-transform ${mStyle}`}
                        title="Tap to cycle mandate status"
                      >
                        <Lock className="w-3 h-3" />
                        <span>{ipo.mandateStatus === 'Approved / Locked' ? 'UPI Locked' : (ipo.mandateStatus || 'Pending')}</span>
                      </button>

                      <select
                        value={ipo.status}
                        onChange={(e) => { Haptics.selection(); handleQuickUpdate(ipo, { status: e.target.value }); }}
                        aria-label={`Status for ${ipo.companyName}`}
                        className={`min-h-[36px] px-3 rounded-full border text-[11px] font-bold outline-none ${stStyle}`}
                      >
                        {IPO_STATUSES.map((s) => <option key={s} value={s} className="bg-surface text-ink">{s}</option>)}
                      </select>
                    </div>

                    {(hasGain || ipo.linkedTransactionId || ipo.gainRecordedManually) && (
                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-line">
                        {hasGain ? (
                          <span className={`num text-[14px] font-bold ${ipo.realizedGainLoss >= 0 ? 'text-positive' : 'text-negative'}`}>
                            Listing {ipo.realizedGainLoss >= 0 ? '+' : '−'}{formatCurrency(Math.abs(ipo.realizedGainLoss))}
                          </span>
                        ) : <span />}

                        {hasGain && ipo.realizedGainLoss !== 0 && !ipo.linkedTransactionId && !ipo.gainRecordedManually && (
                          <button
                            type="button"
                            onClick={() => { Haptics.light(); handleLogGain(ipo); }}
                            disabled={loggingId === ipo._id}
                            className="min-h-[38px] px-4 rounded-full bg-accent text-white text-[12px] font-semibold inline-flex items-center gap-1 active:scale-95"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            <span>Log Gain</span>
                          </button>
                        )}
                        {(ipo.linkedTransactionId || ipo.gainRecordedManually) && (
                          <Badge tone="success"><CheckCircle2 className="w-3 h-3" /> {ipo.gainRecordedManually && !ipo.linkedTransactionId ? 'Recorded' : 'Synced'}</Badge>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <EmptyState
            icon={TrendingUp}
            title="No IPOs in this view"
            description="Add Mainboard or SME IPO applications to monitor UPI mandates, allotment results, and listing gains."
            action={
              <Button leftIcon={Plus} onClick={() => setShowForm(true)}>
                Add IPO
              </Button>
            }
          />
        )}
      </Card>

      {/* Mobile Add/Edit IPO Bottom Sheet (< lg only) */}
      {!isDesktop && (
        <ModalBottomSheet
          isOpen={showForm}
          onClose={resetForm}
          title={editId ? 'Edit IPO Application' : 'Add IPO Application'}
          subtitle="Track UPI mandates, allotment & listing gains"
          maxHeight="max-h-[92dvh]"
          footer={
            <div className="w-full flex items-center gap-2">
              <Button variant="secondary" onClick={resetForm} className="flex-1 min-h-[44px]">Cancel</Button>
              <Button type="submit" form="mobile-ipo-form" loading={saving} leftIcon={Save} className="flex-1 min-h-[44px]">
                {editId ? 'Update' : 'Save IPO'}
              </Button>
            </div>
          }
        >
          <form id="mobile-ipo-form" onSubmit={handleSave} className="space-y-3.5">
            <Input
              label="Company Name"
              required
              placeholder="e.g. NTPC Green Energy"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <Select
                label="Broker"
                value={form.broker}
                onChange={(e) => setForm({ ...form, broker: e.target.value })}
                options={IPO_BROKERS.map((b) => ({ value: b, label: b }))}
              />
              <Input
                label="Applicant"
                list="mobile-applicant-presets"
                placeholder="Self, Father..."
                value={form.applicantName}
                onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
              />
              <datalist id="mobile-applicant-presets">
                {APPLICANT_PRESETS.map((p) => <option key={p} value={p} />)}
              </datalist>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Select
                label="Status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                options={IPO_STATUSES.map((s) => ({ value: s, label: s }))}
              />
              <Select
                label="UPI Mandate"
                value={form.mandateStatus}
                onChange={(e) => setForm({ ...form, mandateStatus: e.target.value })}
                options={MANDATE_STATUSES.map((m) => ({ value: m, label: m }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                label="Blocked Amt (₹)"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                placeholder={autoCalcBlocked ? `Auto: ₹${autoCalcBlocked}` : 'Amount'}
                value={form.amountBlocked}
                onChange={(e) => setForm({ ...form, amountBlocked: e.target.value })}
                inputClassName="num"
              />
              <Input
                label="Listing Price (₹)"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={form.listingPrice}
                onChange={(e) => setForm({ ...form, listingPrice: e.target.value })}
                inputClassName="num"
              />
            </div>
            {bankAccounts.length > 0 && (
              <Select
                label="UPI Bank"
                value={form.upiBank || defaultBank}
                onChange={(e) => setForm({ ...form, upiBank: e.target.value })}
                options={bankAccounts.map((b) => ({ value: b, label: b }))}
              />
            )}
            <Input
              label="Notes"
              placeholder="GMP, registrar link, strategy..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </form>
        </ModalBottomSheet>
      )}
    </div>
  );
};

export default IpoTrackerTab;
