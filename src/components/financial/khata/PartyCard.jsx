import React from 'react';
import { Phone, MessageCircle, AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react';
import { Card, Badge, Button } from '../../ui/ds';
import InkWell from '../../ui/InkWell';
import { formatCurrency, formatDate } from '../../../utils/helpers';

const getLastActivityLabel = (party) => {
  const entries = party?.entries;
  if (Array.isArray(entries) && entries.length > 0) {
    const latest = entries.reduce((best, cur) => {
      const t = new Date(cur.date).getTime();
      return t > best ? t : best;
    }, 0);
    if (latest > 0) return formatDate(new Date(latest));
  }
  if (party?.updatedAt) return formatDate(party.updatedAt);
  return party?.partyType === 'vendor' ? 'Vendor' : 'Client';
};

const PartyCard = ({ party, todayKey, isSelected = false, onOpenLedger, onSettle }) => {
  const balance = Number(party.balance) || 0;
  const isSettled = Math.abs(balance) <= 0.009;
  const isOverdue =
    !isSettled &&
    party.nextDueDate &&
    new Date(party.nextDueDate).toISOString().split('T')[0] < todayKey;
  const waPhone = (party.phone || '').replace(/[^\d]/g, '');

  const balanceTone = isSettled
    ? 'text-ink-muted'
    : balance > 0
    ? 'text-positive'
    : 'text-negative';

  const avatarTone = isSettled
    ? 'bg-subtle text-ink-secondary'
    : balance > 0
    ? 'bg-positive-soft text-positive'
    : 'bg-negative-soft text-negative';

  return (
    <>
      {/* Mobile Native 64px List Tile (< lg) */}
      <InkWell
        haptic="light"
        onClick={() => onOpenLedger(party)}
        className="lg:hidden w-full min-h-[64px] px-3.5 py-2.5 flex items-center gap-3 text-left bg-surface"
      >
        <div
          className={`w-10 h-10 rounded-full font-bold text-[14px] flex items-center justify-center shrink-0 ${avatarTone}`}
        >
          {(party.name || '?').trim().charAt(0).toUpperCase()}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[14.5px] font-semibold text-ink truncate">{party.name}</span>
            {isOverdue && (
              <span className="w-2 h-2 rounded-full bg-negative shrink-0" title="Overdue" />
            )}
          </div>
          <div className="text-[12px] text-ink-muted truncate mt-0.5">
            {isOverdue && party.nextDueDate
              ? `Due ${formatDate(party.nextDueDate)}`
              : getLastActivityLabel(party)}
            {party.partyType === 'vendor' ? ' · Vendor' : ''}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="text-right">
            <div className={`num text-[15px] font-bold leading-tight ${balanceTone}`}>
              {balance > 0 ? '+' : balance < 0 ? '−' : ''}
              {formatCurrency(Math.abs(balance))}
            </div>
            <div className="text-[10.5px] font-medium text-ink-muted mt-0.5">
              {isSettled ? 'Settled' : balance > 0 ? "You'll get" : "You'll give"}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-ink-muted/60 shrink-0" />
        </div>
      </InkWell>

      {/* Desktop Master-Detail Card (lg+) — UNTOUCHED */}
      <Card
        variant="interactive"
        padding="sm"
        className={`hidden lg:flex relative flex-col justify-between gap-2.5 overflow-hidden transition-all duration-150 ${
          isSelected
            ? 'border-accent/60 bg-accent-soft/35 shadow-elevated'
            : ''
        }`}
        onClick={() => onOpenLedger(party)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenLedger(party);
          }
        }}
        aria-selected={isSelected || undefined}
      >
        {isSelected && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-accent"
          />
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-full font-semibold text-[13px] flex items-center justify-center shrink-0 transition-colors ${
                isSelected
                  ? 'bg-accent text-white'
                  : 'bg-accent-soft text-accent'
              }`}
            >
              {(party.name || '?').trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-semibold text-ink truncate">{party.name}</h3>
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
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
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className={`num text-[15.5px] font-semibold leading-tight ${balanceTone}`}>
              {balance > 0 ? '+' : balance < 0 ? '−' : ''}
              {formatCurrency(Math.abs(balance))}
            </div>
            <div className="text-[10.5px] text-ink-muted mt-0.5">
              {isSettled ? 'Clear' : balance > 0 ? "You'll get" : "You'll give"}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/80">
          <div className="flex items-center gap-2.5 min-w-0 text-[11.5px] text-ink-muted">
            {party.phone ? (
              <>
                <a
                  href={`tel:${party.phone}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-accent hover:underline"
                >
                  <Phone className="w-3 h-3" /> Call
                </a>
                <a
                  href={`https://wa.me/${waPhone}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-positive hover:underline"
                >
                  <MessageCircle className="w-3 h-3" /> WA
                </a>
              </>
            ) : party.nextDueDate && !isSettled ? (
              <span className="num">Due {formatDate(party.nextDueDate)}</span>
            ) : (
              <span className="truncate">{party.notes || 'No contact note'}</span>
            )}
            {party.phone && party.nextDueDate && !isSettled && (
              <span className="num text-[11px] text-ink-muted hidden sm:inline truncate">
                · Due {formatDate(party.nextDueDate)}
              </span>
            )}
          </div>

          {!isSettled && (
            <Button
              size="sm"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation();
                onSettle(party);
              }}
            >
              Settle
            </Button>
          )}
        </div>
      </Card>
    </>
  );
};

export default PartyCard;
