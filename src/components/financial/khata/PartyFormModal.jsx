import React from 'react';
import { ResponsiveModal, Input, Select, Button } from '../../ui/ds';
import { formatCurrency } from '../../../utils/helpers';

const PartyFormModal = ({
  isOpen,
  onClose,
  editingPartyId,
  partyForm,
  setPartyForm,
  saving,
  onSubmit,
}) => {
  const openingNum = Number(partyForm.openingAmount) || 0;
  const isReceivable = partyForm.openingType !== 'payable';

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={editingPartyId ? 'Edit Party' : 'Add Khata Party'}
      subtitle="Track credit and debit balances per client or vendor."
      size="md"
      footer={
        <div className="w-full flex items-center gap-2 justify-end">
          <Button variant="secondary" onClick={onClose} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">
            Cancel
          </Button>
          <Button type="submit" form="khata-party-form" loading={saving} className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0">
            {editingPartyId ? 'Update Party' : 'Save Party'}
          </Button>
        </div>
      }
    >
      <form id="khata-party-form" onSubmit={onSubmit} className="space-y-4">
        <Input
          label="Party / Client Name"
          required
          placeholder="e.g. Acme Studio"
          value={partyForm.name}
          onChange={(e) => setPartyForm((prev) => ({ ...prev, name: e.target.value }))}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Phone / WhatsApp"
            placeholder="+91..."
            value={partyForm.phone}
            onChange={(e) => setPartyForm((prev) => ({ ...prev, phone: e.target.value }))}
          />
          <Select
            label="Party Type"
            value={partyForm.partyType}
            onChange={(e) => setPartyForm((prev) => ({ ...prev, partyType: e.target.value }))}
            options={[
              { value: 'client', label: 'Client (Customer)' },
              { value: 'vendor', label: 'Vendor (Supplier)' },
            ]}
          />
        </div>

        {!editingPartyId && (
          <div className="p-4 rounded-2xl bg-subtle/70 border border-line space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11.5px] font-semibold text-ink-secondary">
                Opening Balance (Optional)
              </span>
              {openingNum > 0 && (
                <span className={`num text-[12px] font-semibold ${isReceivable ? 'text-positive' : 'text-negative'}`}>
                  {isReceivable ? '+' : '−'}{formatCurrency(openingNum)} ({isReceivable ? "You'll get" : "You'll give"})
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Input
                label="Amount (₹)"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0"
                value={partyForm.openingAmount}
                onChange={(e) => setPartyForm((prev) => ({ ...prev, openingAmount: e.target.value }))}
                inputClassName="num"
              />
              <Select
                label="Direction"
                value={partyForm.openingType}
                onChange={(e) => setPartyForm((prev) => ({ ...prev, openingType: e.target.value }))}
                options={[
                  { value: 'receivable', label: "You'll Get (+)" },
                  { value: 'payable', label: "You'll Give (−)" },
                ]}
              />
              <Input
                label="Due Date"
                type="date"
                value={partyForm.openingDueDate}
                onChange={(e) => setPartyForm((prev) => ({ ...prev, openingDueDate: e.target.value }))}
              />
            </div>
          </div>
        )}

        <Input
          label="Notes"
          placeholder="Project scope, GST, or reminder note..."
          value={partyForm.notes}
          onChange={(e) => setPartyForm((prev) => ({ ...prev, notes: e.target.value }))}
        />
      </form>
    </ResponsiveModal>
  );
};

export default PartyFormModal;
