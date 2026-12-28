import React, { useState, useEffect } from 'react';
import { Loader2, TrendingUp } from 'lucide-react';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { formatCurrency } from '../../utils/helpers';
import { formatQty, getHoldingMetrics } from './assetConstants';

const UpdatePriceModal = ({ asset, onClose, onSave }) => {
  const [mode, setMode] = useState('unit'); // 'unit' | 'direct'
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!asset) return;
    const hasUnit = Number(asset.unitPrice) > 0 && Number(asset.quantity) > 0;
    setMode(hasUnit ? 'unit' : 'direct');
    setValue(hasUnit ? String(asset.unitPrice) : String(asset.currentValue || ''));
  }, [asset]);

  if (!asset) return null;

  const metrics = getHoldingMetrics(asset);
  const numeric = Number(value) || 0;
  const previewValue = mode === 'unit' && metrics.qty > 0 ? numeric * metrics.qty : numeric;
  const previewPnl = metrics.hasCostBasis ? previewValue - metrics.invested : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (value === '' || saving) return;
    setSaving(true);
    try {
      const payload = mode === 'unit' && metrics.qty > 0
        ? { unitPrice: numeric, newPrice: previewValue }
        : { newPrice: numeric };
      const ok = await onSave(asset._id, payload);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalBottomSheet
      isOpen={Boolean(asset)}
      onClose={onClose}
      title="Update Price / NAV"
      subtitle={`${asset.assetName} (${formatQty(metrics.qty, asset.unitType || 'units')})`}
    >
      <form onSubmit={handleSubmit} className="max-w-md mx-auto space-y-4">
        {metrics.qty > 0 && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => {
                setMode('unit');
                setValue(metrics.unitPrice ? String(Number(metrics.unitPrice.toFixed(2))) : '');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                mode === 'unit'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              Per Unit / NAV
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('direct');
                setValue(String(Math.round(metrics.currentValue * 100) / 100));
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                mode === 'direct'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              Total Value
            </button>
          </div>
        )}

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            {mode === 'unit' ? `Today's Price per ${asset.unitType || 'unit'} (₹)` : "Today's Total Value (₹)"}
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-lg">₹</span>
            <input
              autoFocus
              required
              type="number"
              step="any"
              min="0"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-4 py-3.5 text-2xl font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-bold">
          <span className="text-slate-500">New Value: <span className="text-slate-900 dark:text-white">{formatCurrency(previewValue)}</span></span>
          {previewPnl !== null && (
            <span className={previewPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              P&amp;L: {previewPnl >= 0 ? '+' : '-'}{formatCurrency(Math.abs(previewPnl))}
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 disabled:opacity-60"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <TrendingUp size={16} />}
          <span>Log New Price</span>
        </button>
      </form>
    </ModalBottomSheet>
  );
};

export default UpdatePriceModal;
