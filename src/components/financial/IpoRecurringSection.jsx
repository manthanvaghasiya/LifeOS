import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, Trash2, Pencil, Save, X, CheckCircle2, Landmark,
  Calendar, Repeat, Loader2, ArrowRight, AlertCircle, Banknote,
  Briefcase, Clock, TrendingUp, Wallet, RotateCcw
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { useToast } from '../../context/ToastContext';
import { Card, KpiCard, Badge, Button, Input, Select, EmptyState } from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { Haptics } from '../../utils/haptics';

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

const getCurrentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const getOrdinal = (n) => {
  const num = Number(n) || 1;
  const s = ['th', 'st', 'nd', 'rd'];
  const v = num % 100;
  return `${num}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

const IpoRecurringSection = ({ bankAccounts = [], expenseCategories = [], onTransactionCreated }) => {
  const toast = useToast();
  const isDesktop = useIsDesktop();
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
    bankAccountName: defaultBank, dayOfMonth: '5', notes: '',
  });
  const [savingRec, setSavingRec] = useState(false);
  const [confirmingRecId, setConfirmingRecId] = useState(null);
  const [undoingRecId, setUndoingRecId] = useState(null);

  const handleUnconfirmRec = async (item) => {
    if (!item?._id || undoingRecId) return;
    if (!window.confirm(`Reverse "${item.title}" log for ${currentMonthStr}?`)) return;
    setUndoingRecId(item._id);
    Haptics.medium();
    try {
      const res = await API.post(`/recurring/${item._id}/unconfirm`, { month: currentMonthStr });
      if (res.data?.item) {
        setRecurring((prev) => prev.map((r) => (r._id === item._id ? res.data.item : r)));
      }
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction' } }));
      Haptics.success();
      toast.success(`Reversed "${item.title}" for ${currentMonthStr}!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not reverse bill log.');
    } finally {
      setUndoingRecId(null);
    }
  };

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
    const active = recurring.filter((r) => r.isActive !== false);
    const duePending = active.filter((r) => r.lastLoggedMonth !== currentMonthStr);
    const paidThisMonth = active.filter((r) => r.lastLoggedMonth === currentMonthStr);
    const billTotal = active
      .filter((r) => r.kind === 'bill' || r.kind === 'subscription')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const incomeTotal = active
      .filter((r) => r.kind === 'income')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const pendingAmount = duePending
      .filter((r) => r.kind !== 'income')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0);
    return {
      duePendingCount: duePending.length,
      paidCount: paidThisMonth.length,
      billTotal,
      incomeTotal,
      netCommit: incomeTotal - billTotal,
      pendingAmount,
    };
  }, [recurring, currentMonthStr]);

  const grouped = useMemo(() => {
    const dueSoon = [];
    const upcoming = [];
    const paid = [];

    const sorted = [...recurring].sort((a, b) => (Number(a.dayOfMonth) || 1) - (Number(b.dayOfMonth) || 1));

    sorted.forEach((item) => {
      if (item.lastLoggedMonth === currentMonthStr) {
        paid.push(item);
      } else if ((Number(item.dayOfMonth) || 1) <= todayDay + 7) {
        dueSoon.push(item);
      } else {
        upcoming.push(item);
      }
    });

    return [
      {
        id: 'due_soon',
        title: 'Due Soon',
        subtitle: 'Overdue, due today, or within the next 7 days',
        tone: 'warning',
        items: dueSoon,
      },
      {
        id: 'upcoming',
        title: 'Upcoming',
        subtitle: 'Scheduled later this month',
        tone: 'neutral',
        items: upcoming,
      },
      {
        id: 'paid',
        title: 'Paid This Month',
        subtitle: `Logged for ${currentMonthStr}`,
        tone: 'success',
        items: paid,
      },
    ];
  }, [recurring, currentMonthStr, todayDay]);

  const resetRecForm = () => {
    setEditRecId(null);
    setRecForm({
      title: '', kind: 'bill', amount: '', category: 'Bills',
      scope: 'personal', paymentMode: 'Bank',
      bankAccountName: defaultBank, dayOfMonth: '5', notes: '',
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
        bankAccountName: recForm.paymentMode === 'Bank' ? (recForm.bankAccountName || defaultBank) : null,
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
      notes: item.notes || '',
    });
    setShowRecForm(true);
  };

  // Optimistic 1-click Confirm & Log (reverts cleanly on error)
  const handleConfirmRec = async (item) => {
    if (confirmingRecId === item._id) return;
    const prevSnapshot = item;
    setConfirmingRecId(item._id);
    setRecurring((prev) =>
      prev.map((r) => (r._id === item._id ? { ...r, lastLoggedMonth: currentMonthStr } : r))
    );
    try {
      const res = await API.post(`/recurring/${item._id}/confirm`, { month: currentMonthStr });
      if (res.data?.item) {
        setRecurring((prev) => prev.map((r) => (r._id === item._id ? res.data.item : r)));
      }
      if (res.data?.transaction && onTransactionCreated) {
        onTransactionCreated(res.data.transaction);
      }
      Haptics.success();
      toast.success(`Logged "${item.title}" to Finance!`);
    } catch (err) {
      console.error(err);
      setRecurring((prev) => prev.map((r) => (r._id === item._id ? prevSnapshot : r)));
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

  const renderStatusBadge = (item) => {
    const isLoggedThisMonth = item.lastLoggedMonth === currentMonthStr;
    const day = Number(item.dayOfMonth) || 1;
    const isDueToday = !isLoggedThisMonth && day === todayDay;
    const isOverdue = !isLoggedThisMonth && day < todayDay;

    if (isLoggedThisMonth) {
      return (
        <Badge tone="success">
          <CheckCircle2 className="w-3 h-3" /> Paid
        </Badge>
      );
    }
    if (isOverdue) {
      return (
        <Badge tone="danger" className="num">
          <AlertCircle className="w-3 h-3" /> Overdue ({getOrdinal(day)})
        </Badge>
      );
    }
    if (isDueToday) {
      return (
        <Badge tone="warning">
          <Clock className="w-3 h-3" /> Due Today
        </Badge>
      );
    }
    const diff = day - todayDay;
    return (
      <Badge tone={diff <= 7 ? 'warning' : 'neutral'} className="num">
        <Calendar className="w-3 h-3" /> {diff > 0 ? `In ${diff}d` : getOrdinal(day)}
      </Badge>
    );
  };

  if (loading) {
    return (
      <Card padding="lg" className="py-16 flex flex-col items-center justify-center gap-3 text-ink-muted">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
        <p className="text-[13px] font-medium">Loading Recurring Bills...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Calm link banner to the single home for IPOs & SIPs */}
      <Card
        padding="md"
        className="bg-accent-soft/55 border-accent/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-accent text-white flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[14.5px] font-semibold text-ink leading-tight">
              IPOs &amp; SIP Schedules live in Investor Cockpit
            </h3>
            <p className="text-[12.5px] text-ink-secondary mt-0.5">
              Track Groww &amp; ICICI Direct holdings, Gold/Silver ETFs, Mainboard IPOs, and{' '}
              <span className="num font-medium text-ink">{sipCount}</span> SIP {sipCount === 1 ? 'schedule' : 'schedules'} in one place.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/assets?tab=ipos"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[9px] bg-accent hover:bg-accent-hover text-white text-[12px] font-medium shadow-xs transition-colors"
          >
            <span>Mainboard IPOs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/assets?tab=sips"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[9px] bg-surface hover:bg-subtle text-ink border border-line text-[12px] font-medium transition-colors"
          >
            <span>SIP Schedules</span>
          </Link>
        </div>
      </Card>

      {/* Mobile Compact Summary Pills (< lg) */}
      <div className="lg:hidden grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-surface border border-line p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-ink-muted">Pending Bills</div>
          <div className="num text-[22px] font-bold text-ink mt-0.5 leading-tight">
            {stats.duePendingCount}
          </div>
          <div className="num text-[11px] font-medium text-warning mt-1 truncate">
            {stats.duePendingCount > 0 ? `${formatCurrency(stats.pendingAmount)} left` : 'All caught up'}
          </div>
        </div>
        <div className="rounded-2xl bg-surface border border-line p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-ink-muted">Monthly Total</div>
          <div className="num text-[19px] font-bold text-ink mt-1 leading-tight truncate">
            {formatCurrency(stats.billTotal)}
          </div>
          <div className="num text-[11px] font-medium text-positive mt-1 truncate">
            {stats.paidCount} paid this month
          </div>
        </div>
      </div>

      {/* 4-Column Desktop KPI Strip (lg+) — UNTOUCHED */}
      <div className="hidden lg:grid lg:grid-cols-4 gap-4">
        <KpiCard
          label="Monthly Bills & Subs"
          value={formatCurrency(stats.billTotal)}
          icon={Repeat}
          iconTone="negative"
          sublabel="Fixed monthly outflow"
        />
        <KpiCard
          label="Recurring Income"
          value={formatCurrency(stats.incomeTotal)}
          icon={TrendingUp}
          iconTone="positive"
          sublabel="Expected monthly inflow"
        />
        <KpiCard
          label="Net Commitment"
          value={`${stats.netCommit >= 0 ? '+' : '−'}${formatCurrency(Math.abs(stats.netCommit))}`}
          icon={Wallet}
          iconTone={stats.netCommit >= 0 ? 'accent' : 'warning'}
          sublabel={stats.netCommit >= 0 ? 'Surplus after bills' : 'Bills exceed recurring in'}
        />
        <KpiCard
          label="Pending This Month"
          value={String(stats.duePendingCount)}
          icon={Clock}
          iconTone={stats.duePendingCount > 0 ? 'warning' : 'positive'}
          sublabel={
            stats.duePendingCount > 0
              ? `${formatCurrency(stats.pendingAmount)} left to log`
              : `${stats.paidCount} logged · All caught up`
          }
        />
      </div>

      {/* Header + Add/Edit Form */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-semibold text-ink leading-tight">
              Recurring Bills &amp; Subscriptions
            </h3>
            <p className="text-[12.5px] text-ink-secondary mt-0.5">
              Grouped by urgency with 1-click &ldquo;Confirm &amp; Log&rdquo; directly to Finance.
            </p>
          </div>
          <Button
            variant={showRecForm ? 'secondary' : 'primary'}
            leftIcon={showRecForm ? X : Plus}
            onClick={() => {
              if (showRecForm) resetRecForm();
              else {
                resetRecForm();
                setShowRecForm(true);
              }
            }}
          >
            {showRecForm ? 'Close' : 'Add Bill'}
          </Button>
        </div>

        {showRecForm && (
          <Card padding="md" className="hidden lg:block bg-subtle/40 border-line">
            <form onSubmit={handleSaveRec} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <Input
                    label="Title"
                    required
                    placeholder="e.g. WiFi Bill, Office Rent, SaaS"
                    value={recForm.title}
                    onChange={(e) => setRecForm({ ...recForm, title: e.target.value })}
                  />
                </div>
                <Select
                  label="Type"
                  value={recForm.kind}
                  onChange={(e) => {
                    const k = e.target.value;
                    setRecForm((prev) => ({
                      ...prev,
                      kind: k,
                      category: k === 'income' ? 'Salary' : 'Bills',
                    }));
                  }}
                  options={[
                    { value: 'bill', label: 'Monthly Bill' },
                    { value: 'subscription', label: 'Subscription' },
                    { value: 'income', label: 'Recurring Income' },
                  ]}
                />
                <Input
                  label="Amount (₹)"
                  type="number"
                  min="1"
                  step="any"
                  required
                  placeholder="0"
                  value={recForm.amount}
                  onChange={(e) => setRecForm({ ...recForm, amount: e.target.value })}
                  inputClassName="num"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <Select
                  label="Category"
                  value={recForm.category}
                  onChange={(e) => setRecForm({ ...recForm, category: e.target.value })}
                  options={[
                    ...expenseCategories.map((c) => ({ value: c, label: c })),
                    ...(!expenseCategories.includes('Salary') ? [{ value: 'Salary', label: 'Salary' }] : []),
                    ...(!expenseCategories.includes('Business') ? [{ value: 'Business', label: 'Business' }] : []),
                  ]}
                />
                <Select
                  label="Scope"
                  value={recForm.scope}
                  onChange={(e) => setRecForm({ ...recForm, scope: e.target.value })}
                  options={[
                    { value: 'personal', label: 'Personal' },
                    { value: 'business', label: 'Business' },
                  ]}
                />
                <Select
                  label="Payment Mode"
                  value={recForm.paymentMode}
                  onChange={(e) => setRecForm({ ...recForm, paymentMode: e.target.value })}
                  options={[
                    { value: 'Bank', label: 'Bank / UPI' },
                    { value: 'Cash', label: 'Cash' },
                  ]}
                />
                {recForm.paymentMode === 'Bank' && bankAccounts.length > 0 ? (
                  <Select
                    label="Bank Account"
                    value={recForm.bankAccountName || defaultBank}
                    onChange={(e) => setRecForm({ ...recForm, bankAccountName: e.target.value })}
                    options={bankAccounts.map((b) => ({ value: b, label: b }))}
                  />
                ) : (
                  <Input
                    label="Bank (optional)"
                    placeholder="Account name"
                    disabled={recForm.paymentMode !== 'Bank'}
                    value={recForm.bankAccountName}
                    onChange={(e) => setRecForm({ ...recForm, bankAccountName: e.target.value })}
                  />
                )}
                <Input
                  label="Due Day (1–31)"
                  type="number"
                  min="1"
                  max="31"
                  required
                  value={recForm.dayOfMonth}
                  onChange={(e) => setRecForm({ ...recForm, dayOfMonth: e.target.value })}
                  inputClassName="num"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <Button variant="secondary" onClick={resetRecForm}>Cancel</Button>
                <Button type="submit" loading={savingRec} leftIcon={Save}>
                  {editRecId ? 'Update Bill' : 'Save Bill'}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Mobile Add/Edit Bill Bottom Sheet (< lg only) */}
        {!isDesktop && (
          <ModalBottomSheet
            isOpen={showRecForm}
            onClose={resetRecForm}
            title={editRecId ? 'Edit Recurring Bill' : 'Add Recurring Bill'}
            subtitle="1-tap monthly logging straight into Finance"
            footer={
              <div className="w-full flex items-center gap-2">
                <Button variant="secondary" onClick={resetRecForm} className="flex-1 min-h-[44px]">
                  Cancel
                </Button>
                <Button type="submit" form="mobile-recurring-form" loading={savingRec} leftIcon={Save} className="flex-1 min-h-[44px]">
                  {editRecId ? 'Update' : 'Save Bill'}
                </Button>
              </div>
            }
          >
            <form id="mobile-recurring-form" onSubmit={handleSaveRec} className="space-y-3.5">
              <Input
                label="Title"
                required
                placeholder="e.g. WiFi Bill, Rent, SaaS"
                value={recForm.title}
                onChange={(e) => setRecForm({ ...recForm, title: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  label="Amount (₹)"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="any"
                  required
                  placeholder="0"
                  value={recForm.amount}
                  onChange={(e) => setRecForm({ ...recForm, amount: e.target.value })}
                  inputClassName="num"
                />
                <Input
                  label="Due Day (1–31)"
                  type="number"
                  min="1"
                  max="31"
                  required
                  value={recForm.dayOfMonth}
                  onChange={(e) => setRecForm({ ...recForm, dayOfMonth: e.target.value })}
                  inputClassName="num"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Select
                  label="Type"
                  value={recForm.kind}
                  onChange={(e) => {
                    const k = e.target.value;
                    setRecForm((prev) => ({ ...prev, kind: k, category: k === 'income' ? 'Salary' : 'Bills' }));
                  }}
                  options={[
                    { value: 'bill', label: 'Monthly Bill' },
                    { value: 'subscription', label: 'Subscription' },
                    { value: 'income', label: 'Recurring Income' },
                  ]}
                />
                <Select
                  label="Scope"
                  value={recForm.scope}
                  onChange={(e) => setRecForm({ ...recForm, scope: e.target.value })}
                  options={[
                    { value: 'personal', label: 'Personal' },
                    { value: 'business', label: 'Business' },
                  ]}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Select
                  label="Mode"
                  value={recForm.paymentMode}
                  onChange={(e) => setRecForm({ ...recForm, paymentMode: e.target.value })}
                  options={[
                    { value: 'Bank', label: 'Bank / UPI' },
                    { value: 'Cash', label: 'Cash' },
                  ]}
                />
                {recForm.paymentMode === 'Bank' && bankAccounts.length > 0 && (
                  <Select
                    label="Bank"
                    value={recForm.bankAccountName || defaultBank}
                    onChange={(e) => setRecForm({ ...recForm, bankAccountName: e.target.value })}
                    options={bankAccounts.map((b) => ({ value: b, label: b }))}
                  />
                )}
              </div>
            </form>
          </ModalBottomSheet>
        )}
      </div>

      {/* Grouped Sections: Due Soon / Upcoming / Paid This Month */}
      {recurring.length > 0 ? (
        <div className="space-y-4">
          {grouped.map((group) => {
            if (group.items.length === 0) return null;
            const groupTotal = group.items.reduce((s, r) => s + (Number(r.amount) || 0), 0);

            return (
              <Card key={group.id} className="overflow-hidden">
                <div className="px-4 sm:px-5 py-3 bg-subtle/50 border-b border-line flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <h4 className="text-[13px] font-semibold text-ink">{group.title}</h4>
                    <Badge tone={group.tone} className="num">{group.items.length}</Badge>
                    <span className="hidden sm:inline text-[12px] text-ink-muted truncate">
                      {group.subtitle}
                    </span>
                  </div>
                  <span className="num text-[12.5px] font-semibold text-ink-secondary shrink-0">
                    {formatCurrency(groupTotal)}
                  </span>
                </div>

                {/* Desktop Table Hybrid */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-line text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                        <th className="py-2.5 pl-5 pr-3 w-16">Day</th>
                        <th className="py-2.5 px-3">Bill / Source</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Account</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                        <th className="py-2.5 pl-3 pr-5 text-right w-52">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {group.items.map((item) => {
                        const isLogged = item.lastLoggedMonth === currentMonthStr;
                        const isIncome = item.kind === 'income';
                        const dayStr = String(Number(item.dayOfMonth) || 1).padStart(2, '0');
                        const isOverdue = !isLogged && (Number(item.dayOfMonth) || 1) < todayDay;
                        const isDueToday = !isLogged && (Number(item.dayOfMonth) || 1) === todayDay;

                        return (
                          <tr
                            key={item._id}
                            className={`group transition-colors ${
                              isLogged ? 'bg-positive-soft/20' : 'hover:bg-subtle/45'
                            }`}
                          >
                            <td className="py-3 pl-5 pr-3">
                              <div
                                className={`num w-10 h-10 rounded-xl border flex flex-col items-center justify-center leading-none ${
                                  isLogged
                                    ? 'bg-positive-soft/60 border-positive/25 text-positive'
                                    : isOverdue
                                    ? 'bg-negative-soft/60 border-negative/25 text-negative'
                                    : isDueToday
                                    ? 'bg-warning-soft/70 border-warning/30 text-warning'
                                    : 'bg-subtle border-line text-ink'
                                }`}
                              >
                                <span className="text-[13px] font-bold">{dayStr}</span>
                                <span className="text-[8.5px] uppercase font-semibold opacity-75 mt-0.5">Day</span>
                              </div>
                            </td>

                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2">
                                <span className="text-[13.5px] font-semibold text-ink">{item.title}</span>
                                <Badge tone="neutral" className="capitalize text-[10px]">{item.kind}</Badge>
                                {item.scope === 'business' && (
                                  <Badge tone="warning" className="text-[10px]">Business</Badge>
                                )}
                              </div>
                            </td>

                            <td className="py-3 px-3 text-[12.5px] text-ink-secondary">
                              {item.category || 'Bills'}
                            </td>

                            <td className="py-3 px-3">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-subtle border border-line text-[11.5px] font-medium text-ink-secondary">
                                {item.paymentMode === 'Cash' ? (
                                  <Banknote className="w-3.5 h-3.5 text-ink-muted" />
                                ) : (
                                  <Landmark className="w-3.5 h-3.5 text-ink-muted" />
                                )}
                                {item.paymentMode === 'Bank' ? (item.bankAccountName || 'Bank') : 'Cash'}
                              </span>
                            </td>

                            <td className="py-3 px-3">{renderStatusBadge(item)}</td>

                            <td
                              className={`py-3 px-3 text-right num text-[14px] font-semibold whitespace-nowrap ${
                                isIncome ? 'text-positive' : 'text-ink'
                              }`}
                            >
                              {isIncome ? '+' : ''}{formatCurrency(item.amount)}
                            </td>

                            <td className="py-3 pl-3 pr-5">
                              <div className="flex items-center justify-end gap-1.5">
                                {isLogged ? (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    loading={undoingRecId === item._id}
                                    leftIcon={RotateCcw}
                                    onClick={() => handleUnconfirmRec(item)}
                                  >
                                    Undo
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant={isOverdue || isDueToday ? 'primary' : 'secondary'}
                                    loading={confirmingRecId === item._id}
                                    leftIcon={CheckCircle2}
                                    onClick={() => handleConfirmRec(item)}
                                  >
                                    Confirm &amp; Log
                                  </Button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => startEditRec(item)}
                                  aria-label={`Edit ${item.title}`}
                                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100 transition-all"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRec(item._id)}
                                  aria-label={`Delete ${item.title}`}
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

                {/* Mobile & Tablet Grouped Fintech Cards (< lg) */}
                <div className="lg:hidden divide-y divide-line">
                  {group.items.map((item) => {
                    const isLogged = item.lastLoggedMonth === currentMonthStr;
                    const isIncome = item.kind === 'income';
                    const dayStr = String(Number(item.dayOfMonth) || 1).padStart(2, '0');
                    const isOverdue = !isLogged && (Number(item.dayOfMonth) || 1) < todayDay;
                    const isDueToday = !isLogged && (Number(item.dayOfMonth) || 1) === todayDay;

                    return (
                      <div key={item._id} className="p-3.5 space-y-2.5">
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
                              <div className="text-[14px] font-semibold text-ink truncate">{item.title}</div>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-subtle border border-line text-[10.5px] font-medium text-ink-secondary">
                                  {item.paymentMode === 'Bank' ? (item.bankAccountName || 'Bank') : 'Cash'}
                                </span>
                                {renderStatusBadge(item)}
                              </div>
                            </div>
                          </div>
                          <span className={`num text-[15px] font-bold shrink-0 ${isIncome ? 'text-positive' : 'text-ink'}`}>
                            {isIncome ? '+' : ''}{formatCurrency(item.amount)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pl-14">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => { Haptics.light(); startEditRec(item); }}
                              aria-label={`Edit ${item.title}`}
                              className="w-9 h-9 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-accent bg-subtle active:scale-90 transition-transform"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRec(item._id)}
                              aria-label={`Delete ${item.title}`}
                              className="w-9 h-9 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-negative bg-subtle active:scale-90 transition-transform"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {isLogged ? (
                            <button
                              type="button"
                              disabled={undoingRecId === item._id}
                              onClick={() => handleUnconfirmRec(item)}
                              className="min-h-[40px] px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 bg-negative-soft text-negative border border-negative/25 disabled:opacity-60 active:scale-95 transition-all"
                            >
                              {undoingRecId === item._id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              <span>Undo Log</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={confirmingRecId === item._id}
                              onClick={() => { Haptics.light(); handleConfirmRec(item); }}
                              className={`min-h-[40px] px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 active:scale-95 transition-all ${
                                isOverdue || isDueToday
                                  ? 'bg-accent text-white shadow-xs'
                                  : 'bg-accent-soft text-accent'
                              }`}
                            >
                              {confirmingRecId === item._id ? (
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
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={Repeat}
            title="No recurring bills yet"
            description="Add rent, WiFi, SaaS subscriptions, or recurring income for 1-click monthly logging. SIP schedules live in Investor Cockpit."
            action={
              <Button leftIcon={Plus} onClick={() => setShowRecForm(true)}>
                Add Bill
              </Button>
            }
          />
        </Card>
      )}
    </div>
  );
};

export default IpoRecurringSection;
