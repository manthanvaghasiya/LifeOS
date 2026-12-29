import React, { useState, useEffect } from 'react';
import { TrendingUp } from 'lucide-react';
import { ResponsiveModal, Button } from '../ui/ds';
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
  const previewPct = metrics.hasCostBasis && metrics.invested > 0 ? (previewPnl / metrics.invested) * 100 : 0;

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
    <ResponsiveModal
      isOpen={Boolean(asset)}
      onClose={onClose}
      title="Update Price / NAV"
      subtitle={`${asset.assetName} · ${formatQty(metrics.qty, asset.unitType || 'units')}`}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {metrics.qty > 0 && (
          <div className="inline-flex items-center gap-1 p-1 bg-subtle rounded-xl border border-line">
            <button
              type="button"
              onClick={() => {
                setMode('unit');
                setValue(metrics.unitPrice ? String(Number(metrics.unitPrice.toFixed(2))) : '');
              }}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
                mode === 'unit'
                  ? 'bg-surface text-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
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
              className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
                mode === 'direct'
                  ? 'bg-surface text-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Total Value
            </button>
          </div>
        )}

        <div>
          <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
            {mode === 'unit' ? `Price per ${asset.unitType || 'unit'} (₹)` : 'Total Current Value (₹)'}
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted font-semibold text-lg">₹</span>
            <input
              autoFocus
              required
              type="number"
              step="any"
              min="0"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="num w-full bg-surface border border-line rounded-xl pl-9 pr-4 py-3 text-[24px] font-bold text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
            />
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-subtle/70 border border-line flex items-center justify-between gap-3">
          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-wide text-ink-muted">New Value</div>
            <div className="num text-[16px] font-semibold text-ink mt-0.5">{formatCurrency(previewValue)}</div>
          </div>
          {previewPnl !== null && (
            <div className="text-right">
              <div className="text-[10.5px] font-medium uppercase tracking-wide text-ink-muted">Overall P&amp;L</div>
              <div className={`num text-[14px] font-semibold mt-0.5 ${previewPnl >= 0 ? 'text-positive' : 'text-negative'}`}>
                {previewPnl >= 0 ? '+' : '−'}{formatCurrency(Math.abs(previewPnl))} ({previewPnl >= 0 ? '+' : ''}{previewPct.toFixed(1)}%)
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving} leftIcon={TrendingUp}>
            Log New Price
          </Button>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default UpdatePriceModal;
