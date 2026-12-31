// Shared filtering, payment source matching, and statement summary utilities

export const INVESTMENT_TYPES = [
  'SIP',
  'IPO',
  'Stocks',
  'Mutual Fund',
  'Gold',
  'FD',
  'Liquid Fund',
  'Crypto',
];

export const UNSPECIFIED_BANK_KEY = 'bank:__unspecified__';

export const isCapexTransaction = (tx) => Boolean(tx?.isCapex || tx?.projectId);

export const isInvestmentTransaction = (tx) => {
  if (!tx) return false;
  return (
    tx.category === 'Investment' ||
    INVESTMENT_TYPES.includes(tx.category) ||
    Boolean(tx.investmentType)
  );
};

export const normalizeBankKey = (name) => `bank:${String(name).trim()}`;

export const getTxDateKey = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const matchesPaymentSource = (tx, sourceKey) => {
  if (!sourceKey || sourceKey === 'all') return true;

  const mode = tx.paymentMode || 'Bank';
  const dest = tx.transferTo || null;
  const hasBankDest =
    tx.type === 'transfer' &&
    (dest === 'Bank' || (!dest && mode === 'Investment'));

  if (sourceKey === 'mode:Cash') {
    return mode === 'Cash' || (tx.type === 'transfer' && dest === 'Cash');
  }

  if (sourceKey === 'mode:Bank') {
    return mode === 'Bank' || hasBankDest;
  }

  if (sourceKey === 'mode:Investment') {
    return (
      mode === 'Investment' ||
      (tx.type === 'transfer' && dest === 'Investment') ||
      (tx.type === 'expense' && isInvestmentTransaction(tx)) ||
      Boolean(tx.investmentType)
    );
  }

  if (sourceKey === UNSPECIFIED_BANK_KEY) {
    const fromUnspec = mode === 'Bank' && !tx.bankAccountName?.trim();
    const toUnspec = hasBankDest && !tx.transferToAccountName?.trim();
    return fromUnspec || toUnspec;
  }

  if (sourceKey.startsWith('bank:')) {
    const targetBank = sourceKey.slice(5).trim().toLowerCase();
    const fromBank =
      mode === 'Bank' &&
      (tx.bankAccountName || '').trim().toLowerCase() === targetBank;
    const toBank =
      hasBankDest &&
      (tx.transferToAccountName || '').trim().toLowerCase() === targetBank;
    return fromBank || toBank;
  }

  return true;
};

/**
 * Determines whether a transaction represents an inflow, outflow, or neutral transfer
 * from the perspective of the currently selected payment source.
 */
export const getTransactionFlowForSource = (tx, sourceKey) => {
  const mode = tx.paymentMode || 'Bank';
  const dest = tx.transferTo || null;
  const hasBankDest =
    tx.type === 'transfer' &&
    (dest === 'Bank' || (!dest && mode === 'Investment'));

  if (!sourceKey || sourceKey === 'all') {
    if (tx.type === 'income') return 'inflow';
    if (tx.type === 'expense') return 'outflow';
    return 'transfer';
  }

  if (sourceKey === 'mode:Cash') {
    if (tx.type === 'income' && mode === 'Cash') return 'inflow';
    if (tx.type === 'expense' && mode === 'Cash') return 'outflow';
    if (tx.type === 'transfer') {
      if (mode === 'Cash' && dest !== 'Cash') return 'outflow';
      if (dest === 'Cash' && mode !== 'Cash') return 'inflow';
    }
    return 'transfer';
  }

  if (sourceKey === 'mode:Bank') {
    if (tx.type === 'income' && mode === 'Bank') return 'inflow';
    if (tx.type === 'expense' && mode === 'Bank') return 'outflow';
    if (tx.type === 'transfer') {
      const fromBank = mode === 'Bank';
      const toBank = hasBankDest;
      if (fromBank && !toBank) return 'outflow';
      if (toBank && !fromBank) return 'inflow';
    }
    return 'transfer';
  }

  if (sourceKey === 'mode:Investment') {
    const isInvCat = isInvestmentTransaction(tx);
    if (tx.type === 'expense' && isInvCat) return 'inflow';
    if (tx.type === 'income' && mode === 'Investment') return 'inflow';
    if (tx.type === 'transfer') {
      if (dest === 'Investment' || (!dest && mode !== 'Investment' && isInvCat)) {
        return 'inflow';
      }
      if (mode === 'Investment' && dest !== 'Investment') {
        return 'outflow';
      }
    }
    return 'transfer';
  }

  if (sourceKey === UNSPECIFIED_BANK_KEY) {
    const fromUnspec = mode === 'Bank' && !tx.bankAccountName?.trim();
    const toUnspec = hasBankDest && !tx.transferToAccountName?.trim();
    if (tx.type === 'income' && fromUnspec) return 'inflow';
    if (tx.type === 'expense' && fromUnspec) return 'outflow';
    if (tx.type === 'transfer') {
      if (fromUnspec && !toUnspec) return 'outflow';
      if (toUnspec && !fromUnspec) return 'inflow';
    }
    return 'transfer';
  }

  if (sourceKey.startsWith('bank:')) {
    const targetBank = sourceKey.slice(5).trim().toLowerCase();
    const fromMatch =
      mode === 'Bank' &&
      (tx.bankAccountName || '').trim().toLowerCase() === targetBank;
    const toMatch =
      hasBankDest &&
      (tx.transferToAccountName || '').trim().toLowerCase() === targetBank;

    if (tx.type === 'income' && fromMatch) return 'inflow';
    if (tx.type === 'expense' && fromMatch) return 'outflow';
    if (tx.type === 'transfer') {
      if (fromMatch && !toMatch) return 'outflow';
      if (toMatch && !fromMatch) return 'inflow';
    }
    return 'transfer';
  }

  return tx.type === 'income' ? 'inflow' : tx.type === 'expense' ? 'outflow' : 'transfer';
};

