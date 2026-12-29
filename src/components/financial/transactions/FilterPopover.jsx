import React from 'react';
import { RotateCcw } from 'lucide-react';
import { ResponsiveModal, Button, Select, Input } from '../../ui/ds';
import { Haptics } from '../../../utils/haptics';

const FilterPopover = ({
  isOpen,
  onClose,
  paymentSourceOptions = [],
  availableCategories = [],
  availableInvestmentTypes = [],
  selectedSource,
  setSelectedSource,
  filterType,
  setFilterType,
  filterScope,
  setFilterScope,
  flowDirection,
  setFlowDirection,
  selectedCategories,
  toggleCategory,
  selectedInvestmentType,
  setSelectedInvestmentType,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
  minAmount,
  setMinAmount,
  maxAmount,
  setMaxAmount,
  sortOrder,
  setSortOrder,
  onReset,
}) => (
  <ResponsiveModal
    isOpen={isOpen}
    onClose={onClose}
    title="Filter Transactions"
    subtitle="Narrow ledger by bank account, type, category, date, or amount."
    size="md"
    footer={
      <div className="w-full flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => { Haptics.light(); onReset?.(); }}
          className="min-h-[40px] lg:min-h-0 inline-flex items-center gap-1.5 text-[12.5px] lg:text-[12px] font-semibold lg:font-medium text-ink-secondary hover:text-ink"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset all
        </button>
        <Button size="sm" onClick={() => { Haptics.light(); onClose?.(); }} className="min-h-[44px] lg:min-h-0 px-5 lg:px-3">
          Apply Filters
        </Button>
      </div>
    }
  >
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Select
          label="Payment Source / Bank"
          value={selectedSource}
          onChange={(e) => setSelectedSource(e.target.value)}
          options={paymentSourceOptions.map((o) => ({
            value: o.key,
            label: `${o.label} (${o.count})`,
          }))}
        />
        <Select
          label="Transaction Type"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          options={[
            { value: 'all', label: 'All Types' },
            { value: 'income', label: 'Income' },
            { value: 'expense', label: 'Expense' },
            { value: 'transfer', label: 'Transfer' },
          ]}
        />
        <Select
          label="Scope"
          value={filterScope}
          onChange={(e) => setFilterScope(e.target.value)}
          options={[
            { value: 'all', label: 'Personal & Business' },
            { value: 'personal', label: 'Personal Only' },
            { value: 'business', label: 'Business Only' },
          ]}
        />
        <Select
          label="Sort By"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          options={[
            { value: 'newest', label: 'Newest First' },
            { value: 'oldest', label: 'Oldest First' },
            { value: 'highest', label: 'Highest Amount' },
            { value: 'lowest', label: 'Lowest Amount' },
          ]}
        />
      </div>

      {selectedSource !== 'all' && (
        <Select
          label="Flow Direction (for selected source)"
          value={flowDirection}
          onChange={(e) => setFlowDirection(e.target.value)}
          options={[
            { value: 'all', label: 'Inflow & Outflow' },
            { value: 'inflow', label: 'Money In Only' },
            { value: 'outflow', label: 'Money Out Only' },
          ]}
        />
      )}

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="From Date"
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
        />
        <Input
          label="To Date"
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Min Amount (₹)"
          type="number"
          placeholder="0"
          value={minAmount}
          onChange={(e) => setMinAmount(e.target.value)}
          inputClassName="num"
        />
        <Input
          label="Max Amount (₹)"
          type="number"
          placeholder="Any"
          value={maxAmount}
          onChange={(e) => setMaxAmount(e.target.value)}
          inputClassName="num"
        />
      </div>

      {availableInvestmentTypes.length > 0 && (
        <Select
          label="Investment Type"
          value={selectedInvestmentType}
          onChange={(e) => setSelectedInvestmentType(e.target.value)}
          options={[
            { value: 'all', label: 'All Investment Types' },
            ...availableInvestmentTypes.map((t) => ({ value: t, label: t })),
          ]}
        />
      )}

      {availableCategories.length > 0 && (
        <div className="space-y-1.5">
          <span className="block text-[12px] font-medium text-ink-secondary">Categories</span>
          <div className="flex flex-wrap gap-1.5">
            {availableCategories.map((cat) => {
              const active = selectedCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => { Haptics.selection(); toggleCategory(cat); }}
                  className={`min-h-[40px] lg:min-h-0 lg:h-7 px-3.5 lg:px-2.5 rounded-full text-[12.5px] lg:text-[11.5px] font-medium border transition-colors active:scale-95 ${
                    active
                      ? 'bg-accent text-white border-accent'
                      : 'bg-surface text-ink-secondary border-line hover:text-ink'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  </ResponsiveModal>
);

export default FilterPopover;
