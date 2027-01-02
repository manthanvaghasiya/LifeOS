import React, { useMemo, useRef, useState } from 'react';
import {
  Pencil, Trash2, CheckCircle2, Plus, ArrowUpRight, ArrowDownLeft,
  Phone, MessageCircle, AlertCircle
} from 'lucide-react';
import { Badge, Button, Input, Select, ResponsiveModal } from '../../ui/ds';
import { formatCurrency, formatDate } from '../../../utils/helpers';

const ENTRY_BADGES = {
  receivable: { label: 'Gave / Udhar', tone: 'success', amtClass: 'text-positive', sign: '+' },
  payable: { label: 'Owe / Bill', tone: 'danger', amtClass: 'text-negative', sign: '−' },
  payment_in: { label: 'Got Back', tone: 'accent', amtClass: 'text-accent', sign: '−' },
  payment_out: { label: 'Paid Vendor', tone: 'warning', amtClass: 'text-warning', sign: '+' },
};

const computeEntriesWithRunning = (entries = []) => {
  // Backend already provides runningBalance; fall back gracefully if absent.
  const hasServerRunning = entries.length > 0 && typeof entries[0].runningBalance === 'number';
  if (hasServerRunning) return entries;

  const asc = [...entries].sort((a, b) => new Date(a.date) - new Date(b.date));
  let running = 0;
  const computed = asc.map((entry) => {
    const amt = Number(entry.amount) || 0;
    if (entry.entryType === 'receivable' || entry.entryType === 'payment_out') running += amt;
    else running -= amt;
    return { ...entry, runningBalance: Math.round(running * 100) / 100 };
  });
  return computed.reverse();
};

