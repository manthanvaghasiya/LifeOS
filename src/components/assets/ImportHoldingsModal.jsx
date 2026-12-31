import React, { useState, useMemo, useRef } from 'react';
import {
  Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Download, Trash2, X,
} from 'lucide-react';
import { ResponsiveModal, Button, Badge } from '../ui/ds';
import { formatCurrency } from '../../utils/helpers';
import { readSpreadsheetFile, readSpreadsheetText } from '../../utils/readSpreadsheet';
import { BROKERS } from './assetConstants';

const toNum = (val) => {
  if (val === undefined || val === null || val === '') return null;
  const cleaned = String(val).replace(/[₹$,\s"]/g, '').replace(/−/g, '-').trim();
  if (!cleaned || cleaned === '-' || cleaned === 'NA' || cleaned === 'N/A') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

const normHeader = (h) => String(h || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Pick first matching column value from normalized header map
const pickField = (rowMap, aliases) => {
  for (const alias of aliases) {
    if (rowMap[alias] !== undefined && rowMap[alias] !== '') return rowMap[alias];
  }
  for (const alias of aliases) {
    const found = Object.keys(rowMap).find((k) => k.includes(alias) && rowMap[k] !== '');
    if (found) return rowMap[found];
  }
  return '';
};

const inferAssetClass = (name, categoryHint = '', tickerOrIsin = '', isMfFile = false) => {
  const txt = `${name} ${categoryHint}`.toLowerCase();
  const code = String(tickerOrIsin || '').toUpperCase();
  if (/silver\s*(etf|bees|fund|case|ietf)|silverbees|silvercase|silverietf/.test(txt)) return 'Silver ETF';
  if (/gold\s*(etf|bees|fund|case|ietf)|goldbees|goldcase|goldietf|\bsgb\b/.test(txt)) return 'Gold ETF';
  if (/index\s*fund|nifty\s*(50|next|100|200|500|midcap|smallcap).*fund|sensex.*fund/.test(txt)) return 'Index Fund';
  if (/\b(nifty\s*bees|niftybees|junior\s*bees|juniorbees|etf)\b/.test(txt) && /\bnifty|sensex|index\b/.test(txt)) return 'Index Fund';
  if (/liquid\s*fund|overnight\s*fund|money\s*market/.test(txt)) return 'Liquid Fund';
  if (isMfFile) return 'Mutual Fund';
  // Only infer Mutual Fund from numeric AMFI code or explicit MF words (never from INF* ISIN — ETFs share INF*!)
  if (
    /^\d{5,7}$/.test(code) ||
    /\b(direct\s*plan|regular\s*plan|mutual\s*fund|direct\s*growth|elss|flexi\s*cap|mid\s*cap|small\s*cap|large\s*cap|bluechip)\b/.test(txt)
  ) {
    return 'Mutual Fund';
  }
  return 'Equity';
};

const inferSubCategory = (name, subHint = '') => {
  const txt = `${name} ${subHint}`.toLowerCase();
  if (/nifty|sensex|index/.test(txt)) return 'Index';
  if (/flexi\s*cap|multi\s*cap/.test(txt)) return 'Flexi-Cap';
  if (/mid\s*cap/.test(txt)) return 'Mid-Cap';
  if (/small\s*cap/.test(txt)) return 'Small-Cap';
  if (/large\s*cap|bluechip/.test(txt)) return 'Large-Cap';
  if (/liquid|overnight|debt|money market/.test(txt)) return 'Liquid';
  if (/pharma|it |tech|bank|infra|sector|psu|defence|fmcg/.test(txt)) return 'Sectoral';
  return 'Other';
};

const detectBroker = (headers, fileName = '') => {
  const joined = `${fileName} ${headers.join(' ')}`.toLowerCase();
  if (joined.includes('groww') || (joined.includes('closing price') && joined.includes('buy value'))) {
    return 'Groww';
  }
  if (
    joined.includes('icici') ||
    joined.includes('breeze') ||
    joined.includes('stock symbol') ||
    joined.includes('value at market price') ||
    joined.includes('average cost price')
  ) {
    return 'ICICI Direct';
  }
  if (joined.includes('folio no') && joined.includes('scheme name')) {
    return 'Groww';
  }
  return 'Groww';
};

// Strip Groww/ICICI preamble metadata rows until the real header row is found
const findHeaderRowIndex = (matrix) => {
  const keywords = ['stock name', 'scheme name', 'company name', 'stock symbol', 'symbol', 'isin', 'quantity', 'units', 'qty', 'invested', 'average', 'asset name', 'name'];
  for (let i = 0; i < Math.min(matrix.length, 25); i++) {
    const row = Array.isArray(matrix[i]) ? matrix[i] : [];
    const normalized = row.map(normHeader).filter(Boolean);
    if (normalized.length < 2) continue;
    const hits = normalized.filter((cell) => keywords.some((kw) => cell.includes(kw))).length;
    if (hits >= 2) return i;
  }
  return 0;
};

const parseHoldingsMatrix = (matrix, fileName = '') => {
  if (!Array.isArray(matrix) || matrix.length < 2) return { rows: [], detectedBroker: 'Groww' };
  const headerIdx = findHeaderRowIndex(matrix);
  const rawHeaders = (matrix[headerIdx] || []).map((h) => String(h || '').trim());
  const headers = rawHeaders.map(normHeader);
  const detectedBroker = detectBroker(rawHeaders, fileName);
  const isMfFile = headers.some((h) => h.includes('scheme name') || h.includes('folio') || h.includes('amc') || h === 'units');

  const rows = [];
  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const rawRow = matrix[i];
    if (!Array.isArray(rawRow) || rawRow.every((c) => !String(c || '').trim())) continue;

    const rowMap = {};
    headers.forEach((h, colIdx) => {
      if (h) rowMap[h] = rawRow[colIdx] !== undefined ? String(rawRow[colIdx]).trim() : '';
    });

    const assetName = pickField(rowMap, [
      'scheme name', 'stock name', 'company name', 'security name', 'asset name', 'scrip name', 'instrument', 'stock symbol', 'symbol', 'name',
    ]);
    if (!assetName || /^(total|grand total|summary|subtotal|disclaimer|note)/i.test(assetName)) continue;

    const tickerOrIsin = pickField(rowMap, [
      'stock symbol', 'ticker', 'symbol', 'nse code', 'bse code', 'scheme code', 'amfi code', 'isin code', 'isin',
    ]).toUpperCase();

    const rawQty = toNum(pickField(rowMap, ['quantity', 'qty', 'units', 'total qty', 'available qty', 'balance units']));
    const avgBuyPrice = toNum(pickField(rowMap, ['average buy price', 'avg buy price', 'average cost price', 'avg cost', 'average price', 'avg price', 'buy price', 'cost price']));
    const unitPrice = toNum(pickField(rowMap, ['closing price', 'current market price', 'current nav', 'latest nav', 'ltp', 'nav', 'market price', 'current price']));
    let investedAmount = toNum(pickField(rowMap, ['buy value', 'invested value', 'invested amount', 'cost value', 'total cost', 'invested']));
    let currentValue = toNum(pickField(rowMap, ['closing value', 'current value', 'value at market price', 'market value', 'present value']));

    const quantity = rawQty !== null && rawQty >= 0 ? rawQty : (unitPrice && currentValue ? Math.round((currentValue / unitPrice) * 10000) / 10000 : 1);
    if (quantity <= 0 && !currentValue && !investedAmount) continue;

    if (investedAmount === null && avgBuyPrice !== null && quantity > 0) {
      investedAmount = Math.round(avgBuyPrice * quantity * 100) / 100;
    }
    if (currentValue === null && unitPrice !== null && quantity > 0) {
      currentValue = Math.round(unitPrice * quantity * 100) / 100;
    }
    if (currentValue === null && investedAmount !== null) {
      currentValue = investedAmount;
    }

    const catHint = pickField(rowMap, ['asset class', 'category', 'class']);
    const subHint = pickField(rowMap, ['sub category', 'subcategory']);
    const xirrVal = pickField(rowMap, ['xirr']);
    const rowBroker = pickField(rowMap, ['broker', 'platform']);
    const safeBroker = BROKERS.includes(rowBroker) ? rowBroker : detectedBroker;
    const assetClass = inferAssetClass(assetName, catHint, tickerOrIsin, isMfFile);
    const subCategory = inferSubCategory(assetName, subHint);
    const isEtf = !isMfFile || /\b(etf|bees|ietf|silvercase|goldcase|growwrail)\b/i.test(assetName);
    const isMf = !isEtf && ['Mutual Fund', 'Index Fund', 'Liquid Fund'].includes(assetClass);
    const computedAvg = avgBuyPrice !== null
      ? Math.round(avgBuyPrice * 10000) / 10000
      : (quantity > 0 && investedAmount ? Math.round((investedAmount / quantity) * 10000) / 10000 : null);
    const noteParts = [];
    if (xirrVal) noteParts.push(`XIRR: ${xirrVal}`);

    rows.push({
      _key: `${i}-${assetName}-${tickerOrIsin}`,
      assetName: assetName.slice(0, 120),
      tickerOrIsin: tickerOrIsin.slice(0, 40),
      broker: safeBroker,
      assetClass,
      subCategory,
      unitType: isMf ? 'units' : 'shares',
      quantity: Math.round(quantity * 10000) / 10000,
      avgBuyPrice: computedAvg,
      unitPrice: unitPrice !== null ? Math.round(unitPrice * 10000) / 10000 : (quantity > 0 && currentValue ? Math.round((currentValue / quantity) * 10000) / 10000 : null),
      investedAmount: Math.round((investedAmount || 0) * 100) / 100,
      currentValue: Math.round((currentValue || 0) * 100) / 100,
      ...(noteParts.length ? { notes: noteParts.join(' · ') } : {}),
    });
  }

  return { rows, detectedBroker };
};

const parseBrokerDate = (str) => {
  const s = String(str || '').trim();
  if (!s) return null;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  return null;
};

// Detect & group ICICI Direct Equity Profit & Loss (realized trades / IPO listing flips)
const parseRealizedPnlMatrix = (matrix, fileName = '') => {
  if (!Array.isArray(matrix) || matrix.length < 2) return null;
  const headerIdx = findHeaderRowIndex(matrix);
  const headers = (matrix[headerIdx] || []).map(normHeader);
  const isPnl =
    headers.some((h) => h.includes('sale date') || h.includes('sale value')) &&
    headers.some((h) => h.includes('purchase value') || h.includes('purchase date') || h.includes('profit loss'));
  if (!isPnl) return null;

  const grouped = new Map();
  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const rawRow = matrix[i];
    if (!Array.isArray(rawRow) || rawRow.every((c) => !String(c || '').trim())) continue;

    const rowMap = {};
    headers.forEach((h, colIdx) => {
      if (h) rowMap[h] = rawRow[colIdx] !== undefined ? String(rawRow[colIdx]).trim() : '';
    });

    const symbol = pickField(rowMap, ['stock symbol', 'symbol', 'company name', 'stock name']);
    if (!symbol || /profit\/loss|sold within|total|summary|year/i.test(symbol)) continue;

    const isin = pickField(rowMap, ['isin code', 'isin']).toUpperCase();
    const qty = toNum(pickField(rowMap, ['qty', 'quantity'])) || 0;
    const buyVal = toNum(pickField(rowMap, ['purchase value', 'buy value'])) || 0;
    const sellVal = toNum(pickField(rowMap, ['sale value', 'sell value'])) || 0;
    const pnl = toNum(pickField(rowMap, ['profit loss', 'gain loss'])) ?? (sellVal - buyVal);
    const buyDate = parseBrokerDate(pickField(rowMap, ['purchase date', 'buy date']));
    const sellDate = parseBrokerDate(pickField(rowMap, ['sale date', 'sell date']));
    if (qty <= 0 && buyVal <= 0) continue;

    const key = isin || symbol.toUpperCase();
    const prev = grouped.get(key) || {
      _key: key,
      companyName: symbol,
      applicationRef: isin,
      broker: /icici/i.test(`${fileName} ${headers.join(' ')}`) || headers.includes('stock symbol') ? 'ICICI Direct' : 'Groww',
      qty: 0,
      buyVal: 0,
      sellVal: 0,
      pnl: 0,
      fills: 0,
      allotmentDate: buyDate,
      listingDate: sellDate,
    };
    prev.qty += qty;
    prev.buyVal += buyVal;
    prev.sellVal += sellVal;
    prev.pnl += pnl;
    prev.fills += 1;
    if (buyDate && (!prev.allotmentDate || buyDate < prev.allotmentDate)) prev.allotmentDate = buyDate;
    if (sellDate && (!prev.listingDate || sellDate > prev.listingDate)) prev.listingDate = sellDate;
    grouped.set(key, prev);
  }

  const ipoRows = Array.from(grouped.values()).map((g) => ({
    _key: g._key,
    companyName: g.companyName,
    issueType: 'Mainboard',
    broker: g.broker,
    applicationRef: g.applicationRef,
    lotSize: Math.round(g.qty * 10000) / 10000,
    bidPrice: g.qty > 0 ? Math.round((g.buyVal / g.qty) * 100) / 100 : 0,
    amountBlocked: Math.round(g.buyVal * 100) / 100,
    listingPrice: g.qty > 0 ? Math.round((g.sellVal / g.qty) * 100) / 100 : 0,
    realizedGainLoss: Math.round(g.pnl * 100) / 100,
    allotmentDate: g.allotmentDate,
    listingDate: g.listingDate,
    notes: `${g.broker} P&L (${g.companyName}): ${g.fills} fill${g.fills > 1 ? 's' : ''}, net proceeds ₹${(Math.round(g.sellVal * 100) / 100).toLocaleString('en-IN')}`,
  }));

  return ipoRows.length > 0 ? ipoRows : null;
};

const SAMPLE_CSV = `Stock Name,Symbol,Broker,Category,Quantity,Average Buy Price,Invested Value,Current Price,Current Value
TCS Ltd,TCS,ICICI Direct,Equity,10,3600,36000,4100,41000
Nippon India Gold Bees ETF,GOLDBEES,Groww,Gold ETF,100,58,5800,72,7200
Parag Parikh Flexi Cap Direct Growth,122639,Groww,Mutual Fund,250.5,68.2,17084.1,84.5,21167.25`;

const ImportHoldingsModal = ({ isOpen, onClose, onImport, onImportIpos }) => {
  const fileRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [pnlRows, setPnlRows] = useState([]);
  const [brokerOverride, setBrokerOverride] = useState('Groww');
  const [fileName, setFileName] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [mode, setMode] = useState('upload'); // 'upload' | 'paste'
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetAll = () => {
    setRows([]);
    setPnlRows([]);
    setFileName('');
    setPasteText('');
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleClose = () => {
    resetAll();
    onClose?.();
  };

  const processMatrix = (matrix, name = '') => {
    setError('');
    setRows([]);
    setPnlRows([]);

    // 1. Check if this is a Realized P&L statement (e.g. ICICI Direct EQProfitLossDetails.xls)
    const realized = parseRealizedPnlMatrix(matrix, name);
    if (realized) {
      setPnlRows(realized);
      setBrokerOverride(realized[0].broker || 'ICICI Direct');
      return;
    }

    // 2. Otherwise parse as active Holdings statement (Groww / ICICI Direct / generic)
    const { rows: mapped, detectedBroker } = parseHoldingsMatrix(matrix, name);
    if (mapped.length === 0) {
      setError('Could not detect any holdings or P&L trades. Check that your file has Name/Symbol and Quantity/Value columns.');
      return;
    }
    setBrokerOverride(detectedBroker);
    setRows(mapped);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    try {
      const matrix = await readSpreadsheetFile(file);
      processMatrix(matrix, file.name);
    } catch (err) {
      setError(err?.message || 'Could not read the selected file.');
    }
  };

  const handleBrokerChange = (nextBroker) => {
    setBrokerOverride(nextBroker);
    setRows((prev) => prev.map((r) => ({ ...r, broker: nextBroker })));
  };

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        invested: acc.invested + (Number(r.investedAmount) || 0),
        current: acc.current + (Number(r.currentValue) || 0),
      }),
      { invested: 0, current: 0 }
    );
  }, [rows]);

  const pnlTotals = useMemo(() => {
    return pnlRows.reduce(
      (acc, r) => ({
        invested: acc.invested + (Number(r.amountBlocked) || 0),
        profit: acc.profit + (Number(r.realizedGainLoss) || 0),
      }),
      { invested: 0, profit: 0 }
    );
  }, [pnlRows]);

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lifeos-holdings-sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    if (pnlRows.length > 0) {
      setSubmitting(true);
      try {
        const ok = await onImportIpos?.(
          pnlRows.map((row) => {
            const clean = { ...row };
            delete clean._key;
            return clean;
          })
        );
        if (ok) handleClose();
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (rows.length === 0) return;
    setSubmitting(true);
    try {
      const ok = await onImport?.({
        holdings: rows.map((row) => {
          const clean = { ...row };
          delete clean._key;
          return clean;
        }),
        brokerFallback: brokerOverride,
      });
      if (ok) handleClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import Holdings (Groww & ICICI Direct)"
      subtitle="Upload your exported Holdings CSV — automatically detects stocks, ETFs, and mutual funds. Re-importing updates existing holdings without duplicates."
      size="lg"
    >
      <div className="space-y-4">
        {/* Source Tips */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11.5px]">
          <div className="p-3 rounded-xl bg-subtle/70 border border-line">
            <div className="font-bold text-ink mb-0.5">Groww Export</div>
            <div className="text-ink-muted leading-snug">
              Reports → <strong>Holdings Statement (Stocks / Mutual Funds)</strong> → Download CSV (or convert Excel to CSV).
            </div>
          </div>
          <div className="p-3 rounded-xl bg-subtle/70 border border-line">
            <div className="font-bold text-ink mb-0.5">ICICI Direct Export</div>
            <div className="text-ink-muted leading-snug">
              Portfolio → <strong>Equity / MF Holdings</strong> → Export CSV / copy rows &amp; paste below.
            </div>
          </div>
        </div>

        {/* Mode Switch */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex p-1 rounded-full bg-subtle border border-line">
            {[
              { id: 'upload', label: 'Upload CSV' },
              { id: 'paste', label: 'Paste from Excel' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => { setMode(tab.id); setError(''); }}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-colors ${
                  mode === tab.id ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            Sample CSV
          </button>
        </div>

        {mode === 'upload' ? (
          <div
            onClick={() => fileRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}
            className="border-2 border-dashed border-line hover:border-accent/55 rounded-2xl p-6 text-center cursor-pointer bg-subtle/35 transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt,.xls,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-11 h-11 rounded-2xl bg-accent-soft text-accent inline-flex items-center justify-center mb-2.5">
              {fileName ? <FileSpreadsheet className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
            </div>
            <div className="text-[13.5px] font-bold text-ink">
              {fileName || 'Click to choose Holdings / P&L file (.csv, .xls, .xlsx)'}
            </div>
            <div className="text-[12px] text-ink-muted mt-1">
              Supports Groww CSV, ICICI Direct .xls/.xlsx Holdings &amp; Realized P&amp;L statements
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste rows directly from Excel, Google Sheets, or CSV (include the header row)..."
              className="ds-input w-full h-auto py-2.5 text-[12px] font-mono"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => processMatrix(readSpreadsheetText(pasteText), 'pasted.csv')}
              disabled={!pasteText.trim()}
            >
              Parse Pasted Rows
            </Button>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-negative-soft border border-negative/25 text-negative text-[12.5px] font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Live Preview Table */}
        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-positive-soft/60 border border-positive/25">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
                <CheckCircle2 className="w-4 h-4 text-positive shrink-0" />
                <span className="num">
                  {rows.length} {rows.length === 1 ? 'holding' : 'holdings'} ready · Value{' '}
                  {formatCurrency(Math.round(totals.current))}
                  {totals.invested > 0 ? ` (Invested ${formatCurrency(Math.round(totals.invested))})` : ''}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11.5px] text-ink-secondary font-medium">Broker:</span>
                <select
                  value={brokerOverride}
                  onChange={(e) => handleBrokerChange(e.target.value)}
                  className="h-8 px-2.5 rounded-lg bg-surface border border-line text-[12px] font-semibold text-ink outline-none"
                >
                  {BROKERS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={resetAll}
                  aria-label="Clear preview"
                  className="w-8 h-8 rounded-lg bg-surface border border-line text-ink-muted hover:text-negative inline-flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="max-h-64 overflow-auto rounded-xl border border-line">
              <table className="w-full text-left text-[12px] border-collapse min-w-[560px]">
                <thead className="sticky top-0 bg-subtle text-ink-muted text-[10.5px] uppercase tracking-wider border-b border-line">
                  <tr>
                    <th className="py-2 px-3">Holding</th>
                    <th className="py-2 px-2">Type</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2 text-right">Invested</th>
                    <th className="py-2 px-2 text-right">Value</th>
                    <th className="py-2 px-2 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((row) => (
                    <tr key={row._key} className="hover:bg-subtle/40">
                      <td className="py-2 px-3 max-w-[210px]">
                        <div className="font-semibold text-ink truncate" title={row.assetName}>{row.assetName}</div>
                        <div className="text-[10.5px] text-ink-muted truncate">
                          {row.broker}{row.tickerOrIsin ? ` · ${row.tickerOrIsin}` : ''}
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <Badge tone={row.assetClass === 'Equity' ? 'accent' : 'neutral'} className="text-[10px]">
                          {row.assetClass}
                        </Badge>
                      </td>
                      <td className="py-2 px-2 text-right num font-medium text-ink-secondary">{row.quantity}</td>
                      <td className="py-2 px-2 text-right num text-ink-secondary">
                        {row.investedAmount > 0 ? formatCurrency(Math.round(row.investedAmount)) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right num font-semibold text-ink">
                        {formatCurrency(Math.round(row.currentValue))}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((r) => r._key !== row._key))}
                          aria-label={`Remove ${row.assetName}`}
                          className="text-ink-muted hover:text-negative p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Realized P&L (Sold IPOs) Preview */}
        {pnlRows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-accent-soft/70 border border-accent/25">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
                <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
                <span className="num">
                  Realized P&amp;L detected: {pnlRows.length} sold trades · Invested{' '}
                  {formatCurrency(Math.round(pnlTotals.invested))} · Profit{' '}
                  <span className={pnlTotals.profit >= 0 ? 'text-positive' : 'text-negative'}>
                    {pnlTotals.profit >= 0 ? '+' : ''}{formatCurrency(Math.round(pnlTotals.profit))}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={resetAll}
                aria-label="Clear preview"
                className="w-8 h-8 rounded-lg bg-surface border border-line text-ink-muted hover:text-negative inline-flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11.5px] text-ink-muted leading-snug">
              These positions are already <strong>sold</strong>, so LifeOS will import them into your <strong>Mainboard IPOs</strong> tab (instead of inflating live Holdings).
            </p>
            <div className="max-h-56 overflow-auto rounded-xl border border-line">
              <table className="w-full text-left text-[12px] border-collapse min-w-[500px]">
                <thead className="sticky top-0 bg-subtle text-ink-muted text-[10.5px] uppercase tracking-wider border-b border-line">
                  <tr>
                    <th className="py-2 px-3">Stock / ISIN</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2 text-right">Buy</th>
                    <th className="py-2 px-2 text-right">Net Sell</th>
                    <th className="py-2 px-2 text-right">P&amp;L</th>
                    <th className="py-2 px-2 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {pnlRows.map((row) => (
                    <tr key={row._key} className="hover:bg-subtle/40">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-ink">{row.companyName}</div>
                        <div className="text-[10.5px] text-ink-muted">{row.applicationRef}</div>
                      </td>
                      <td className="py-2 px-2 text-right num">{row.lotSize}</td>
                      <td className="py-2 px-2 text-right num">₹{row.bidPrice}</td>
                      <td className="py-2 px-2 text-right num">₹{row.listingPrice}</td>
                      <td className={`py-2 px-2 text-right num font-bold ${row.realizedGainLoss >= 0 ? 'text-positive' : 'text-negative'}`}>
                        {row.realizedGainLoss >= 0 ? '+' : ''}{formatCurrency(Math.round(row.realizedGainLoss))}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => setPnlRows((prev) => prev.filter((r) => r._key !== row._key))}
                          aria-label={`Remove ${row.companyName}`}
                          className="text-ink-muted hover:text-negative p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={handleClose}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            loading={submitting}
            disabled={rows.length === 0 && pnlRows.length === 0}
          >
            {pnlRows.length > 0
              ? `Import ${pnlRows.length} Realized IPOs`
              : `Import ${rows.length > 0 ? `${rows.length} Holdings` : 'Holdings'}`}
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  );
};

export default ImportHoldingsModal;
