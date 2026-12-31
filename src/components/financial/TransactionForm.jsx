import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion as Motion } from 'framer-motion';
import {
  X, ArrowRight, CreditCard, Tag, Check, Banknote, Loader2, ChevronDown, Plus,
} from 'lucide-react';
import API from '../../services/api';
import useCategories from '../../hooks/useCategories';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import { findMerchantSuggestion, rememberMerchant } from '../../utils/merchantMemory';
import ModalBottomSheet from '../ui/ModalBottomSheet';

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isDesktop;
};

const getTodayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const TransactionForm = ({ onClose, onSuccess, initialData }) => {
  const toast = useToast();
  const isDesktop = useIsDesktop();
  const [txType, setTxType] = useState('expense');
  const [showAllMobileCats, setShowAllMobileCats] = useState(false);
  const {
    expenseCategories,
    incomeCategories,
    investmentTypes,
    bankAccounts,
    addCategory,
    addInvestmentType,
    addBankAccount,
  } = useCategories();

  const [formData, setFormData] = useState({
    title: '',
    amount: '',
    scope: 'personal',
    paymentMode: bankAccounts.length > 0 ? 'Bank' : 'Cash',
    transferTo: 'Cash',
    category: '',
    investmentType: 'SIP',
    profitAmount: '',
    bankAccountName: bankAccounts.length > 0 ? bankAccounts[0] : '',
    transferToAccountName: bankAccounts.length > 0 ? bankAccounts[0] : '',
    date: getTodayLocal(),
  });

  const [isAddingCat, setIsAddingCat] = useState(false);
  const [customCategory, setCustomCategory] = useState('');
  const [isWithdrawalWithProfit, setIsWithdrawalWithProfit] = useState(false);
  const [isAddingInv, setIsAddingInv] = useState(false);
  const [customInv, setCustomInv] = useState('');
  const [isAddingBank, setIsAddingBank] = useState(false);
  const [customBank, setCustomBank] = useState('');
  const [loading, setLoading] = useState(false);
  const [autoFilledLabel, setAutoFilledLabel] = useState('');
  const isSubmittingRef = useRef(false);
  const formRef = useRef(null);

  const handleTitleChange = (val) => {
    setFormData((prev) => ({ ...prev, title: val }));
    if (isEditing || txType === 'transfer') {
      if (autoFilledLabel) setAutoFilledLabel('');
      return;
    }
    const match = findMerchantSuggestion(val);
    if (match && match.category) {
      setFormData((prev) => ({
        ...prev,
        title: val,
        category: match.category,
        scope: match.scope || prev.scope,
        paymentMode: match.paymentMode || prev.paymentMode,
        bankAccountName:
          match.paymentMode === 'Bank' && match.bankAccountName
            ? match.bankAccountName
            : prev.bankAccountName,
        amount: !prev.amount && match.amount ? String(match.amount) : prev.amount,
      }));
      if (match.type && match.type !== txType && !val.trim().includes(' ')) {
        setTxType(match.type);
      }
      setAutoFilledLabel(`${match.category} · ${match.paymentMode === 'Bank' ? (match.bankAccountName || 'Bank') : 'Cash'}`);
    } else if (autoFilledLabel) {
      setAutoFilledLabel('');
    }
  };

  const isEditing = Boolean(initialData?._id);

  // Escape-to-close + body scroll lock
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        formRef.current?.requestSubmit?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  useEffect(() => {
    setFormData((prev) => {
      const updates = {};
      if (!initialData) {
        if (txType === 'expense' && !prev.category && expenseCategories.length > 0) {
          updates.category = expenseCategories[0];
        } else if (txType === 'income' && !prev.category && incomeCategories.length > 0) {
          updates.category = incomeCategories[0];
        }
      }
      if (txType === 'transfer' && !prev.transferTo) {
        updates.transferTo = 'Cash';
      }
      if (bankAccounts.length > 0) {
        if (!prev.bankAccountName || !bankAccounts.includes(prev.bankAccountName)) {
          updates.bankAccountName = bankAccounts[0];
        }
        if (!prev.transferToAccountName || !bankAccounts.includes(prev.transferToAccountName)) {
          updates.transferToAccountName = bankAccounts[0];
        }
        if (!initialData && prev.paymentMode === 'Cash' && prev.bankAccountName === '' && txType !== 'transfer') {
          updates.paymentMode = 'Bank';
        }
      }
      return Object.keys(updates).length > 0 ? { ...prev, ...updates } : prev;
    });
  }, [txType, expenseCategories, incomeCategories, bankAccounts, initialData]);

  useEffect(() => {
    if (initialData) {
      setTxType(initialData.type || 'expense');
      const d = initialData.date ? new Date(initialData.date) : new Date();
      const formattedDate = Number.isNaN(d.getTime())
        ? getTodayLocal()
        : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

      setFormData({
        title: initialData.title || '',
        amount: initialData.amount || '',
        scope: initialData.scope === 'business' ? 'business' : 'personal',
        paymentMode: initialData.paymentMode || (bankAccounts.length > 0 ? 'Bank' : 'Cash'),
        bankAccountName: initialData.bankAccountName || (bankAccounts.length > 0 ? bankAccounts[0] : ''),
        transferTo: initialData.type === 'transfer' ? (initialData.transferTo || 'Cash') : 'Cash',
        transferToAccountName: initialData.transferToAccountName || (bankAccounts.length > 0 ? bankAccounts[0] : ''),
        category: initialData.category || 'Other',
        investmentType: initialData.investmentType || 'SIP',
        date: formattedDate,
        profitAmount: '',
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialData]);

  const handleAddInvestment = async () => {
    if (!customInv.trim()) return;
    const newType = customInv.trim();
    await addInvestmentType(newType);
    setFormData((prev) => ({ ...prev, investmentType: newType }));
    setCustomInv('');
    setIsAddingInv(false);
  };

  const handleAddBank = async () => {
    if (!customBank.trim()) return;
    const newBank = customBank.trim();
    await addBankAccount(newBank);
    setFormData((prev) => ({
      ...prev,
      bankAccountName: newBank,
      transferToAccountName: newBank,
    }));
    setCustomBank('');
    setIsAddingBank(false);
  };

  const handleAddCategory = async () => {
    if (!customCategory.trim()) return;
    const newCat = customCategory.trim();
    await addCategory(txType, newCat);
    setFormData((prev) => ({ ...prev, category: newCat }));
    setCustomCategory('');
    setIsAddingCat(false);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!formData.amount || isSubmittingRef.current || loading) return;

    isSubmittingRef.current = true;
    setLoading(true);
    try {
      let finalCategory = formData.category;

      if (txType === 'transfer' && formData.paymentMode === 'Investment' && isWithdrawalWithProfit) {
        const total = Number(formData.amount);
        const profit = Number(formData.profitAmount);
        const principal = total - profit;

        const transferRes = await API.post('/transactions', {
          title: `Withdrawal: ${formData.title} (Principal)`,
          amount: principal,
          type: 'transfer',
          scope: formData.scope,
          category: 'Investment',
          transferTo: formData.transferTo,
          paymentMode: 'Investment',
          investmentType: formData.investmentType,
          date: formData.date,
        });
        const profitRes = await API.post('/transactions', {
          title: `Profit: ${formData.title}`,
          amount: profit,
          type: 'income',
          scope: formData.scope,
          category: 'Investment Return',
          paymentMode: formData.transferTo,
          date: formData.date,
        });
        Haptics.success?.();
        onSuccess([profitRes.data, transferRes.data]);
        onClose();
        return;
      }

      if (txType === 'transfer') {
        finalCategory = formData.transferTo === 'Investment' ? 'Investment' : 'Transfer';
      }

      const payload = {
        title: formData.title,
        amount: Number(formData.amount),
        type: txType,
        scope: formData.scope === 'business' ? 'business' : 'personal',
        category: finalCategory,
        paymentMode: formData.paymentMode,
        bankAccountName: formData.paymentMode === 'Bank' ? formData.bankAccountName : null,
        transferTo: txType === 'transfer' ? (formData.transferTo || 'Cash') : null,
        transferToAccountName:
          txType === 'transfer' && formData.transferTo === 'Bank'
            ? formData.transferToAccountName
            : null,
        investmentType:
          finalCategory === 'Investment' || formData.paymentMode === 'Investment'
            ? formData.investmentType
            : null,
        date: formData.date,
      };

      if (isEditing) {
        const res = await API.put(`/transactions/${initialData._id}`, payload);
        rememberMerchant(payload);
        Haptics.success?.();
        onSuccess(res.data, true);
      } else {
        const res = await API.post('/transactions', payload);
        rememberMerchant(payload);
        Haptics.success?.();
        onSuccess(res.data, false);
      }
      onClose();
    } catch (err) {
      console.error('Error saving transaction:', err);
      toast.error(err.response?.data?.message || 'Error saving transaction.');
      Haptics.error?.();
    } finally {
      isSubmittingRef.current = false;
      setLoading(false);
    }
  };

  const currentCategories = txType === 'income' ? incomeCategories : expenseCategories;
  const amountColor =
    txType === 'income'
      ? 'text-positive'
      : txType === 'transfer'
      ? 'text-accent'
      : 'text-ink';
  const currencyColor =
    txType === 'income'
      ? 'text-positive/55'
      : txType === 'transfer'
      ? 'text-accent/55'
      : 'text-ink-muted';
  const submitDisabled =
    loading ||
    !formData.amount ||
    (formData.paymentMode === 'Bank' && !formData.bankAccountName) ||
    (txType === 'transfer' && formData.transferTo === 'Bank' && !formData.transferToAccountName);

  // Mobile-only native Flutter bottom sheet (< lg)
  if (!isDesktop) {
    const visibleMobileCats = showAllMobileCats ? currentCategories : currentCategories.slice(0, 6);
    const hasMoreCats = currentCategories.length > 6;

    const mobileFooter = (
      <button
        type="submit"
        form="lifeos-tx-drawer-form"
        disabled={submitDisabled}
        className="w-full h-12 rounded-2xl bg-accent hover:bg-accent-hover disabled:opacity-45 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.985] transition-all"
      >
        {loading ? (
          <>
            <Loader2 className="w-[18px] h-[18px] animate-spin" />
            <span>{isEditing ? 'Updating...' : 'Saving...'}</span>
          </>
        ) : (
          <>
            <Check className="w-[18px] h-[18px]" strokeWidth={2.5} />
            <span>
              {isEditing ? 'Update Transaction' : `Save ${txType === 'income' ? 'Income' : txType === 'transfer' ? 'Transfer' : 'Expense'}`}
              {Number(formData.amount) > 0 ? ` · ₹${Number(formData.amount).toLocaleString('en-IN')}` : ''}
            </span>
          </>
        )}
      </button>
    );

    return (
      <ModalBottomSheet
        isOpen
        onClose={onClose}
        title={isEditing ? 'Edit Transaction' : initialData ? 'Duplicate Transaction' : 'New Transaction'}
        subtitle="Log income, expenses, transfers, or investments"
        footer={mobileFooter}
        maxHeight="max-h-[94dvh]"
      >
        <form
          ref={formRef}
          id="lifeos-tx-drawer-form"
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          {/* Smooth Segmented Expense / Income / Transfer Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-subtle border border-line rounded-2xl">
            {[
              { id: 'expense', label: 'Expense', activeText: 'text-negative' },
              { id: 'income', label: 'Income', activeText: 'text-positive' },
              { id: 'transfer', label: 'Transfer', activeText: 'text-accent' },
            ].map((item) => {
              const active = txType === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { Haptics.selection(); setTxType(item.id); }}
                  className={`relative min-h-[44px] rounded-xl text-[13px] font-semibold transition-colors ${
                    active ? item.activeText : 'text-ink-muted'
                  }`}
                >
                  {active && (
                    <Motion.span
                      layoutId="mobile-tx-type-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-surface border border-line shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Oversized Centered ₹ Amount Hero */}
          <div className="rounded-3xl bg-subtle/80 border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 px-4 py-4 flex flex-col items-center gap-2 transition-all">
            <div className="inline-flex items-baseline justify-center gap-1 max-w-full">
              <span className={`text-[28px] font-bold ${currencyColor}`}>₹</span>
              <input
                type="text"
                inputMode="decimal"
                pattern="[0-9]*\.?[0-9]*"
                placeholder="0"
                autoFocus={!isEditing}
                aria-label="Transaction amount"
                value={formData.amount}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                  const parts = cleaned.split('.');
                  const val = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
                  setFormData((prev) => ({ ...prev, amount: val }));
                }}
                className={`num w-44 bg-transparent text-[40px] leading-none font-bold tracking-[-0.03em] text-center outline-none placeholder:text-ink-muted/40 ${amountColor}`}
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface border border-line mt-1">
              {['personal', 'business'].map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => { Haptics.selection(); setFormData((prev) => ({ ...prev, scope: sc })); }}
                  className={`min-h-[34px] px-4 rounded-full text-[12px] font-semibold transition-all ${
                    formData.scope === sc
                      ? sc === 'business'
                        ? 'bg-warning-soft text-warning'
                        : 'bg-accent-soft text-accent'
                      : 'text-ink-muted'
                  }`}
                >
                  {sc === 'business' ? 'Business' : 'Personal'}
                </button>
              ))}
            </div>
          </div>

          {/* Description */}
          <div className="flex items-center gap-2.5 h-12 px-4 rounded-2xl bg-surface border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
            <Tag className="w-4 h-4 text-ink-muted shrink-0" />
            <input
              type="text"
              placeholder="What is this for?"
              className="flex-1 min-w-0 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-muted"
              value={formData.title}
              onChange={(e) => handleTitleChange(e.target.value)}
            />
            {autoFilledLabel && (
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-accent-soft text-accent text-[10px] font-bold">
                Auto · {autoFilledLabel}
              </span>
            )}
          </div>

          {/* Horizontally Scrollable Quick Category Chips + More Expand */}
          {txType !== 'transfer' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">
                  Category
                </span>
                <button
                  type="button"
                  onClick={() => { Haptics.light(); setIsAddingCat((v) => !v); }}
                  className="text-[12px] font-semibold text-accent inline-flex items-center gap-0.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAddingCat ? 'Cancel' : 'Custom'}</span>
                </button>
              </div>

              {isAddingCat && (
                <div className="flex gap-2">
                  <input
                    autoFocus
                    type="text"
                    placeholder="New category name"
                    className="flex-1 h-11 px-3.5 rounded-2xl bg-surface border border-line text-[14px] text-ink outline-none focus:border-accent"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    aria-label="Add custom category"
                    className="w-11 h-11 rounded-2xl bg-accent text-white inline-flex items-center justify-center shrink-0 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className={showAllMobileCats ? 'flex flex-wrap gap-2' : 'flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5'}>
                {visibleMobileCats.map((cat) => {
                  const active = formData.category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => { Haptics.selection(); setFormData((prev) => ({ ...prev, category: cat })); }}
                      className={`shrink-0 min-h-[44px] px-4 rounded-2xl text-[13px] font-semibold border transition-all active:scale-95 ${
                        active
                          ? txType === 'income'
                            ? 'bg-positive-soft text-positive border-positive/40'
                            : 'bg-accent border-accent text-white shadow-xs'
                          : 'bg-surface border-line text-ink-secondary'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}

                {hasMoreCats && (
                  <button
                    type="button"
                    onClick={() => { Haptics.light(); setShowAllMobileCats((v) => !v); }}
                    className="shrink-0 min-h-[44px] px-3.5 rounded-2xl bg-subtle border border-line text-[12.5px] font-semibold text-ink-secondary inline-flex items-center gap-1 active:scale-95"
                  >
                    <span>{showAllMobileCats ? 'Less' : `More (${currentCategories.length - 6})`}</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAllMobileCats ? 'rotate-180' : ''}`} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 2-Col Date & Payment Mode + Bank Pills */}
          {txType !== 'transfer' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  aria-label="Date"
                  className="min-h-[52px] px-3.5 rounded-2xl bg-surface border border-line text-[14px] num font-medium text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
                  value={formData.date}
                  onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                />

                <div className="grid grid-cols-2 p-1 bg-subtle border border-line rounded-2xl min-h-[52px]">
                  {['Bank', 'Cash'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => { Haptics.selection(); setFormData((prev) => ({ ...prev, paymentMode: mode })); }}
                      className={`min-h-[44px] rounded-xl inline-flex items-center justify-center gap-1 text-[13px] font-semibold transition-all ${
                        formData.paymentMode === mode
                          ? 'bg-surface text-ink shadow-xs border border-line'
                          : 'text-ink-muted'
                      }`}
                    >
                      {mode === 'Bank' ? <CreditCard className="w-3.5 h-3.5" /> : <Banknote className="w-3.5 h-3.5" />}
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {formData.paymentMode === 'Bank' && (
                <div className="space-y-2">
                  <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5">
                    {bankAccounts.map((bank) => {
                      const active = formData.bankAccountName === bank;
                      return (
                        <button
                          key={bank}
                          type="button"
                          onClick={() => { Haptics.selection(); setFormData((prev) => ({ ...prev, bankAccountName: bank })); }}
                          className={`shrink-0 min-h-[44px] px-4 rounded-2xl text-[13px] font-semibold border transition-all active:scale-95 ${
                            active
                              ? 'bg-accent-soft border-accent/40 text-accent'
                              : 'bg-surface border-line text-ink-secondary'
                          }`}
                        >
                          {bank}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => { Haptics.light(); setIsAddingBank((v) => !v); }}
                      className="shrink-0 min-h-[44px] px-3.5 rounded-2xl bg-subtle border border-line text-[12.5px] font-semibold text-ink-secondary inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Bank</span>
                    </button>
                  </div>

                  {isAddingBank && (
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        type="text"
                        placeholder="e.g. Kotak Mahindra, HDFC"
                        className="flex-1 h-11 px-3.5 rounded-2xl bg-surface border border-line text-[14px] text-ink outline-none focus:border-accent"
                        value={customBank}
                        onChange={(e) => setCustomBank(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={handleAddBank}
                        aria-label="Save bank account"
                        className="w-11 h-11 rounded-2xl bg-accent text-white inline-flex items-center justify-center shrink-0 active:scale-95"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Transfer Flow */}
          {txType === 'transfer' && (
            <div className="space-y-3.5">
              <input
                type="date"
                aria-label="Transfer date"
                className="w-full h-12 px-4 rounded-2xl bg-surface border border-line text-[14px] num font-medium text-ink outline-none focus:border-accent"
                value={formData.date}
                onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
              />

              <div className="grid grid-cols-[1fr,auto,1fr] items-start gap-2">
                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">From</span>
                  <select
                    className="w-full h-12 px-3 rounded-2xl bg-surface border border-line text-[13.5px] font-medium text-ink outline-none"
                    value={formData.paymentMode}
                    onChange={(e) => setFormData((prev) => ({ ...prev, paymentMode: e.target.value }))}
                  >
                    <option value="Bank">Bank</option>
                    <option value="Cash">Cash</option>
                    <option value="Investment">Investment</option>
                  </select>
                  {formData.paymentMode === 'Bank' && (
                    <select
                      className="w-full h-11 px-3 rounded-2xl bg-surface border border-line text-[13px] text-ink outline-none"
                      value={formData.bankAccountName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, bankAccountName: e.target.value }))}
                    >
                      {bankAccounts.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  )}
                </div>

                <div className="pt-9 text-ink-muted">
                  <ArrowRight className="w-4 h-4" />
                </div>

                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">To</span>
                  <select
                    className="w-full h-12 px-3 rounded-2xl bg-surface border border-line text-[13.5px] font-medium text-ink outline-none"
                    value={formData.transferTo}
                    onChange={(e) => setFormData((prev) => ({ ...prev, transferTo: e.target.value }))}
                  >
                    <option value="Bank">Bank</option>
                    <option value="Cash">Cash</option>
                    <option value="Investment">Investment</option>
                  </select>
                  {formData.transferTo === 'Bank' && (
                    <select
                      className="w-full h-11 px-3 rounded-2xl bg-surface border border-line text-[13px] text-ink outline-none"
                      value={formData.transferToAccountName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, transferToAccountName: e.target.value }))}
                    >
                      {bankAccounts.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  )}
                </div>
              </div>

              {(formData.transferTo === 'Investment' || formData.paymentMode === 'Investment') && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">Investment Type</span>
                    <button
                      type="button"
                      onClick={() => setIsAddingInv((v) => !v)}
                      className="text-[12px] font-semibold text-accent"
                    >
                      {isAddingInv ? 'Cancel' : '+ Custom'}
                    </button>
                  </div>
                  {isAddingInv && (
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        type="text"
                        placeholder="e.g. Real Estate"
                        className="flex-1 h-11 px-3.5 rounded-2xl bg-surface border border-line text-[14px] text-ink outline-none"
                        value={customInv}
                        onChange={(e) => setCustomInv(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={handleAddInvestment}
                        aria-label="Add investment type"
                        className="w-11 h-11 rounded-2xl bg-accent text-white inline-flex items-center justify-center shrink-0"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5">
                    {investmentTypes.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => { Haptics.selection(); setFormData((prev) => ({ ...prev, investmentType: type })); }}
                        className={`shrink-0 min-h-[44px] px-4 rounded-2xl text-[13px] font-semibold border transition-all active:scale-95 ${
                          formData.investmentType === type
                            ? 'bg-accent-soft border-accent/40 text-accent'
                            : 'bg-surface border-line text-ink-secondary'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {formData.paymentMode === 'Investment' && formData.transferTo === 'Bank' && (
                <div className="bg-positive-soft/60 p-4 rounded-2xl border border-positive/25 space-y-3">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isWithdrawalWithProfit}
                      onChange={(e) => setIsWithdrawalWithProfit(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-600"
                    />
                    <span className="text-[13.5px] font-semibold text-positive">Include Profit Split?</span>
                  </label>
                  {isWithdrawalWithProfit && (
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Profit Amount (₹)"
                      className="w-full h-12 px-4 rounded-2xl bg-surface border border-line num font-semibold text-[15px] text-ink outline-none"
                      value={formData.profitAmount}
                      onChange={(e) => setFormData((prev) => ({ ...prev, profitAmount: Number(e.target.value.replace(/[^0-9.]/g, '')) }))}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </form>
      </ModalBottomSheet>
    );
  }

  const desktopDrawer = (
    <div
      className="fixed inset-0 z-[80] flex items-stretch justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Transaction' : 'New Transaction'}
    >
      {/* Frosted Scrim */}
      <Motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 bg-[#0B101B]/45 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Right-Docked Frosted Glass Slide-Over Drawer (lg+ — portaled to body to escape page transforms) */}
      <Motion.div
        initial={{ opacity: 0, x: 52 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[540px] h-dvh bg-white/95 dark:bg-[#131A29]/95 backdrop-blur-2xl border-l border-white/80 dark:border-white/[0.1] shadow-[inset_1px_0_0_rgba(255,255,255,0.85),-24px_0_64px_-16px_rgba(15,23,42,0.28)] dark:shadow-[inset_1px_0_0_rgba(255,255,255,0.06),-24px_0_64px_-12px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
      >
        {/* HEADER */}
        <div className="px-6 pt-5 pb-3.5 border-b border-line/70 shrink-0 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[19px] font-bold tracking-[-0.02em] text-ink">
                {isEditing ? 'Edit Transaction' : initialData ? 'Duplicate Transaction' : 'New Transaction'}
              </h2>
              <p className="text-[12px] text-ink-muted mt-0.5">
                Log income, expenses, transfers, or investments.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Expense | Income | Transfer Segmented Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-subtle/85 border border-line/80 rounded-xl">
            {[
              { id: 'expense', label: 'Expense', activeClass: 'bg-surface text-negative shadow-xs border border-line/80' },
              { id: 'income', label: 'Income', activeClass: 'bg-surface text-positive shadow-xs border border-line/80' },
              { id: 'transfer', label: 'Transfer', activeClass: 'bg-surface text-accent shadow-xs border border-line/80' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTxType(item.id)}
                className={`h-9 rounded-[9px] text-[12.5px] font-semibold transition-all duration-150 ${
                  txType === item.id ? item.activeClass : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* SCROLLABLE BODY (compact rhythm so full form fits cleanly on 720p/768p laptops) */}
        <form
          ref={formRef}
          id="lifeos-tx-drawer-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
        >
          {/* 1. Hero Amount Input */}
          <div className="rounded-2xl bento-tint border border-white/80 dark:border-white/[0.08] px-5 py-4 flex flex-col items-center gap-1.5">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Amount
            </span>
            <div className="inline-flex items-baseline justify-center gap-1.5 max-w-full">
              <span className={`text-[28px] font-semibold ${currencyColor}`}>₹</span>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="0"
                autoFocus
                aria-label="Transaction amount"
                className={`num w-48 sm:w-56 bg-transparent text-[40px] leading-none font-bold tracking-[-0.03em] text-center outline-none placeholder:text-ink-muted/35 ${amountColor}`}
                value={formData.amount}
                onChange={(e) => setFormData((prev) => ({ ...prev, amount: e.target.value }))}
              />
            </div>

            {/* Scope Toggle inside hero card */}
            <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-surface border border-line mt-1">
              {['personal', 'business'].map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, scope: sc }))}
                  className={`px-3.5 py-1 rounded-full text-[11.5px] font-semibold transition-all ${
                    formData.scope === sc
                      ? sc === 'business'
                        ? 'bg-warning-soft text-warning'
                        : 'bg-accent-soft text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {sc === 'business' ? 'Business' : 'Personal'}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Title & Date (2-col on desktop) */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr,172px] gap-3.5">
            <div className="space-y-1.5">
              <label htmlFor="tx-title-input" className="block text-[12px] font-medium text-ink-secondary">
                Description
              </label>
              <div className="flex items-center gap-2 h-11 md:h-10 px-3 rounded-[10px] bg-surface border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
                <Tag className="w-4 h-4 text-ink-muted shrink-0" />
                <input
                  id="tx-title-input"
                  type="text"
                  placeholder="What is this for?"
                  className="flex-1 min-w-0 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-muted"
                  value={formData.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                />
                {autoFilledLabel && (
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-accent-soft text-accent text-[10px] font-bold">
                    Auto · {autoFilledLabel}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tx-date-input" className="block text-[12px] font-medium text-ink-secondary">
                Date
              </label>
              <input
                id="tx-date-input"
                type="date"
                className="ds-input num font-medium"
                value={formData.date}
                onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
              />
            </div>
          </div>

          {/* 3. Category Pills (Income / Expense) */}
          {txType !== 'transfer' && (
            <div className="space-y-2.5">
              <div className="flex justify-between items-center">
                <label className="text-[12px] font-medium text-ink-secondary">Category</label>
                <button
                  type="button"
                  onClick={() => setIsAddingCat((v) => !v)}
                  className="text-[11.5px] font-semibold text-accent hover:underline"
                >
                  {isAddingCat ? 'Cancel' : '+ Custom'}
                </button>
              </div>

              {isAddingCat && (
                <div className="flex gap-2 animate-fade-in">
                  <input
                    autoFocus
                    type="text"
                    placeholder="New category name"
                    className="ds-input flex-1"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="w-10 h-10 rounded-[10px] bg-accent hover:bg-accent-hover text-white inline-flex items-center justify-center shrink-0"
                    aria-label="Add custom category"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {currentCategories.map((cat) => {
                  const active = formData.category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, category: cat }))}
                      className={`px-3 py-1.5 rounded-full text-[12px] font-medium border transition-all duration-150 ${
                        active
                          ? txType === 'income'
                            ? 'bg-positive-soft text-positive border-positive/35 font-semibold'
                            : 'bg-negative-soft text-negative border-negative/35 font-semibold'
                          : 'bg-subtle text-ink-secondary border-transparent hover:border-line hover:text-ink'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Payment Mode & Bank (2-col on desktop) */}
          {txType !== 'transfer' && (
            <div className="space-y-3">
              <label className="block text-[12px] font-medium text-ink-secondary">
                Account &amp; Payment Mode
              </label>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="grid grid-cols-2 p-1 bg-subtle border border-line rounded-[11px] h-11 md:h-10">
                  {['Bank', 'Cash'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, paymentMode: mode }))}
                      className={`rounded-[8px] inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold transition-all ${
                        formData.paymentMode === mode
                          ? 'bg-surface text-ink shadow-xs border border-line'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {mode === 'Bank' ? <CreditCard className="w-3.5 h-3.5" /> : <Banknote className="w-3.5 h-3.5" />}
                      {mode}
                    </button>
                  ))}
                </div>

                {formData.paymentMode === 'Bank' && (
                  <select
                    aria-label="Bank account"
                    className="ds-input font-medium"
                    value={formData.bankAccountName}
                    onChange={(e) => setFormData((prev) => ({ ...prev, bankAccountName: e.target.value }))}
                  >
                    {bankAccounts.map((bank) => (
                      <option key={bank} value={bank}>{bank}</option>
                    ))}
                  </select>
                )}
              </div>

              {formData.paymentMode === 'Bank' && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setIsAddingBank((v) => !v)}
                    className="text-[11.5px] font-semibold text-accent hover:underline"
                  >
                    {isAddingBank ? 'Cancel' : '+ Add bank account'}
                  </button>
                  {isAddingBank && (
                    <div className="flex gap-2 animate-fade-in">
                      <input
                        autoFocus
                        type="text"
                        placeholder="e.g. Kotak Mahindra, HDFC"
                        className="ds-input flex-1"
                        value={customBank}
                        onChange={(e) => setCustomBank(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={handleAddBank}
                        className="w-10 h-10 rounded-[10px] bg-accent hover:bg-accent-hover text-white inline-flex items-center justify-center shrink-0"
                        aria-label="Save bank account"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 5. Transfer Flow */}
          {txType === 'transfer' && (
            <div className="space-y-5 animate-fade-in">
              <div className="grid grid-cols-[1fr,auto,1fr] items-start gap-3">
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    From
                  </label>
                  <select
                    className="ds-input font-medium"
                    value={formData.paymentMode}
                    onChange={(e) => setFormData((prev) => ({ ...prev, paymentMode: e.target.value }))}
                  >
                    <option value="Bank">Bank</option>
                    <option value="Cash">Cash</option>
                    <option value="Investment">Investment</option>
                  </select>
                  {formData.paymentMode === 'Bank' && (
                    <select
                      className="ds-input text-[13px]"
                      value={formData.bankAccountName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, bankAccountName: e.target.value }))}
                    >
                      {bankAccounts.map((bank) => <option key={bank} value={bank}>{bank}</option>)}
                    </select>
                  )}
                </div>

                <div className="pt-8 text-ink-muted">
                  <ArrowRight className="w-4 h-4" />
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    To
                  </label>
                  <select
                    className="ds-input font-medium"
                    value={formData.transferTo}
                    onChange={(e) => setFormData((prev) => ({ ...prev, transferTo: e.target.value }))}
                  >
                    <option value="Bank">Bank</option>
                    <option value="Cash">Cash</option>
                    <option value="Investment">Investment</option>
                  </select>
                  {formData.transferTo === 'Bank' && (
                    <select
                      className="ds-input text-[13px]"
                      value={formData.transferToAccountName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, transferToAccountName: e.target.value }))}
                    >
                      {bankAccounts.map((bank) => <option key={bank} value={bank}>{bank}</option>)}
                    </select>
                  )}
                </div>
              </div>

              {(formData.transferTo === 'Investment' || formData.paymentMode === 'Investment') && (
                <div className="space-y-2.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[12px] font-medium text-ink-secondary">Investment Type</label>
                    <button
                      type="button"
                      onClick={() => setIsAddingInv((v) => !v)}
                      className="text-[11.5px] font-semibold text-accent hover:underline"
                    >
                      {isAddingInv ? 'Cancel' : '+ Custom'}
                    </button>
                  </div>
                  {isAddingInv && (
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        type="text"
                        placeholder="e.g. Real Estate"
                        className="ds-input flex-1"
                        value={customInv}
                        onChange={(e) => setCustomInv(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={handleAddInvestment}
                        className="w-10 h-10 rounded-[10px] bg-accent text-white inline-flex items-center justify-center shrink-0"
                        aria-label="Add investment type"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {investmentTypes.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, investmentType: type }))}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors ${
                          formData.investmentType === type
                            ? 'bg-accent-soft border-accent/40 text-accent font-semibold'
                            : 'bg-subtle border-transparent text-ink-secondary hover:border-line hover:text-ink'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {formData.paymentMode === 'Investment' && formData.transferTo === 'Bank' && (
                <div className="bg-positive-soft/60 p-4 rounded-2xl border border-positive/25 space-y-3">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isWithdrawalWithProfit}
                      onChange={(e) => setIsWithdrawalWithProfit(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-600"
                    />
                    <span className="text-[13px] font-semibold text-positive">Include Profit Split?</span>
                  </label>
                  {isWithdrawalWithProfit && (
                    <input
                      type="number"
                      placeholder="Profit Amount (₹)"
                      className="ds-input num font-semibold"
                      value={formData.profitAmount}
                      onChange={(e) => setFormData((prev) => ({ ...prev, profitAmount: Number(e.target.value) }))}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </form>

        {/* STICKY FOOTER ACTION BAR */}
        <div className="px-6 py-3.5 bg-white/85 dark:bg-[#131A29]/90 backdrop-blur-xl border-t border-line/70 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11.5px] text-ink-muted">
            Press ⌘/Ctrl + Enter to save
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="ds-btn-secondary px-4"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="lifeos-tx-drawer-form"
              disabled={submitDisabled}
              className="ds-btn-primary px-5 font-semibold"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isEditing ? 'Updating...' : 'Saving...'}</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{isEditing ? 'Update' : 'Save Transaction'}</span>
                  <kbd className="inline-flex px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-semibold ml-1 leading-none">
                    ⌘↵
                  </kbd>
                </>
              )}
            </button>
          </div>
        </div>
      </Motion.div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(desktopDrawer, document.body) : desktopDrawer;
};

export default TransactionForm;
