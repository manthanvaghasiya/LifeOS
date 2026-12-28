import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, BookOpen, Target, TrendingUp, Briefcase, User } from 'lucide-react';
import API from '../services/api';
import Papa from 'papaparse';
import { formatCurrency, formatDate } from '../utils/helpers';
// 1. IMPORT TOAST HOOK
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';

import FinancialHeader from '../components/financial/FinancialHeader';
import FinancialSummary from '../components/financial/FinancialSummary';
import TransactionTable from '../components/financial/TransactionTable';
import TransactionForm from '../components/financial/TransactionForm';
import KhataSection from '../components/financial/KhataSection';
import BudgetSection from '../components/financial/BudgetSection';
import IpoRecurringSection from '../components/financial/IpoRecurringSection';
import FinancialAnalytics from '../components/dashboard/FinancialAnalytics';
import ExpenseBreakdown from '../components/dashboard/ExpenseBreakdown';
import PortfolioBreakdown from '../components/dashboard/PortfolioBreakdown';
import useCategories from '../hooks/useCategories';
import { getTransactionScope } from '../utils/transactionFilters';

// Match constants exactly across all files
const INVESTMENT_TYPES = ['SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto'];

const FINANCE_TABS = [
  { id: 'overview', label: 'Overview & Ledger', icon: LayoutGrid },
  { id: 'khata', label: 'Business Khata', icon: BookOpen },
  { id: 'budgets', label: 'Budgets', icon: Target },
  { id: 'ipo', label: 'Recurring Bills', icon: TrendingUp },
];

