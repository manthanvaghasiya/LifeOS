import React, { useState } from 'react';
import { Sun, Moon, Sparkles, Mic, Loader2, Zap } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/helpers';
import { Haptics } from '../../utils/haptics';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';

const getLocalToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * DailySpeedDock — Ultra-compact 1-tap launch strip for both Desktop & Mobile Home:
 * 1) Morning Briefing / Night Check-In wizard trigger
 * 2) AI Voice / Multi-Add trigger
 * 3) Auto-learned 1-tap Favorite Quick Chips (0-typing transaction logging!)
 */
const DailySpeedDock = ({
  quickChips = [],
  uncheckedCount = 0,
  onOpenCheckin,
  onOpenAiCapture,
  onTransactionCreated,
  mobile = false,
}) => {
  const toast = useToast();
  const { blurCls } = usePrivacyBlur();
  const [busyChipId, setBusyChipId] = useState(null);
  const isEvening = new Date().getHours() >= 17;

  const logChip = async (chip) => {
    if (busyChipId) return;
    setBusyChipId(chip.id);
    Haptics.medium();
    try {
      const res = await API.post('/transactions', {
        title: chip.title,
        amount: Number(chip.amount),
        type: chip.type || 'expense',
        scope: chip.scope || 'personal',
        category: chip.category || 'Other',
        paymentMode: chip.paymentMode || 'Bank',
        bankAccountName: chip.paymentMode === 'Bank' ? (chip.bankAccountName || null) : null,
        date: getLocalToday(),
      });
      Haptics.success();
      toast.success(`Logged ${chip.title} · ${formatCurrency(chip.amount)}`);
      onTransactionCreated?.(res.data);
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction', data: res.data } }));
    } catch {
      toast.error(`Could not log ${chip.title}.`);
    } finally {
      setBusyChipId(null);
    }
  };

  return (
    <div
      className={
        mobile
          ? 'px-5 space-y-2'
          : 'bento-card px-4 py-3 flex items-center justify-between gap-3 flex-wrap'
      }
    >
      {/* Primary Speed Actions */}
      <div className={`flex items-center gap-2 ${mobile ? 'w-full' : 'shrink-0'}`}>
        <button
          type="button"
          onClick={() => { Haptics.light(); onOpenCheckin(isEvening ? 'night' : 'morning'); }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1A2138] dark:bg-[#5B67F1] text-white font-semibold shadow-sm transition-transform active:scale-95 ${
            mobile ? 'flex-1 h-10 px-3.5 text-[12.5px]' : 'h-9 px-3.5 text-[12.5px]'
          }`}
        >
          {isEvening ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          <span>{isEvening ? 'Night Check-In' : 'Morning Briefing'}</span>
          {uncheckedCount > 0 && (
            <span className="num px-1.5 py-[1px] rounded-full bg-white/20 text-[10.5px] font-bold">
              {uncheckedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            Haptics.medium();
            window.dispatchEvent(new Event('lifeos-open-jarvis'));
          }}
          title="Jarvis Hands-Free Voice Mode (Alt+J)"
          className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#5B67F1] to-[#0EA5E9] text-white font-semibold shadow-[0_8px_18px_-6px_rgba(91,103,241,0.55)] transition-transform active:scale-95 shrink-0 ${
            mobile ? 'h-10 px-3.5 text-[12.5px]' : 'h-9 px-3.5 text-[12.5px]'
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Jarvis</span>
        </button>

        <button
          type="button"
          onClick={() => { Haptics.light(); onOpenAiCapture(); }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-white dark:bg-[#1E2538] border border-[#0B0F19]/[0.08] dark:border-white/[0.1] text-[#0B0F19] dark:text-white font-semibold shadow-xs transition-transform active:scale-95 hover:border-accent/50 ${
            mobile ? 'h-10 px-3 text-[12px] shrink-0' : 'h-9 px-3.5 text-[12.5px]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-accent" />
          <span>AI Add</span>
        </button>
      </div>

      {/* Auto-Learned 1-Tap Quick Chips */}
      {quickChips.length > 0 && (
        <div
          className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar ${
            mobile ? 'pb-0.5' : 'flex-1 min-w-0 justify-end'
          }`}
        >
          <span className="hidden xl:inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-ink-muted shrink-0 mr-1">
            <Zap className="w-3 h-3 text-amber-500" /> 1-Tap
          </span>
          {quickChips.slice(0, mobile ? 6 : 5).map((chip) => {
            const isBusy = busyChipId === chip.id;
            const isIncome = chip.type === 'income';
            return (
              <button
                key={chip.id}
                type="button"
                disabled={Boolean(busyChipId)}
                onClick={() => logChip(chip)}
                title={`1-tap log: ${chip.title} (${chip.paymentMode}${chip.bankAccountName ? ` · ${chip.bankAccountName}` : ''})`}
                className="shrink-0 h-8 px-3 rounded-full bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.07] dark:border-white/[0.08] hover:border-accent/50 text-[11.5px] font-medium text-[#0B0F19] dark:text-white inline-flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-60"
              >
                {isBusy ? (
                  <Loader2 className="w-3 h-3 animate-spin text-accent" />
                ) : (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isIncome ? 'bg-emerald-500' : 'bg-[#5B67F1]'
                    }`}
                  />
                )}
                <span className="max-w-[96px] truncate">{chip.title}</span>
                <span className={`num font-bold ${blurCls} ${isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#64748B] dark:text-slate-300'}`}>
                  {formatCurrency(chip.amount)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DailySpeedDock;
