import React from 'react';
import { Pencil, Copy, Trash2, ArrowRight, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Badge } from '../../ui/ds';
import { formatCurrency, formatDate } from '../../../utils/helpers';
import {
  getTransactionFlowForSource,
  getTransactionScope,
} from '../../../utils/transactionFilters';

const DesktopLedgerTable = ({ items = [], selectedSource = 'all', onEdit, onDuplicate, onDelete }) => (
  <div className="hidden md:block overflow-x-auto max-h-[64vh]">
    <table className="w-full text-left border-collapse">
      <thead className="sticky top-0 z-10 bg-white/75 dark:bg-[#161E30]/75 backdrop-blur-xl border-b border-line/70">
        <tr className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          <th className="py-3 pl-5 pr-3 whitespace-nowrap">Date</th>
          <th className="py-3 px-3">Transaction</th>
          <th className="py-3 px-3 whitespace-nowrap">Category</th>
          <th className="py-3 px-3 whitespace-nowrap">Account</th>
          <th className="py-3 px-3 text-right whitespace-nowrap">Amount</th>
          <th className="py-3 pl-3 pr-5 text-right w-28 whitespace-nowrap">Actions</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line/60">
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
            <tr
              key={t._id}
              className="group h-[52px] hover:bg-accent/[0.045] dark:hover:bg-white/[0.04] transition-colors duration-150"
            >
              <td className="py-2.5 pl-5 pr-3 num text-[12.5px] font-medium text-ink-secondary whitespace-nowrap">
                {formatDate(t.date)}
              </td>

              <td className="py-2.5 px-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] ${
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
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      title={t.title}
                      className="text-[13.5px] font-medium text-ink truncate max-w-[280px]"
                    >
                      {t.title}
                    </span>
                    {scope === 'business' && (
                      <span className="px-1.5 py-0.5 rounded bg-warning-soft text-warning text-[9.5px] font-semibold uppercase shrink-0">
                        Biz
                      </span>
                    )}
                  </div>
                </div>
              </td>

              <td className="py-2.5 px-3 whitespace-nowrap">
                <Badge tone="neutral">{t.investmentType || t.category}</Badge>
              </td>

              <td className="py-2.5 px-3 whitespace-nowrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-subtle/80 text-[12px] font-medium text-ink-secondary">
                  {dest ? (
                    <>
                      {source} <ArrowRight className="w-3 h-3 text-ink-muted" /> {dest}
                    </>
                  ) : (
                    source
                  )}
                </span>
              </td>

              <td className={`py-2.5 px-3 text-right num text-[13.5px] font-semibold whitespace-nowrap ${amtClass}`}>
                {sign}
                {formatCurrency(t.amount)}
              </td>

              <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                <div className="inline-flex items-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
                  <button
                    type="button"
                    onClick={() => onEdit?.(t)}
                    title="Edit"
                    aria-label={`Edit ${t.title}`}
                    className="w-7 h-7 rounded-lg text-ink-muted hover:text-accent hover:bg-surface inline-flex items-center justify-center transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {onDuplicate && (
                    <button
                      type="button"
                      onClick={() => onDuplicate(t)}
                      title="Duplicate"
                      aria-label={`Duplicate ${t.title}`}
                      className="w-7 h-7 rounded-lg text-ink-muted hover:text-accent hover:bg-surface inline-flex items-center justify-center transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete?.(t._id)}
                    title="Delete"
                    aria-label={`Delete ${t.title}`}
                    className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center transition-colors"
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
