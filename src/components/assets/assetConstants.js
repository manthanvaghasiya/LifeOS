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
  'Large-Cap',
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
  Groww: 'bg-positive-soft text-positive border-transparent',
  'ICICI Direct': 'bg-warning-soft text-warning border-transparent',
  'ASBA / Bank': 'bg-accent-soft text-accent border-transparent',
  'Physical / Bank': 'bg-subtle text-ink-secondary border-line',
  Other: 'bg-subtle text-ink-secondary border-line',
};

export const IPO_STATUS_STYLES = {
  Watchlist: 'bg-subtle text-ink-secondary border-line',
  Applied: 'bg-accent-soft text-accent border-accent/25',
  Allotted: 'bg-positive-soft text-positive border-positive/25',
  'Not Allotted': 'bg-negative-soft text-negative border-negative/25',
  Listed: 'bg-warning-soft text-warning border-warning/25',
};

export const MANDATE_STATUS_STYLES = {
  Pending: 'bg-subtle text-ink-secondary border-line',
  'Approved / Locked': 'bg-warning-soft text-warning border-warning/25',
  'Revoked / Unblocked': 'bg-accent-soft text-accent border-accent/25',
  Debited: 'bg-positive-soft text-positive border-positive/25',
};

export const ALLOCATION_COLORS = [
  '#2563EB', // Primary Blue
  '#059669', // Positive Emerald
  '#D97706', // Warning Amber
  '#0EA5E9', // Sky Blue
  '#E11D48', // Negative Rose
  '#14B8A6', // Teal
  '#64748B', // Slate
  '#3B82F6', // Bright Blue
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
  return /gold|silver|copper|hindcopper|sgb|goldbees|silverbees|silvercase|goldcase/i.test(
    `${asset.assetName || ''} ${asset.tickerOrIsin || ''}`
  );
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
