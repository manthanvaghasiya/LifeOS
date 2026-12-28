import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Target, Plus, Trash2, AlertTriangle, CheckCircle2,
  Loader2, Pencil, Save, X, ShieldAlert
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { useToast } from '../../context/ToastContext';
import { isInvestmentTransaction, getTransactionScope } from '../../utils/transactionFilters';

const BudgetSection = ({ currentMonthTransactions = [], expenseCategories = [], monthLabel }) => {
  const toast = useToast();
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editId, setEditId] = useState(null);
  const [category, setCategory] = useState(expenseCategories[0] || 'Food');
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [scope, setScope] = useState('all'); // all | personal | business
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

  // All selectable categories (merge defaults + any category used in current month)
  const categoryOptions = useMemo(() => {
    const set = new Set(expenseCategories);
    currentMonthTransactions.forEach((t) => {
      if (t.type === 'expense' && !isInvestmentTransaction(t) && t.category) {
        set.add(t.category);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [expenseCategories, currentMonthTransactions]);

  // Compute spent vs limit for every budget
  const budgetRows = useMemo(() => {
    const monthExpenses = currentMonthTransactions.filter(
      (t) => t.type === 'expense' && !isInvestmentTransaction(t)
    );

    return budgets.map((b) => {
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
    }).sort((a, b) => b.percent - a.percent);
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
      <div className="bg-white dark:bg-slate-900/60 rounded-[2rem] border border-slate-200 dark:border-slate-800 p-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-blue-" />
        <p className="text-sm font-medium">Loading budgets...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">

      {/* OVERALL BUDGET HEALTH */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-card space-y-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary flex items-center gap-1.5">
              <Target className="w-4 h-4 text-accent" /> Monthly Budget Health ({monthLabel})
            </span>
            <span className={`num text-[11.5px] font-semibold px-2.5 py-0.5 rounded-md ${
              overview.pct >= 100
                ? 'bg-negative-soft text-negative'
                : overview.pct >= 80
                ? 'bg-warning-soft text-warning'
                : 'bg-positive-soft text-positive'
            }`}>
              {overview.pct}% Used
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="num text-[30px] sm:text-[34px] font-semibold tracking-[-0.03em] text-ink leading-none">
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
          <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium pt-0.5">
            {overview.exceededCount > 0 && (
              <span className="num inline-flex items-center gap-1 bg-negative-soft text-negative px-2.5 py-1 rounded-md">
                <ShieldAlert className="w-3.5 h-3.5" /> {overview.exceededCount} Exceeded (100%+)
              </span>
            )}
            {overview.warningCount > 0 && (
              <span className="num inline-flex items-center gap-1 bg-warning-soft text-warning px-2.5 py-1 rounded-md">
                <AlertTriangle className="w-3.5 h-3.5" /> {overview.warningCount} Near Limit (80%+)
              </span>
            )}
            {overview.exceededCount === 0 && overview.warningCount === 0 && budgetRows.length > 0 && (
              <span className="inline-flex items-center gap-1 bg-positive-soft text-positive px-2.5 py-1 rounded-md">
                <CheckCircle2 className="w-3.5 h-3.5" /> All budgets on track
              </span>
            )}
          </div>
        </div>

        {/* SET / EDIT BUDGET FORM */}
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-5 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              {editId ? 'Edit Budget Limit' : 'Set Category Budget'}
            </h3>
            {editId && (
              <button type="button" onClick={resetForm} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-100 outline-none"
          >
            {categoryOptions.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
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
              className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
            />
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">All Spend</option>
              <option value="personal">Personal</option>
              <option value="business">Business</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md hover:opacity-90 transition disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : editId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{editId ? 'Update Budget' : 'Save Budget'}</span>
          </button>
        </form>
      </div>

      {/* BUDGET PROGRESS CARDS */}
      {budgetRows.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgetRows.map((row) => {
            const barColor =
              row.status === 'exceeded'
                ? 'bg-rose-500'
                : row.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';
            const cardBorder =
              row.status === 'exceeded'
                ? 'border-rose-300 dark:border-rose-800'
                : row.status === 'warning'
                  ? 'border-amber-300 dark:border-amber-800'
                  : 'border-slate-200 dark:border-slate-800';

            return (
              <div
                key={row._id}
                className={`bg-white dark:bg-slate-900/60 border ${cardBorder} rounded-[1.75rem] p-5 shadow-sm space-y-3`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-black text-base text-slate-900 dark:text-white">{row.category}</h4>
                      {row.scope !== 'all' && (
                        <span className="text-[9px] uppercase font-black px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                          {row.scope}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      {formatCurrency(row.spent)} / {formatCurrency(row.monthlyLimit)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(row)}
                      className="p-1.5 text-slate-400 hover:text-blue- rounded-lg transition"
                      aria-label="Edit budget"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(row._id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition"
                      aria-label="Delete budget"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar with 80% marker */}
                <div className="relative w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${barColor} rounded-full transition-all duration-500`}
                    style={{ width: `${Math.min(row.percent, 100)}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-400/50 dark:bg-slate-500/50"
                    style={{ left: '80%' }}
                    title="80% warning threshold"
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold">
                  {row.status === 'exceeded' ? (
                    <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Over by {formatCurrency(Math.abs(row.remaining))}
                    </span>
                  ) : row.status === 'warning' ? (
                    <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {formatCurrency(row.remaining)} left (80% warning)
                    </span>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {formatCurrency(row.remaining)} left
                    </span>
                  )}
                  <span className={`font-black ${
                    row.status === 'exceeded' ? 'text-rose-600' : row.status === 'warning' ? 'text-amber-600' : 'text-slate-600 dark:text-slate-300'
                  }`}>
                    {row.percent}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-12 text-center space-y-2">
          <Target className="w-10 h-10 text-blue- mx-auto" />
          <h4 className="font-black text-base text-slate-900 dark:text-white">No Category Budgets Yet</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Set monthly limits for Food, Shopping, Travel, or Business Bills to get automatic 80% warning and 100% exceeded alerts.
          </p>
        </div>
      )}
    </div>
  );
};

export default BudgetSection;
