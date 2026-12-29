import React, { useState, useEffect } from 'react';
import { Save } from 'lucide-react';
import { ResponsiveModal, Input, Select, Button } from '../ui/ds';
import { ASSET_CLASSES, SUB_CATEGORIES, BROKERS, UNIT_TYPES } from './assetConstants';
import { formatCurrency } from '../../utils/helpers';

const INITIAL_FORM = {
  assetName: '',
  tickerOrIsin: '',
  assetClass: 'Equity',
  subCategory: 'Large-Cap',
  broker: 'Groww',
  unitType: 'shares',
  quantity: '1',
  avgBuyPrice: '',
  investedAmount: '',
  unitPrice: '',
  currentValue: '',
  targetPurchasePrice: '',
  notes: '',
  pricingMode: 'unit', // 'unit' | 'direct'
};

const HoldingModal = ({ isOpen, onClose, initialAsset = null, defaultAssetClass = null, onSubmit }) => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialAsset) {
      const hasUnitPrice = Number(initialAsset.unitPrice) > 0;
      setForm({
        assetName: initialAsset.assetName || '',
        tickerOrIsin: initialAsset.tickerOrIsin || '',
        assetClass: initialAsset.assetClass || 'Other',
        subCategory: initialAsset.subCategory || 'Other',
        broker: initialAsset.broker || 'Other',
        unitType: initialAsset.unitType || 'units',
        quantity: initialAsset.quantity !== undefined ? String(initialAsset.quantity) : '1',
        avgBuyPrice: initialAsset.avgBuyPrice !== null && initialAsset.avgBuyPrice !== undefined ? String(initialAsset.avgBuyPrice) : '',
        investedAmount: initialAsset.investedAmount ? String(initialAsset.investedAmount) : '',
        unitPrice: hasUnitPrice ? String(initialAsset.unitPrice) : '',
        currentValue: initialAsset.currentValue !== undefined ? String(initialAsset.currentValue) : '',
        targetPurchasePrice: initialAsset.targetPurchasePrice !== null && initialAsset.targetPurchasePrice !== undefined ? String(initialAsset.targetPurchasePrice) : '',
        notes: initialAsset.notes || '',
        pricingMode: hasUnitPrice ? 'unit' : 'direct',
      });
    } else {
      const presetClass = defaultAssetClass || 'Equity';
      const isMetal = presetClass === 'Gold ETF' || presetClass === 'Silver ETF' || presetClass === 'Physical Gold';
      setForm({
        ...INITIAL_FORM,
        assetClass: presetClass,
        subCategory: presetClass === 'Index Fund' ? 'Index' : presetClass === 'Liquid Fund' ? 'Liquid' : isMetal ? 'Other' : 'Large-Cap',
        broker: presetClass === 'Physical Gold' ? 'Physical / Bank' : 'Groww',
        unitType: presetClass === 'Physical Gold' ? 'grams' : presetClass === 'Equity' ? 'shares' : 'units',
      });
    }
  }, [isOpen, initialAsset, defaultAssetClass]);

  const qty = Number(form.quantity) || 0;
  const computedCurrent = form.pricingMode === 'unit' && Number(form.unitPrice) > 0 && qty > 0
    ? qty * Number(form.unitPrice)
    : Number(form.currentValue) || 0;
  const computedInvested = Number(form.investedAmount) > 0
    ? Number(form.investedAmount)
    : (Number(form.avgBuyPrice) > 0 && qty > 0 ? qty * Number(form.avgBuyPrice) : 0);
  const computedPnl = computedInvested > 0 ? computedCurrent - computedInvested : null;
  const computedPnlPct = computedInvested > 0 ? (computedPnl / computedInvested) * 100 : 0;

  const submitForm = async () => {
    if (!form.assetName.trim() || saving) return;
    setSaving(true);
    try {
      const payload = {
        assetName: form.assetName.trim(),
        category: form.assetClass,
        assetClass: form.assetClass,
        subCategory: form.subCategory,
        broker: form.broker,
        tickerOrIsin: form.tickerOrIsin.trim().toUpperCase(),
        unitType: form.unitType,
        quantity: Number(form.quantity) || 0,
        avgBuyPrice: form.avgBuyPrice !== '' ? Number(form.avgBuyPrice) : null,
        investedAmount: form.investedAmount !== '' ? Number(form.investedAmount) : (computedInvested || 0),
        unitPrice: form.pricingMode === 'unit' && form.unitPrice !== '' ? Number(form.unitPrice) : null,
        currentValue: form.pricingMode === 'unit' && Number(form.unitPrice) > 0 && qty > 0
          ? computedCurrent
          : (Number(form.currentValue) || 0),
        targetPurchasePrice: form.targetPurchasePrice !== '' ? Number(form.targetPurchasePrice) : null,
        notes: form.notes.trim(),
      };
      const ok = await onSubmit(payload, initialAsset?._id || null);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitForm();
  };

  const handleKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      submitForm();
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={initialAsset ? 'Edit Holding' : 'Add Holding'}
      subtitle="Track Groww, ICICI Direct, ETFs, mutual funds, or physical gold."
      size="lg"
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <span className="hidden lg:inline text-[11.5px] text-ink-muted">
            Tip: Press <kbd className="px-1.5 py-0.5 rounded bg-subtle border border-line text-[10px] font-semibold">⌘↵</kbd> to save
          </span>
          <div className="flex items-center gap-2 w-full lg:w-auto lg:ml-auto">
            <Button variant="secondary" onClick={onClose} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">Cancel</Button>
            <Button type="button" onClick={submitForm} loading={saving} leftIcon={Save} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">
              {initialAsset ? 'Save Changes' : 'Add Holding'}
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="space-y-5">
        {/* Crisp 2-Column Desktop Dialog Body */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* LEFT: Identity & Classification */}
          <div className="space-y-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Instrument Details
            </div>
            <Input
              label="Holding Name"
              required
              placeholder="e.g. Parag Parikh Flexi Cap, GOLDBEES"
              value={form.assetName}
              onChange={(e) => setForm({ ...form, assetName: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Ticker / ISIN"
                placeholder="e.g. GOLDBEES"
                value={form.tickerOrIsin}
                onChange={(e) => setForm({ ...form, tickerOrIsin: e.target.value })}
                inputClassName="uppercase font-mono text-[13px]"
              />
              <Select
                label="Broker"
                value={form.broker}
                onChange={(e) => setForm({ ...form, broker: e.target.value })}
                options={BROKERS.map((b) => ({ value: b, label: b }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Asset Class"
                value={form.assetClass}
                onChange={(e) => setForm({ ...form, assetClass: e.target.value })}
                options={ASSET_CLASSES.map((c) => ({ value: c, label: c }))}
              />
              <Select
                label="Sub-Category"
                value={form.subCategory}
                onChange={(e) => setForm({ ...form, subCategory: e.target.value })}
                options={SUB_CATEGORIES.map((s) => ({ value: s, label: s }))}
              />
            </div>
            <Input
              label="Notes"
              placeholder="Folio number, goal, rebalance plan..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          {/* RIGHT: Valuation & Alerts */}
          <div className="space-y-3.5 lg:pl-5 lg:border-l lg:border-line">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Valuation &amp; Cost Basis
              </span>
              <div className="inline-flex items-center p-0.5 bg-subtle rounded-lg border border-line">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, pricingMode: 'unit' })}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    form.pricingMode === 'unit'
                      ? 'bg-surface text-accent shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Qty × Price
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, pricingMode: 'direct' })}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    form.pricingMode === 'direct'
                      ? 'bg-surface text-accent shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Direct Value
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label={`Quantity (${form.unitType})`}
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                inputClassName="num"
              />
              <Select
                label="Unit Type"
                value={form.unitType}
                onChange={(e) => setForm({ ...form, unitType: e.target.value })}
                options={UNIT_TYPES.map((u) => ({ value: u, label: u }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {form.pricingMode === 'unit' ? (
                <Input
                  label="Live Unit / NAV (₹)"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  placeholder="0"
                  value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                  inputClassName="num"
                />
              ) : (
                <Input
                  label="Current Value (₹)"
                  required
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  placeholder="0"
                  value={form.currentValue}
                  onChange={(e) => setForm({ ...form, currentValue: e.target.value })}
                  inputClassName="num"
                />
              )}
              <Input
                label="Avg Buy Price (₹)"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="Optional"
                value={form.avgBuyPrice}
                onChange={(e) => setForm({ ...form, avgBuyPrice: e.target.value })}
                inputClassName="num"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Invested Total (₹)"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder={computedInvested > 0 ? `Auto: ${Math.round(computedInvested)}` : 'Optional'}
                value={form.investedAmount}
                onChange={(e) => setForm({ ...form, investedAmount: e.target.value })}
                inputClassName="num"
              />
              <Input
                label="Target Buy Alert (₹)"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="Dip alert / unit"
                value={form.targetPurchasePrice}
                onChange={(e) => setForm({ ...form, targetPurchasePrice: e.target.value })}
                inputClassName="num"
              />
            </div>
          </div>
        </div>

        {/* Live Valuation Preview Strip */}
        <div className="grid grid-cols-3 gap-3 p-3.5 rounded-2xl bg-subtle/70 border border-line">
          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-wide text-ink-muted">
              Invested Preview
            </div>
            <div className="num text-[15px] font-semibold text-ink mt-0.5">
              {computedInvested > 0 ? formatCurrency(computedInvested) : '—'}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-wide text-ink-muted">
              Current Value
            </div>
            <div className="num text-[15px] font-semibold text-accent mt-0.5">
              {formatCurrency(computedCurrent)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10.5px] font-medium uppercase tracking-wide text-ink-muted">
              Est. P&amp;L
            </div>
            <div
              className={`num text-[15px] font-semibold mt-0.5 ${
                computedPnl === null
                  ? 'text-ink-muted'
                  : computedPnl >= 0
                  ? 'text-positive'
                  : 'text-negative'
              }`}
            >
              {computedPnl === null
                ? '—'
                : `${computedPnl >= 0 ? '+' : '−'}${formatCurrency(Math.abs(computedPnl))} (${computedPnl >= 0 ? '+' : ''}${computedPnlPct.toFixed(1)}%)`}
            </div>
          </div>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default HoldingModal;
