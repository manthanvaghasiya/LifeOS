import React, { useState, useMemo } from 'react';
import Papa from 'papaparse';
import {
  Search, SlidersHorizontal, ArrowRight, Banknote,
  Landmark, Pencil, Trash2, ChevronLeft, ChevronRight,
  X, Download, TrendingUp, Layers, RotateCcw,
  ArrowDownLeft, ArrowUpRight, Calendar, IndianRupee
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/helpers';
import {
  extractPaymentSourceOptions,
  filterAndSortTransactions,
  computeFilteredSummary,
  getTransactionFlowForSource,
  getTransactionScope,
  getSourceDisplayLabel,
  getTxDateKey,
  INVESTMENT_TYPES
} from '../../utils/transactionFilters';

const TransactionTable = ({
  transactions = [],
  allTransactions,
  bankAccounts = [],
  onEdit,
  onDelete,
  monthLabel,
  selectedSource: controlledSource,
  onSourceChange,
  timeScope: controlledScope,
  onTimeScopeChange,
}) => {
  // Scope ('month' uses month-filtered transactions, 'all' uses allTransactions)
  const [internalScope, setInternalScope] = useState('month');
  const timeScope = controlledScope !== undefined ? controlledScope : internalScope;
  const setTimeScope = (nextScope) => {
    if (onTimeScopeChange) onTimeScopeChange(nextScope);
    else setInternalScope(nextScope);
  };

  // Payment source ('all', 'mode:Bank', 'bank:Kotak', 'mode:Cash', 'mode:Investment', etc.)
  const [internalSource, setInternalSource] = useState('all');
  const selectedSource = controlledSource !== undefined ? controlledSource : internalSource;
  const setSelectedSource = (nextSource) => {
    if (onSourceChange) onSourceChange(nextSource);
    else setInternalSource(nextSource);
  };

  // Filter & Sort State
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterScope, setFilterScope] = useState('all'); // 'all' | 'personal' | 'business'
  const [flowDirection, setFlowDirection] = useState('all');
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedInvestmentType, setSelectedInvestmentType] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Pagination (resets automatically whenever filterKey changes, without useEffect)
  const [pagination, setPagination] = useState({ page: 1, key: '' });
  const itemsPerPage = 15;

  const fullDataset = allTransactions && allTransactions.length >= transactions.length
    ? allTransactions
    : transactions;

  // Base transactions for current scope (custom date range automatically searches across fullDataset)
  const hasCustomDateRange = Boolean(dateFrom || dateTo);
  const scopedTransactions = useMemo(() => {
    if (timeScope === 'all' || hasCustomDateRange) return fullDataset;
    return transactions;
  }, [timeScope, hasCustomDateRange, fullDataset, transactions]);

  // Payment source options with live counts for the current scope
  const paymentSourceOptions = useMemo(
    () => extractPaymentSourceOptions(scopedTransactions, bankAccounts),
    [scopedTransactions, bankAccounts]
  );

  // Available categories & investment types dynamically collected from dataset
  const availableCategories = useMemo(() => {
    const set = new Set();
    fullDataset.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [fullDataset]);

  const availableInvestmentTypes = useMemo(() => {
    const set = new Set();
    fullDataset.forEach((t) => {
      if (t.investmentType) set.add(t.investmentType);
      else if (INVESTMENT_TYPES.includes(t.category)) set.add(t.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [fullDataset]);

  const effectiveFlowDirection = selectedSource === 'all' ? 'all' : flowDirection;

  // Filter & Sort Criteria
  const filterCriteria = useMemo(
    () => ({
      searchTerm,
      filterType,
      filterScope,
      selectedSource,
      flowDirection: effectiveFlowDirection,
      selectedCategories,
      selectedInvestmentType,
      dateFrom,
      dateTo,
      minAmount,
      maxAmount,
      sortOrder,
    }),
    [
      searchTerm,
      filterType,
      filterScope,
      selectedSource,
      effectiveFlowDirection,
      selectedCategories,
      selectedInvestmentType,
      dateFrom,
      dateTo,
      minAmount,
      maxAmount,
      sortOrder,
    ]
  );

  const filteredData = useMemo(
    () => filterAndSortTransactions(scopedTransactions, filterCriteria),
    [scopedTransactions, filterCriteria]
  );

  // Cross-month match count when currently in month scope (for smart empty-state hint)
  const allTimeMatchCount = useMemo(() => {
    if (timeScope === 'all' || hasCustomDateRange) return filteredData.length;
    return filterAndSortTransactions(fullDataset, filterCriteria).length;
  }, [timeScope, hasCustomDateRange, filteredData.length, fullDataset, filterCriteria]);

  // Statement Summary for filtered transactions
  const summary = useMemo(
    () => computeFilteredSummary(filteredData, selectedSource),
    [filteredData, selectedSource]
  );

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const filterKey = useMemo(
    () =>
      JSON.stringify([
        timeScope,
        selectedSource,
        searchTerm,
        filterType,
        filterScope,
        effectiveFlowDirection,
        selectedCategories,
        selectedInvestmentType,
        dateFrom,
        dateTo,
        minAmount,
        maxAmount,
        sortOrder,
      ]),
    [
      timeScope,
      selectedSource,
      searchTerm,
      filterType,
      filterScope,
      effectiveFlowDirection,
      selectedCategories,
      selectedInvestmentType,
      dateFrom,
      dateTo,
      minAmount,
      maxAmount,
      sortOrder,
    ]
  );

  const rawPage = pagination.key === filterKey ? pagination.page : 1;
  const currentPage = totalPages > 0 ? Math.min(rawPage, totalPages) : 1;
  const setCurrentPage = (page) => setPagination({ page, key: filterKey });

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem);

  const activeAdvancedCount =
    (effectiveFlowDirection !== 'all' ? 1 : 0) +
    selectedCategories.length +
    (selectedInvestmentType !== 'all' ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0) +
    (minAmount !== '' || maxAmount !== '' ? 1 : 0);

  const hasAnyFilter =
    Boolean(searchTerm.trim()) ||
    filterType !== 'all' ||
    filterScope !== 'all' ||
    selectedSource !== 'all' ||
    activeAdvancedCount > 0;

  const resetAllFilters = () => {
    setSearchTerm('');
    setFilterType('all');
    setFilterScope('all');
    setSelectedSource('all');
    setFlowDirection('all');
    setSelectedCategories([]);
    setSelectedInvestmentType('all');
    setDateFrom('');
    setDateTo('');
    setMinAmount('');
    setMaxAmount('');
    setSortOrder('newest');
    setCurrentPage(1);
  };

  const toggleCategory = (cat) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const applyDatePreset = (preset) => {
    const now = new Date();
    const todayKey = getTxDateKey(now);
    if (preset === 'today') {
      setDateFrom(todayKey);
      setDateTo(todayKey);
    } else if (preset === '7d') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      setDateFrom(getTxDateKey(start));
      setDateTo(todayKey);
    } else if (preset === '30d') {
      const start = new Date(now);
      start.setDate(now.getDate() - 29);
      setDateFrom(getTxDateKey(start));
      setDateTo(todayKey);
    } else if (preset === 'year') {
      setDateFrom(`${now.getFullYear()}-01-01`);
      setDateTo(todayKey);
    }
    setTimeScope('all');
  };

  const applyAmountPreset = (minVal, maxVal) => {
    const isSame = String(minAmount) === String(minVal) && String(maxAmount) === String(maxVal);
    if (isSame) {
      setMinAmount('');
      setMaxAmount('');
    } else {
      setMinAmount(minVal);
      setMaxAmount(maxVal);
    }
  };

  const handleExportFiltered = () => {
    if (filteredData.length === 0) return;
    const csvData = filteredData.map((t) => {
      const source = t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank');
      const destination = t.type === 'transfer'
        ? (t.transferTo === 'Bank' ? (t.transferToAccountName || 'Bank') : (t.transferTo || ''))
        : '';
      return {
        Date: formatDate(t.date),
        Title: t.title,
        Category: t.category,
        Type: t.type.toUpperCase(),
        Scope: getTransactionScope(t).toUpperCase(),
        Source: source,
        TransferTo: destination,
        InvestmentType: t.investmentType || '',
        Amount: t.amount,
      };
    });

    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const sourceTag = selectedSource !== 'all'
      ? `_${getSourceDisplayLabel(selectedSource).replace(/[^a-zA-Z0-9]+/g, '_')}`
      : '';
    const scopeTag = timeScope === 'all' || hasCustomDateRange
      ? 'All_Time'
      : monthLabel.replace(/\s+/g, '_');
    link.setAttribute('download', `LifeOS${sourceTag}_${scopeTag}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  const getSourceIcon = (kind) => {
    if (kind === 'cash') return <Banknote className="w-3.5 h-3.5" />;
    if (kind === 'investment') return <TrendingUp className="w-3.5 h-3.5" />;
    if (kind === 'all') return <Layers className="w-3.5 h-3.5" />;
    return <Landmark className="w-3.5 h-3.5" />;
  };

  // --- UI HELPERS ---
  const renderDetails = (t) => {
    const source = t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank');
    const destination = t.transferTo === 'Bank'
      ? (t.transferToAccountName || 'Bank')
      : (t.transferTo || (t.category === 'Investment' ? 'Investment' : t.category));

    const scopeTag = getTransactionScope(t) === 'business' ? (
      <span className="text-[10px] uppercase font-black px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
        Business
      </span>
    ) : null;

    if (t.type === 'transfer') {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] uppercase text-indigo-600 bg-indigo-50/80 dark:bg-indigo-900/30 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 w-fit">
            <span className="font-bold">{source}</span>
            <ArrowRight className="w-2.5 h-2.5 text-indigo-400" />
            <span className="font-bold">{destination}</span>
            {destination === 'Investment' && t.investmentType && (
              <span className="ml-1 text-indigo-700 dark:text-indigo-200 font-bold">[{t.investmentType}]</span>
            )}
          </div>
          {scopeTag}
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] uppercase tracking-widest bg-slate-200 dark:bg-gray-700 text-slate-800 dark:text-gray-200 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-gray-600 font-semibold">
          {t.category}
        </span>
        <span className="text-[10px] text-slate-600 dark:text-slate-300 uppercase font-semibold flex items-center gap-1 bg-slate-100 dark:bg-gray-800 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-gray-700">
          {source === 'Cash' ? <Banknote className="w-3 h-3 text-emerald-500" /> : <Landmark className="w-3 h-3 text-indigo-500" />}
          {source}
        </span>
        {scopeTag}
        {t.investmentType && (
          <span className="text-[10px] text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/30 px-2 py-1 rounded-lg border border-purple-200 dark:border-purple-800 font-bold">
            {t.investmentType}
          </span>
        )}
      </div>
    );
  };

  // Source-aware amount styling (highlights transfers into/out of a selected bank like Kotak)
  const getAmountBadgeProps = (t) => {
    const flow = selectedSource !== 'all'
      ? getTransactionFlowForSource(t, selectedSource)
      : (t.type === 'income' ? 'inflow' : t.type === 'expense' ? 'outflow' : 'transfer');

    if (flow === 'inflow') {
      return {
        sign: '+',
        desktopClass: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
        mobileClass: 'text-emerald-700 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300',
        rowHover: 'hover:bg-emerald-50/70 dark:hover:bg-emerald-900/10',
      };
    }
    if (flow === 'outflow') {
      return {
        sign: '-',
        desktopClass: 'bg-rose-100 dark:bg-rose-900/30 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
        mobileClass: 'text-rose-700 bg-rose-100 dark:bg-rose-900/30 dark:text-rose-300',
        rowHover: 'hover:bg-rose-50/70 dark:hover:bg-rose-900/10',
      };
    }
    return {
      sign: '',
      desktopClass: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60',
      mobileClass: 'text-blue-700 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300',
      rowHover: 'hover:bg-indigo-50/70 dark:hover:bg-indigo-900/10',
    };
  };

  if (!fullDataset || fullDataset.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900/60 rounded-[2.5rem] py-20 text-center border dark:border-gray-800 shadow-sm">
        <p className="text-slate-600 dark:text-slate-300 tracking-widest uppercase text-xs font-medium">
          No records yet
        </p>
      </div>
    );
  }

  const activeSourceLabel = getSourceDisplayLabel(selectedSource);

  return (
    <div className="bg-white dark:bg-gray-900/60 rounded-[2.5rem] shadow-2xl border border-gray-100 dark:border-gray-800 overflow-hidden flex flex-col transition-all">

      {/* 1. HEADER & CONTROLS */}
      <div className="p-4 md:p-8 border-b border-gray-100 dark:border-gray-800 flex flex-col gap-5 bg-white/60 dark:bg-gray-900/60 backdrop-blur-md">

        {/* Top Row: Title + Time Scope Toggle + Export */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg md:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              Transactions Ledger
            </h3>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {hasCustomDateRange
                ? `Custom Range (${dateFrom || 'Start'} → ${dateTo || 'Today'})`
                : timeScope === 'all'
                  ? 'Viewing all-time transactions across every month'
                  : `Viewing ${monthLabel}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Toggle: All / Personal / Business */}
            <div className="flex items-center bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700">
              {[
                { id: 'all', label: 'All' },
                { id: 'personal', label: 'Personal' },
                { id: 'business', label: 'Business' },
              ].map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setFilterScope(sc.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    filterScope === sc.id
                      ? sc.id === 'business'
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'bg-white dark:bg-gray-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>

            {/* Scope Toggle: Current Month vs All Time */}
            <div className="flex items-center bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700">
              <button
                type="button"
                onClick={() => {
                  setTimeScope('month');
                  setDateFrom('');
                  setDateTo('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  timeScope === 'month' && !hasCustomDateRange
                    ? 'bg-white dark:bg-gray-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                }`}
              >
                {monthLabel}
              </button>
              <button
                type="button"
                onClick={() => setTimeScope('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  timeScope === 'all' || hasCustomDateRange
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                }`}
              >
                All Time
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportFiltered}
              disabled={filteredData.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold border border-gray-200 dark:border-gray-700 transition"
              title="Export currently filtered transactions to CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Filtered</span>
            </button>
          </div>
        </div>

        {/* Payment Source Quick-Filter Pills (Bank-wise e.g. Kotak, Cash, Investment) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Payment Source
            </span>
            {selectedSource !== 'all' && (
              <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 p-0.5 rounded-xl border border-gray-200 dark:border-gray-700">
                {[
                  { id: 'all', label: 'All Flow' },
                  { id: 'inflow', label: 'Money In (+)' },
                  { id: 'outflow', label: 'Money Out (-)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFlowDirection(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                      effectiveFlowDirection === opt.id
                        ? opt.id === 'inflow'
                          ? 'bg-emerald-500 text-white shadow-sm'
                          : opt.id === 'outflow'
                            ? 'bg-rose-500 text-white shadow-sm'
                            : 'bg-white dark:bg-gray-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {paymentSourceOptions.map((src) => {
              const isActive = selectedSource.toLowerCase() === src.key.toLowerCase();
              return (
                <button
                  key={src.key}
                  type="button"
                  onClick={() => setSelectedSource(isActive && src.key !== 'all' ? 'all' : src.key)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all active:scale-95 ${
                    isActive
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-md'
                      : 'bg-gray-50 dark:bg-gray-800/70 text-slate-600 dark:text-slate-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  {getSourceIcon(src.kind)}
                  <span>{src.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    isActive
                      ? 'bg-white/20 dark:bg-slate-900/15 text-white dark:text-slate-900'
                      : 'bg-gray-200/70 dark:bg-gray-700 text-slate-500 dark:text-slate-400'
                  }`}>
                    {src.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search + Type + Sort + Advanced Filters Toggle */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-3.5 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search title, category, bank (e.g. Kotak), or amount..."
              className="w-full pl-11 pr-10 py-3 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-gray-100 transition-all placeholder-slate-500 text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-3 p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            {/* Transaction Type */}
            <select
              className="flex-1 sm:flex-none px-4 py-3 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl outline-none text-xs uppercase text-slate-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer font-bold"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              aria-label="Filter by transaction type"
            >
              <option value="all">All Types</option>
              <option value="income">Incomes</option>
              <option value="expense">Expenses</option>
              <option value="transfer">Transfers</option>
            </select>

            {/* Sort Order */}
            <select
              className="flex-1 sm:flex-none px-4 py-3 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl outline-none text-xs uppercase text-slate-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer font-bold"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              aria-label="Sort transactions"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest Amount</option>
              <option value="lowest">Lowest Amount</option>
              <option value="title_asc">Title (A–Z)</option>
            </select>

            {/* Advanced Filter Drawer Toggle */}
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border text-xs font-bold uppercase transition-all ${
                showAdvanced || activeAdvancedCount > 0
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/20'
                  : 'bg-gray-100 dark:bg-gray-800 text-slate-800 dark:text-gray-100 border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeAdvancedCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white text-indigo-700 text-[10px] font-black leading-none">
                  {activeAdvancedCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Filters Drawer */}
        {showAdvanced && (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-gray-800/60 border border-slate-200 dark:border-gray-700/80 space-y-5 animate-fade-in">

            {/* Categories Multi-Select */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Categories {selectedCategories.length > 0 && `(${selectedCategories.length} selected)`}
                </span>
                {selectedCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategories([])}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Clear Categories
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableCategories.map((cat) => {
                  const isSelected = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white dark:bg-gray-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-gray-700 hover:border-indigo-300'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date Range + Amount Range Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

              {/* Date Range */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Date Range
                  </span>
                  {(dateFrom || dateTo) && (
                    <button
                      type="button"
                      onClick={() => { setDateFrom(''); setDateTo(''); }}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Clear Dates
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      if (e.target.value) setTimeScope('all');
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-gray-900/70 border border-slate-200 dark:border-gray-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/30"
                    aria-label="From date"
                  />
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      if (e.target.value) setTimeScope('all');
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-gray-900/70 border border-slate-200 dark:border-gray-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/30"
                    aria-label="To date"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    { id: 'today', label: 'Today' },
                    { id: '7d', label: 'Last 7 Days' },
                    { id: '30d', label: 'Last 30 Days' },
                    { id: 'year', label: 'This Year' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyDatePreset(p.id)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-gray-900/60 border border-slate-200 dark:border-gray-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-indigo-400 transition"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount Range */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <IndianRupee className="w-3.5 h-3.5" /> Amount Range
                  </span>
                  {(minAmount !== '' || maxAmount !== '') && (
                    <button
                      type="button"
                      onClick={() => { setMinAmount(''); setMaxAmount(''); }}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Clear Amount
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    placeholder="Min ₹"
                    value={minAmount}
                    onChange={(e) => setMinAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-gray-900/70 border border-slate-200 dark:border-gray-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max ₹"
                    value={maxAmount}
                    onChange={(e) => setMaxAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-gray-900/70 border border-slate-200 dark:border-gray-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    { label: 'Under ₹500', min: '', max: '500' },
                    { label: '₹500 – ₹5,000', min: '500', max: '5000' },
                    { label: '₹5,000+', min: '5000', max: '' },
                  ].map((preset) => {
                    const isActive =
                      String(minAmount) === preset.min && String(maxAmount) === preset.max;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applyAmountPreset(preset.min, preset.max)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                          isActive
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white dark:bg-gray-900/60 border-slate-200 dark:border-gray-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Investment Type Filter (shown when investment types exist) */}
            {availableInvestmentTypes.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Investment Instrument
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedInvestmentType('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      selectedInvestmentType === 'all'
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-white dark:bg-gray-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-gray-700'
                    }`}
                  >
                    All Instruments
                  </button>
                  {availableInvestmentTypes.map((inv) => (
                    <button
                      key={inv}
                      type="button"
                      onClick={() => setSelectedInvestmentType(selectedInvestmentType === inv ? 'all' : inv)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        selectedInvestmentType === inv
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'bg-white dark:bg-gray-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-gray-700'
                      }`}
                    >
                      {inv}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Live Filtered Statement Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-gray-800/40 border border-slate-200/80 dark:border-gray-800">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <span className="font-bold text-slate-600 dark:text-slate-300">
              {selectedSource !== 'all' ? `${activeSourceLabel}: ` : ''}
              <span className="text-slate-900 dark:text-white font-black">{summary.count}</span>{' '}
              {summary.count === 1 ? 'transaction' : 'transactions'}
            </span>

            <span className="flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
              <ArrowDownLeft className="w-3.5 h-3.5" />
              In: +{formatCurrency(summary.inflow)}
            </span>

            <span className="flex items-center gap-1 font-bold text-rose-600 dark:text-rose-400">
              <ArrowUpRight className="w-3.5 h-3.5" />
              Out: -{formatCurrency(summary.outflow)}
            </span>

            <span className={`font-black ${
              summary.net >= 0
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}>
              Net: {summary.net >= 0 ? '+' : '-'}{formatCurrency(Math.abs(summary.net))}
            </span>

            {summary.transferVolume > 0 && (
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                Transfers: {formatCurrency(summary.transferVolume)}
              </span>
            )}
          </div>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 px-3 py-1.5 rounded-xl transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. MOBILE CARD LIST (Hidden on Desktop) */}
      <div className="block md:hidden divide-y divide-gray-100 dark:divide-gray-800">
        {currentItems.length > 0 ? currentItems.map((t) => {
          const badge = getAmountBadgeProps(t);
          return (
            <div key={t._id} className="p-5 flex flex-col gap-4 active:bg-gray-100 dark:active:bg-gray-800/50 transition-colors">
              <div className="flex justify-between items-start gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest font-medium">{formatDate(t.date)}</span>
                  <h4 className="text-slate-900 dark:text-white text-sm line-clamp-1 tracking-tight font-bold">{t.title}</h4>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className={`text-sm px-2.5 py-1 rounded-lg font-bold ${badge.mobileClass}`}>
                    {badge.sign}{formatCurrency(t.amount)}
                  </span>
                  <div className="flex gap-2">
                    <button onClick={() => onEdit(t)} className="p-2 bg-slate-100 dark:bg-gray-800 rounded-xl text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-gray-700"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => onDelete(t._id)} className="p-2 bg-slate-100 dark:bg-gray-800 rounded-xl text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-gray-700"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between">{renderDetails(t)}</div>
            </div>
          );
        }) : (
          <div className="p-10 text-center space-y-3">
            <p className="text-slate-500 italic text-sm">
              No matching transactions{timeScope === 'month' && !hasCustomDateRange ? ` in ${monthLabel}` : ''}.
            </p>
            {timeScope === 'month' && !hasCustomDateRange && allTimeMatchCount > 0 && (
              <button
                type="button"
                onClick={() => setTimeScope('all')}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow-md hover:bg-indigo-700 transition"
              >
                View {allTimeMatchCount} matching across All Time
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3. DESKTOP TABLE (Hidden on Mobile) */}
      <div className="hidden md:block overflow-x-auto custom-scrollbar">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead>
            <tr className="bg-slate-100/50 dark:bg-slate-800/50 text-[10px] text-slate-700 dark:text-slate-300 uppercase tracking-[0.2em] font-medium">
              <th className="p-6 pl-10">Date</th>
              <th className="p-6">Description</th>
              <th className="p-6">Context</th>
              <th className="p-6 text-right">Amount</th>
              <th className="p-6 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {currentItems.length > 0 ? currentItems.map((t) => {
              const badge = getAmountBadgeProps(t);
              const d = new Date(t.date);

              return (
                <tr key={t._id} className={`group transition-all duration-300 ${badge.rowHover}`}>
                  <td className="p-6 pl-10 whitespace-nowrap border-r border-gray-50 dark:border-gray-800/50">
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-tighter font-medium">
                        {d.toLocaleString('default', { month: 'short' })} {timeScope === 'all' || hasCustomDateRange ? d.getFullYear() : ''}
                      </span>
                      <span className="text-sm text-slate-900 dark:text-slate-200 font-bold">{d.getDate()}</span>
                    </div>
                  </td>
                  <td className="p-6 text-sm text-slate-900 dark:text-white max-w-[240px] truncate tracking-tight font-semibold">
                    {t.title}
                  </td>
                  <td className="p-6 whitespace-nowrap">{renderDetails(t)}</td>
                  <td className="p-6 text-right">
                    <span className={`inline-flex items-center px-3 py-1.5 rounded-xl text-sm font-bold border ${badge.desktopClass}`}>
                      {badge.sign} {formatCurrency(t.amount)}
                    </span>
                  </td>
                  <td className="p-6">
                    <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-2 group-hover:translate-x-0">
                      <button onClick={() => onEdit(t)} className="p-2.5 bg-white dark:bg-gray-800 shadow-md border border-gray-200 dark:border-gray-700 text-slate-700 dark:text-slate-200 hover:text-indigo-600 rounded-xl transition-all"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() => onDelete(t._id)} className="p-2.5 bg-white dark:bg-gray-800 shadow-md border border-gray-200 dark:border-gray-700 text-slate-700 dark:text-slate-200 hover:text-rose-600 rounded-xl transition-all"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              );
            }) : (
              <tr>
                <td colSpan={5} className="p-14 text-center space-y-3">
                  <p className="text-slate-500 italic text-sm">
                    No matching transactions{timeScope === 'month' && !hasCustomDateRange ? ` in ${monthLabel}` : ''}.
                  </p>
                  {timeScope === 'month' && !hasCustomDateRange && allTimeMatchCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setTimeScope('all')}
                      className="mt-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow-md hover:bg-indigo-700 transition"
                    >
                      Show {allTimeMatchCount} matching transactions across All Time
                    </button>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* 4. PAGINATION FOOTER */}
      {totalPages > 1 && (
        <div className="px-8 py-5 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between bg-gray-100 dark:bg-gray-800/40 backdrop-blur-sm">
          <button
            disabled={currentPage === 1}
            onClick={() => handlePageChange(currentPage - 1)}
            className="flex items-center gap-2 text-[10px] text-slate-800 dark:text-gray-200 disabled:opacity-40 hover:text-blue-600 transition-all uppercase tracking-[0.2em] font-medium"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>

          <span className="text-[10px] text-slate-800 dark:text-gray-200 uppercase tracking-[0.3em] font-medium">
            Page <span className="text-blue-600 font-bold">{currentPage}</span> / {totalPages}
          </span>

          <button
            disabled={currentPage === totalPages}
            onClick={() => handlePageChange(currentPage + 1)}
            className="flex items-center gap-2 text-[10px] text-slate-800 dark:text-gray-200 disabled:opacity-40 hover:text-blue-600 transition-all uppercase tracking-[0.2em] font-medium"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

export default TransactionTable;
