import React, { useState, useMemo } from 'react';
import Papa from 'papaparse';
import {
  SlidersHorizontal, Download, ChevronLeft, ChevronRight, Receipt, X,
} from 'lucide-react';
import { Card, SearchInput, Button, Badge, EmptyState } from '../ui/ds';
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

  const activeFilterCount =
    (selectedSource !== 'all' ? 1 : 0) +
    (filterType !== 'all' ? 1 : 0) +
    (filterScope !== 'all' ? 1 : 0) +
    (effectiveFlow !== 'all' ? 1 : 0) +
    selectedCategories.length +
    (selectedInvestmentType !== 'all' ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0) +
    (minAmount !== '' || maxAmount !== '' ? 1 : 0);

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
      {/* Compact Single-Row Toolbar */}
      <div className="p-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SearchInput
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search title, category, or bank..."
          className="sm:max-w-xs"
        />

        <div className="flex items-center gap-2 flex-wrap">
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

      {/* Subtle Active Summary + Filter Clear Bar */}
      <div className="px-4 py-2.5 bg-subtle/40 border-b border-line flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="num text-ink-muted">{filteredData.length} rows</span>
          <span className="num font-medium text-positive">In {formatCurrency(summary.inflow ?? 0)}</span>
          <span className="num font-medium text-negative">Out {formatCurrency(summary.outflow ?? 0)}</span>
          <span className="num font-semibold text-ink">
            Net {(summary.net ?? 0) >= 0 ? '+' : '−'}{formatCurrency(Math.abs(summary.net ?? 0))}
          </span>
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-accent hover:underline"
          >
            <X className="w-3 h-3" />
            Clear {selectedSource !== 'all' ? `(${getSourceDisplayLabel(selectedSource)})` : 'filters'}
          </button>
        )}
      </div>

      {/* Data View */}
      {currentItems.length > 0 ? (
        <>
          <DesktopLedgerTable
            items={currentItems}
            selectedSource={selectedSource}
            onEdit={onEdit}
            onDelete={onDelete}
          />
          <MobileWalletList
            items={currentItems}
            selectedSource={selectedSource}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </>
      ) : (
        <EmptyState
          icon={Receipt}
          title="No transactions found"
          description={activeFilterCount > 0 || searchTerm ? 'Try adjusting or clearing your filters.' : 'Record your first transaction to populate the ledger.'}
          action={
            activeFilterCount > 0 || searchTerm ? (
              <Button variant="secondary" size="sm" onClick={resetAll}>Reset Filters</Button>
            ) : undefined
          }
        />
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-4 py-3 border-t border-line flex items-center justify-between text-[12px]">
          <span className="num text-ink-muted">
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-1">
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
        </div>
      )}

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
