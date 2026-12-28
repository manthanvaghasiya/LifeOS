import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ArrowRight, Pencil, Trash2 } from 'lucide-react';
import { ResponsiveModal, Button, Badge } from '../../ui/ds';
import { formatCurrency, formatDate } from '../../../utils/helpers';
import {
  getTxDateKey,
  getTransactionFlowForSource,
  getTransactionScope,
} from '../../../utils/transactionFilters';

const getDateHeading = (key) => {
  const today = getTxDateKey(new Date());
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  if (key === today) return 'Today';
  if (key === getTxDateKey(yest)) return 'Yesterday';
  return formatDate(`${key}T00:00:00`);
};

/**
 * MobileWalletList — Apple Wallet / Cred-style grouped-by-date transaction rows
 * with tap-to-open bottom sheet for edit/delete.
 */
const MobileWalletList = ({ items = [], selectedSource = 'all', onEdit, onDelete }) => {
  const [selected, setSelected] = useState(null);

  const grouped = useMemo(() => {
    const map = {};
    items.forEach((t) => {
      const key = getTxDateKey(t.date) || 'other';
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    return Object.entries(map);
  }, [items]);

  return (
    <div className="md:hidden divide-y divide-line">
      {grouped.map(([dateKey, txList]) => (
        <div key={dateKey}>
          <div className="px-4 py-2 bg-subtle/60 text-[11px] font-semibold uppercase tracking-wide text-ink-muted sticky top-0">
            {getDateHeading(dateKey)}
          </div>
          <div className="divide-y divide-line">
            {txList.map((t) => {
              const source = t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank');
              const flow = selectedSource !== 'all' ? getTransactionFlowForSource(t, selectedSource) : null;
              const isIn = flow ? flow === 'inflow' : t.type === 'income';
              const isOut = flow ? flow === 'outflow' : t.type === 'expense';
              const amtClass = isIn ? 'text-positive' : isOut ? 'text-negative' : 'text-ink';
              const sign = isIn ? '+' : isOut ? '−' : '';

              return (
                <button
                  key={t._id}
                  type="button"
                  onClick={() => setSelected(t)}
                  className="w-full px-4 py-3 flex items-center gap-3 text-left active:bg-subtle/70 transition-colors"
                >
                  <span
                    className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
                      t.type === 'income'
                        ? 'bg-positive-soft text-positive'
                        : t.type === 'expense'
                        ? 'bg-negative-soft text-negative'
                        : 'bg-accent-soft text-accent'
                    }`}
                  >
                    {t.type === 'income' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : t.type === 'expense' ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-medium text-ink truncate">{t.title}</div>
                    <div className="text-[11.5px] text-ink-muted truncate mt-0.5">
                      {t.category} · {source}
                      {getTransactionScope(t) === 'business' ? ' · Biz' : ''}
                    </div>
                  </div>

                  <span className={`num text-[13.5px] font-semibold shrink-0 ${amtClass}`}>
                    {sign}
                    {formatCurrency(t.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <ResponsiveModal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Transaction'}
        subtitle={selected ? formatDate(selected.date) : ''}
        size="sm"
      >
        {selected && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-subtle/70 flex items-center justify-between">
              <span className="text-[12px] text-ink-secondary">Amount</span>
              <span className="num text-[22px] font-semibold text-ink">
                {formatCurrency(selected.amount)}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="neutral">{selected.type}</Badge>
              <Badge tone="accent">{selected.category}</Badge>
              <Badge tone="outline">
                {selected.paymentMode === 'Bank' ? (selected.bankAccountName || 'Bank') : selected.paymentMode}
              </Badge>
              <Badge tone={getTransactionScope(selected) === 'business' ? 'warning' : 'neutral'}>
                {getTransactionScope(selected)}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Button
                variant="secondary"
                leftIcon={Pencil}
                onClick={() => {
                  const target = selected;
                  setSelected(null);
                  onEdit?.(target);
                }}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                leftIcon={Trash2}
                onClick={() => {
                  const id = selected._id;
                  setSelected(null);
                  onDelete?.(id);
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
};

export default MobileWalletList;
