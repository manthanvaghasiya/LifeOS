import React from 'react';
import { Phone, MessageCircle, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Card, Badge, Button } from '../../ui/ds';
import { formatCurrency, formatDate } from '../../../utils/helpers';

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

  return (
    <Card
      variant="interactive"
      padding="sm"
      className={`relative flex flex-col justify-between gap-2.5 overflow-hidden transition-all duration-150 ${
        isSelected
          ? 'lg:border-accent/60 lg:bg-accent-soft/35 lg:shadow-elevated'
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
      {/* Crisp active left accent bar on desktop Master-Detail */}
      {isSelected && (
        <span
          aria-hidden="true"
          className="hidden lg:block absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-accent"
        />
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-full font-semibold text-[13px] flex items-center justify-center shrink-0 transition-colors ${
              isSelected
                ? 'lg:bg-accent lg:text-white bg-accent-soft text-accent'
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
  );
};

export default PartyCard;
