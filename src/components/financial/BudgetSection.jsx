import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Target, Plus, Trash2, AlertTriangle, CheckCircle2,
  Loader2, Pencil, Save, X, ShieldAlert, CalendarDays, Gauge
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { useToast } from '../../context/ToastContext';
import { isInvestmentTransaction, getTransactionScope } from '../../utils/transactionFilters';
import { Card, Badge, Button, EmptyState } from '../ui/ds';
import InkWell from '../ui/InkWell';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { Haptics } from '../../utils/haptics';

const getMonthTiming = (monthLabel) => {
  const now = new Date();
  const parsed = monthLabel ? new Date(`${monthLabel} 1`) : now;
  const valid = !Number.isNaN(parsed.getTime()) ? parsed : now;
  const year = valid.getFullYear();
  const month = valid.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth();

  if (year === nowYear && month === nowMonth) {
    return {
      status: 'current',
      daysInMonth,
      daysLeft: Math.max(1, daysInMonth - now.getDate() + 1),
    };
  }
  if (year > nowYear || (year === nowYear && month > nowMonth)) {
    return { status: 'future', daysInMonth, daysLeft: daysInMonth };
  }
  return { status: 'past', daysInMonth, daysLeft: 0 };
};

const BudgetSection = ({ currentMonthTransactions = [], expenseCategories = [], monthLabel }) => {
  const toast = useToast();
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editId, setEditId] = useState(null);
  const [category, setCategory] = useState(expenseCategories[0] || 'Food');
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [scope, setScope] = useState('all');
  const [saving, setSaving] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const fetchBudgets = useCallback(async () => {
    try {
      const res = await API.get('/budgets');
      setBudgets(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to fetch budgets:', err);
      toast.error('Failed to load category budgets.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  const monthTiming = useMemo(() => getMonthTiming(monthLabel), [monthLabel]);

  const categoryOptions = useMemo(() => {
    const set = new Set(expenseCategories);
    currentMonthTransactions.forEach((t) => {
      if (t.type === 'expense' && !t.excludeFromBalance && !t.isCapex && !t.projectId && !isInvestmentTransaction(t) && t.category) {
        set.add(t.category);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [expenseCategories, currentMonthTransactions]);

  const budgetRows = useMemo(() => {
    const monthExpenses = currentMonthTransactions.filter(
      (t) => t.type === 'expense' && !t.excludeFromBalance && !t.isCapex && !t.projectId && !isInvestmentTransaction(t)
    );

    return budgets
      .map((b) => {
        const spent = monthExpenses
          .filter((t) => {
            if (t.category !== b.category) return false;
            if (b.scope === 'all') return true;
            return getTransactionScope(t) === b.scope;
          })
          .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

        const percent = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
        const remaining = b.monthlyLimit - spent;
        const status = percent >= 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'healthy';
        const dailyAllowance =
          monthTiming.status !== 'past' && monthTiming.daysLeft > 0 && remaining > 0
            ? remaining / monthTiming.daysLeft
            : null;

        return {
          ...b,
          spent,
          remaining,
          percent,
          status,
          dailyAllowance,
        };
      })
      .sort((a, b) => b.percent - a.percent);
  }, [budgets, currentMonthTransactions, monthTiming]);

  const overview = useMemo(() => {
    const totalLimit = budgetRows.reduce((s, r) => s + r.monthlyLimit, 0);
    const totalSpent = budgetRows.reduce((s, r) => s + r.spent, 0);
    const totalRemaining = totalLimit - totalSpent;
    const warningCount = budgetRows.filter((r) => r.status === 'warning').length;
    const exceededCount = budgetRows.filter((r) => r.status === 'exceeded').length;
    const pct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    const safeDailySpend =
      totalLimit > 0 && monthTiming.status !== 'past' && monthTiming.daysLeft > 0
        ? Math.max(0, totalRemaining) / monthTiming.daysLeft
        : null;
    return {
      totalLimit,
      totalSpent,
      totalRemaining,
      warningCount,
      exceededCount,
      pct,
      safeDailySpend,
    };
  }, [budgetRows, monthTiming]);

  const resetForm = () => {
    setEditId(null);
    setCategory(categoryOptions[0] || 'Food');
    setMonthlyLimit('');
    setScope('all');
    setMobileSheetOpen(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!category || !monthlyLimit || Number(monthlyLimit) <= 0 || saving) return;
    setSaving(true);
    try {
      if (editId) {
        const res = await API.put(`/budgets/${editId}`, {
          category,
          monthlyLimit: Number(monthlyLimit),
          scope,
        });
        setBudgets((prev) => prev.map((b) => (b._id === editId ? res.data : b)));
        toast.success('Budget updated.');
      } else {
        const res = await API.post('/budgets', {
          category,
          monthlyLimit: Number(monthlyLimit),
          scope,
        });
        setBudgets((prev) => {
          const exists = prev.some((b) => b._id === res.data._id);
          return exists ? prev.map((b) => (b._id === res.data._id ? res.data : b)) : [...prev, res.data];
        });
        toast.success('Budget saved.');
      }
      resetForm();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to save budget.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (b) => {
    setEditId(b._id);
    setCategory(b.category);
    setMonthlyLimit(String(b.monthlyLimit));
    setScope(b.scope || 'all');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this category budget?')) return;
    try {
      await API.delete(`/budgets/${id}`);
      setBudgets((prev) => prev.filter((b) => b._id !== id));
      if (editId === id) resetForm();
      toast.success('Budget removed.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete budget.');
    }
  };

  if (loading) {
    return (
      <Card padding="lg" className="py-16 flex flex-col items-center justify-center gap-3 text-ink-muted">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
        <p className="text-[13px] font-medium">Loading budgets...</p>
      </Card>
    );
  }

  const overviewBarTone =
    overview.pct >= 100 ? 'bg-negative' : overview.pct >= 80 ? 'bg-warning' : 'bg-accent';

  return (
    <div className="space-y-5 animate-fade-in">
      {/* MOBILE HERO BUDGET CARD (< lg) — Fold Money aesthetic */}
      <div className="lg:hidden space-y-3.5">
        <div className="rounded-[26px] bg-[#2563EB] text-white p-5 shadow-[0_14px_32px_rgba(37,99,235,0.28)] relative overflow-hidden space-y-4">
          <div className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-white/10" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white/75">
                Monthly Budget · {monthLabel}
              </div>
              <div className="flex items-baseline gap-2 mt-1 flex-wrap">
                <span className="num text-[30px] font-bold tracking-[-0.03em] leading-none">
                  {formatCurrency(overview.totalSpent)}
                </span>
                <span className="num text-[13px] text-white/75">
                  / {formatCurrency(overview.totalLimit)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                Haptics.light();
                resetForm();
                setMobileSheetOpen(true);
              }}
              className="min-h-[38px] px-3.5 rounded-full bg-white/18 hover:bg-white/25 text-white text-[12.5px] font-semibold inline-flex items-center gap-1 shrink-0 active:scale-95 transition-transform"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>

          <div className="relative z-10 space-y-2">
            <div className="relative w-full h-2.5 bg-white/20 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  overview.pct >= 100 ? 'bg-[#FB7185]' : overview.pct >= 80 ? 'bg-[#FBBF24]' : 'bg-[#2DD4BF]'
                }`}
                style={{ width: `${Math.min(overview.pct, 100)}%` }}
              />
              <div className="absolute top-0 bottom-0 w-px bg-white/60" style={{ left: '80%' }} />
            </div>
            <div className="flex items-center justify-between text-[11.5px] text-white/85 num">
              <span>{overview.pct}% used</span>
              <span>
                {overview.totalRemaining < 0
                  ? `${formatCurrency(Math.abs(overview.totalRemaining))} over`
                  : `${formatCurrency(overview.totalRemaining)} left`}
              </span>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-2xl bg-white/14 border border-white/15 px-3.5 py-2.5">
              <div className="text-[10.5px] text-white/75">Days Remaining</div>
              <div className="num text-[16px] font-bold mt-0.5">
                {monthTiming.status === 'current'
                  ? `${monthTiming.daysLeft}d`
                  : monthTiming.status === 'future'
                  ? `${monthTiming.daysInMonth}d`
                  : 'Closed'}
              </div>
            </div>
            <div className="rounded-2xl bg-white/14 border border-white/15 px-3.5 py-2.5">
              <div className="text-[10.5px] text-white/75">Safe Daily Spend</div>
              <div className="num text-[16px] font-bold mt-0.5">
                {overview.safeDailySpend === null
                  ? '—'
                  : overview.totalRemaining <= 0
                  ? '₹0/d'
                  : `${formatCurrency(Math.round(overview.safeDailySpend))}/d`}
              </div>
            </div>
          </div>
        </div>

        {/* Stacked Mobile Category Budget Cards (1-tap edit sheet) */}
        {budgetRows.length > 0 ? (
          <div className="space-y-2.5">
            {budgetRows.map((row) => {
              const barColor =
                row.status === 'exceeded'
                  ? 'bg-negative'
                  : row.status === 'warning'
                  ? 'bg-warning'
                  : 'bg-accent';
              return (
                <InkWell
                  key={row._id}
                  haptic="light"
                  onClick={() => {
                    startEdit(row);
                    setMobileSheetOpen(true);
                  }}
                  className={`w-full rounded-2xl bg-surface border p-4 text-left shadow-xs space-y-2.5 ${
                    row.status === 'exceeded'
                      ? 'border-negative/35'
                      : row.status === 'warning'
                      ? 'border-warning/35'
                      : 'border-line'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[14.5px] font-bold text-ink truncate">{row.category}</span>
                        {row.scope !== 'all' && (
                          <Badge tone="neutral" className="uppercase text-[9.5px]">{row.scope}</Badge>
                        )}
                      </div>
                      <p className="num text-[12px] text-ink-muted mt-0.5">
                        {formatCurrency(row.spent)} of {formatCurrency(row.monthlyLimit)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`num text-[14.5px] font-bold ${
                          row.status === 'exceeded'
                            ? 'text-negative'
                            : row.status === 'warning'
                            ? 'text-warning'
                            : 'text-positive'
                        }`}
                      >
                        {row.status === 'exceeded'
                          ? `−${formatCurrency(Math.abs(row.remaining))}`
                          : formatCurrency(row.remaining)}
                      </div>
                      <div className="num text-[10.5px] font-semibold text-ink-muted">
                        {row.status === 'exceeded' ? 'over' : 'left'} · {row.percent}%
                      </div>
                    </div>
                  </div>
                  <div className="relative w-full h-2 bg-subtle rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${Math.min(row.percent, 100)}%` }}
                    />
                    <div className="absolute top-0 bottom-0 w-px bg-ink-muted/40" style={{ left: '80%' }} />
                  </div>
                </InkWell>
              );
            })}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={Target}
              title="No category budgets yet"
              description="Tap Add to set a monthly limit for Food, Travel, or Business Bills."
              action={
                <Button leftIcon={Plus} onClick={() => { resetForm(); setMobileSheetOpen(true); }}>
                  Add Budget
                </Button>
              }
            />
          </Card>
        )}

        {/* 1-Tap Mobile Add/Edit Budget Bottom Sheet */}
        <ModalBottomSheet
          isOpen={mobileSheetOpen}
          onClose={resetForm}
          title={editId ? 'Edit Budget Limit' : 'Set Category Budget'}
          subtitle="Alerts trigger at 80% and 100% spend"
          footer={
            <div className="w-full flex items-center gap-2">
              {editId && (
                <button
                  type="button"
                  onClick={() => handleDelete(editId)}
                  aria-label="Delete budget"
                  className="w-12 h-12 rounded-2xl bg-negative-soft text-negative inline-flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              )}
              <button
                type="submit"
                form="mobile-budget-form"
                disabled={!monthlyLimit || Number(monthlyLimit) <= 0 || saving}
                className="flex-1 h-12 rounded-2xl bg-accent text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 active:scale-[0.985] transition-all"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{editId ? 'Update Budget' : 'Save Budget'}</span>
              </button>
            </div>
          }
        >
          <form id="mobile-budget-form" onSubmit={handleSave} className="space-y-4">
            <div className="rounded-3xl bg-subtle/80 border border-line focus-within:border-accent px-4 py-4 flex items-center justify-center gap-1">
              <span className="text-[28px] font-bold text-ink-muted">₹</span>
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                required
                placeholder="0"
                value={monthlyLimit}
                onChange={(e) => setMonthlyLimit(e.target.value.replace(/[^0-9.]/g, ''))}
                className="w-44 bg-transparent text-center text-[36px] leading-none font-bold num text-ink outline-none placeholder:text-ink-muted/40"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">
                Category
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Budget category"
                className="w-full h-12 px-4 rounded-2xl bg-surface border border-line text-[15px] font-medium text-ink outline-none focus:border-accent"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">
                Scope
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-subtle border border-line">
                {[
                  { value: 'all', label: 'All' },
                  { value: 'personal', label: 'Personal' },
                  { value: 'business', label: 'Business' },
                ].map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => { Haptics.selection(); setScope(s.value); }}
                    className={`min-h-[42px] rounded-xl text-[13px] font-semibold transition-all ${
                      scope === s.value
                        ? 'bg-surface text-ink shadow-xs border border-line'
                        : 'text-ink-muted'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </form>
        </ModalBottomSheet>
      </div>

      {/* DESKTOP TOP CONTROL ROOM (lg+) — UNTOUCHED */}
      <div className="hidden lg:grid grid-cols-12 gap-5 items-stretch">
        <Card padding="lg" className="lg:col-span-8 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-secondary flex items-center gap-1.5">
                <Target className="w-4 h-4 text-accent" /> Budgets Control Room ({monthLabel})
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {overview.exceededCount > 0 && (
                  <Badge tone="danger" className="num">
                    <ShieldAlert className="w-3 h-3" /> {overview.exceededCount} Over
                  </Badge>
                )}
                {overview.warningCount > 0 && (
                  <Badge tone="warning" className="num">
                    <AlertTriangle className="w-3 h-3" /> {overview.warningCount} Near Limit
                  </Badge>
                )}
                {overview.exceededCount === 0 && overview.warningCount === 0 && budgetRows.length > 0 && (
                  <Badge tone="success">
                    <CheckCircle2 className="w-3 h-3" /> All on track
                  </Badge>
                )}
                <Badge
                  tone={overview.pct >= 100 ? 'danger' : overview.pct >= 80 ? 'warning' : 'accent'}
                  className="num"
                >
                  {overview.pct}% used
                </Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="num text-[30px] sm:text-[34px] font-bold tracking-[-0.03em] text-ink leading-none">
                  {formatCurrency(overview.totalSpent)}
                </span>
                <span className="num text-[13px] font-medium text-ink-secondary">
                  spent of {formatCurrency(overview.totalLimit)} budgeted
                </span>
              </div>
              <span
                className={`num text-[13px] font-semibold ${
                  overview.totalRemaining < 0 ? 'text-negative' : 'text-positive'
                }`}
              >
                {overview.totalRemaining < 0
                  ? `${formatCurrency(Math.abs(overview.totalRemaining))} over budget`
                  : `${formatCurrency(overview.totalRemaining)} remaining`}
              </span>
            </div>

            {/* Slim bar with subtle 80% threshold marker */}
            <div className="relative w-full h-2 bg-subtle rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${overviewBarTone}`}
                style={{ width: `${Math.min(overview.pct, 100)}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-px bg-ink-muted/40"
                style={{ left: '80%' }}
                title="80% warning threshold"
              />
            </div>
          </div>

          {/* 3-stat calm desktop pacing strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="rounded-xl bg-subtle/70 border border-line px-3.5 py-2.5 flex items-center justify-between sm:block">
              <div className="text-[11px] font-medium text-ink-muted flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-ink-muted" />
                Total Budgeted
              </div>
              <div className="num text-[16px] font-semibold text-ink sm:mt-1">
                {formatCurrency(overview.totalLimit)}
              </div>
            </div>

            <div className="rounded-xl bg-subtle/70 border border-line px-3.5 py-2.5 flex items-center justify-between sm:block">
              <div className="text-[11px] font-medium text-ink-muted flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-ink-muted" />
                Days Left in Month
              </div>
              <div className="num text-[16px] font-semibold text-ink sm:mt-1">
                {monthTiming.status === 'current'
                  ? `${monthTiming.daysLeft} ${monthTiming.daysLeft === 1 ? 'day' : 'days'}`
                  : monthTiming.status === 'future'
                  ? `${monthTiming.daysInMonth} days`
                  : 'Closed'}
              </div>
            </div>

            <div className="rounded-xl bg-subtle/70 border border-line px-3.5 py-2.5 flex items-center justify-between sm:block">
              <div className="text-[11px] font-medium text-ink-muted flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-accent" />
                Safe Daily Spend
              </div>
              <div
                className={`num text-[16px] font-semibold sm:mt-1 ${
                  overview.safeDailySpend === null
                    ? 'text-ink-muted'
                    : overview.totalRemaining <= 0
                    ? 'text-negative'
                    : 'text-accent'
                }`}
              >
                {overview.safeDailySpend === null
                  ? '—'
                  : overview.totalRemaining <= 0
                  ? '₹0 / day'
                  : `${formatCurrency(Math.round(overview.safeDailySpend))} / day`}
              </div>
            </div>
          </div>
        </Card>

        {/* SET / EDIT BUDGET FORM */}
        <Card padding="md" className="lg:col-span-4 flex flex-col justify-between">
          <form onSubmit={handleSave} className="space-y-3 h-full flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-[14px] font-semibold text-ink">
                    {editId ? 'Edit Budget Limit' : 'Set Category Budget'}
                  </h3>
                  <p className="text-[11.5px] text-ink-muted mt-0.5">
                    Alerts trigger at 80% and 100% spend.
                  </p>
                </div>
                {editId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    aria-label="Cancel edit"
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Budget category"
                className="ds-input font-medium"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  placeholder="Limit ₹"
                  value={monthlyLimit}
                  onChange={(e) => setMonthlyLimit(e.target.value)}
                  className="ds-input num font-medium"
                />
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  aria-label="Budget scope"
                  className="ds-input font-medium"
                >
                  <option value="all">All Spend</option>
                  <option value="personal">Personal</option>
                  <option value="business">Business</option>
                </select>
              </div>
            </div>

            <Button
              type="submit"
              loading={saving}
              leftIcon={!saving ? (editId ? Save : Plus) : undefined}
              className="w-full"
            >
              {editId ? 'Update Budget' : 'Save Budget'}
            </Button>
          </form>
        </Card>
      </div>

      {/* DESKTOP CATEGORY BUDGET CARDS (lg+) — UNTOUCHED */}
      <div className="hidden lg:block">
      {budgetRows.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgetRows.map((row) => {
            const barColor =
              row.status === 'exceeded'
                ? 'bg-negative'
                : row.status === 'warning'
                ? 'bg-warning'
                : 'bg-accent';
            const cardBorder =
              row.status === 'exceeded'
                ? 'border-negative/35'
                : row.status === 'warning'
                ? 'border-warning/35'
                : 'border-line';
            const isEditingThis = editId === row._id;

            return (
              <Card
                key={row._id}
                padding="md"
                className={`group space-y-3.5 transition-all duration-150 ${cardBorder} ${
                  isEditingThis ? 'ring-2 ring-accent/40 border-accent/60' : 'hover:border-accent/30 hover:shadow-elevated'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-[15px] text-ink truncate">{row.category}</h4>
                      {row.scope !== 'all' && (
                        <Badge tone="neutral" className="uppercase text-[9.5px]">
                          {row.scope}
                        </Badge>
                      )}
                    </div>
                    <p className="num text-[12px] font-medium text-ink-secondary mt-0.5">
                      {formatCurrency(row.spent)} <span className="text-ink-muted">/ {formatCurrency(row.monthlyLimit)}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity duration-150">
                    <button
                      type="button"
                      onClick={() => startEdit(row)}
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      aria-label={`Edit ${row.category} budget`}
                      title="Edit limit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(row._id)}
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-negative"
                      aria-label={`Delete ${row.category} budget`}
                      title="Delete budget"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar with subtle 80% warning tick */}
                <div className="relative w-full h-1.5 bg-subtle rounded-full overflow-hidden">
                  <div
                    className={`h-full ${barColor} rounded-full transition-all duration-500`}
                    style={{ width: `${Math.min(row.percent, 100)}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-px bg-ink-muted/45"
                    style={{ left: '80%' }}
                    title="80% warning threshold"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <div className="min-w-0 truncate">
                    {row.status === 'exceeded' ? (
                      <span className="num font-medium text-negative inline-flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        Over by {formatCurrency(Math.abs(row.remaining))}
                      </span>
                    ) : row.status === 'warning' ? (
                      <span className="num font-medium text-warning inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {formatCurrency(row.remaining)} left
                      </span>
                    ) : (
                      <span className="num font-medium text-positive inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        {formatCurrency(row.remaining)} left
                      </span>
                    )}
                    {row.dailyAllowance !== null && monthTiming.status === 'current' && (
                      <span className="num text-[11px] text-ink-muted ml-2 hidden sm:inline">
                        {formatCurrency(Math.round(row.dailyAllowance))}/d
                      </span>
                    )}
                  </div>
                  <span
                    className={`num font-semibold shrink-0 ${
                      row.status === 'exceeded'
                        ? 'text-negative'
                        : row.status === 'warning'
                        ? 'text-warning'
                        : 'text-ink-secondary'
                    }`}
                  >
                    {row.percent}%
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={Target}
            title="No category budgets yet"
            description="Set monthly limits for Food, Shopping, Travel, or Business Bills to get automatic 80% warnings and 100% alerts."
          />
        </Card>
      )}
      </div>
    </div>
  );
};

export default BudgetSection;