/**
 * Extracts available payment sources (All Banks, individual Bank accounts, Unassigned Bank, Cash, Investment)
 * along with live transaction counts from the active scope dataset.
 */
export const extractPaymentSourceOptions = (transactions = [], configuredBanks = []) => {
  const bankNamesMap = new Map(); // lowerName -> displayName

  configuredBanks.forEach((b) => {
    const clean = (b || '').trim();
    if (clean && !bankNamesMap.has(clean.toLowerCase())) {
      bankNamesMap.set(clean.toLowerCase(), clean);
    }
  });

  let hasUnspecifiedBank = false;
  transactions.forEach((t) => {
    const mode = t.paymentMode || 'Bank';
    const dest = t.transferTo || null;
    const hasBankDest = t.type === 'transfer' && (dest === 'Bank' || (!dest && mode === 'Investment'));

    if (mode === 'Bank') {
      const name = (t.bankAccountName || '').trim();
      if (name) {
        if (!bankNamesMap.has(name.toLowerCase())) {
          bankNamesMap.set(name.toLowerCase(), name);
        }
      } else {
        hasUnspecifiedBank = true;
      }
    }

    if (hasBankDest) {
      const destName = (t.transferToAccountName || '').trim();
      if (destName) {
        if (!bankNamesMap.has(destName.toLowerCase())) {
          bankNamesMap.set(destName.toLowerCase(), destName);
        }
      } else {
        hasUnspecifiedBank = true;
      }
    }
  });

  const bankOptions = Array.from(bankNamesMap.values()).map((name) => {
    const key = normalizeBankKey(name);
    return {
      key,
      label: name,
      kind: 'bank',
      count: transactions.filter((t) => matchesPaymentSource(t, key)).length,
    };
  });

  const options = [
    { key: 'all', label: 'All Sources', kind: 'all', count: transactions.length },
    {
      key: 'mode:Bank',
      label: 'All Banks',
      kind: 'all_banks',
      count: transactions.filter((t) => matchesPaymentSource(t, 'mode:Bank')).length,
    },
    ...bankOptions,
  ];

  if (hasUnspecifiedBank) {
    options.push({
      key: UNSPECIFIED_BANK_KEY,
      label: 'Bank (Other)',
      kind: 'bank',
      count: transactions.filter((t) => matchesPaymentSource(t, UNSPECIFIED_BANK_KEY)).length,
    });
  }

  options.push(
    {
      key: 'mode:Cash',
      label: 'Cash',
      kind: 'cash',
      count: transactions.filter((t) => matchesPaymentSource(t, 'mode:Cash')).length,
    },
    {
      key: 'mode:Investment',
      label: 'Investment',
      kind: 'investment',
      count: transactions.filter((t) => matchesPaymentSource(t, 'mode:Investment')).length,
    }
  );

  return options;
};

