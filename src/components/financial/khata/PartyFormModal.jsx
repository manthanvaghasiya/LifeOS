import React from 'react';
import { ResponsiveModal, Input, Select, Button } from '../../ui/ds';

const PartyFormModal = ({
  isOpen,
  onClose,
  editingPartyId,
  partyForm,
  setPartyForm,
  saving,
  onSubmit,
}) => (
  <ResponsiveModal
    isOpen={isOpen}
    onClose={onClose}
    title={editingPartyId ? 'Edit Party' : 'Add Khata Party'}
    subtitle="Track credit and debit balances per client or vendor."
    size="md"
  >
    <form onSubmit={onSubmit} className="space-y-3.5">
      <Input
        label="Party / Client Name"
        required
        placeholder="e.g. Acme Studio"
        value={partyForm.name}
        onChange={(e) => setPartyForm((prev) => ({ ...prev, name: e.target.value }))}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
        <div className="p-3.5 rounded-xl bg-subtle/70 border border-line space-y-3">
          <div className="text-[11.5px] font-semibold text-ink-secondary">
            Opening Balance (Optional)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Input
              label="Amount (₹)"
              type="number"
              min="0"
              step="0.01"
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

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={saving}>
          {editingPartyId ? 'Update Party' : 'Save Party'}
        </Button>
      </div>
    </form>
  </ResponsiveModal>
);

export default PartyFormModal;
