import React from 'react';
import { Pencil, Trash2, CheckCircle2, Plus } from 'lucide-react';
import { ResponsiveModal, Badge, Button, Input, Select } from '../../ui/ds';
import { formatCurrency, formatDate } from '../../../utils/helpers';

const ENTRY_BADGES = {
  receivable: { label: 'Billed (+)', tone: 'success', amtClass: 'text-positive', sign: '+' },
  payable: { label: 'Vendor Bill (−)', tone: 'danger', amtClass: 'text-negative', sign: '−' },
  payment_in: { label: 'Received', tone: 'accent', amtClass: 'text-accent', sign: '↓' },
  payment_out: { label: 'Paid', tone: 'warning', amtClass: 'text-warning', sign: '↑' },
};

const PartyLedgerDrawer = ({
  party,
  onClose,
  bankAccounts = [],
  entryForm,
  setEntryForm,
  savingEntry,
  onAddEntry,
  onDeleteEntry,
  onEditParty,
  onDeleteParty,
  onOpenSettle,
}) => {
  const balance = Number(party?.balance) || 0;
  const isSettled = Math.abs(balance) <= 0.009;
  const isPayment = entryForm.entryType === 'payment_in' || entryForm.entryType === 'payment_out';

  return (
    <ResponsiveModal
      isOpen={Boolean(party)}
      onClose={onClose}
      title={party?.name || 'Party Statement'}
      subtitle={party ? `${party.partyType === 'vendor' ? 'Vendor' : 'Client'}${party.phone ? ` · ${party.phone}` : ''}` : ''}
      size="lg"
    >
      {party && (
        <div className="space-y-5">
          {/* Top Balance & Actions */}
          <div className="p-4 rounded-xl bg-subtle/70 border border-line flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                Running Balance
              </div>
              <div
                className={`num text-[24px] font-semibold mt-0.5 ${
                  isSettled ? 'text-ink-muted' : balance > 0 ? 'text-positive' : 'text-negative'
                }`}
              >
                {balance > 0 ? '+' : balance < 0 ? '−' : ''}
                {formatCurrency(Math.abs(balance))}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {!isSettled && (
                <Button size="sm" leftIcon={CheckCircle2} onClick={() => onOpenSettle(party)}>
                  Settle
                </Button>
              )}
              <Button variant="secondary" size="sm" leftIcon={Pencil} onClick={() => onEditParty(party)}>
                Edit
              </Button>
              <Button variant="danger" size="sm" leftIcon={Trash2} onClick={() => onDeleteParty(party._id)}>
                Delete
              </Button>
            </div>
          </div>

          {/* Add Entry Form */}
          <form onSubmit={onAddEntry} className="p-4 rounded-xl border border-line bg-surface space-y-3">
            <div className="text-[12.5px] font-semibold text-ink">Record New Entry</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Select
                label="Type"
                value={entryForm.entryType}
                onChange={(e) => setEntryForm((prev) => ({ ...prev, entryType: e.target.value }))}
                options={[
                  { value: 'receivable', label: "You'll Get (+)" },
                  { value: 'payable', label: "You'll Give (−)" },
                  { value: 'payment_in', label: 'Payment Received' },
                  { value: 'payment_out', label: 'Payment Paid' },
                ]}
              />
              <Input
                label="Amount (₹)"
                type="number"
                required
                min="0.01"
                step="0.01"
                placeholder="0"
                value={entryForm.amount}
                onChange={(e) => setEntryForm((prev) => ({ ...prev, amount: e.target.value }))}
                inputClassName="num"
              />
              <Input
                label="Date"
                type="date"
                value={entryForm.date}
                onChange={(e) => setEntryForm((prev) => ({ ...prev, date: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Input
                label="Note"
                placeholder="Invoice #, milestone, or payment ref..."
                value={entryForm.note}
                onChange={(e) => setEntryForm((prev) => ({ ...prev, note: e.target.value }))}
              />
              {!isPayment ? (
                <Input
                  label="Due Date (optional)"
                  type="date"
                  value={entryForm.dueDate}
                  onChange={(e) => setEntryForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                />
              ) : (
                <Select
                  label="Payment Mode"
                  value={entryForm.paymentMode}
                  onChange={(e) => setEntryForm((prev) => ({ ...prev, paymentMode: e.target.value }))}
                  options={[
                    { value: 'Bank', label: 'Bank / UPI' },
                    { value: 'Cash', label: 'Cash' },
                  ]}
                />
              )}
            </div>

            {isPayment && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-[12.5px] text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={entryForm.recordInFinance}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, recordInFinance: e.target.checked }))}
                    className="w-4 h-4 rounded accent-[var(--accent)]"
                  />
                  <span>Also record in Finance Ledger</span>
                </label>
                {entryForm.recordInFinance && entryForm.paymentMode === 'Bank' && bankAccounts.length > 0 && (
                  <select
                    value={entryForm.bankAccountName || bankAccounts[0]}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, bankAccountName: e.target.value }))}
                    className="h-8 px-2.5 rounded-[9px] bg-subtle border border-line text-[12px] text-ink outline-none"
                  >
                    {bankAccounts.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={savingEntry} leftIcon={Plus}>
                Add Entry
              </Button>
            </div>
          </form>

          {/* Statement History */}
          <div className="border border-line rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-subtle/60 border-b border-line text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Statement ({party.entries?.length || 0} entries)
            </div>
            <div className="divide-y divide-line max-h-64 overflow-y-auto">
              {party.entries && party.entries.length > 0 ? (
                [...party.entries]
                  .sort((a, b) => new Date(b.date) - new Date(a.date))
                  .map((entry) => {
                    const meta = ENTRY_BADGES[entry.entryType] || ENTRY_BADGES.receivable;
                    return (
                      <div key={entry._id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            <span className="num text-[11.5px] text-ink-muted">{formatDate(entry.date)}</span>
                          </div>
                          {entry.note && (
                            <p className="text-[12px] text-ink-secondary mt-0.5 truncate">{entry.note}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`num text-[13.5px] font-semibold ${meta.amtClass}`}>
                            {meta.sign}
                            {formatCurrency(entry.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry._id)}
                            aria-label="Delete entry"
                            className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
              ) : (
                <div className="p-6 text-center text-[12.5px] text-ink-muted">
                  No ledger entries yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </ResponsiveModal>
  );
};

export default PartyLedgerDrawer;
