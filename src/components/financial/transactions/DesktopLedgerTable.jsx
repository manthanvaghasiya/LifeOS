import React from 'react';
import { Pencil, Trash2, ArrowRight, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Badge } from '../../ui/ds';
import { formatCurrency, formatDate } from '../../../utils/helpers';
import {
  getTransactionFlowForSource,
  getTransactionScope,
} from '../../../utils/transactionFilters';

const DesktopLedgerTable = ({ items = [], selectedSource = 'all', onEdit, onDelete }) => (
  <div className="hidden md:block overflow-x-auto max-h-[64vh]">
    <table className="w-full text-left border-collapse">
      <thead className="sticky top-0 z-10 bg-surface border-b border-line">
        <tr className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          <th className="py-3 pl-5 pr-3">Date</th>
          <th className="py-3 px-3">Transaction</th>
          <th className="py-3 px-3">Category</th>
          <th className="py-3 px-3">Account</th>
          <th className="py-3 px-3 text-right">Amount</th>
          <th className="py-3 pl-3 pr-5 text-right w-24">Actions</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {items.map((t) => {
          const scope = getTransactionScope(t);
          const source = t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank');
          const dest =
            t.type === 'transfer'
              ? t.transferTo === 'Bank'
                ? t.transferToAccountName || 'Bank'
                : t.transferTo || t.category
              : null;

          const flow = selectedSource !== 'all' ? getTransactionFlowForSource(t, selectedSource) : null;
          const isIn = flow ? flow === 'inflow' : t.type === 'income';
          const isOut = flow ? flow === 'outflow' : t.type === 'expense';
          const amtClass = isIn ? 'text-positive' : isOut ? 'text-negative' : 'text-ink';
          const sign = isIn ? '+' : isOut ? '−' : '';

          return (
            <tr key={t._id} className="group hover:bg-subtle/50 transition-colors">
              <td className="py-3 pl-5 pr-3 num text-[12.5px] text-ink-secondary whitespace-nowrap">
                {formatDate(t.date)}
              </td>

              <td className="py-3 px-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-lg inline-flex items-center justify-center shrink-0 ${
                      t.type === 'income'
                        ? 'bg-positive-soft text-positive'
                        : t.type === 'expense'
                        ? 'bg-negative-soft text-negative'
                        : 'bg-accent-soft text-accent'
                    }`}
                  >
                    {t.type === 'income' ? (
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                    ) : t.type === 'expense' ? (
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium text-ink truncate max-w-[260px]">
                      {t.title}
                    </div>
                    {scope === 'business' && (
                      <span className="text-[10.5px] font-medium text-warning">Business</span>
                    )}
                  </div>
                </div>
              </td>

              <td className="py-3 px-3 whitespace-nowrap">
                <Badge tone="neutral">{t.investmentType || t.category}</Badge>
              </td>

              <td className="py-3 px-3 text-[12.5px] text-ink-secondary whitespace-nowrap">
                {dest ? (
                  <span className="inline-flex items-center gap-1">
                    {source} <ArrowRight className="w-3 h-3 text-ink-muted" /> {dest}
                  </span>
                ) : (
                  source
                )}
              </td>

              <td className={`py-3 px-3 text-right num text-[13.5px] font-semibold whitespace-nowrap ${amtClass}`}>
                {sign}
                {formatCurrency(t.amount)}
              </td>

              <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                <div className="inline-flex items-center gap-1 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => onEdit?.(t)}
                    aria-label="Edit transaction"
                    className="w-7 h-7 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle inline-flex items-center justify-center"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete?.(t._id)}
                    aria-label="Delete transaction"
                    className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

export default DesktopLedgerTable;
