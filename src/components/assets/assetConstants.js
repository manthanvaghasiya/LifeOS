export const ASSET_CLASSES = [
  'Equity',
  'Mutual Fund',
  'Index Fund',
  'Liquid Fund',
  'Gold ETF',
  'Silver ETF',
  'Physical Gold',
  'Other',
];

export const SUB_CATEGORIES = [
  'Index',
  'Mid-Cap',
  'Flexi-Cap',
  'Small-Cap',
  'Large-Cap',
  'Sectoral',
  'Liquid',
  'Other',
];

export const BROKERS = ['Groww', 'ICICI Direct', 'Physical / Bank', 'Other'];
export const SIP_BROKERS = ['Groww', 'ICICI Direct', 'Other'];
export const IPO_BROKERS = ['Groww', 'ICICI Direct', 'ASBA / Bank', 'Other'];
export const UNIT_TYPES = ['shares', 'units', 'grams'];

export const FUND_CATEGORIES = [
  'Index',
  'Mid-Cap',
  'Flexi-Cap',
  'Small-Cap',
  'Liquid Fund',
  'Gold/Silver ETF',
  'Debt',
  'Other',
];

export const IPO_STATUSES = ['Watchlist', 'Applied', 'Allotted', 'Not Allotted', 'Listed'];
export const MANDATE_STATUSES = ['Pending', 'Approved / Locked', 'Revoked / Unblocked', 'Debited'];
export const APPLICANT_PRESETS = ['Self', 'Father', 'Mother', 'Spouse', 'Brother', 'Sister'];

export const METAL_CLASSES = ['Gold ETF', 'Silver ETF', 'Physical Gold'];

export const BROKER_BADGE_STYLES = {
  Groww: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
  'ICICI Direct': 'bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800/60',
  'ASBA / Bank': 'bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60',
  'Physical / Bank': 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
  Other: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

export const IPO_STATUS_STYLES = {
  Watchlist: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  Applied: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60',
  Allotted: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
  'Not Allotted': 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
  Listed: 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
};

export const MANDATE_STATUS_STYLES = {
  Pending: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  'Approved / Locked': 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
  'Revoked / Unblocked': 'bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60',
  Debited: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
};

export const ALLOCATION_COLORS = [
  '#6366f1', // indigo
  '#10b981', // emerald
  '#f59e0b', // amber
  '#0ea5e9', // sky
  '#ec4899', // pink
  '#8b5cf6', // violet
  '#14b8a6', // teal
  '#f97316', // orange
];

export const getLocalMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export const toDateInput = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

export const isMetalAsset = (asset) => {
  if (!asset) return false;
  if (METAL_CLASSES.includes(asset.assetClass)) return true;
  if (asset.category === 'Precious Metals') return true;
  return /gold|silver|sgb|goldbees|silverbees/i.test(asset.assetName || '');
};

export const getHoldingMetrics = (asset) => {
  const qty = Number(asset?.quantity) || 0;
  const unitPrice = Number(asset?.unitPrice) > 0 ? Number(asset.unitPrice) : null;
  const currentValue = unitPrice && qty > 0
    ? qty * unitPrice
    : (Number(asset?.currentValue) || 0);
  const avgBuyPrice = Number(asset?.avgBuyPrice) > 0 ? Number(asset.avgBuyPrice) : null;
  const invested = Number(asset?.investedAmount) > 0
    ? Number(asset.investedAmount)
    : (avgBuyPrice && qty > 0 ? avgBuyPrice * qty : 0);

  const hasCostBasis = invested > 0;
  const pnl = hasCostBasis ? currentValue - invested : 0;
  const pnlPct = hasCostBasis ? (pnl / invested) * 100 : 0;

  const displayUnitPrice = unitPrice || (qty > 0 && currentValue > 0 ? currentValue / qty : null);
  const hitTarget = Number(asset?.targetPurchasePrice) > 0 && displayUnitPrice !== null
    ? displayUnitPrice <= Number(asset.targetPurchasePrice)
    : false;

  const history = asset?.priceHistory || [];
  let recentChange = null;
  if (history.length >= 2) {
    const latest = history[history.length - 1].recordedPrice;
    const prev = history[history.length - 2].recordedPrice;
    if (prev > 0) {
      recentChange = {
        diff: latest - prev,
        pct: ((latest - prev) / prev) * 100,
      };
    }
  }

  return {
    qty,
    unitPrice: displayUnitPrice,
    avgBuyPrice,
    invested,
    currentValue,
    hasCostBasis,
    pnl,
    pnlPct,
    hitTarget,
    recentChange,
  };
};

export const formatQty = (val, unitType = 'units') => {
  const num = Number(val) || 0;
  const formatted = Number.isInteger(num) ? num.toString() : num.toFixed(num < 1 ? 4 : 2).replace(/\.?0+$/, '');
  return `${formatted} ${unitType}`;
};
