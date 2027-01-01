import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing, Check, X, Loader2, Share2, ShieldCheck, FlaskConical, Mic, Sparkles,
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/helpers';
import { Haptics } from '../../utils/haptics';
import { rememberMerchant, findMerchantSuggestion } from '../../utils/merchantMemory';
import {
  isUpiDraftsAvailable,
  checkUpiListenerPermission,
  openUpiListenerSettings,
  fetchPendingUpiDrafts,
  dismissUpiDraft,
  clearAllUpiDrafts,
  addTestUpiDraft,
} from '../../utils/upiDrafts';

const getLocalToday = (ts) => {
  const d = ts ? new Date(ts) : new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * PendingUpiDraftsCard — Local on-device Android bank/UPI notification drafts.
 * Nothing leaves the phone until the user taps Confirm.
 * On Home (compact=true), hides completely when there are 0 pending drafts.
 */
const PendingUpiDraftsCard = ({ compact = false, showSetup = false, onConfirmed }) => {
  const toast = useToast();
  const available = isUpiDraftsAvailable();
  const [granted, setGranted] = useState(false);
  const [drafts, setDrafts] = useState([]);
  const [busyId, setBusyId] = useState(null);

  const loadState = useCallback(async () => {
    if (!available) return;
    const [perm, list] = await Promise.all([
      checkUpiListenerPermission(),
      fetchPendingUpiDrafts(),
    ]);
    setGranted(Boolean(perm?.granted));
    setDrafts(list);
  }, [available]);

  useEffect(() => {
    loadState();
    const onFocus = () => loadState();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadState]);

  const handleConfirm = async (draft) => {
    if (busyId) return;
    setBusyId(draft.id);
    Haptics.medium();
    try {
      const mem = findMerchantSuggestion(draft.title);
      const payload = {
        title: draft.title || (draft.type === 'income' ? 'UPI Credit' : 'UPI Payment'),
        amount: Number(draft.amount),
        type: draft.type === 'income' ? 'income' : 'expense',
        scope: mem?.scope || 'personal',
        category: mem?.category || (draft.type === 'income' ? 'Business' : 'Other'),
        paymentMode: 'Bank',
        bankAccountName: draft.bankAccountName || mem?.bankAccountName || null,
        date: getLocalToday(draft.timestamp),
      };
      const res = await API.post('/transactions', payload);
      rememberMerchant(payload);
      await dismissUpiDraft(draft.id);
      setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
      Haptics.success();
      toast.success(`Logged ${payload.title} · ${formatCurrency(payload.amount)}`);
      onConfirmed?.(res.data);
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction', data: res.data } }));
    } catch {
      toast.error('Failed to save captured payment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDismiss = async (id) => {
    Haptics.light();
    await dismissUpiDraft(id);
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const handleClear = async () => {
    Haptics.light();
    await clearAllUpiDrafts();
    setDrafts([]);
  };

  const handleEnable = async () => {
    Haptics.light();
    await openUpiListenerSettings();
  };

  const handleAddTest = async () => {
    Haptics.light();
    await addTestUpiDraft();
    await loadState();
    toast.success('Test UPI draft queued!');
  };

  // On Home, stay completely invisible when there are no drafts
  if (compact && drafts.length === 0) return null;
  if (!available && !showSetup) return null;

  // In the Play-Protect-safe APK (notification listener intentionally removed) and on web,
  // show the clean Share-to-LifeOS / Jarvis / AI Check capture card whenever no drafts exist.
  if (drafts.length === 0 && (!available || !granted) && showSetup) {
    return (
      <div className="rounded-2xl border border-line bg-surface/90 dark:bg-[#141B29] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0">
            <Share2 className="w-[18px] h-[18px]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[13.5px] font-bold text-ink">Smart Payment Capture</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-positive-soft text-positive text-[10px] font-bold">
                <ShieldCheck className="w-3 h-3" /> Play-Protect Safe
              </span>
            </div>
            <p className="text-[12px] text-ink-muted mt-0.5 leading-snug">
              Share any GPay, PhonePe, ICICI or Jio screenshot, PDF, or SMS directly to <strong>LifeOS</strong> — AI auto-fills the transaction in 1 tap.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 pl-[52px] sm:pl-0">
          <button
            type="button"
            onClick={() => {
              Haptics.light();
              window.dispatchEvent(new Event('lifeos-open-jarvis'));
            }}
            className="h-9 px-3 rounded-xl bg-accent text-white text-[12px] font-semibold inline-flex items-center gap-1.5 hover:bg-accent-hover transition-colors tap-scale"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Speak</span>
          </button>
          <Link
            to="/transactions?tab=reconcile"
            className="h-9 px-3 rounded-xl bg-subtle hover:bg-line/70 border border-line text-ink text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors tap-scale"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>AI Check</span>
          </Link>
        </div>
      </div>
    );
  }
  if (drafts.length === 0 && !granted) return null;

  return (
    <div className={`${compact ? 'mx-5' : ''} rounded-[22px] bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.06] dark:border-white/[0.08] shadow-sm overflow-hidden`}>
      <div className="px-4 py-3 border-b border-line/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#EEF2FF] dark:bg-[#5B67F1]/20 text-[#5B67F1] inline-flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-ink leading-tight truncate">
              {drafts.length > 0 ? `${drafts.length} Pending UPI Draft${drafts.length === 1 ? '' : 's'}` : 'UPI Auto-Catcher'}
            </div>
            <div className="text-[10.5px] text-ink-muted">
              {granted ? 'Active · stored locally until confirmed' : 'Tap Enable to auto-catch GPay, PhonePe & bank alerts'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!granted && (
            <button
              type="button"
              onClick={handleEnable}
              className="h-8 px-3 rounded-full bg-[#1A2138] dark:bg-[#5B67F1] text-white text-[11.5px] font-bold"
            >
              Enable
            </button>
          )}
          {granted && drafts.length === 0 && showSetup && (
            <>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-positive-soft text-positive text-[10.5px] font-bold">
                <ShieldCheck className="w-3 h-3" /> On
              </span>
              <button
                type="button"
                onClick={handleAddTest}
                className="h-8 px-2.5 rounded-full bg-subtle text-ink-secondary text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <FlaskConical className="w-3 h-3" /> Test
              </button>
            </>
          )}
          {drafts.length > 1 && (
            <button
              type="button"
              onClick={handleClear}
              className="text-[11px] font-semibold text-ink-muted hover:text-negative px-1.5"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {drafts.length > 0 && (
        <div className="divide-y divide-line/70">
          {drafts.map((draft) => {
            const isIncome = draft.type === 'income';
            const isBusy = busyId === draft.id;
            return (
              <div key={draft.id} className="px-4 py-3 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-ink truncate">
                    {draft.title}
                  </div>
                  <div className="num text-[11px] text-ink-muted mt-0.5 flex items-center gap-1.5">
                    <span className={`font-bold ${isIncome ? 'text-positive' : 'text-negative'}`}>
                      {isIncome ? '+' : '−'}{formatCurrency(draft.amount)}
                    </span>
                    {draft.bankAccountName && <span>· {draft.bankAccountName}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDismiss(draft.id)}
                    aria-label="Dismiss draft"
                    className="w-8 h-8 rounded-full bg-subtle text-ink-muted inline-flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleConfirm(draft)}
                    className="h-8 px-3 rounded-full bg-positive text-white text-[12px] font-bold inline-flex items-center gap-1 active:scale-95 disabled:opacity-60"
                  >
                    {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3.5 h-3.5" strokeWidth={2.8} />}
                    <span>Log</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PendingUpiDraftsCard;
