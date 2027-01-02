import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import {
  LayoutGrid, Receipt, Target, BookOpen, Repeat, Sparkles,
  Briefcase, User, Scale, Plus, Download, ChevronLeft, ChevronRight, Loader2
} from 'lucide-react';
import Papa from 'papaparse';
import API from '../services/api';
import { formatCurrency, formatDate } from '../utils/helpers';
import { useToast } from '../context/ToastContext';
import { Haptics } from '../utils/haptics';
import { PageContainer, PageHeader, Card, Button } from '../components/ui/ds';
import FinancialSummary from '../components/financial/FinancialSummary';
import TransactionTable from '../components/financial/TransactionTable';
import TransactionForm from '../components/financial/TransactionForm';
import KhataSection from '../components/financial/KhataSection';
import BudgetSection from '../components/financial/BudgetSection';
import IpoRecurringSection from '../components/financial/IpoRecurringSection';
import ReconcileSection from '../components/financial/ReconcileSection';
import PendingUpiDraftsCard from '../components/financial/PendingUpiDraftsCard';
import FinancialAnalytics from '../components/dashboard/FinancialAnalytics';
import ExpenseBreakdown from '../components/dashboard/ExpenseBreakdown';
import PortfolioBreakdown from '../components/dashboard/PortfolioBreakdown';
import useCategories from '../hooks/useCategories';
import { getTransactionScope } from '../utils/transactionFilters';

const INVESTMENT_TYPES = ['SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto'];

const FINANCE_TABS = [
  { id: 'overview', label: 'Overview', mobileLabel: 'Overview', icon: LayoutGrid },
  { id: 'transactions', label: 'Transactions', mobileLabel: 'Ledger', icon: Receipt },
  { id: 'budgets', label: 'Budgets', mobileLabel: 'Budgets', icon: Target },
  { id: 'khata', label: 'Khata', mobileLabel: 'Khata', icon: BookOpen },
  { id: 'bills', label: 'Bills', mobileLabel: 'Bills', icon: Repeat },
  { id: 'reconcile', label: 'AI Reconcile', mobileLabel: 'AI Check', icon: Sparkles },
];

