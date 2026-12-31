import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft, ArrowUpRight, ArrowRight, Pencil, Trash2, Copy,
  Utensils, Car, ShoppingBag, Zap, HeartPulse, TrendingUp, Receipt,
} from 'lucide-react';
import { Badge } from '../../ui/ds';
import ModalBottomSheet from '../../ui/ModalBottomSheet';
import InkWell from '../../ui/InkWell';
import { formatCurrency, formatDate } from '../../../utils/helpers';
import { Haptics } from '../../../utils/haptics';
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
  if (!key || key === 'other') return 'Other';
  const d = new Date(`${key}T00:00:00`);
  if (Number.isNaN(d.getTime())) return key;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const getCategoryVisual = (t) => {
  if (t.type === 'transfer') {
    return { icon: ArrowRight, bg: 'bg-accent-soft text-accent' };
  }
  const cat = (t.category || '').toLowerCase();
  if (/food|dining|meal|lunch|dinner|cafe|coffee|grocery|groceries|swiggy|zomato/.test(cat)) {
    return { icon: Utensils, bg: 'bg-amber-500/12 text-amber-600 dark:text-amber-400' };
  }
  if (/travel|fuel|petrol|diesel|cab|uber|ola|transport|commute|auto/.test(cat)) {
    return { icon: Car, bg: 'bg-sky-500/12 text-sky-600 dark:text-sky-400' };
  }
  if (/shop|clothes|amazon|flipkart|gadget|purchase/.test(cat)) {
    return { icon: ShoppingBag, bg: 'bg-violet-500/12 text-violet-600 dark:text-violet-400' };
  }
  if (/bill|utility|utilities|electric|rent|recharge|internet|wifi|phone/.test(cat)) {
    return { icon: Zap, bg: 'bg-warning-soft text-warning' };
  }
  if (/health|medical|doctor|gym|medicine|fitness/.test(cat)) {
    return { icon: HeartPulse, bg: 'bg-negative-soft text-negative' };
  }
  if (/invest|sip|ipo|stock|mutual|gold|fd|crypto/.test(cat)) {
    return { icon: TrendingUp, bg: 'bg-accent-soft text-accent' };
  }
  if (t.type === 'income') {
    return { icon: ArrowDownLeft, bg: 'bg-positive-soft text-positive' };
  }
  if (t.type === 'expense') {
    return { icon: ArrowUpRight, bg: 'bg-negative-soft text-negative' };
  }
  return { icon: Receipt, bg: 'bg-subtle text-ink-secondary' };
};

/**
 * MobileWalletList — Apple Wallet / Cred-style grouped-by-date transaction cards
 * with sticky date headings, daily net subtotals, tinted 40px category circles,
 * InkWell ripples, and a native tap-to-open detail/action bottom sheet.
 */
const MobileWalletList = ({ items = [], selectedSource = 'all', onEdit, onDuplicate, onDelete }) => {
  const [selected, setSelected] = useState(null);

  const grouped = useMemo(() => {
    const map = {};
    items.forEach((t) => {
      const key = getTxDateKey(t.date) || 'other';
      if (!map[key]) map[key] = { list: [], net: 0 };
      map[key].list.push(t);
      const flow = selectedSource !== 'all' ? getTransactionFlowForSource(t, selectedSource) : null;
      if (flow === 'inflow' || (!flow && t.type === 'income')) map[key].net += Number(t.amount) || 0;
      else if (flow === 'outflow' || (!flow && t.type === 'expense')) map[key].net -= Number(t.amount) || 0;
    });
    return Object.entries(map);
  }, [items, selectedSource]);

  return (
    <div className="md:hidden bg-subtle/30 pb-2">
      {grouped.map(([dateKey, group]) => (
        <div key={dateKey}>
          {/* Sticky Date Heading + Daily Net Subtotal */}
          <div className="sticky top-0 z-10 px-4 py-2 bg-canvas/90 backdrop-blur-md flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-ink-muted">
              {getDateHeading(dateKey)}
            </span>
            <span
              className={`num text-[11.5px] font-semibold ${
                group.net > 0 ? 'text-positive' : group.net < 0 ? 'text-negative' : 'text-ink-muted'
              }`}
            >
              {group.net > 0 ? '+' : group.net < 0 ? '−' : ''}
              {formatCurrency(Math.abs(group.net))}
            </span>
          </div>

          {/* Elevated Grouped Card List */}
          <div className="mx-3 mb-2 rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] overflow-hidden divide-y divide-[#EEF0F6] dark:divide-[#28324E] shadow-[0_10px_28px_-8px_rgba(26,33,56,0.07)]">
            {group.list.map((t) => {
              const source = t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank');
              const flow = selectedSource !== 'all' ? getTransactionFlowForSource(t, selectedSource) : null;
              const isIn = flow ? flow === 'inflow' : t.type === 'income';
              const isOut = flow ? flow === 'outflow' : t.type === 'expense';
              const amtClass = isIn ? 'text-positive' : isOut ? 'text-ink' : 'text-accent';
              const sign = isIn ? '+' : isOut ? '−' : '';
              const visual = getCategoryVisual(t);
              const IconComp = visual.icon;
              const isBiz = getTransactionScope(t) === 'business';

              return (
                <InkWell
                  key={t._id}
                  haptic="light"
                  onClick={() => setSelected(t)}
                  className="w-full min-h-[64px] px-3.5 py-3 flex items-center gap-3 text-left"
                >
                  <span
                    className={`w-10 h-10 rounded-[14px] inline-flex items-center justify-center shrink-0 ${visual.bg}`}
                  >
                    <IconComp className="w-[18px] h-[18px]" strokeWidth={2.1} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] font-semibold text-ink truncate leading-tight">
                      {t.title}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 min-w-0">
                      <span className="text-[12px] text-ink-muted truncate">
                        {t.category} · {source}
                      </span>
                      {isBiz && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-warning-soft text-warning text-[9.5px] font-bold uppercase leading-none">
                          Biz
                        </span>
                      )}
                    </div>
                  </div>

                  <span className={`num text-[14.5px] font-bold shrink-0 ${amtClass}`}>
                    {sign}
                    {formatCurrency(t.amount)}
                  </span>
                </InkWell>
              );
            })}
          </div>
        </div>
      ))}

      {/* Native Detail & Action Bottom Sheet */}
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
                {selected.paymentMode === 'Bank' ? (selected.bankAccountName || 'Bank') : selected.paymentMode}
              </Badge>
              <Badge tone={getTransactionScope(selected) === 'business' ? 'warning' : 'neutral'}>
                {getTransactionScope(selected)}
              </Badge>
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
                  const id = selected._id;
                  setSelected(null);
                  onDelete?.(id);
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
    </div>
  );
};

export default MobileWalletList;
