import React, { useState, useEffect } from 'react';
import { Save, Loader2 } from 'lucide-react';
import ModalBottomSheet from '../ui/ModalBottomSheet';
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

  const handleSubmit = async (e) => {
    e.preventDefault();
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

  return (
    <ModalBottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={initialAsset ? 'Edit Holding' : 'Add Holding'}
      subtitle="Track Groww, ICICI Direct, ETFs, funds, or physical gold"
      maxHeight="max-h-[90vh]"
    >
      <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Holding Name *
            </label>
            <input
              required
              type="text"
              placeholder="e.g. Parag Parikh Flexi Cap, GOLDBEES"
              value={form.assetName}
              onChange={(e) => setForm({ ...form, assetName: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Ticker / ISIN
            </label>
            <input
              type="text"
              placeholder="e.g. GOLDBEES"
              value={form.tickerOrIsin}
              onChange={(e) => setForm({ ...form, tickerOrIsin: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold uppercase text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Asset Class
            </label>
            <select
              value={form.assetClass}
              onChange={(e) => setForm({ ...form, assetClass: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
            >
              {ASSET_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Sub-Category
            </label>
            <select
              value={form.subCategory}
              onChange={(e) => setForm({ ...form, subCategory: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
            >
              {SUB_CATEGORIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Broker
            </label>
            <select
              value={form.broker}
              onChange={(e) => setForm({ ...form, broker: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
            >
              {BROKERS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Unit Type
            </label>
            <select
              value={form.unitType}
              onChange={(e) => setForm({ ...form, unitType: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
            >
              {UNIT_TYPES.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
        </div>

        {/* Valuation Mode Toggle */}
        <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setForm({ ...form, pricingMode: 'unit' })}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              form.pricingMode === 'unit'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500'
            }`}
          >
            Qty × Unit Price / NAV
          </button>
          <button
            type="button"
            onClick={() => setForm({ ...form, pricingMode: 'direct' })}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              form.pricingMode === 'direct'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500'
            }`}
          >
            Direct Total Value
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Quantity ({form.unitType})
            </label>
            <input
              type="number"
              step="any"
              min="0"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
            />
          </div>

          {form.pricingMode === 'unit' ? (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Current Unit / NAV ₹
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="₹0"
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
              />
            </div>
          ) : (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Current Value ₹ *
              </label>
              <input
                required
                type="number"
                step="any"
                min="0"
                placeholder="₹0"
                value={form.currentValue}
                onChange={(e) => setForm({ ...form, currentValue: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Avg Buy Price ₹
            </label>
            <input
              type="number"
              step="any"
              min="0"
              placeholder="Optional"
              value={form.avgBuyPrice}
              onChange={(e) => setForm({ ...form, avgBuyPrice: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Invested ₹
            </label>
            <input
              type="number"
              step="any"
              min="0"
              placeholder={computedInvested > 0 ? `Auto: ${Math.round(computedInvested)}` : 'Optional'}
              value={form.investedAmount}
              onChange={(e) => setForm({ ...form, investedAmount: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Target Buy Price Alert ₹ (Per Unit)
            </label>
            <input
              type="number"
              step="any"
              min="0"
              placeholder="Optional dip-buy alert"
              value={form.targetPurchasePrice}
              onChange={(e) => setForm({ ...form, targetPurchasePrice: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Notes
            </label>
            <input
              type="text"
              placeholder="Folio, goal, rebalance plan..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none"
            />
          </div>
        </div>

        {/* Live Calculation Preview */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/40 text-xs font-bold">
          <span className="text-indigo-700 dark:text-indigo-300">
            Est. Current Value: {formatCurrency(computedCurrent)}
          </span>
          {computedInvested > 0 && (
            <span className={computedCurrent - computedInvested >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              P&amp;L: {computedCurrent - computedInvested >= 0 ? '+' : '-'}{formatCurrency(Math.abs(computedCurrent - computedInvested))}
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20 transition active:scale-[0.99] disabled:opacity-60"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          <span>{initialAsset ? 'Save Changes' : 'Add Holding'}</span>
        </button>
      </form>
    </ModalBottomSheet>
  );
};

export default HoldingModal;