const Financial = () => {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  // Map legacy ?tab=ipo cleanly to 'bills'
  const normalizedTab = rawTab === 'ipo' ? 'bills' : rawTab;
  const activeTab = FINANCE_TABS.some((t) => t.id === normalizedTab) ? normalizedTab : 'overview';
  const setActiveTab = (tabId) => {
    setSearchParams(tabId === 'overview' ? {} : { tab: tabId }, { replace: true });
  };

  const [allTransactions, setAllTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewDate, setViewDate] = useState(new Date());
  const { bankAccounts, expenseCategories, investmentTypes } = useCategories();
  const defaultBank = bankAccounts?.length > 0 ? bankAccounts[0] : '';

  const [showForm, setShowForm] = useState(false);
  const [editData, setEditData] = useState(null);
  const [selectedSource, setSelectedSource] = useState('all');
  const [ledgerScope, setLedgerScope] = useState('month');
  const ledgerRef = useRef(null);

  const fetchTransactions = useCallback(async () => {
    try {
      const res = await API.get('/transactions');
      setAllTransactions(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load financial data.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    const refresh = () => fetchTransactions();
    window.addEventListener('lifeos-data-updated', refresh);
    return () => window.removeEventListener('lifeos-data-updated', refresh);
  }, [fetchTransactions]);

  const handleJumpToSource = (sourceKey) => {
    setSelectedSource(sourceKey);
    setLedgerScope('all');
    setActiveTab('transactions');
  };

  const currentMonthTransactions = allTransactions.filter((t) => {
    const d = new Date(t.date);
    return d.getMonth() === viewDate.getMonth() && d.getFullYear() === viewDate.getFullYear();
  });

  const formattedMonth = viewDate.toLocaleDateString('default', { month: 'long', year: 'numeric' });
  const shiftMonth = (delta) =>
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));

  const calculateTotalBalance = (mode) =>
    allTransactions.reduce((acc, t) => {
      if (t.excludeFromBalance) return acc;
      const source = t.paymentMode || 'Bank';
      const destination = t.transferTo || null;
      if (mode === 'Bank' || mode === 'Cash') {
        if (source === mode && t.type === 'income') return acc + t.amount;
        if (t.type === 'transfer' && destination === mode && source !== mode) return acc + t.amount;
        if (t.type === 'transfer' && !destination && srcEq(source, 'Investment') && mode === 'Bank') return acc + t.amount;
        if (source === mode && t.type === 'expense') return acc - t.amount;
        if (source === mode && t.type === 'transfer' && destination !== mode) return acc - t.amount;
      }
      if (mode === 'Investment') {
        const isInvCat = t.category === 'Investment' || INVESTMENT_TYPES.includes(t.category);
        if (t.type === 'expense' && isInvCat) return acc + t.amount;
        if (t.type === 'transfer') {
          if (destination === 'Investment') return acc + t.amount;
          if (!destination && source !== 'Investment' && isInvCat) return acc + t.amount;
        }
        if (source === 'Investment' && t.type === 'transfer' && (destination === 'Bank' || destination === 'Cash' || !destination)) {
          return acc - t.amount;
        }
      }
      return acc;
    }, 0);

  const srcEq = (a, b) => a === b;

  const calculateSpecificBankBalance = (bankName) => {
    const targetKey = String(bankName || '').trim().toLowerCase();
    const defaultKey = String(defaultBank || '').trim().toLowerCase();
    return allTransactions.reduce((acc, t) => {
      if (t.excludeFromBalance) return acc;
      const srcKey = String(t.bankAccountName || defaultBank || '').trim().toLowerCase();
      const dstKey = String(t.transferToAccountName || defaultBank || '').trim().toLowerCase();
      const isSource = t.paymentMode === 'Bank' && srcKey === targetKey;
      const isDest = t.type === 'transfer' && t.transferTo === 'Bank' && dstKey === targetKey;
      const isInvWithdraw = t.type === 'transfer' && t.paymentMode === 'Investment' && !t.transferTo && targetKey === defaultKey;
      if (isSource && t.type === 'income') return acc + t.amount;
      if (isSource && t.type === 'expense') return acc - t.amount;
      if (t.type === 'transfer') {
        if (isSource && !isDest) return acc - t.amount;
        if (isDest && !isSource) return acc + t.amount;
        if (isInvWithdraw && !isSource) return acc + t.amount;
      }
      return acc;
    }, 0);
  };

  const bankBalances = {};
  (bankAccounts || []).forEach((b) => { bankBalances[b] = calculateSpecificBankBalance(b); });

  const bankBalance = calculateTotalBalance('Bank');
  const cashBalance = calculateTotalBalance('Cash');
  const investmentBalance = calculateTotalBalance('Investment');
  const totalNetWorth = bankBalance + cashBalance + investmentBalance;

  const monthlyIncome = currentMonthTransactions.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0);
  const monthlyIncomeBank = currentMonthTransactions.filter((t) => t.type === 'income' && (t.paymentMode || 'Bank') === 'Bank').reduce((a, b) => a + b.amount, 0);
  const monthlyIncomeCash = currentMonthTransactions.filter((t) => t.type === 'income' && t.paymentMode === 'Cash').reduce((a, b) => a + b.amount, 0);

  const isNonInvExpense = (t) =>
    t.type === 'expense' &&
    !t.excludeFromBalance &&
    !t.isCapex &&
    !t.projectId &&
    t.category !== 'Investment' &&
    !INVESTMENT_TYPES.includes(t.category);
  const monthlyExpenses = currentMonthTransactions.filter(isNonInvExpense).reduce((a, b) => a + b.amount, 0);
  const monthlyExpensesBank = currentMonthTransactions.filter((t) => isNonInvExpense(t) && (t.paymentMode || 'Bank') === 'Bank').reduce((a, b) => a + b.amount, 0);
  const monthlyExpensesCash = currentMonthTransactions.filter((t) => isNonInvExpense(t) && t.paymentMode === 'Cash').reduce((a, b) => a + b.amount, 0);

  const currentMonthInvestmentBreakdown = currentMonthTransactions.reduce((acc, t) => {
    const isInv = t.category === 'Investment' || INVESTMENT_TYPES.includes(t.category) || t.investmentType;
    if (isInv && (t.type === 'expense' || (t.type === 'transfer' && t.paymentMode !== 'Investment'))) {
      const k = t.investmentType || t.category || 'Other';
      acc[k] = (acc[k] || 0) + t.amount;
    }
    return acc;
  }, {});

  const bizIncome = currentMonthTransactions.filter((t) => t.type === 'income' && getTransactionScope(t) === 'business').reduce((a, c) => a + c.amount, 0);
  const bizExpense = currentMonthTransactions.filter((t) => isNonInvExpense(t) && getTransactionScope(t) === 'business').reduce((a, c) => a + c.amount, 0);
  const bizProfit = bizIncome - bizExpense;

  const personalIncome = currentMonthTransactions.filter((t) => t.type === 'income' && getTransactionScope(t) === 'personal').reduce((a, c) => a + c.amount, 0);
  const personalExpense = currentMonthTransactions.filter((t) => isNonInvExpense(t) && getTransactionScope(t) === 'personal').reduce((a, c) => a + c.amount, 0);

  const handleExport = () => {
    try {
      const csvData = currentMonthTransactions.map((t) => ({
        Date: formatDate(t.date),
        Title: t.title,
        Category: t.category,
        Type: t.type.toUpperCase(),
        Source: t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank'),
        Amount: t.amount,
      }));
      const csv = Papa.unparse(csvData);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.setAttribute('download', `LifeOS_${formattedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('Financial report exported.');
    } catch {
      toast.error('Failed to export data.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete transaction?')) return;
    try {
      await API.delete(`/transactions/${id}`);
      setAllTransactions((prev) => prev.filter((t) => t._id !== id));
      toast.success('Transaction deleted.');
    } catch {
      toast.error('Could not delete transaction.');
    }
  };

  const onTransactionSaved = (newData, isUpdate) => {
    if (!newData) return;
    setAllTransactions((prev) => {
      if (Array.isArray(newData)) return [...newData, ...prev];
      if (isUpdate) return prev.map((t) => (t._id === newData._id ? newData : t));
      return [newData, ...prev.filter((t) => t._id !== newData._id)];
    });
    toast.success(isUpdate ? 'Transaction updated.' : 'Transaction added.');
  };

  const handleSyncedTransaction = (tx) => {
    if (!tx) return;
    setAllTransactions((prev) => [tx, ...prev.filter((item) => item._id !== tx._id)]);
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Wealth · Finance"
        title="Finance & Khata"
        subtitle="Personal and business cashflow, bank-wise ledger, budgets, party khata, and recurring bills."
        secondaryActions={
          <div className="w-full sm:w-auto flex items-center gap-2 min-w-0">
            <div className="flex-1 sm:flex-none inline-flex items-center justify-between gap-0.5 p-1 rounded-[12px] bg-surface border border-line min-w-0">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="w-8 h-8 rounded-[8px] hover:bg-subtle text-ink-secondary inline-flex items-center justify-center shrink-0 active:scale-90 transition-transform"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="num px-1.5 sm:px-2.5 text-[12px] font-semibold text-ink whitespace-nowrap truncate">
                <span className="min-[410px]:hidden">
                  {viewDate.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                </span>
                <span className="hidden min-[410px]:inline">{formattedMonth}</span>
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="w-8 h-8 rounded-[8px] hover:bg-subtle text-ink-secondary inline-flex items-center justify-center shrink-0 active:scale-90 transition-transform"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <Button
              variant="secondary"
              leftIcon={Download}
              onClick={handleExport}
              aria-label="Export transactions CSV"
              className="shrink-0 !h-10 !px-3 sm:!px-4"
            >
              <span className="hidden sm:inline">Export</span>
            </Button>
            {/* Compact Mobile + Add button stays on the SAME row — zero awkward wrap! */}
            <Button
              leftIcon={Plus}
              onClick={() => { setEditData(null); setShowForm(true); }}
              className="sm:hidden shrink-0 !h-10 !px-3.5 whitespace-nowrap"
            >
              <span>Add</span>
            </Button>
          </div>
        }
        primaryAction={
          <Button
            leftIcon={Plus}
            onClick={() => { setEditData(null); setShowForm(true); }}
            className="hidden sm:inline-flex shrink-0"
          >
            Add Transaction
          </Button>
        }
      />

      <div className="lg:hidden -mx-3 min-[375px]:-mx-4 px-3 min-[375px]:px-4 overflow-x-auto no-scrollbar snap-x snap-mandatory">
        <div role="tablist" aria-label="Finance sections" className="inline-flex items-center gap-1.5 min-w-max pb-0.5">
          {FINANCE_TABS.map((t) => {
            const IconComp = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (!isActive) {
                    Haptics.selection();
                    setActiveTab(t.id);
                  }
                }}
                className={`relative snap-start min-h-[42px] md:min-h-[44px] px-4 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors tap-scale ${
                  isActive
                    ? 'text-white'
                    : 'bg-white dark:bg-[#1A2138] md:bg-surface border border-[#EEF0F6] dark:border-[#28324E] md:border-line text-[#6B7280] dark:text-ink-muted md:text-ink-secondary shadow-[0_4px_14px_-6px_rgba(26,33,56,0.08)] md:shadow-none'
                }`}
              >
                {isActive && (
                  <Motion.span
                    layoutId="mobile-finance-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#5B67F1] md:bg-accent shadow-[0_6px_16px_-4px_rgba(91,103,241,0.45)] md:shadow-xs"
                  />
                )}
                <IconComp className="relative z-10 w-4 h-4 shrink-0" strokeWidth={2.2} />
                <span className="relative z-10">{t.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-5">
          <FinancialSummary
            totalNetWorth={totalNetWorth}
            bankBalance={bankBalance}
            bankBalances={bankBalances}
            cashBalance={cashBalance}
            monthlyIncome={monthlyIncome}
            monthlyIncomeCash={monthlyIncomeCash}
            monthlyIncomeBank={monthlyIncomeBank}
            monthlyExpenses={monthlyExpenses}
            monthlyExpensesCash={monthlyExpensesCash}
            monthlyExpensesBank={monthlyExpensesBank}
            investmentBalance={investmentBalance}
            monthLabel={formattedMonth}
            customBreakdown={currentMonthInvestmentBreakdown}
            onSelectSource={handleJumpToSource}
          />

          {/* Personal vs Business P&L + Net Cashflow (3-col on lg+) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card padding="md" className="relative overflow-hidden flex items-center justify-between gap-4">
              <span aria-hidden="true" className="hidden lg:block pointer-events-none absolute -top-10 -left-10 w-36 h-36 rounded-full bg-gradient-to-br from-amber-500/[0.11] via-transparent to-transparent dark:from-amber-400/[0.14]" />
              <div className="relative z-10 flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-warning-soft text-warning flex items-center justify-center shrink-0 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-warning">
                    Business P&amp;L
                  </div>
                  <div className="num flex items-center gap-3 text-[12px] text-ink-secondary mt-0.5">
                    <span className="text-positive">In {formatCurrency(bizIncome)}</span>
                    <span className="text-negative">Out {formatCurrency(bizExpense)}</span>
                  </div>
                </div>
              </div>
              <div className={`relative z-10 num text-[20px] font-semibold shrink-0 ${bizProfit >= 0 ? 'text-positive' : 'text-negative'}`}>
                {bizProfit >= 0 ? '+' : '−'}{formatCurrency(Math.abs(bizProfit))}
              </div>
            </Card>

            <Card padding="md" className="relative overflow-hidden flex items-center justify-between gap-4">
              <span aria-hidden="true" className="hidden lg:block pointer-events-none absolute -top-10 -left-10 w-36 h-36 rounded-full bg-gradient-to-br from-blue-500/[0.11] via-transparent to-transparent dark:from-blue-400/[0.15]" />
              <div className="relative z-10 flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-accent">
                    Personal Flow
                  </div>
                  <div className="num flex items-center gap-3 text-[12px] text-ink-secondary mt-0.5">
                    <span className="text-positive">In {formatCurrency(personalIncome)}</span>
                    <span className="text-negative">Out {formatCurrency(personalExpense)}</span>
                  </div>
                </div>
              </div>
              <div className={`relative z-10 num text-[20px] font-semibold shrink-0 ${(personalIncome - personalExpense) >= 0 ? 'text-ink' : 'text-negative'}`}>
                {(personalIncome - personalExpense) >= 0 ? '+' : '−'}{formatCurrency(Math.abs(personalIncome - personalExpense))}
              </div>
            </Card>

            {/* Net Cashflow (right side of Personal Flow on laptop/desktop) */}
            {(() => {
              const netCashflow = monthlyIncome - monthlyExpenses;
              return (
                <Card padding="md" className="relative overflow-hidden flex items-center justify-between gap-4 md:col-span-2 lg:col-span-1">
                  <span aria-hidden="true" className={`hidden lg:block pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br ${netCashflow >= 0 ? 'from-blue-500/[0.11] via-transparent to-transparent dark:from-blue-400/[0.15]' : 'from-rose-500/[0.11] via-transparent to-transparent dark:from-rose-400/[0.15]'}`} />
                  <div className="relative z-10 flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] ${netCashflow >= 0 ? 'bg-accent-soft text-accent' : 'bg-negative-soft text-negative'}`}>
                      <Scale className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                          Net Cashflow
                        </span>
                        <span
                          className={`num px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none ${
                            netCashflow >= 0 ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative'
                          }`}
                        >
                          {netCashflow >= 0 ? 'Surplus' : 'Deficit'}
                        </span>
                      </div>
                      <div className="num text-[12px] text-ink-muted mt-0.5 truncate">
                        Invested {formatCurrency(investmentBalance)} · {formattedMonth}
                      </div>
                    </div>
                  </div>
                  <div className={`relative z-10 num text-[20px] font-semibold shrink-0 ${netCashflow >= 0 ? 'text-ink' : 'text-negative'}`}>
                    {netCashflow >= 0 ? '+' : '−'}{formatCurrency(Math.abs(netCashflow))}
                  </div>
                </Card>
              );
            })()}
          </div>

          <div className="space-y-5">
            <FinancialAnalytics transactions={currentMonthTransactions} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              <ExpenseBreakdown transactions={currentMonthTransactions} />
              <PortfolioBreakdown transactions={allTransactions} />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'transactions' && (
        <div ref={ledgerRef} className="space-y-4">
          <PendingUpiDraftsCard
            showSetup
            onConfirmed={(tx) => {
              if (tx) setAllTransactions((prev) => [tx, ...prev]);
            }}
          />
          <TransactionTable
            transactions={currentMonthTransactions}
            allTransactions={allTransactions}
            bankAccounts={bankAccounts}
            onEdit={(t) => { setEditData(t); setShowForm(true); }}
            onDuplicate={(t) => {
              const copy = { ...t };
              delete copy._id;
              copy.title = `${t.title || 'Entry'} (Copy)`;
              setEditData(copy);
              setShowForm(true);
            }}
            onDelete={handleDelete}
            monthLabel={formattedMonth}
            selectedSource={selectedSource}
            onSourceChange={setSelectedSource}
            timeScope={ledgerScope}
            onTimeScopeChange={setLedgerScope}
          />
        </div>
      )}

      {activeTab === 'budgets' && (
        <BudgetSection
          currentMonthTransactions={currentMonthTransactions}
          expenseCategories={expenseCategories}
          monthLabel={formattedMonth}
        />
      )}

      {activeTab === 'khata' && (
        <KhataSection
          bankAccounts={bankAccounts}
          onTransactionCreated={handleSyncedTransaction}
        />
      )}

      {activeTab === 'bills' && (
        <IpoRecurringSection
          bankAccounts={bankAccounts}
          expenseCategories={expenseCategories}
          investmentTypes={investmentTypes}
          onTransactionCreated={handleSyncedTransaction}
        />
      )}

      {activeTab === 'reconcile' && (
        <ReconcileSection
          bankAccounts={bankAccounts}
          expenseCategories={expenseCategories}
          onTransactionsSynced={(txs) => {
            setAllTransactions(txs);
            window.dispatchEvent(new Event('lifeos-data-updated'));
          }}
        />
      )}

      {showForm && (
        <TransactionForm
          onClose={() => setShowForm(false)}
          onSuccess={onTransactionSaved}
          initialData={editData}
        />
      )}
    </PageContainer>
  );
};

export default Financial;
