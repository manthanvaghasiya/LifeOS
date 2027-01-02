import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Phone, MessageCircle, Pencil, Trash2, CheckCircle2,
  ArrowUpRight, ArrowDownLeft, Check, Loader2, AlertCircle
} from 'lucide-react';
import { Badge } from '../../ui/ds';
import ModalBottomSheet from '../../ui/ModalBottomSheet';
import { formatCurrency, formatDate } from '../../../utils/helpers';
import { Haptics } from '../../../utils/haptics';

const ENTRY_META = {
  receivable: { label: 'Gave / Udhar', align: 'right', tone: 'bg-negative-soft/75 border-negative/25', amtClass: 'text-negative', sign: '+' },
  payment_out: { label: 'Paid Vendor', align: 'right', tone: 'bg-negative-soft/75 border-negative/25', amtClass: 'text-negative', sign: '+' },
  payment_in: { label: 'Got Back', align: 'left', tone: 'bg-positive-soft/75 border-positive/25', amtClass: 'text-positive', sign: '−' },
  payable: { label: 'Owe / Bill', align: 'left', tone: 'bg-positive-soft/75 border-positive/25', amtClass: 'text-positive', sign: '−' },
};

const computeRunning = (entries = []) => {
  const hasServer = entries.length > 0 && typeof entries[0].runningBalance === 'number';
  if (hasServer) return [...entries].sort((a, b) => new Date(a.date) - new Date(b.date));

  const asc = [...entries].sort((a, b) => new Date(a.date) - new Date(b.date));
  let running = 0;
  return asc.map((entry) => {
    const amt = Number(entry.amount) || 0;
    if (entry.entryType === 'receivable' || entry.entryType === 'payment_out') running += amt;
    else running -= amt;
    return { ...entry, runningBalance: Math.round(running * 100) / 100 };
  });
};

/**
 * PartyLedgerDrawer — Mobile-only (< lg) full-height Khatabook Pro passbook push view.
 * Includes sticky party header, chat/passbook-style debit/credit timeline, and a
 * thumb-zone sticky bottom dual action bar (You Gave ₹ / You Got ₹ / Settle).
 */
