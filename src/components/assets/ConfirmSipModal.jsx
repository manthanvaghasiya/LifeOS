import React, { useState, useEffect } from 'react';
import { CheckCircle2, Loader2, Link2 } from 'lucide-react';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { formatCurrency } from '../../utils/helpers';
import { getLocalMonthStr } from './assetConstants';

const ConfirmSipModal = ({ sip, linkedAsset, onClose, onConfirm }) => {
  const [amount, setAmount] = useState('');
  const [unitsAllotted, setUnitsAllotted] = useState('');
  const [nav, setNav] = useState('');
  const [syncHolding, setSyncHolding] = useState(true);
  const [saving, setSaving] = useState(false);
  const currentMonthStr = getLocalMonthStr();

  useEffect(() => {
    if (!sip) return;
    setAmount(String(sip.amount || ''));
    setUnitsAllotted('');
    setNav(linkedAsset?.unitPrice > 0 ? String(linkedAsset.unitPrice) : '');
    setSyncHolding(Boolean(linkedAsset));
  }, [sip, linkedAsset]);

  if (!sip) return null;

  const numAmount = Number(amount) || 0;
  const numUnits = Number(unitsAllotted) > 0 ? Number(unitsAllotted) : null;
  const numNav = Number(nav) > 0 ? Number(nav) : null;

  const previewNote = (() => {
    if (!linkedAsset || !syncHolding) return 'Logs SIP transfer to Finance only.';
    if (numUnits) {
      return `Adds ${numUnits} ${linkedAsset.unitType || 'units'} & ${formatCurrency(numAmount)} cost basis${numNav ? ` at NAV ${formatCurrency(numNav)}` : ''}.`;
    }
    if (numNav) {
      const est = numAmount > 0 ? numAmount / numNav : 0;
      return `Adds ~${est.toFixed(4)} ${linkedAsset.unitType || 'units'} at NAV ${formatCurrency(numNav)} (no fake P&L drop).`;
    }
    if (linkedAsset.unitPrice > 0) {
      const est = numAmount > 0 ? numAmount / linkedAsset.unitPrice : 0;
      return `Estimates ~${est.toFixed(4)} ${linkedAsset.unitType || 'units'} using current unit price ${formatCurrency(linkedAsset.unitPrice)} (no fake P&L drop).`;
    }
    return `Adds ${formatCurrency(numAmount)} to both Invested & Current Value so P&L stays accurate.`;
  })();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (numAmount <= 0 || saving) return;
    setSaving(true);
    try {
      const payload = {
        month: currentMonthStr,
        amount: numAmount,
        syncHolding: Boolean(linkedAsset && syncHolding),
      };
      if (numUnits) payload.unitsAllotted = numUnits;
      if (numNav) payload.nav = numNav;
      const ok = await onConfirm(sip, payload);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalBottomSheet
      isOpen={Boolean(sip)}
      onClose={onClose}
      title="Confirm & Log SIP"
      subtitle={`${sip.title} · ${currentMonthStr}`}
    >
      <form onSubmit={handleSubmit} className="max-w-md mx-auto space-y-4">
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            SIP Amount (₹)
          </label>
          <input
            required
            type="number"
            min="1"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-lg font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {linkedAsset && (
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-900/20 border border-indigo-200/70 dark:border-indigo-800/50 space-y-3">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="flex items-center gap-2 text-xs font-bold text-indigo-900 dark:text-indigo-200">
                <Link2 size={14} className="text-indigo-500" />
                Sync into {linkedAsset.assetName}
              </span>
              <input
                type="checkbox"
                checked={syncHolding}
                onChange={(e) => setSyncHolding(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 rounded"
              />
            </label>

            {syncHolding && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Units Allotted (Opt)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Auto from NAV"
                    value={unitsAllotted}
                    onChange={(e) => setUnitsAllotted(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Allotment NAV ₹ (Opt)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Keep current"
                    value={nav}
                    onChange={(e) => setNav(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
          {previewNote}
        </p>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20 disabled:opacity-60"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
          <span>Confirm &amp; Log SIP</span>
        </button>
      </form>
    </ModalBottomSheet>
  );
};

export default ConfirmSipModal;