export const getSourceDisplayLabel = (sourceKey) => {
  if (!sourceKey || sourceKey === 'all') return 'All Sources';
  if (sourceKey === 'mode:Bank') return 'All Banks';
  if (sourceKey === 'mode:Cash') return 'Cash';
  if (sourceKey === 'mode:Investment') return 'Investment';
  if (sourceKey === UNSPECIFIED_BANK_KEY) return 'Bank (Other)';
  if (sourceKey.startsWith('bank:')) return sourceKey.slice(5);
  return sourceKey;
};

export const getTransactionScope = (tx) => (tx?.scope === 'business' ? 'business' : 'personal');

export const filterAndSortTransactions = (transactions = [], filters = {}) => {
  const {
    searchTerm = '',
    filterType = 'all',
    filterScope = 'all',
    selectedSource = 'all',
    flowDirection = 'all',
    selectedCategories = [],
    selectedInvestmentType = 'all',
    dateFrom = '',
    dateTo = '',
    minAmount = '',
    maxAmount = '',
    sortOrder = 'newest',
  } = filters;

  const query = searchTerm.trim().toLowerCase();
  const minAmt = minAmount !== '' && !Number.isNaN(Number(minAmount)) ? Number(minAmount) : null;
  const maxAmt = maxAmount !== '' && !Number.isNaN(Number(maxAmount)) ? Number(maxAmount) : null;

  const filtered = transactions.filter((t) => {
    // 1. Search term across title, category, sources, investmentType, amount
    if (query) {
      const searchable = [
        t.title,
        t.category,
        t.paymentMode,
        t.bankAccountName,
        t.transferTo,
        t.transferToAccountName,
        t.investmentType,
        String(t.amount),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (!searchable.includes(query)) return false;
    }

    // 2. Transaction type
    if (filterType !== 'all' && t.type !== filterType) {
      return false;
    }

    // 2b. Scope (Personal vs Business)
    if (filterScope !== 'all' && getTransactionScope(t) !== filterScope) {
      return false;
    }

    // 3. Payment source (All Banks, specific Bank like Kotak, Cash, Investment)
    if (!matchesPaymentSource(t, selectedSource)) {
      return false;
    }

    // 4. Flow direction (All / Money In / Money Out)
    if (flowDirection !== 'all') {
      const flow = getTransactionFlowForSource(t, selectedSource);
      if (flow !== flowDirection) return false;
    }

    // 5. Categories (multi-select)
    if (selectedCategories.length > 0 && !selectedCategories.includes(t.category)) {
      return false;
    }

    // 6. Investment type
    if (selectedInvestmentType !== 'all') {
      const txInvType = t.investmentType || (INVESTMENT_TYPES.includes(t.category) ? t.category : null);
      if (txInvType !== selectedInvestmentType) return false;
    }

    // 7. Date range (YYYY-MM-DD comparison)
    if (dateFrom || dateTo) {
      const txDateKey = getTxDateKey(t.date);
      if (dateFrom && txDateKey < dateFrom) return false;
      if (dateTo && txDateKey > dateTo) return false;
    }

    // 8. Amount range
    const amt = Number(t.amount) || 0;
    if (minAmt !== null && amt < minAmt) return false;
    if (maxAmt !== null && amt > maxAmt) return false;

    return true;
  });

  // Sort
  return filtered.sort((a, b) => {
    if (sortOrder === 'newest') return new Date(b.date) - new Date(a.date);
    if (sortOrder === 'oldest') return new Date(a.date) - new Date(b.date);
    if (sortOrder === 'highest') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
    if (sortOrder === 'lowest') return (Number(a.amount) || 0) - (Number(b.amount) || 0);
    if (sortOrder === 'title_asc') return (a.title || '').localeCompare(b.title || '');
    return 0;
  });
};

export const computeFilteredSummary = (filteredTransactions = [], sourceKey = 'all') => {
  let inflow = 0;
  let outflow = 0;
  let transferVolume = 0;

  filteredTransactions.forEach((t) => {
    const amt = Number(t.amount) || 0;
    const flow = getTransactionFlowForSource(t, sourceKey);
    if (flow === 'inflow') inflow += amt;
    else if (flow === 'outflow') outflow += amt;
    else transferVolume += amt;
  });

  return {
    count: filteredTransactions.length,
    inflow,
    outflow,
    net: inflow - outflow,
    transferVolume,
  };
};
