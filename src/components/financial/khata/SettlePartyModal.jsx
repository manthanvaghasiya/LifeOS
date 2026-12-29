import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ResponsiveModal, Select, Button } from '../../ui/ds';
import { formatCurrency } from '../../../utils/helpers';

const SettlePartyModal = ({
  party,
  onClose,
  bankAccounts = [],
  settleMode,
  setSettleMode,
  settleBank,
  setSettleBank,
  settling,
  onConfirmSettle,
}) => {
  const balance = Number(party?.balance) || 0;
  const isReceivable = balance > 0;
  const absBalance = Math.abs(balance);

  return (
    <ResponsiveModal
      isOpen={Boolean(party)}
      onClose={onClose}
      title={party ? `Settle ${party.name}` : 'Settle Party'}
      subtitle="Records settlement in Khata and logs it directly into Finance."
      size="sm"
      footer={
        party ? (
          <div className="w-full flex items-center gap-2 justify-end">
            <Button variant="secondary" onClick={onClose} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">
              Cancel
            </Button>
            <Button loading={settling} leftIcon={CheckCircle2} onClick={onConfirmSettle} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">
              Settle &amp; Log
            </Button>
          </div>
        ) : null
      }
    >
      {party && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-subtle/70 border border-line space-y-2.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-ink-secondary">Current Balance</span>
              <span className={`num font-semibold ${isReceivable ? 'text-positive' : 'text-negative'}`}>
                {isReceivable ? '+' : '−'}{formatCurrency(absBalance)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-ink-secondary">
                {isReceivable ? 'Payment to Receive' : 'Payment to Pay'}
              </span>
              <span className="num font-semibold text-ink">
                {isReceivable ? '−' : '+'}{formatCurrency(absBalance)}
              </span>
            </div>
            <div className="pt-2.5 border-t border-line flex items-center justify-between">
              <span className="text-[12px] font-medium text-ink-muted">New Balance Preview</span>
              <span className="num text-[18px] font-bold text-positive">
                ₹0 <span className="text-[11px] font-medium text-ink-muted">(Settled)</span>
              </span>
            </div>
          </div>

          <Select
            label="Payment Mode"
            value={settleMode}
            onChange={(e) => setSettleMode(e.target.value)}
            options={[
              { value: 'Bank', label: 'Bank / UPI' },
              { value: 'Cash', label: 'Cash' },
            ]}
          />

          {settleMode === 'Bank' && bankAccounts.length > 0 && (
            <Select
              label="Bank Account"
              value={settleBank || bankAccounts[0]}
              onChange={(e) => setSettleBank(e.target.value)}
              options={bankAccounts.map((b) => ({ value: b, label: b }))}
            />
          )}
        </div>
      )}
    </ResponsiveModal>
  );
};

export default SettlePartyModal;
