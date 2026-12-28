import React from 'react';
import { Phone, MessageCircle, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Card, Badge, Button } from '../../ui/ds';
import { formatCurrency, formatDate } from '../../../utils/helpers';

const PartyCard = ({ party, todayKey, onOpenLedger, onSettle }) => {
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
      padding="md"
      className="flex flex-col justify-between gap-3.5"
      onClick={() => onOpenLedger(party)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-accent-soft text-accent font-semibold text-[14px] flex items-center justify-center shrink-0">
            {(party.name || '?').trim().charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-ink truncate">{party.name}</h3>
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
          <div className={`num text-[17px] font-semibold leading-tight ${balanceTone}`}>
            {balance > 0 ? '+' : balance < 0 ? '−' : ''}
            {formatCurrency(Math.abs(balance))}
          </div>
          <div className="text-[10.5px] text-ink-muted mt-0.5">
            {isSettled ? 'Clear' : balance > 0 ? "You'll get" : "You'll give"}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-line">
        <div className="flex items-center gap-2 min-w-0 text-[11.5px] text-ink-muted">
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
