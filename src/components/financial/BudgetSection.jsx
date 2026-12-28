import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Target, Plus, Trash2, AlertTriangle, CheckCircle2,
  Loader2, Pencil, Save, X, ShieldAlert
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { useToast } from '../../context/ToastContext';
import { isInvestmentTransaction, getTransactionScope } from '../../utils/transactionFilters';
import { Badge, Button, EmptyState } from '../ui/ds';

const BudgetSection = ({ currentMonthTransactions = [], expenseCategories = [], monthLabel }) => {
  const toast = useToast();
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editId, setEditId] = useState(null);
  const [category, setCategory] = useState(expenseCategories[0] || 'Food');
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [scope, setScope] = useState('all');
  const [saving, setSaving] = useState(false);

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

  const categoryOptions = useMemo(() => {
    const set = new Set(expenseCategories);
    currentMonthTransactions.forEach((t) => {
      if (t.type === 'expense' && !isInvestmentTransaction(t) && t.category) {
        set.add(t.category);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [expenseCategories, currentMonthTransactions]);

  const budgetRows = useMemo(() => {
    const monthExpenses = currentMonthTransactions.filter(
      (t) => t.type === 'expense' && !isInvestmentTransaction(t)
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
        const status = percent >= 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'healthy';

        return {
          ...b,
          spent,
          remaining: b.monthlyLimit - spent,
          percent,
          status
        };
      })
      .sort((a, b) => b.percent - a.percent);
  }, [budgets, currentMonthTransactions]);

  const overview = useMemo(() => {
    const totalLimit = budgetRows.reduce((s, r) => s + r.monthlyLimit, 0);
    const totalSpent = budgetRows.reduce((s, r) => s + r.spent, 0);
    const warningCount = budgetRows.filter((r) => r.status === 'warning').length;
    const exceededCount = budgetRows.filter((r) => r.status === 'exceeded').length;
    const pct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    return { totalLimit, totalSpent, warningCount, exceededCount, pct };
  }, [budgetRows]);

  const resetForm = () => {
    setEditId(null);
    setCategory(categoryOptions[0] || 'Food');
    setMonthlyLimit('');
    setScope('all');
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
          scope
        });
        setBudgets((prev) => prev.map((b) => (b._id === editId ? res.data : b)));
        toast.success('Budget updated.');
      } else {
        const res = await API.post('/budgets', {
          category,
          monthlyLimit: Number(monthlyLimit),
          scope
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
      <div className="bento-card p-16 flex flex-col items-center justify-center gap-3 text-ink-muted">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
        <p className="text-[13px] font-medium">Loading budgets...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* OVERALL BUDGET HEALTH */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">
        <div className="lg:col-span-2 bento-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary flex items-center gap-1.5">
              <Target className="w-4 h-4 text-accent" /> Monthly Budget Health ({monthLabel})
            </span>
            <Badge
              tone={overview.pct >= 100 ? 'danger' : overview.pct >= 80 ? 'warning' : 'success'}
              className="num"
            >
              {overview.pct}% used
            </Badge>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="num text-[30px] sm:text-[34px] font-bold tracking-[-0.03em] text-ink leading-none">
              {formatCurrency(overview.totalSpent)}
            </span>
            <span className="num text-[13px] font-medium text-ink-secondary">
              of {formatCurrency(overview.totalLimit)} budgeted
            </span>
          </div>

          <div className="w-full h-2 bg-subtle rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                overview.pct >= 100 ? 'bg-negative' : overview.pct >= 80 ? 'bg-warning' : 'bg-positive'
              }`}
              style={{ width: `${Math.min(overview.pct, 100)}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {overview.exceededCount > 0 && (
              <Badge tone="danger" className="num py-1 px-2.5">
                <ShieldAlert className="w-3.5 h-3.5" /> {overview.exceededCount} Exceeded (100%+)
              </Badge>
            )}
            {overview.warningCount > 0 && (
              <Badge tone="warning" className="num py-1 px-2.5">
                <AlertTriangle className="w-3.5 h-3.5" /> {overview.warningCount} Near Limit (80%+)
              </Badge>
            )}
            {overview.exceededCount === 0 && overview.warningCount === 0 && budgetRows.length > 0 && (
              <Badge tone="success" className="py-1 px-2.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> All budgets on track
              </Badge>
            )}
          </div>
        </div>

        {/* SET / EDIT BUDGET FORM */}
        <form onSubmit={handleSave} className="bento-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-ink">
              {editId ? 'Edit Budget Limit' : 'Set Category Budget'}
            </h3>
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

          <Button
            type="submit"
            loading={saving}
            leftIcon={!saving ? (editId ? Save : Plus) : undefined}
            className="w-full rounded-xl font-semibold"
          >
            {editId ? 'Update Budget' : 'Save Budget'}
          </Button>
        </form>
      </div>

      {/* BUDGET PROGRESS CARDS */}
      {budgetRows.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgetRows.map((row) => {
            const barColor =
              row.status === 'exceeded'
                ? 'bg-negative'
                : row.status === 'warning'
                ? 'bg-warning'
                : 'bg-positive';
            const cardBorder =
              row.status === 'exceeded'
                ? 'border-negative/35'
                : row.status === 'warning'
                ? 'border-warning/35'
                : 'border-line';

            return (
              <div
                key={row._id}
                className={`bg-surface border ${cardBorder} rounded-3xl p-5 shadow-[0_8px_30px_rgba(20,21,34,0.04)] space-y-3.5 transition-colors`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-[15px] text-ink truncate">{row.category}</h4>
                      {row.scope !== 'all' && (
                        <Badge tone="neutral" className="uppercase text-[9.5px]">
                          {row.scope}
                        </Badge>
                      )}
                    </div>
                    <p className="num text-[12px] font-medium text-ink-secondary mt-0.5">
                      {formatCurrency(row.spent)} / {formatCurrency(row.monthlyLimit)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(row)}
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle transition-colors"
                      aria-label={`Edit ${row.category} budget`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(row._id)}
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-subtle transition-colors"
                      aria-label={`Delete ${row.category} budget`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar with subtle 80% warning tick */}
                <div className="relative w-full h-2 bg-subtle rounded-full overflow-hidden">
                  <div
                    className={`h-full ${barColor} rounded-full transition-all duration-500`}
                    style={{ width: `${Math.min(row.percent, 100)}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-px bg-ink-muted/50"
                    style={{ left: '80%' }}
                    title="80% warning threshold"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold">
                  {row.status === 'exceeded' ? (
                    <span className="num text-negative inline-flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      Over by {formatCurrency(Math.abs(row.remaining))}
                    </span>
                  ) : row.status === 'warning' ? (
                    <span className="num text-warning inline-flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {formatCurrency(row.remaining)} left
                    </span>
                  ) : (
                    <span className="num text-positive inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      {formatCurrency(row.remaining)} left
                    </span>
                  )}
                  <span
                    className={`num font-bold ${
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
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bento-card">
          <EmptyState
            icon={Target}
            title="No category budgets yet"
            description="Set monthly limits for Food, Shopping, Travel, or Business Bills to get automatic 80% warnings and 100% alerts."
          />
        </div>
      )}
    </div>
  );
};

export default BudgetSection;
