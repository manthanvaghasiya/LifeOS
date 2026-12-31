const STORAGE_KEY = 'lifeos_merchant_memory_v1';

const normalizeMerchant = (title) =>
  String(title || '')
    .toLowerCase()
    .replace(/\d+/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const readMap = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeMap = (map) => {
  try {
    // Cap memory at 120 most recently used merchants
    const entries = Object.entries(map)
      .sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0))
      .slice(0, 120);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota errors
  }
};

export const rememberMerchant = (tx) => {
  if (!tx || tx.type === 'transfer') return;
  const key = normalizeMerchant(tx.title);
  if (!key || key.length < 2) return;
  const map = readMap();
  const prev = map[key];
  map[key] = {
    title: String(tx.title || '').trim(),
    type: tx.type === 'income' ? 'income' : 'expense',
    scope: tx.scope === 'business' ? 'business' : 'personal',
    category: tx.category || prev?.category || 'Other',
    paymentMode: tx.paymentMode === 'Cash' ? 'Cash' : 'Bank',
    bankAccountName: tx.paymentMode === 'Bank' ? (tx.bankAccountName || prev?.bankAccountName || null) : null,
    amount: Number(tx.amount) > 0 ? Number(tx.amount) : prev?.amount || null,
    count: (prev?.count || 0) + 1,
    updatedAt: Date.now(),
  };
  writeMap(map);
};

export const seedMerchantsFromTransactions = (transactions = []) => {
  if (!Array.isArray(transactions) || transactions.length === 0) return;
  const map = readMap();
  let changed = false;
  for (const t of transactions) {
    if (!t || t.type === 'transfer' || t.excludeFromBalance || t.isCapex) continue;
    const raw = String(t.title || '').trim();
    if (!raw || raw.toLowerCase().startsWith('khata:') || raw.toLowerCase().startsWith('ipo:')) continue;
    const key = normalizeMerchant(raw);
    if (!key || key.length < 2) continue;
    if (!map[key]) {
      map[key] = {
        title: raw,
        type: t.type === 'income' ? 'income' : 'expense',
        scope: t.scope === 'business' ? 'business' : 'personal',
        category: t.category || 'Other',
        paymentMode: t.paymentMode === 'Cash' ? 'Cash' : 'Bank',
        bankAccountName: t.paymentMode === 'Bank' ? (t.bankAccountName || null) : null,
        amount: Number(t.amount) > 0 ? Number(t.amount) : null,
        count: 1,
        updatedAt: t.date ? new Date(t.date).getTime() || Date.now() : Date.now(),
      };
      changed = true;
    }
  }
  if (changed) writeMap(map);
};

export const findMerchantSuggestion = (title) => {
  const key = normalizeMerchant(title);
  if (!key || key.length < 2) return null;
  const map = readMap();
  if (map[key]) return map[key];
  // Prefix / substring match for quick auto-fill while typing
  let best = null;
  for (const [k, val] of Object.entries(map)) {
    if (k.startsWith(key) || key.startsWith(k)) {
      if (!best || (val.count || 0) > (best.count || 0)) {
        best = val;
      }
    }
  }
  return best;
};
