import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight, ArrowDownLeft, ArrowLeftRight, ChevronRight, Receipt,
  Pencil, Copy, Trash2,
} from 'lucide-react';
import ModalBottomSheet from '../../../ui/ModalBottomSheet';
import { Badge } from '../../../ui/ds';
import { formatCurrency, formatDate } from '../../../../utils/helpers';
import { Haptics } from '../../../../utils/haptics';

const toLocalKey = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatShortDay = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const TodayTransactionsCard = ({
  transactions = [],
  todayStr,
  privacyBlur = false,
  onEdit,
  onDuplicate,
  onDelete,
}) => {
  const [selected, setSelected] = useState(null);

  const blurCls = privacyBlur
    ? 'blur-[5px] select-none transition-[filter] duration-200'
    : 'transition-[filter] duration-200';

  const { todayList, todaySpent, todayEarned, displayList, showingRecent } = useMemo(() => {
    const sorted = [...transactions]
      .filter((t) => !t.excludeFromBalance && !t.isCapex && !t.projectId)
      .sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));

    const todays = sorted.filter((t) => toLocalKey(t.date) === todayStr);
    const spent = todays
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const earned = todays
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);

    const showingRecentFlag = todays.length === 0 && sorted.length > 0;
    return {
      todayList: todays,
      todaySpent: spent,
      todayEarned: earned,
      displayList: showingRecentFlag ? sorted.slice(0, 4) : todays.slice(0, 5),
      showingRecent: showingRecentFlag,
    };
  }, [transactions, todayStr]);

  return (
    <section
      aria-label="Daily transactions"
      className="mx-5 bg-white dark:bg-[#141926] rounded-[24px] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] shadow-[0_1px_2px_rgba(11,15,25,0.03),0_12px_28px_-12px_rgba(11,15,25,0.08)] overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 pt-3.5 pb-3 flex items-center justify-between gap-2 border-b border-[#0B0F19]/[0.05] dark:border-white/[0.06]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-muted">
              {showingRecent ? 'Recent Activity' : "Today's Transactions"}
            </span>
            {todayList.length > 0 && (
              <span className="num px-1.5 py-[1px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[10px] font-bold text-[#0B0F19] dark:text-white">
                {todayList.length}
              </span>
            )}
          </div>
          {!showingRecent && (todaySpent > 0 || todayEarned > 0) && (
            <div className={`num flex items-center gap-2 text-[11.5px] font-semibold mt-0.5 ${blurCls}`}>
              {todaySpent > 0 && (
                <span className="text-[#EF4444] dark:text-rose-400">
                  −{formatCurrency(todaySpent)} out
                </span>
              )}
              {todayEarned > 0 && (
                <span className="text-[#059669] dark:text-emerald-400">
                  +{formatCurrency(todayEarned)} in
                </span>
              )}
            </div>
          )}
        </div>

        <Link
          to="/transactions"
          onClick={() => Haptics.light()}
          className="text-[12px] font-semibold text-ink-muted hover:text-[#0B0F19] dark:hover:text-white inline-flex items-center gap-0.5 shrink-0"
        >
          <span>Ledger</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Interactive Rows — tap any row to Edit / Copy / Delete right from Home! */}
      {displayList.length === 0 ? (
        <div className="px-4 py-7 flex flex-col items-center text-center">
          <div className="w-9 h-9 rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-ink-muted inline-flex items-center justify-center mb-2">
            <Receipt className="w-4 h-4" />
          </div>
          <p className="text-[13px] font-semibold text-[#0B0F19] dark:text-white">
            No transactions yet today
          </p>
          <p className="text-[11.5px] text-ink-muted mt-0.5">
            Tap + below to log your first expense or income.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#0B0F19]/[0.05] dark:divide-white/[0.06]">
          {showingRecent && (
            <div className="px-4 py-2 bg-[#F8F9FB]/70 dark:bg-white/[0.02] text-[11px] font-medium text-ink-muted">
              Tap any entry to Edit or Delete
            </div>
          )}
          {displayList.map((tx) => {
            const isIncome = tx.type === 'income';
            const isTransfer = tx.type === 'transfer';
            const Icon = isIncome ? ArrowDownLeft : isTransfer ? ArrowLeftRight : ArrowUpRight;
            const source = tx.paymentMode === 'Bank'
              ? (tx.bankAccountName || 'Bank')
              : (tx.paymentMode || 'Cash');

            return (
              <button
                key={tx._id}
                type="button"
                onClick={() => {
                  Haptics.light();
                  setSelected(tx);
                }}
                className="w-full px-4 py-3 flex items-center gap-3 text-left active:bg-[#F4F5F8]/70 dark:active:bg-white/[0.03] transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19] dark:text-white inline-flex items-center justify-center shrink-0">
                  <Icon
                    className={`w-4 h-4 ${
                      isIncome
                        ? 'text-[#059669] dark:text-emerald-400'
                        : isTransfer
                        ? 'text-ink-muted'
                        : 'text-[#0B0F19] dark:text-white'
                    }`}
                    strokeWidth={2.2}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white truncate">
                    {tx.title || tx.category}
                  </div>
                  <div className="text-[11.5px] text-ink-muted truncate mt-0.5">
                    {tx.category} · {source}
                    {showingRecent && tx.date ? ` · ${formatShortDay(tx.date)}` : ''}
                  </div>
                </div>

                <div
                  className={`num text-[13.5px] font-bold shrink-0 ${
                    isIncome
                      ? 'text-[#059669] dark:text-emerald-400'
                      : isTransfer
                      ? 'text-ink-muted'
                      : 'text-[#0B0F19] dark:text-white'
                  } ${blurCls}`}
                >
                  {isIncome ? '+' : isTransfer ? '' : '−'}
                  {formatCurrency(Number(tx.amount) || 0)}
                </div>
              </button>
            );
          })}

          {!showingRecent && todayList.length > 5 && (
            <Link
              to="/transactions"
              onClick={() => Haptics.light()}
              className="block px-4 py-2.5 text-center text-[12px] font-semibold text-ink-muted active:bg-[#F4F5F8] dark:active:bg-white/[0.04]"
            >
              View {todayList.length - 5} more today →
            </Link>
          )}
        </div>
      )}

      {/* Mobile Home Transaction Edit / Copy / Delete Sheet */}
      <ModalBottomSheet
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Transaction'}
        subtitle={selected ? formatDate(selected.date) : ''}
        maxHeight="max-h-[80dvh]"
      >
        {selected && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-subtle/80 border border-line flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Amount
                </div>
                <div
                  className={`num text-[28px] font-bold leading-tight mt-0.5 ${
                    selected.type === 'income'
                      ? 'text-positive'
                      : selected.type === 'expense'
                      ? 'text-ink'
                      : 'text-accent'
                  }`}
                >
                  {selected.type === 'income' ? '+' : selected.type === 'expense' ? '−' : ''}
                  {formatCurrency(selected.amount)}
                </div>
              </div>
              <Badge tone={selected.type === 'income' ? 'success' : selected.type === 'expense' ? 'danger' : 'accent'}>
                {selected.type}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge tone="neutral">{selected.category}</Badge>
              <Badge tone="outline">
                {selected.paymentMode === 'Bank' ? (selected.bankAccountName || 'Bank') : (selected.paymentMode || 'Cash')}
              </Badge>
              {selected.scope && <Badge tone={selected.scope === 'business' ? 'warning' : 'neutral'}>{selected.scope}</Badge>}
              {selected.investmentType && <Badge tone="accent">{selected.investmentType}</Badge>}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  Haptics.light();
                  const target = selected;
                  setSelected(null);
                  onEdit?.(target);
                }}
                className="min-h-[48px] rounded-2xl bg-subtle border border-line text-ink text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
              >
                <Pencil className="w-4 h-4" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  Haptics.light();
                  const target = selected;
                  setSelected(null);
                  onDuplicate?.(target);
                }}
                className="min-h-[48px] rounded-2xl bg-subtle border border-line text-ink text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
              >
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  Haptics.medium();
                  const target = selected;
                  setSelected(null);
                  onDelete?.(target._id);
                }}
                className="min-h-[48px] rounded-2xl bg-negative-soft border border-negative/25 text-negative text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}
      </ModalBottomSheet>
    </section>
  );
};

export default TodayTransactionsCard;