const PartyLedgerDrawer = ({
  party,
  onClose,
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
  todayKey,
}) => {
  const [composerOpen, setComposerOpen] = useState(false);

  useEffect(() => {
    if (!party) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [party]);

  const balance = Number(party?.balance) || 0;
  const isSettled = Math.abs(balance) <= 0.009;
  const isOverdue =
    !isSettled &&
    party?.nextDueDate &&
    todayKey &&
    new Date(party.nextDueDate).toISOString().split('T')[0] < todayKey;
  const waPhone = (party?.phone || '').replace(/[^\d]/g, '');

  const timeline = useMemo(
    () => computeRunning(party?.entries || []),
    [party?.entries]
  );

  const isPayment = entryForm.entryType === 'payment_in' || entryForm.entryType === 'payment_out';
  const canSyncFinance = entryForm.entryType !== 'payable';

  const openEntryComposer = (nextType) => {
    Haptics.light();
    setEntryForm((prev) => ({
      ...prev,
      entryType: nextType,
      amount: '',
      note: '',
      dueDate: '',
      date: todayKey || prev.date,
      recordInFinance: nextType !== 'payable',
    }));
    setComposerOpen(true);
  };

  const handleSubmitEntry = async (e) => {
    e.preventDefault();
    await onAddEntry(e);
    Haptics.success();
    setComposerOpen(false);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {party && (
        <Motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`${party.name} passbook`}
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 360, damping: 36, mass: 0.85 }}
          className="lg:hidden fixed inset-0 z-[90] bg-canvas flex flex-col will-change-transform"
        >
          {/* Sticky Party Header — Guaranteed visible Edit & Delete on every mobile (320px+) */}
          <header
            className="shrink-0 bg-surface border-b border-line px-3 pb-3 space-y-2.5"
            style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 0.75rem)' }}
          >
            {/* Row 1: Back + Avatar + Name + Always-Visible Edit & Delete */}
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    Haptics.light();
                    onClose?.();
                  }}
                  aria-label="Back to Khata"
                  className="w-10 h-10 -ml-1 rounded-full hover:bg-subtle inline-flex items-center justify-center text-ink shrink-0 active:scale-90 transition-transform"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="w-9 h-9 rounded-full bg-accent text-white font-bold text-[13.5px] flex items-center justify-center shrink-0">
                  {(party.name || '?').trim().charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15.5px] font-bold text-ink truncate leading-tight">
                    {party.name}
                  </h2>
                  <p className="text-[11.5px] text-ink-muted truncate mt-0.5">
                    {party.partyType === 'vendor' ? 'Vendor' : 'Client'}
                    {party.phone ? ` · ${party.phone}` : ''}
                  </p>
                </div>
              </div>

              {/* Edit & Delete ALWAYS stay pinned on Row 1 — never pushed off-screen */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => { Haptics.light(); onEditParty(party); }}
                  aria-label={`Edit ${party.name}`}
                  title="Edit party"
                  className="w-9 h-9 rounded-full bg-subtle border border-line text-ink inline-flex items-center justify-center active:scale-90 transition-transform"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => { Haptics.medium(); onDeleteParty(party._id); }}
                  aria-label={`Delete ${party.name}`}
                  title="Delete party"
                  className="w-9 h-9 rounded-full bg-negative-soft border border-negative/25 text-negative inline-flex items-center justify-center active:scale-90 transition-transform"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Row 2: Balance Pill Strip + Compact Call & WhatsApp Pills */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex-1 min-w-0 px-3.5 py-2 rounded-2xl bg-subtle/80 border border-line flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] font-semibold text-ink-secondary truncate">
                    {isSettled ? 'Settled' : balance > 0 ? "You'll Get" : "You'll Give"}
                  </span>
                  {isOverdue && (
                    <Badge tone="danger">
                      <AlertCircle className="w-3 h-3" />
                      <span className="hidden min-[380px]:inline">Overdue</span>
                    </Badge>
                  )}
                </div>
                <span
                  className={`num text-[17px] font-bold shrink-0 ${
                    isSettled ? 'text-ink-muted' : balance > 0 ? 'text-positive' : 'text-negative'
                  }`}
                >
                  {balance > 0 ? '+' : balance < 0 ? '−' : ''}
                  {formatCurrency(Math.abs(balance))}
                </span>
              </div>

              {party.phone && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={`tel:${party.phone}`}
                    aria-label="Call party"
                    className="w-10 h-10 rounded-2xl bg-accent-soft border border-accent/20 text-accent inline-flex items-center justify-center active:scale-90 transition-transform"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                  <a
                    href={`https://wa.me/${waPhone}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="WhatsApp party"
                    className="w-10 h-10 rounded-2xl bg-positive-soft border border-positive/25 text-positive inline-flex items-center justify-center active:scale-90 transition-transform"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                </div>
              )}
            </div>
          </header>

          {/* Chat / Passbook Chronological Timeline */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-4 space-y-2.5 [-webkit-overflow-scrolling:touch]">
            {timeline.length > 0 ? (
              timeline.map((entry) => {
                const meta = ENTRY_META[entry.entryType] || ENTRY_META.receivable;
                const isRight = meta.align === 'right';
                const rb = Number(entry.runningBalance) || 0;
                return (
                  <div
                    key={entry._id}
                    className={`flex ${isRight ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] min-[400px]:max-w-[82%] rounded-2xl border px-3.5 py-2.5 space-y-1 shadow-xs ${meta.tone} ${
                        isRight ? 'rounded-br-md' : 'rounded-bl-md'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span className={`num text-[17.5px] font-bold leading-tight ${meta.amtClass}`}>
                          {formatCurrency(entry.amount)}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted shrink-0">
                          {meta.label}
                        </span>
                      </div>

                      {entry.note && (
                        <p className="text-[12.5px] text-ink leading-snug break-words">{entry.note}</p>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1 text-[10.5px] text-ink-muted">
                        <span className="num truncate">
                          {formatDate(entry.date)} · Bal {rb > 0 ? '+' : rb < 0 ? '−' : ''}
                          {formatCurrency(Math.abs(rb))}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {entry.linkedTransactionId ? (
                            <span className="px-2 py-0.5 rounded-full bg-positive-soft/80 border border-positive/25 text-positive text-[9.5px] font-bold">
                              ✓ {entry.paymentMode === 'Cash' ? 'Cash' : (entry.bankAccountName || 'Bank')}
                            </span>
                          ) : entry.entryType !== 'payable' && onLinkEntry ? (
                            <button
                              type="button"
                              onClick={() => { Haptics.light(); onLinkEntry(entry); }}
                              className="px-2 py-0.5 rounded-full bg-accent-soft border border-accent/25 text-accent text-[9.5px] font-bold active:scale-95 transition-transform"
                            >
                              {entry.entryType === 'payment_in' ? '+ Bank' : '− Bank'}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => { Haptics.light(); onDeleteEntry(entry._id); }}
                            aria-label="Delete entry"
                            className="w-7 h-7 -mr-1 -my-1 rounded-full bg-surface/65 border border-line/60 text-ink-secondary hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center shrink-0 active:scale-90 transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6">
                <p className="text-[14px] font-semibold text-ink">No entries yet</p>
                <p className="text-[12.5px] text-ink-muted mt-1">
                  Tap &ldquo;You Gave ₹&rdquo; or &ldquo;You Got ₹&rdquo; below to start this passbook.
                </p>
              </div>
            )}
          </div>

          {/* Thumb-Zone Sticky Bottom Dual Action Bar */}
          <div
            className="shrink-0 bg-surface border-t border-line px-3.5 pt-3 space-y-2 shadow-[0_-6px_24px_rgba(15,23,42,0.06)]"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.9rem)' }}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openEntryComposer(party.partyType === 'vendor' ? 'payment_out' : 'receivable')}
                className="h-12 rounded-2xl bg-negative hover:opacity-95 text-white text-[14px] font-bold inline-flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98] transition-all"
              >
                <ArrowUpRight className="w-4 h-4" strokeWidth={2.5} />
                <span>You Gave ₹</span>
              </button>
              <button
                type="button"
                onClick={() => openEntryComposer(party.partyType === 'vendor' ? 'payable' : 'payment_in')}
                className="h-12 rounded-2xl bg-positive hover:opacity-95 text-white text-[14px] font-bold inline-flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98] transition-all"
              >
                <ArrowDownLeft className="w-4 h-4" strokeWidth={2.5} />
                <span>You Got ₹</span>
              </button>
            </div>

            {!isSettled && (
              <button
                type="button"
                onClick={() => {
                  Haptics.light();
                  onOpenSettle(party);
                }}
                className="w-full h-10 rounded-xl bg-accent-soft text-accent text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.985] transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Settle full {formatCurrency(Math.abs(balance))} → Finance</span>
              </button>
            )}
          </div>

          {/* Keyboard-Safe Entry Composer Bottom Sheet */}
          <ModalBottomSheet
            isOpen={composerOpen}
            onClose={() => setComposerOpen(false)}
            title={
              entryForm.entryType === 'payment_in'
                ? 'You Got Payment'
                : entryForm.entryType === 'payment_out'
                ? 'You Paid Vendor'
                : entryForm.entryType === 'payable'
                ? 'Vendor Bill (You Give)'
                : 'You Gave / Billed'
            }
            subtitle={party.name}
            maxHeight="max-h-[90dvh]"
            footer={
              <button
                type="submit"
                form="mobile-khata-entry-form"
                disabled={!entryForm.amount || Number(entryForm.amount) <= 0 || savingEntry}
                className={`w-full h-12 rounded-2xl text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 active:scale-[0.985] transition-all ${
                  entryForm.entryType === 'payment_in' || entryForm.entryType === 'payable'
                    ? 'bg-positive'
                    : 'bg-negative'
                }`}
              >
                {savingEntry ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" strokeWidth={2.5} />}
                <span>Save Entry</span>
              </button>
            }
          >
            <form id="mobile-khata-entry-form" onSubmit={handleSubmitEntry} className="space-y-4">
              <div className="rounded-3xl bg-subtle/80 border border-line focus-within:border-accent px-4 py-4 flex items-center justify-center gap-1">
                <span className="text-[28px] font-bold text-ink-muted">₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  autoFocus
                  required
                  placeholder="0"
                  value={entryForm.amount}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                    setEntryForm((prev) => ({ ...prev, amount: cleaned }));
                  }}
                  className="flex-1 min-w-0 max-w-[200px] bg-transparent text-center text-[34px] min-[380px]:text-[38px] leading-none font-bold num text-ink outline-none placeholder:text-ink-muted/40"
                />
              </div>

              <div className={`grid gap-2.5 ${!isPayment ? 'grid-cols-1 min-[360px]:grid-cols-2' : 'grid-cols-1'}`}>
                <input
                  type="date"
                  value={entryForm.date}
                  onChange={(e) => setEntryForm((prev) => ({ ...prev, date: e.target.value }))}
                  aria-label="Entry date"
                  className="h-12 px-3.5 rounded-2xl bg-surface border border-line text-[14px] num font-medium text-ink outline-none focus:border-accent"
                />
                {!isPayment && (
                  <input
                    type="date"
                    value={entryForm.dueDate}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                    aria-label="Due date"
                    placeholder="Due date"
                    className="h-12 px-3.5 rounded-2xl bg-surface border border-line text-[14px] num font-medium text-ink outline-none focus:border-accent"
                  />
                )}
              </div>

              <input
                type="text"
                placeholder="Note (Invoice #, milestone, ref...)"
                value={entryForm.note}
                onChange={(e) => setEntryForm((prev) => ({ ...prev, note: e.target.value }))}
                className="w-full h-12 px-4 rounded-2xl bg-surface border border-line text-[15px] text-ink placeholder:text-ink-muted outline-none focus:border-accent"
              />

              {canSyncFinance && (
                <div className="p-3.5 rounded-2xl bg-subtle/70 border border-line space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                    {entryForm.entryType === 'payment_in' ? 'Received Into Account' : 'Paid From Account'}
                  </div>

                  <div className="grid grid-cols-3 p-1 rounded-2xl bg-surface border border-line h-11 gap-0.5">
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
                            Haptics.selection();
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
                          className={`rounded-xl text-[12.5px] font-semibold transition-colors ${
                            active ? 'bg-accent text-white shadow-xs' : 'text-ink-muted'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {entryForm.recordInFinance && entryForm.paymentMode === 'Bank' && bankAccounts.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {bankAccounts.map((bank) => {
                        const selected = (entryForm.bankAccountName || bankAccounts[0]) === bank;
                        return (
                          <button
                            key={bank}
                            type="button"
                            onClick={() => {
                              Haptics.selection();
                              setEntryForm((prev) => ({ ...prev, bankAccountName: bank }));
                            }}
                            className={`shrink-0 min-h-[42px] px-4 rounded-2xl text-[13px] font-semibold border transition-all ${
                              selected
                                ? 'bg-accent-soft border-accent text-accent shadow-xs'
                                : 'bg-surface border-line text-ink-secondary'
                            }`}
                          >
                            {bank}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className={`text-[12px] font-medium ${
                    !entryForm.recordInFinance
                      ? 'text-ink-muted'
                      : entryForm.entryType === 'payment_in'
                      ? 'text-positive'
                      : 'text-negative'
                  }`}>
                    {!entryForm.recordInFinance
                      ? 'Khata only — no bank or cash balance changes.'
                      : entryForm.entryType === 'payment_in'
                      ? `↑ Adds ${entryForm.amount ? formatCurrency(entryForm.amount) : 'amount'} to ${entryForm.paymentMode === 'Cash' ? 'Cash' : (entryForm.bankAccountName || bankAccounts[0] || 'Bank')}.`
                      : `↓ Deducts ${entryForm.amount ? formatCurrency(entryForm.amount) : 'amount'} from ${entryForm.paymentMode === 'Cash' ? 'Cash' : (entryForm.bankAccountName || bankAccounts[0] || 'Bank')}.`}
                  </p>
                </div>
              )}
            </form>
          </ModalBottomSheet>
        </Motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default PartyLedgerDrawer;
