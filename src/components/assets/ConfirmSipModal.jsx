import React, { useState, useEffect } from 'react';
import { CheckCircle2, Link2 } from 'lucide-react';
import { ResponsiveModal, Input, Button } from '../ui/ds';
import { formatCurrency } from '../../utils/helpers';
import { Haptics } from '../../utils/haptics';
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
    if (!linkedAsset || !syncHolding) return 'Logs SIP transfer to Finance ledger only.';
    if (numUnits) {
      return `Adds ${numUnits} ${linkedAsset.unitType || 'units'} & ${formatCurrency(numAmount)} cost basis${numNav ? ` at NAV ${formatCurrency(numNav)}` : ''}.`;
    }
    if (numNav) {
      const est = numAmount > 0 ? numAmount / numNav : 0;
      return `Adds ~${est.toFixed(4)} ${linkedAsset.unitType || 'units'} at NAV ${formatCurrency(numNav)} (no fake P&L drop).`;
    }
    if (linkedAsset.unitPrice > 0) {
      const est = numAmount > 0 ? numAmount / linkedAsset.unitPrice : 0;
      return `Estimates ~${est.toFixed(4)} ${linkedAsset.unitType || 'units'} at current unit price ${formatCurrency(linkedAsset.unitPrice)} (no fake P&L drop).`;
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
      if (ok) {
        Haptics.success();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={Boolean(sip)}
      onClose={onClose}
      title="Confirm & Log SIP"
      subtitle={`${sip.title} · ${currentMonthStr}`}
      size="md"
      footer={
        <div className="w-full flex items-center gap-2 justify-end">
          <Button variant="secondary" onClick={onClose} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">Cancel</Button>
          <Button type="submit" form="confirm-sip-form" loading={saving} leftIcon={CheckCircle2} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">
            Confirm &amp; Log SIP
          </Button>
        </div>
      }
    >
      <form id="confirm-sip-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="SIP Amount (₹)"
          required
          type="number"
          inputMode="decimal"
          min="1"
          step="any"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputClassName="num text-[18px] font-bold"
        />

        {linkedAsset && (
          <div className="p-4 rounded-2xl bg-accent-soft/55 border border-accent/20 space-y-3">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
                <Link2 className="w-4 h-4 text-accent" />
                Sync into {linkedAsset.assetName}
              </span>
              <input
                type="checkbox"
                checked={syncHolding}
                onChange={(e) => setSyncHolding(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent)] rounded"
              />
            </label>

            {syncHolding && (
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Units Allotted (Opt)"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="Auto from NAV"
                  value={unitsAllotted}
                  onChange={(e) => setUnitsAllotted(e.target.value)}
                  inputClassName="num"
                />
                <Input
                  label="Allotment NAV ₹ (Opt)"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="Keep current"
                  value={nav}
                  onChange={(e) => setNav(e.target.value)}
                  inputClassName="num"
                />
              </div>
            )}
          </div>
        )}

        <p className="num text-[12px] text-ink-secondary bg-subtle/70 border border-line rounded-xl p-3">
          {previewNote}
        </p>
      </form>
    </ResponsiveModal>
  );
};

export default ConfirmSipModal;
