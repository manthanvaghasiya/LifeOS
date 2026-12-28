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

  return (
    <ResponsiveModal
      isOpen={Boolean(party)}
      onClose={onClose}
      title={party ? `Settle ${party.name}` : 'Settle Party'}
      subtitle="Records settlement in Khata and logs it directly into Finance."
      size="sm"
    >
      {party && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-subtle/70 border border-line flex items-center justify-between">
            <span className="text-[12.5px] text-ink-secondary">
              {isReceivable ? 'Amount to receive' : 'Amount to pay'}
            </span>
            <span className={`num text-[22px] font-semibold ${isReceivable ? 'text-positive' : 'text-negative'}`}>
              {formatCurrency(Math.abs(balance))}
            </span>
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

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button loading={settling} leftIcon={CheckCircle2} onClick={onConfirmSettle}>
              Settle &amp; Log
            </Button>
          </div>
        </div>
      )}
    </ResponsiveModal>
  );
};

export default SettlePartyModal;