const PartyLedgerPanel = ({
  party,
  bankAccounts = [],
  entryForm,
  setEntryForm,
  savingEntry,
  onAddEntry,
  onDeleteEntry,
  onLinkEntry,
  onEditParty,
  onDeleteParty,
  onOpenSettle,
  showHeader = true,
  todayKey,
}) => {
  const amountInputRef = useRef(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const balance = Number(party?.balance) || 0;
  const isSettled = Math.abs(balance) <= 0.009;
  const isPayment = entryForm.entryType === 'payment_in' || entryForm.entryType === 'payment_out';
  const canSyncFinance = entryForm.entryType !== 'payable';
  const waPhone = (party?.phone || '').replace(/[^\d]/g, '');
  const isOverdue =
    !isSettled &&
    party?.nextDueDate &&
    todayKey &&
    new Date(party.nextDueDate).toISOString().split('T')[0] < todayKey;

  const entries = useMemo(
    () => computeEntriesWithRunning(party?.entries || []),
    [party?.entries]
  );

  const openEntryModal = (nextType) => {
    const resolvedType = nextType || (party?.partyType === 'vendor' ? 'payment_out' : 'receivable');
    setEntryForm((prev) => ({
      ...prev,
      entryType: resolvedType,
      recordInFinance: resolvedType !== 'payable',
    }));
    setShowAddModal(true);
    setTimeout(() => {
      amountInputRef.current?.focus();
    }, 80);
  };

  const handleModalSubmit = async (e) => {
    const ok = await onAddEntry(e);
    if (ok !== false) {
      setShowAddModal(false);
    }
  };

  if (!party) return null;

  return (
    <div className="space-y-4">
      {/* Header + Quick Actions */}
      {showHeader && (
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-line">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-accent text-white font-semibold text-[15px] flex items-center justify-center shrink-0">
              {(party.name || '?').trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[16px] font-semibold text-ink truncate">{party.name}</h3>
                <Badge tone="neutral">{party.partyType === 'vendor' ? 'Vendor' : 'Client'}</Badge>
                {isOverdue && (
                  <Badge tone="danger">
                    <AlertCircle className="w-3 h-3" /> Overdue
                  </Badge>
                )}
                {isSettled && (
                  <Badge tone="success">
                    <CheckCircle2 className="w-3 h-3" /> Settled
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-3 mt-1 text-[12px] text-ink-muted flex-wrap">
                {party.phone ? (
                  <>
                    <span className="num">{party.phone}</span>
                    <a
                      href={`tel:${party.phone}`}
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      <Phone className="w-3 h-3" /> Call
                    </a>
                    <a
                      href={`https://wa.me/${waPhone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-positive hover:underline"
                    >
                      <MessageCircle className="w-3 h-3" /> WhatsApp
                    </a>
                  </>
                ) : (
                  <span className="truncate">{party.notes || 'No phone number added'}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="icon"
              size="sm"
              aria-label="Edit party"
              title="Edit party"
              onClick={() => onEditParty(party)}
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="icon"
              size="sm"
              aria-label="Delete party"
              title="Delete party"
              className="hover:text-negative hover:bg-negative-soft"
              onClick={() => onDeleteParty(party._id)}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Running Balance Strip + 1-click + Gave / + Got / Settle */}
      <div className="p-4 rounded-2xl bg-subtle/70 border border-line flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Running Balance
          </div>
          <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
            <span
              className={`num text-[24px] font-bold tracking-[-0.02em] leading-none ${
                isSettled ? 'text-ink-muted' : balance > 0 ? 'text-positive' : 'text-negative'
              }`}
            >
              {balance > 0 ? '+' : balance < 0 ? '−' : ''}
              {formatCurrency(Math.abs(balance))}
            </span>
            <span className="text-[12px] font-medium text-ink-secondary">
              {isSettled ? 'Settled' : balance > 0 ? "You'll get" : "You'll give"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            leftIcon={Plus}
            onClick={() => openEntryModal()}
          >
            Add Transaction
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={ArrowUpRight}
            onClick={() => openEntryModal(party.partyType === 'vendor' ? 'payment_out' : 'receivable')}
            className="text-negative hover:bg-negative-soft hover:border-negative/30"
          >
            Gave
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={ArrowDownLeft}
            onClick={() => openEntryModal(party.partyType === 'vendor' ? 'payable' : 'payment_in')}
            className="text-positive hover:bg-positive-soft hover:border-positive/30"
          >
            Got
          </Button>
          {!isSettled && (
            <Button size="sm" variant="secondary" leftIcon={CheckCircle2} onClick={() => onOpenSettle(party)}>
              Settle
            </Button>
          )}
          {!showHeader && (
            <>
              <Button variant="secondary" size="sm" leftIcon={Pencil} onClick={() => onEditParty(party)}>
                Edit
              </Button>
              <Button variant="danger" size="sm" leftIcon={Trash2} onClick={() => onDeleteParty(party._id)}>
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Add Transaction Modal (replaces bulky inline Record New Entry form) */}
      <ResponsiveModal
        isOpen={showAddModal}
        onClose={() => !savingEntry && setShowAddModal(false)}
        title="Add Khata Transaction"
        subtitle={`${party.name} · ${party.partyType === 'vendor' ? 'Vendor' : 'Client'} ledger entry`}
        size="lg"
        footer={
          <div className="w-full flex items-center justify-between gap-3">
            <span className="hidden sm:inline text-[11.5px] text-ink-muted">
              {canSyncFinance
                ? 'Udhar deducts bank balance without inflating monthly spend charts.'
                : 'Tracks vendor bill payable without altering cash balance.'}
            </span>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button
                variant="secondary"
                onClick={() => setShowAddModal(false)}
                disabled={savingEntry}
                className="flex-1 sm:flex-none"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="khata-panel-entry-form"
                loading={savingEntry}
                leftIcon={Plus}
                className="flex-1 sm:flex-none"
              >
                Save Transaction
              </Button>
            </div>
          </div>
        }
      >
        <form id="khata-panel-entry-form" onSubmit={handleModalSubmit} className="space-y-4">
          {canSyncFinance && (
            <div className="flex items-center justify-between gap-2 pb-1">
              <span className="text-[12px] font-medium text-ink-secondary">Balance sync</span>
              <Badge tone={entryForm.recordInFinance ? (entryForm.entryType === 'payment_in' ? 'success' : 'danger') : 'neutral'}>
                {entryForm.recordInFinance
                  ? `${entryForm.entryType === 'payment_in' ? '+' : '−'} ${entryForm.paymentMode === 'Cash' ? 'Cash' : (entryForm.bankAccountName || bankAccounts[0] || 'Bank')}`
                  : 'Khata Only'}
              </Badge>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Type"
              value={entryForm.entryType}
              onChange={(e) => {
                const nextType = e.target.value;
                setEntryForm((prev) => ({
                  ...prev,
                  entryType: nextType,
                  recordInFinance: nextType !== 'payable',
                }));
              }}
              options={[
                { value: 'receivable', label: "Gave / Udhar (+ You'll Get)" },
                { value: 'payment_in', label: 'Got Back (− Received)' },
                { value: 'payment_out', label: 'Paid Vendor (+ Paid)' },
                { value: 'payable', label: "Owe / Bill (− You'll Give)" },
              ]}
            />
            <Input
              ref={amountInputRef}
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

          {/* ALWAYS-VISIBLE Payment Method & Specific Bank Picker */}
          {canSyncFinance && (
            <div className="p-3.5 rounded-2xl bg-subtle/60 border border-line space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  {entryForm.entryType === 'payment_in' ? 'Received Into Account' : 'Paid From Account'}
                </span>
                <div className="inline-flex items-center p-0.5 rounded-xl bg-surface border border-line gap-0.5">
                  {[
                    { id: 'Bank', label: 'Bank' },
                    { id: 'Cash', label: 'Cash' },
                    { id: 'None', label: 'No Bank' },
                  ].map((opt) => {
                    const active = opt.id === 'None'
                      ? !entryForm.recordInFinance
                      : entryForm.recordInFinance && entryForm.paymentMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (opt.id === 'None') {
                            setEntryForm((prev) => ({ ...prev, recordInFinance: false }));
                          } else {
                            setEntryForm((prev) => ({
                              ...prev,
                              recordInFinance: true,
                              paymentMode: opt.id,
                              bankAccountName: opt.id === 'Bank' ? (prev.bankAccountName || bankAccounts[0] || '') : prev.bankAccountName,
                            }));
                          }
                        }}
                        className={`h-8 px-3 rounded-lg text-[12px] font-semibold transition-colors ${
                          active ? 'bg-accent text-white shadow-xs' : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {entryForm.recordInFinance && entryForm.paymentMode === 'Bank' && bankAccounts.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {bankAccounts.map((bank) => {
                    const active = (entryForm.bankAccountName || bankAccounts[0]) === bank;
                    return (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setEntryForm((prev) => ({ ...prev, bankAccountName: bank }))}
                        className={`h-8 px-3 rounded-lg text-[12px] font-semibold border transition-all ${
                          active
                            ? 'bg-accent-soft border-accent text-accent shadow-xs'
                            : 'bg-surface border-line text-ink-secondary hover:border-accent/40 hover:text-ink'
                        }`}
                      >
                        {bank}
                      </button>
                    );
                  })}
                </div>
              )}

              <p className={`text-[11.5px] font-medium ${
                !entryForm.recordInFinance
                  ? 'text-ink-muted'
                  : entryForm.entryType === 'payment_in'
                  ? 'text-positive'
                  : 'text-negative'
              }`}>
                {!entryForm.recordInFinance
                  ? 'Khata record only — no bank or cash balance will change.'
                  : entryForm.entryType === 'payment_in'
                  ? `↑ ${entryForm.amount ? formatCurrency(entryForm.amount) : 'Amount'} will be ADDED to ${entryForm.paymentMode === 'Cash' ? 'Cash' : (entryForm.bankAccountName || bankAccounts[0] || 'Bank')}.`
                  : `↓ ${entryForm.amount ? formatCurrency(entryForm.amount) : 'Amount'} will be DEDUCTED from ${entryForm.paymentMode === 'Cash' ? 'Cash' : (entryForm.bankAccountName || bankAccounts[0] || 'Bank')}.`}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Note"
              placeholder="Reason, udhar note, invoice #..."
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
              <div className="hidden sm:block" />
            )}
          </div>
        </form>
      </ResponsiveModal>

      {/* Chronological Entry Statement */}
      <div className="border border-line rounded-2xl overflow-hidden bg-surface">
        <div className="px-4 py-2.5 bg-subtle/60 border-b border-line flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Statement ({entries.length} {entries.length === 1 ? 'entry' : 'entries'})
          </span>
          <span className="num text-[11px] text-ink-muted">
            Newest first · Running balance shown
          </span>
        </div>

        {entries.length > 0 ? (
          <>
            {/* Desktop table view */}
            <div className="hidden lg:block max-h-[340px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-white/75 dark:bg-[#161E30]/75 backdrop-blur-xl border-b border-line/70 z-10">
                  <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Note</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-right">Running Bal</th>
                    <th className="py-2.5 pr-3 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {entries.map((entry) => {
                    const meta = ENTRY_BADGES[entry.entryType] || ENTRY_BADGES.receivable;
                    const rb = Number(entry.runningBalance) || 0;
                    return (
                      <tr
                        key={entry._id}
                        className="group hover:bg-accent/[0.04] dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-2.5 px-4 num text-[12px] text-ink-secondary whitespace-nowrap">
                          {formatDate(entry.date)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </td>
                        <td className="py-2.5 px-3 text-[12.5px] text-ink max-w-[200px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate" title={entry.note || ''}>
                              {entry.note || <span className="text-ink-muted">—</span>}
                            </span>
                            {entry.linkedTransactionId ? (
                              <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-positive-soft text-positive text-[9.5px] font-bold">
                                ✓ {entry.paymentMode === 'Cash' ? 'Cash' : (entry.bankAccountName || 'Bank')}
                              </span>
                            ) : entry.entryType !== 'payable' && onLinkEntry ? (
                              <button
                                type="button"
                                onClick={() => onLinkEntry(entry)}
                                className="shrink-0 px-2 py-0.5 rounded-full bg-accent-soft hover:bg-accent hover:text-white text-accent text-[9.5px] font-bold transition-colors"
                              >
                                {entry.entryType === 'payment_in' ? '+ Bank' : '− Bank'}
                              </button>
                            ) : null}
                          </div>
                        </td>
                        <td className={`py-2.5 px-3 text-right num text-[13px] font-semibold whitespace-nowrap ${meta.amtClass}`}>
                          {meta.sign}{formatCurrency(entry.amount)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right num text-[12.5px] font-medium whitespace-nowrap ${
                            Math.abs(rb) <= 0.009 ? 'text-ink-muted' : rb > 0 ? 'text-positive' : 'text-negative'
                          }`}
                        >
                          {rb > 0 ? '+' : rb < 0 ? '−' : ''}{formatCurrency(Math.abs(rb))}
                        </td>
                        <td className="py-2.5 pr-3 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry._id)}
                            aria-label="Delete entry"
                            className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100 transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile / narrow modal stacked rows */}
            <div className="lg:hidden divide-y divide-line max-h-64 overflow-y-auto">
              {entries.map((entry) => {
                const meta = ENTRY_BADGES[entry.entryType] || ENTRY_BADGES.receivable;
                const rb = Number(entry.runningBalance) || 0;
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
                      <p className="num text-[10.5px] text-ink-muted mt-0.5">
                        Bal: {rb > 0 ? '+' : rb < 0 ? '−' : ''}{formatCurrency(Math.abs(rb))}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {entry.linkedTransactionId ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-positive-soft text-positive text-[9.5px] font-bold">
                          ✓ {entry.paymentMode === 'Cash' ? 'Cash' : (entry.bankAccountName || 'Bank')}
                        </span>
                      ) : entry.entryType !== 'payable' && onLinkEntry ? (
                        <button
                          type="button"
                          onClick={() => onLinkEntry(entry)}
                          className="px-2 py-0.5 rounded-full bg-accent-soft text-accent text-[9.5px] font-bold"
                        >
                          {entry.entryType === 'payment_in' ? '+ Bank' : '− Bank'}
                        </button>
                      ) : null}
                      <span className={`num text-[13.5px] font-semibold ${meta.amtClass}`}>
                        {meta.sign}{formatCurrency(entry.amount)}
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
              })}
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-[12.5px] text-ink-muted">
            No ledger entries yet. Click <span className="font-semibold text-ink">+ Add Transaction</span> above to record the first entry.
          </div>
        )}
      </div>
    </div>
  );
};

export default PartyLedgerPanel;