const Financial = () => {
  // 2. INITIALIZE TOAST
  const toast = useToast();
  const { uiStyle } = useTheme() || { uiStyle: 'minimal' };
  const isClassic = uiStyle === 'classic';
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = FINANCE_TABS.some((t) => t.id === rawTab) ? rawTab : 'overview';
  const setActiveTab = (tabId) => {
    if (tabId === 'overview') {
      searchParams.delete('tab');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ tab: tabId }, { replace: true });
    }
  };

  const [allTransactions, setAllTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewDate, setViewDate] = useState(new Date());
  
  // Custom categories for bank logic
  const { bankAccounts, expenseCategories, investmentTypes } = useCategories();
  const defaultBank = bankAccounts?.length > 0 ? bankAccounts[0] : '';
  
  // Modal State
  const [showForm, setShowForm] = useState(false);
  const [editData, setEditData] = useState(null);

  // Transaction Ledger Filter Coordination
  const [selectedSource, setSelectedSource] = useState('all');
  const [ledgerScope, setLedgerScope] = useState('month');
  const ledgerRef = useRef(null);

  const handleJumpToSource = (sourceKey) => {
    setSelectedSource(sourceKey);
    setLedgerScope('all');
    if (activeTab !== 'overview') {
      setActiveTab('overview');
      setTimeout(() => ledgerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } else {
      ledgerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => { fetchTransactions(); }, []);

  const fetchTransactions = async () => {
    try {
      const res = await API.get('/transactions');
      setAllTransactions(res.data);
      setLoading(false);
    } catch (err) { 
      console.error(err); 
      setLoading(false);
      // Optional: Notify user if data fails to load
      toast.error("Failed to load financial data.");
    }
  };

  // --- DATA FILTERING ---
  const currentMonthTransactions = allTransactions.filter(t => {
    const tDate = new Date(t.date);
    return tDate.getMonth() === viewDate.getMonth() && tDate.getFullYear() === viewDate.getFullYear();
  });

  const formattedMonth = viewDate.toLocaleDateString('default', { month: 'long', year: 'numeric' });

  // --- 1. ROBUST BALANCE CALCULATION ---
  const calculateTotalBalance = (mode) => {
    return allTransactions.reduce((acc, t) => {
      const source = t.paymentMode || 'Bank';
      const destination = t.transferTo || null;

      // --- LOGIC FOR BANK & CASH ---
      if (mode === 'Bank' || mode === 'Cash') {
          // Income: money coming in
          if (source === mode && t.type === 'income') return acc + t.amount;

          // Transfer IN: money being transferred to this account (but not self-transfer)
          if (t.type === 'transfer' && destination === mode && source !== mode) return acc + t.amount;

          // Special case: Investment withdrawal without specified destination defaults to Bank
          if (t.type === 'transfer' && !destination && source === 'Investment' && mode === 'Bank') return acc + t.amount;

          // Expense: money going out
          if (source === mode && t.type === 'expense') return acc - t.amount;

          // Transfer OUT: money being transferred from this account (but not self-transfer)
          if (source === mode && t.type === 'transfer' && destination !== mode) return acc - t.amount;
      }

      // --- LOGIC FOR INVESTMENT (Total Portfolio Value) ---
      if (mode === 'Investment') {
          const isInvCategory = t.category === 'Investment' || INVESTMENT_TYPES.includes(t.category);

          // Add: Money entering Investment
          // 1. Expense categorized as Investment
          if (t.type === 'expense' && isInvCategory) return acc + t.amount;
          // 2. Transfer TO Investment
          if (t.type === 'transfer' && destination === 'Investment') return acc + t.amount;
          // 3. Investment category expense without explicit transfer
          if (t.type === 'transfer' && !destination && source !== 'Investment' && isInvCategory) return acc + t.amount;

          // Subtract: Money leaving Investment (Withdrawal)
          if (source === 'Investment' && t.type === 'transfer') {
              if (destination === 'Bank' || destination === 'Cash' || !destination) return acc - t.amount;
          }
      }

      return acc;
    }, 0);
  };

  const bankBalance = calculateTotalBalance('Bank');
  const cashBalance = calculateTotalBalance('Cash');
  const investmentBalance = calculateTotalBalance('Investment');
  const totalNetWorth = bankBalance + cashBalance + investmentBalance;

  const calculateBankBalances = () => {
    const balances = {};
    allTransactions.forEach(t => {
      const source = t.paymentMode || 'Bank';
      const destination = t.transferTo || null;
      
      if (source === 'Bank' && t.type === 'income') {
        const bank = t.bankAccountName || defaultBank;
        balances[bank] = (balances[bank] || 0) + t.amount;
      }
      
      if (source === 'Bank' && t.type === 'expense') {
        const bank = t.bankAccountName || defaultBank;
        balances[bank] = (balances[bank] || 0) - t.amount;
      }

      if (source === 'Bank' && t.type === 'transfer') {
        const bank = t.bankAccountName || defaultBank;
        balances[bank] = (balances[bank] || 0) - t.amount;
      }

      if (destination === 'Bank' && t.type === 'transfer') {
        const bank = t.transferToAccountName || defaultBank;
        balances[bank] = (balances[bank] || 0) + t.amount;
      }
      
      // Investment withdrawal defaulting to Bank
      if (t.type === 'transfer' && !destination && source === 'Investment') {
        const bank = t.transferToAccountName || defaultBank;
        balances[bank] = (balances[bank] || 0) + t.amount;
      }
    });
    return Object.entries(balances)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
  };

  const bankBalances = calculateBankBalances();

  // --- 2. MONTHLY STATS ---
  const monthlyIncome = currentMonthTransactions.filter(t => t.type === 'income').reduce((acc, c) => acc + c.amount, 0);
  const monthlyIncomeCash = currentMonthTransactions.filter(t => t.type === 'income' && t.paymentMode === 'Cash').reduce((acc, c) => acc + c.amount, 0);
  const monthlyIncomeBank = currentMonthTransactions.filter(t => t.type === 'income' && (!t.paymentMode || t.paymentMode === 'Bank')).reduce((acc, c) => acc + c.amount, 0);
  
  // Expenses (Strictly excluding investments)
  const monthlyExpenses = currentMonthTransactions.filter(t => 
    t.type === 'expense' && 
    t.category !== 'Investment' && 
    !INVESTMENT_TYPES.includes(t.category)
  ).reduce((acc, c) => acc + c.amount, 0);

  const monthlyExpensesCash = currentMonthTransactions.filter(t => 
    t.type === 'expense' && 
    t.category !== 'Investment' && 
    !INVESTMENT_TYPES.includes(t.category) &&
    t.paymentMode === 'Cash'
  ).reduce((acc, c) => acc + c.amount, 0);

  const monthlyExpensesBank = currentMonthTransactions.filter(t => 
    t.type === 'expense' && 
    t.category !== 'Investment' && 
    !INVESTMENT_TYPES.includes(t.category) &&
    (!t.paymentMode || t.paymentMode === 'Bank')
  ).reduce((acc, c) => acc + c.amount, 0);

  const currentMonthInvestmentBreakdownObj = {};
  currentMonthTransactions.forEach(t => {
      const isInvCategory = t.category === 'Investment' || INVESTMENT_TYPES.includes(t.category);
      let amt = 0;
      if (t.type === 'expense' && isInvCategory) amt = t.amount;
      if (t.type === 'transfer' && t.transferTo === 'Investment') amt = t.amount;
      if (t.type === 'transfer' && !t.transferTo && t.paymentMode !== 'Investment' && isInvCategory) amt = t.amount;
      if (amt > 0) {
          const type = t.investmentType || (t.category === 'Investment' ? 'Other' : t.category);
          currentMonthInvestmentBreakdownObj[type] = (currentMonthInvestmentBreakdownObj[type] || 0) + amt;
      }
  });
  const currentMonthInvestmentBreakdown = Object.entries(currentMonthInvestmentBreakdownObj)
    .map(([k, v]) => `${k}: ${formatCurrency(v)}`)
    .join(' • ');

  // --- HANDLERS ---
  const handleExport = () => {
    try {
        const csvData = currentMonthTransactions.map(t => ({
        Date: formatDate(t.date), 
        Title: t.title, 
        Category: t.category, 
        Type: t.type.toUpperCase(), 
        Source: t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank'), 
        Amount: t.amount
        }));
        const csv = Papa.unparse(csvData);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a'); 
        link.href = URL.createObjectURL(blob); 
        link.setAttribute('download', `LifeOS_${formattedMonth}.csv`);
        document.body.appendChild(link); link.click(); document.body.removeChild(link);
        
        // 3. EXPORT SUCCESS
        toast.success("Financial report exported successfully.");
    } catch (error) {
        toast.error("Failed to export data.");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete transaction?")) return;
    try { 
        await API.delete(`/transactions/${id}`); 
        setAllTransactions(prev => prev.filter(t => t._id !== id)); 
        // 4. DELETE SUCCESS
        toast.success("Transaction deleted.");
    } catch (err) {
        // 5. DELETE ERROR
        toast.error("Could not delete transaction.");
    }
  };

  const onTransactionSaved = (newData, isUpdate) => {
    setAllTransactions(prev => {
        if (Array.isArray(newData)) {
            return [...newData, ...prev];
        } else if (isUpdate) {
            return prev.map(t => t._id === newData._id ? newData : t);
        } else {
            return [newData, ...prev];
        }
    });
    // 6. SAVE/UPDATE SUCCESS
    toast.success(isUpdate ? "Transaction updated." : "Transaction added successfully.");
  };

  const handleSyncedTransaction = (tx) => {
    if (!tx) return;
    setAllTransactions((prev) => [tx, ...prev.filter((item) => item._id !== tx._id)]);
  };

  // --- PERSONAL VS BUSINESS P&L BREAKDOWN (current month, excluding investments) ---
  const bizIncome = currentMonthTransactions
    .filter((t) => t.type === 'income' && getTransactionScope(t) === 'business')
    .reduce((acc, c) => acc + c.amount, 0);
  const bizExpense = currentMonthTransactions
    .filter((t) => t.type === 'expense' && getTransactionScope(t) === 'business' && t.category !== 'Investment' && !INVESTMENT_TYPES.includes(t.category))
    .reduce((acc, c) => acc + c.amount, 0);
  const bizProfit = bizIncome - bizExpense;

  const personalIncome = currentMonthTransactions
    .filter((t) => t.type === 'income' && getTransactionScope(t) === 'personal')
    .reduce((acc, c) => acc + c.amount, 0);
  const personalExpense = currentMonthTransactions
    .filter((t) => t.type === 'expense' && getTransactionScope(t) === 'personal' && t.category !== 'Investment' && !INVESTMENT_TYPES.includes(t.category))
    .reduce((acc, c) => acc + c.amount, 0);

  if (loading) return <div className="min-h-screen bg-canvas flex items-center justify-center text-muted text-sm">Loading your finances...</div>;

  return (
    <div className="min-h-screen bg-canvas px-4 sm:px-6 lg:px-8 py-6 pb-24">
      <div className="max-w-[1380px] mx-auto space-y-6 animate-fade-in">
        
        <FinancialHeader 
          viewDate={viewDate} 
          setViewDate={setViewDate} 
          onExport={handleExport} 
          onAdd={() => { setEditData(null); setShowForm(true); }} 
        />

        {/* SUB-TAB NAVIGATION (Moved into Desktop Topbar on lg+ in Soft Indigo Bento mode) */}
        <div className={`${isClassic ? 'flex' : 'flex lg:hidden'} items-center gap-2 overflow-x-auto no-scrollbar pb-1`}>
          {FINANCE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap border transition-all active:scale-95 ${
                  isActive
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-lg shadow-slate-900/15'
                    : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <>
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

            {/* PERSONAL VS BUSINESS P&L SPLIT */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-slate-900/60 border border-amber-200/70 dark:border-amber-900/40 rounded-[1.75rem] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                      Business P&amp;L ({formattedMonth})
                    </div>
                    <div className="flex items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="text-emerald-600 dark:text-emerald-400">In: {formatCurrency(bizIncome)}</span>
                      <span className="text-rose-600 dark:text-rose-400">Out: {formatCurrency(bizExpense)}</span>
                    </div>
                  </div>
                </div>
                <div className={`text-xl font-black ${bizProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {bizProfit >= 0 ? '+' : '-'}{formatCurrency(Math.abs(bizProfit))}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[1.75rem] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                      Personal Flow ({formattedMonth})
                    </div>
                    <div className="flex items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="text-emerald-600 dark:text-emerald-400">In: {formatCurrency(personalIncome)}</span>
                      <span className="text-rose-600 dark:text-rose-400">Out: {formatCurrency(personalExpense)}</span>
                    </div>
                  </div>
                </div>
                <div className={`text-xl font-black ${(personalIncome - personalExpense) >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'}`}>
                  {(personalIncome - personalExpense) >= 0 ? '+' : '-'}{formatCurrency(Math.abs(personalIncome - personalExpense))}
                </div>
              </div>
            </div>

            {/* Analytics Section */}
            <div className="space-y-8">
              <div className="min-h-[400px]">
                <FinancialAnalytics transactions={currentMonthTransactions} />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left: Expenses */}
                <div className="bg-white dark:bg-gray-900/60 rounded-[2.5rem] p-8 border border-gray-100 dark:border-gray-800 shadow-sm flex flex-col h-full min-h-[300px]">
                  <ExpenseBreakdown transactions={currentMonthTransactions} />
                </div>
                
                {/* Right: Portfolio Breakdown */}
                <PortfolioBreakdown transactions={allTransactions} />
              </div>
            </div>

            <div ref={ledgerRef} className="scroll-mt-24">
              <TransactionTable 
                transactions={currentMonthTransactions}
                allTransactions={allTransactions}
                bankAccounts={bankAccounts}
                onEdit={(t) => { setEditData(t); setShowForm(true); }} 
                onDelete={handleDelete} 
                monthLabel={formattedMonth}
                selectedSource={selectedSource}
                onSourceChange={setSelectedSource}
                timeScope={ledgerScope}
                onTimeScopeChange={setLedgerScope}
              />
            </div>
          </>
        )}

        {activeTab === 'khata' && (
          <KhataSection
            bankAccounts={bankAccounts}
            onTransactionCreated={handleSyncedTransaction}
          />
        )}

        {activeTab === 'budgets' && (
          <BudgetSection
            currentMonthTransactions={currentMonthTransactions}
            expenseCategories={expenseCategories}
            monthLabel={formattedMonth}
          />
        )}

        {activeTab === 'ipo' && (
          <IpoRecurringSection
            bankAccounts={bankAccounts}
            expenseCategories={expenseCategories}
            investmentTypes={investmentTypes}
            onTransactionCreated={handleSyncedTransaction}
          />
        )}

        {showForm && (
          <TransactionForm 
            onClose={() => setShowForm(false)} 
            onSuccess={onTransactionSaved} 
            initialData={editData} 
          />
        )}

      </div>
    </div>
  );
};

export default Financial;