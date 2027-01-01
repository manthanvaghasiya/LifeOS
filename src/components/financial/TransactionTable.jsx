import React, { useState, useMemo } from 'react';
import Papa from 'papaparse';
import {
  SlidersHorizontal, Download, ChevronLeft, ChevronRight, Receipt, X, ArrowUpDown, Search,
} from 'lucide-react';
import { Card, SearchInput, Button, Badge, EmptyState } from '../ui/ds';
import { Haptics } from '../../utils/haptics';
import { formatCurrency, formatDate } from '../../utils/helpers';
import {
  extractPaymentSourceOptions,
  filterAndSortTransactions,
  computeFilteredSummary,
  getTransactionScope,
  getSourceDisplayLabel,
  INVESTMENT_TYPES,
} from '../../utils/transactionFilters';
import FilterPopover from './transactions/FilterPopover';
import DesktopLedgerTable from './transactions/DesktopLedgerTable';
import MobileWalletList from './transactions/MobileWalletList';

const TransactionTable = ({
  transactions = [],
  allTransactions,
  bankAccounts = [],
  onEdit,
  onDuplicate,
  onDelete,
  monthLabel = '',
  selectedSource: controlledSource,
  onSourceChange,
  timeScope: controlledScope,
  onTimeScopeChange,
}) => {
  const [internalScope, setInternalScope] = useState('month');
  const timeScope = controlledScope !== undefined ? controlledScope : internalScope;
  const setTimeScope = (s) => (onTimeScopeChange ? onTimeScopeChange(s) : setInternalScope(s));

  const [internalSource, setInternalSource] = useState('all');
  const selectedSource = controlledSource !== undefined ? controlledSource : internalSource;
  const setSelectedSource = (s) => (onSourceChange ? onSourceChange(s) : setInternalSource(s));

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterScope, setFilterScope] = useState('all');
  const [flowDirection, setFlowDirection] = useState('all');
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedInvestmentType, setSelectedInvestmentType] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, key: '' });
  const itemsPerPage = 15;

  const fullDataset =
    allTransactions && allTransactions.length >= transactions.length
      ? allTransactions
      : transactions;

  const hasCustomDateRange = Boolean(dateFrom || dateTo);
  const scopedTransactions = useMemo(
    () => (timeScope === 'all' || hasCustomDateRange ? fullDataset : transactions),
    [timeScope, hasCustomDateRange, fullDataset, transactions]
  );

  const paymentSourceOptions = useMemo(
    () => extractPaymentSourceOptions(scopedTransactions, bankAccounts),
    [scopedTransactions, bankAccounts]
  );

  const availableCategories = useMemo(
    () => Array.from(new Set(fullDataset.map((t) => t.category).filter(Boolean))).sort(),
    [fullDataset]
  );

  const availableInvestmentTypes = useMemo(() => {
    const s = new Set();
    fullDataset.forEach((t) => {
      if (t.investmentType) s.add(t.investmentType);
      else if (INVESTMENT_TYPES.includes(t.category)) s.add(t.category);
    });
    return Array.from(s).sort();
  }, [fullDataset]);

  const effectiveFlow = selectedSource === 'all' ? 'all' : flowDirection;

  const filteredData = useMemo(
    () =>
      filterAndSortTransactions(scopedTransactions, {
        searchTerm,
        filterType,
        filterScope,
        selectedSource,
        flowDirection: effectiveFlow,
        selectedCategories,
        selectedInvestmentType,
        dateFrom,
        dateTo,
        minAmount,
        maxAmount,
        sortOrder,
      }),
    [
      scopedTransactions, searchTerm, filterType, filterScope, selectedSource,
      effectiveFlow, selectedCategories, selectedInvestmentType, dateFrom, dateTo,
      minAmount, maxAmount, sortOrder,
    ]
  );

  const summary = useMemo(
    () => computeFilteredSummary(filteredData, selectedSource),
    [filteredData, selectedSource]
  );

  const filterKey = JSON.stringify([
    timeScope, selectedSource, searchTerm, filterType, filterScope,
    effectiveFlow, selectedCategories, selectedInvestmentType,
    dateFrom, dateTo, minAmount, maxAmount, sortOrder,
  ]);
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const currentPage = totalPages > 0 ? Math.min(pagination.key === filterKey ? pagination.page : 1, totalPages) : 1;
  const setPage = (page) => setPagination({ page, key: filterKey });
  const currentItems = filteredData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const activeChips = useMemo(() => {
    const chips = [];
    if (selectedSource !== 'all') {
      chips.push({ id: 'source', label: getSourceDisplayLabel(selectedSource), clear: () => setSelectedSource('all') });
    }
    if (filterType !== 'all') {
      chips.push({ id: 'type', label: filterType.charAt(0).toUpperCase() + filterType.slice(1), clear: () => setFilterType('all') });
    }
    if (filterScope !== 'all') {
      chips.push({ id: 'scope', label: filterScope === 'business' ? 'Business' : 'Personal', clear: () => setFilterScope('all') });
    }
    if (effectiveFlow !== 'all') {
      chips.push({ id: 'flow', label: effectiveFlow === 'inflow' ? 'Money In' : 'Money Out', clear: () => setFlowDirection('all') });
    }
    selectedCategories.forEach((cat) => {
      chips.push({
        id: `cat-${cat}`,
        label: cat,
        clear: () => setSelectedCategories((prev) => prev.filter((x) => x !== cat)),
      });
    });
    if (selectedInvestmentType !== 'all') {
      chips.push({ id: 'inv', label: selectedInvestmentType, clear: () => setSelectedInvestmentType('all') });
    }
    if (dateFrom || dateTo) {
      chips.push({
        id: 'date',
        label: `${dateFrom || '…'} → ${dateTo || '…'}`,
        clear: () => { setDateFrom(''); setDateTo(''); },
      });
    }
    if (minAmount !== '' || maxAmount !== '') {
      chips.push({
        id: 'amt',
        label: `₹${minAmount || '0'}–${maxAmount || '∞'}`,
        clear: () => { setMinAmount(''); setMaxAmount(''); },
      });
    }
    return chips;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSource, filterType, filterScope, effectiveFlow, selectedCategories, selectedInvestmentType, dateFrom, dateTo, minAmount, maxAmount]);

  const activeFilterCount = activeChips.length;

  const resetAll = () => {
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
    setPage(1);
  };

  const handleExport = () => {
    if (filteredData.length === 0) return;
    const rows = filteredData.map((t) => ({
      Date: formatDate(t.date),
      Title: t.title,
      Category: t.category,
      Type: t.type.toUpperCase(),
      Scope: getTransactionScope(t).toUpperCase(),
      Source: t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank'),
      Amount: t.amount,
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `LifeOS_Ledger_${monthLabel.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Card className="overflow-hidden">
      {/* Mobile Single-Row Pill Search + Compact Filter Trigger (< lg) */}
      <div className="lg:hidden p-3.5 border-b border-line space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="flex-1 h-11 px-3.5 rounded-full bg-subtle border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 flex items-center gap-2 min-w-0 transition-all">
            <Search className="w-4 h-4 text-ink-muted shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search title, category, bank..."
              className="flex-1 min-w-0 bg-transparent text-[14px] text-ink placeholder:text-ink-muted outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => { Haptics.light(); setSearchTerm(''); }}
                aria-label="Clear search"
                className="w-6 h-6 rounded-full bg-surface border border-line inline-flex items-center justify-center text-ink-muted shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => { Haptics.light(); setFiltersOpen(true); }}
            aria-label="Open filters"
            className={`relative h-11 px-3 min-[380px]:px-3.5 rounded-full border text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-all ${
              activeFilterCount > 0
                ? 'bg-accent-soft border-accent/35 text-accent'
                : 'bg-surface border-line text-ink'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden min-[360px]:inline">Filter</span>
            {activeFilterCount > 0 && (
              <span className="num min-w-[20px] h-5 px-1.5 rounded-full bg-accent text-white text-[10.5px] font-bold inline-flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => { Haptics.light(); handleExport(); }}
            disabled={filteredData.length === 0}
            aria-label="Export CSV"
            className="w-11 h-11 rounded-full bg-surface border border-line text-ink-secondary inline-flex items-center justify-center shrink-0 disabled:opacity-40 active:scale-95 transition-transform"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>

        {/* Scope Toggle + Removable Active Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-0.5 px-0.5">
          <div className="inline-flex p-0.5 rounded-full bg-subtle border border-line shrink-0">
            {[
              { id: 'month', label: 'Month' },
              { id: 'all', label: 'All' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => { Haptics.selection(); setTimeScope(s.id); }}
                className={`min-h-[32px] px-3 rounded-full text-[11.5px] font-semibold transition-all ${
                  timeScope === s.id
                    ? 'bg-surface text-ink shadow-xs border border-line/70'
                    : 'text-ink-muted'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {activeChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => { Haptics.light(); chip.clear(); }}
              className="shrink-0 min-h-[34px] pl-3 pr-2 rounded-full bg-accent-soft border border-accent/25 text-accent text-[11.5px] font-semibold inline-flex items-center gap-1 active:scale-95 transition-transform"
            >
              <span>{chip.label}</span>
              <X className="w-3 h-3" />
            </button>
          ))}

          {activeChips.length > 1 && (
            <button
              type="button"
              onClick={() => { Haptics.light(); resetAll(); }}
              className="shrink-0 min-h-[34px] px-2.5 text-[11.5px] font-semibold text-ink-muted active:text-ink"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Sleek Single-Row Desktop Glass Filter Toolbar (lg+) */}
      <div className="hidden lg:flex p-4 border-b border-line/70 bg-white/30 dark:bg-white/[0.02] flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-0 flex-wrap lg:flex-nowrap">
          <SearchInput
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search title, category, or bank..."
            className="w-full sm:max-w-[260px] shrink-0"
          />

          {/* Compact Active Filter Chips inline on desktop */}
          {activeChips.length > 0 && (
            <div className="hidden lg:flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
              {activeChips.slice(0, 4).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-accent-soft text-accent text-[11px] font-semibold whitespace-nowrap hover:bg-accent hover:text-white transition-colors shrink-0"
                  title="Remove filter"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
              {activeChips.length > 4 && (
                <Badge tone="neutral" className="num">+{activeChips.length - 4}</Badge>
              )}
              <button
                type="button"
                onClick={resetAll}
                className="text-[11px] font-semibold text-ink-muted hover:text-ink whitespace-nowrap px-1.5"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          <div className="inline-flex p-0.5 rounded-[9px] bg-subtle border border-line">
            {[
              { id: 'month', label: 'Month' },
              { id: 'all', label: 'All Time' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setTimeScope(s.id)}
                className={`h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium transition-colors ${
                  timeScope === s.id
                    ? 'bg-surface text-ink shadow-xs border border-line'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="hidden lg:inline-flex items-center relative h-8 rounded-[9px] bg-surface border border-line hover:border-accent/40 transition-colors">
            <ArrowUpDown className="w-3.5 h-3.5 text-ink-muted ml-2.5 shrink-0 pointer-events-none" />
            <select
              aria-label="Sort transactions"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="appearance-none bg-transparent text-[12px] font-medium text-ink pl-1.5 pr-3 h-full outline-none cursor-pointer"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="highest">Highest ₹</option>
              <option value="lowest">Lowest ₹</option>
            </select>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={SlidersHorizontal}
            onClick={() => setFiltersOpen(true)}
          >
            Filters
            {activeFilterCount > 0 && (
              <Badge tone="accent" className="num ml-0.5">{activeFilterCount}</Badge>
            )}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={Download}
            onClick={handleExport}
            disabled={filteredData.length === 0}
          >
            <span className="hidden sm:inline">CSV</span>
          </Button>
        </div>
      </div>

      {/* Data View */}
      {currentItems.length > 0 ? (
        <>
          <DesktopLedgerTable
            items={currentItems}
            selectedSource={selectedSource}
            onEdit={onEdit}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
          <MobileWalletList
            items={currentItems}
            selectedSource={selectedSource}
            onEdit={onEdit}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
        </>
      ) : (
        <EmptyState
          icon={Receipt}
          title="No transactions found"
          description={
            activeFilterCount > 0 || searchTerm
              ? 'Try adjusting or clearing your filters.'
              : 'Record your first transaction to populate the ledger.'
          }
          action={
            activeFilterCount > 0 || searchTerm ? (
              <Button variant="secondary" size="sm" onClick={resetAll}>Reset Filters</Button>
            ) : undefined
          }
        />
      )}

      {/* Sticky Bottom Filtered Totals & Pagination Bar */}
      <div className="px-4 sm:px-5 py-3 bg-subtle/50 border-t border-line flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="num text-ink-muted font-medium">
            {filteredData.length} {filteredData.length === 1 ? 'entry' : 'entries'}
          </span>
          <span className="num font-semibold text-positive">
            In {formatCurrency(summary.inflow ?? 0)}
          </span>
          <span className="num font-semibold text-negative">
            Out {formatCurrency(summary.outflow ?? 0)}
          </span>
          <span className="num font-bold text-ink">
            Net {(summary.net ?? 0) >= 0 ? '+' : '−'}
            {formatCurrency(Math.abs(summary.net ?? 0))}
          </span>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAll}
              className="lg:hidden inline-flex items-center gap-1 text-[11.5px] font-medium text-accent hover:underline"
            >
              <X className="w-3 h-3" /> Clear
            </button>
          )}
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <span className="num text-ink-muted mr-1">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(currentPage + 1)}
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      </div>

      <FilterPopover
        isOpen={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        paymentSourceOptions={paymentSourceOptions}
        availableCategories={availableCategories}
        availableInvestmentTypes={availableInvestmentTypes}
        selectedSource={selectedSource}
        setSelectedSource={setSelectedSource}
        filterType={filterType}
        setFilterType={setFilterType}
        filterScope={filterScope}
        setFilterScope={setFilterScope}
        flowDirection={flowDirection}
        setFlowDirection={setFlowDirection}
        selectedCategories={selectedCategories}
        toggleCategory={(c) =>
          setSelectedCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))
        }
        selectedInvestmentType={selectedInvestmentType}
        setSelectedInvestmentType={setSelectedInvestmentType}
        dateFrom={dateFrom}
        setDateFrom={setDateFrom}
        dateTo={dateTo}
        setDateTo={setDateTo}
        minAmount={minAmount}
        setMinAmount={setMinAmount}
        maxAmount={maxAmount}
        setMaxAmount={setMaxAmount}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
        onReset={resetAll}
      />
    </Card>
  );
};

export default TransactionTable;
