import React, { useMemo, useState } from 'react';
import {
  Plus, TrendingUp, Pencil, Trash2, Briefcase, AlertTriangle, History,
  ChevronDown, PieChart as PieChartIcon, Repeat, ArrowRight
} from 'lucide-react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { formatCurrency } from '../../utils/helpers';
import {
  Card, Badge, Button, SearchInput, EmptyState,
  ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS
} from '../ui/ds';
import InkWell from '../ui/InkWell';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { Haptics } from '../../utils/haptics';
import {
  ALLOCATION_COLORS,
  ASSET_CLASSES,
  BROKER_BADGE_STYLES,
  BROKERS,
  formatQty,
  getHoldingMetrics,
} from './assetConstants';

const isMutualFundAsset = (asset) => {
  const cls = asset?.assetClass || asset?.category || 'Other';
  if (cls === 'Mutual Fund' || cls === 'Liquid Fund') return true;
  if (cls === 'Index Fund') {
    const looksLikeEtf =
      asset?.unitType === 'shares' ||
      /\b(etf|bees|ietf|silvercase|goldcase|growwrail)\b/i.test(asset?.assetName || '');
    return !looksLikeEtf;
  }
  return false;
};

const getOrdinalShort = (n) => {
  const num = Number(n) || 1;
  const s = ['th', 'st', 'nd', 'rd'];
  const v = num % 100;
  return `${num}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

const HoldingsTab = ({ assets = [], sips = [], onOpenSips, onAdd, onEdit, onUpdatePrice, onDelete, onViewHistory }) => {
  const [brokerFilter, setBrokerFilter] = useState('All');
  const [classFilter, setClassFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [showMobileAlloc, setShowMobileAlloc] = useState(false);
  const [actionAsset, setActionAsset] = useState(null);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (brokerFilter !== 'All' && (a.broker || 'Other') !== brokerFilter) return false;
      if (classFilter !== 'All' && (a.assetClass || a.category || 'Other') !== classFilter) return false;
      if (q) {
        const hay = `${a.assetName || ''} ${a.tickerOrIsin || ''} ${a.subCategory || ''} ${a.broker || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assets, brokerFilter, classFilter, search]);

  const filteredTotals = useMemo(() => {
    let totalCurrent = 0;
    let totalInvested = 0;
    filteredAssets.forEach((a) => {
      const m = getHoldingMetrics(a);
      totalCurrent += m.currentValue;
      totalInvested += m.invested;
    });
    const pnl = totalInvested > 0 ? totalCurrent - totalInvested : 0;
    const pnlPct = totalInvested > 0 ? (pnl / totalInvested) * 100 : 0;
    return { totalCurrent, totalInvested, pnl, pnlPct, hasCost: totalInvested > 0 };
  }, [filteredAssets]);

  // Map linked active SIP schedule(s) by asset _id
  const sipByAssetId = useMemo(() => {
    const map = {};
    sips
      .filter((s) => s.isActive !== false && s.linkedAssetId)
      .forEach((s) => {
        if (!map[s.linkedAssetId]) map[s.linkedAssetId] = s;
      });
    return map;
  }, [sips]);

  const totalMonthlySip = useMemo(
    () => sips.filter((s) => s.isActive !== false).reduce((sum, s) => sum + (Number(s.amount) || 0), 0),
    [sips]
  );

  // Split Mutual Funds (SIP) cleanly from Stocks & ETFs
  const { mutualFunds, stocksAndEtfs } = useMemo(() => {
    const mf = [];
    const eq = [];
    filteredAssets.forEach((a) => {
      if (isMutualFundAsset(a)) mf.push(a);
      else eq.push(a);
    });
    return { mutualFunds: mf, stocksAndEtfs: eq };
  }, [filteredAssets]);

  const calcGroupTotals = (list) => {
    let current = 0;
    let invested = 0;
    list.forEach((a) => {
      const m = getHoldingMetrics(a);
      current += m.currentValue;
      invested += m.invested;
    });
    const pnl = invested > 0 ? current - invested : 0;
    const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
    return { current, invested, pnl, pnlPct, hasCost: invested > 0 };
  };

  // Allocation Donut by subCategory (falling back to assetClass)
  const allocationData = useMemo(() => {
    const map = {};
    filteredAssets.forEach((a) => {
      const m = getHoldingMetrics(a);
      if (m.currentValue <= 0) return;
      const key = a.subCategory && a.subCategory !== 'Other'
        ? a.subCategory
        : (a.assetClass || a.category || 'Other');
      map[key] = (map[key] || 0) + m.currentValue;
    });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value);
  }, [filteredAssets]);

  const allocationTotal = useMemo(
    () => allocationData.reduce((s, d) => s + d.value, 0) || 1,
    [allocationData]
  );

  // Broker Split Bar Chart
  const brokerSplitData = useMemo(() => {
    const map = {};
    assets.forEach((a) => {
      const key = a.broker || 'Other';
      const m = getHoldingMetrics(a);
      if (!map[key]) map[key] = { name: key, Current: 0, Invested: 0 };
      map[key].Current += Math.round(m.currentValue);
      map[key].Invested += Math.round(m.invested);
    });
    return Object.values(map).sort((a, b) => b.Current - a.Current);
  }, [assets]);

  return (
    <div className="space-y-4">
      {/* Mobile Collapsible Allocation Toggle (< lg — keeps holdings above the fold) */}
      {assets.length > 0 && (
        <div className="lg:hidden space-y-2.5">
          <button
            type="button"
            onClick={() => { Haptics.selection(); setShowMobileAlloc((v) => !v); }}
            className="w-full min-h-[44px] px-4 rounded-2xl bg-surface border border-line flex items-center justify-between gap-2 text-[13px] font-semibold text-ink shadow-xs active:scale-[0.99] transition-transform"
          >
            <span className="inline-flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-accent" />
              <span>Allocation Breakdown</span>
              <span className="num text-[11px] font-semibold text-ink-muted">
                ({allocationData.length} buckets)
              </span>
            </span>
            <ChevronDown className={`w-4 h-4 text-ink-muted transition-transform ${showMobileAlloc ? 'rotate-180' : ''}`} />
          </button>

          {showMobileAlloc && allocationData.length > 0 && (
            <Card padding="md" className="space-y-3">
              <div className="w-full h-2.5 rounded-full overflow-hidden flex gap-0.5 bg-subtle">
                {allocationData.map((entry, idx) => (
                  <div
                    key={entry.name}
                    className="h-full"
                    style={{
                      width: `${(entry.value / allocationTotal) * 100}%`,
                      backgroundColor: ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length],
                    }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                {allocationData.slice(0, 6).map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between gap-1.5 text-[12px] min-w-0">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length] }}
                      />
                      <span className="truncate text-ink-secondary font-medium">{item.name}</span>
                    </span>
                    <span className="num font-bold text-ink shrink-0">
                      {((item.value / allocationTotal) * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Compact Balanced Top Analytics Row (lg+) — UNTOUCHED */}
      {assets.length > 0 && (
        <div className="hidden lg:grid grid-cols-12 gap-4 items-stretch">
          {/* Allocation Donut */}
          <Card padding="md" className="lg:col-span-6 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h3 className="text-[14px] font-semibold text-ink leading-tight">
                  Allocation Breakdown
                </h3>
                <p className="text-[11.5px] text-ink-muted mt-0.5">
                  By sub-category (Index, Mid-Cap, Flexi-Cap, Liquid &amp; classes)
                </p>
              </div>
              <Badge tone="outline" className="num">
                {allocationData.length} buckets
              </Badge>
            </div>
            {allocationData.length > 0 ? (
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="relative w-40 h-40 shrink-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                    <PieChart>
                      <Pie
                        data={allocationData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={70}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {allocationData.map((entry, idx) => (
                          <Cell key={entry.name} fill={ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(val) => formatCurrency(val)}
                          />
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-ink-muted">Total</span>
                    <span className="num text-[13px] font-bold text-ink mt-0.5">
                      {allocationTotal >= 100000
                        ? `₹${(allocationTotal / 100000).toFixed(1)}L`
                        : allocationTotal >= 1000
                        ? `₹${Math.round(allocationTotal / 1000)}k`
                        : formatCurrency(allocationTotal)}
                    </span>
                  </div>
                </div>
                <div className="flex-1 w-full space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {allocationData.map((item, idx) => {
                    const pct = (item.value / allocationTotal) * 100;
                    return (
                      <div key={item.name} className="flex items-center justify-between gap-2 text-[12px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length] }}
                          />
                          <span className="font-medium text-ink-secondary truncate">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="num text-[11px] text-ink-muted hidden sm:inline">
                            {formatCurrency(item.value)}
                          </span>
                          <span className="num font-semibold text-ink w-11 text-right">
                            {pct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-[12.5px] text-ink-muted">
                No value data yet.
              </div>
            )}
          </Card>

          {/* Broker Split Bar */}
          <Card padding="md" className="lg:col-span-6 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h3 className="text-[14px] font-semibold text-ink leading-tight">
                  Broker Split
                </h3>
                <p className="text-[11.5px] text-ink-muted mt-0.5">
                  Invested vs Current value across Groww, ICICI Direct &amp; Physical
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium text-ink-secondary shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-sm bg-[#94A3B8]" /> Invested
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-sm bg-[#2563EB]" /> Current
                </span>
              </div>
            </div>
            <div className="w-full h-40">
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <BarChart data={brokerSplitData} margin={{ top: 6, right: 12, left: -8, bottom: 0 }} barGap={6}>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={CHART_AXIS_TICK}
                    tickFormatter={(v) => `₹${v >= 100000 ? `${(v / 100000).toFixed(1)}L` : v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--bg-subtle)', opacity: 0.5 }}
                    content={
                      <ChartTooltip
                        valueFormatter={(val) => formatCurrency(val)}
                      />
                    }
                  />
                  <Bar dataKey="Invested" fill="#94A3B8" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="Current" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Single-Row Desktop Filter Bar / Snap-Scroll Mobile Broker Chips */}
      <Card padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-0.5 px-0.5">
          {['All', ...BROKERS].map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => { Haptics.selection(); setBrokerFilter(b); }}
              className={`snap-start min-h-[40px] lg:min-h-0 lg:h-8 px-3.5 lg:px-3 rounded-full text-[12.5px] lg:text-[12px] font-semibold lg:font-medium border whitespace-nowrap transition-colors active:scale-95 ${
                brokerFilter === b
                  ? 'bg-ink text-surface border-ink'
                  : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-accent/40'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:min-w-0">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by asset class"
            className="h-10 md:h-9 px-3 rounded-[10px] bg-subtle border border-line text-[12.5px] font-medium text-ink outline-none focus:border-accent"
          >
            <option value="All">All Asset Classes</option>
            {ASSET_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticker, fund..."
            className="sm:w-56 !h-10 md:!h-9"
          />

          <Button size="sm" leftIcon={Plus} onClick={() => onAdd(null)} className="shrink-0 !h-10 md:!h-9">
            Add Holding
          </Button>
        </div>
      </Card>

      {/* Holdings Terminal */}
      {filteredAssets.length === 0 ? (
        <Card>
          <EmptyState
            icon={Briefcase}
            title="No matching holdings"
            description="Add your Groww, ICICI Direct, ETF, or mutual fund positions to track portfolio P&L."
            action={
              <Button leftIcon={Plus} onClick={() => onAdd(null)}>
                Add First Holding
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {/* DESKTOP — Separated Mutual Funds (SIP) & Stocks / ETFs Tables */}
          <div className="hidden lg:block space-y-4">
            {[
              {
                id: 'mf',
                title: 'Mutual Funds (SIP)',
                subtitle: 'AMFI NAV · Direct Growth plans',
                items: mutualFunds,
                qtyHeader: 'Units & Avg NAV',
                priceHeader: 'Live NAV',
                isMf: true,
              },
              {
                id: 'eq',
                title: 'Stocks & ETFs',
                subtitle: 'NSE / BSE exchange-traded shares & ETFs',
                items: stocksAndEtfs,
                qtyHeader: 'Qty & Avg Cost',
                priceHeader: 'Live Price',
                isMf: false,
              },
            ]
              .filter((sec) => sec.items.length > 0)
              .map((sec) => {
                const gt = calcGroupTotals(sec.items);
                const gtGain = gt.pnl >= 0;
                return (
                  <Card key={sec.id} className="overflow-hidden">
                    <div className="px-5 py-3 bg-subtle/50 border-b border-line flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 ${sec.isMf ? 'bg-accent-soft text-accent' : 'bg-positive-soft text-positive'}`}>
                          {sec.isMf ? <Repeat className="w-3.5 h-3.5" /> : <Briefcase className="w-3.5 h-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-[13.5px] font-bold text-ink">{sec.title}</h3>
                            <span className="num text-[11px] font-semibold text-ink-muted bg-surface border border-line px-1.5 py-0.5 rounded-md">
                              {sec.items.length}
                            </span>
                            {sec.isMf && totalMonthlySip > 0 && (
                              <span className="num text-[11px] font-semibold text-accent bg-accent-soft px-2 py-0.5 rounded-full">
                                SIP {formatCurrency(totalMonthlySip)}/mo
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-muted leading-tight">{sec.subtitle}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-[12px]">
                        <span className="num text-ink-secondary">
                          Invested <strong className="text-ink ml-1">{gt.hasCost ? formatCurrency(gt.invested) : '—'}</strong>
                        </span>
                        <span className="num text-ink-secondary">
                          Value <strong className="text-ink ml-1">{formatCurrency(gt.current)}</strong>
                        </span>
                        {gt.hasCost && (
                          <span className={`num font-semibold ${gtGain ? 'text-positive' : 'text-negative'}`}>
                            {gtGain ? '+' : '−'}{formatCurrency(Math.abs(gt.pnl))} ({gtGain ? '+' : ''}{gt.pnlPct.toFixed(2)}%)
                          </span>
                        )}
                        {sec.isMf && onOpenSips && (
                          <button
                            type="button"
                            onClick={onOpenSips}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-accent hover:underline"
                          >
                            <span>SIP Schedules</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-white/75 dark:bg-[#161E30]/75 border-b border-line/70">
                          <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                            <th className="py-2.5 pl-5 pr-3">{sec.isMf ? 'Mutual Fund / Scheme' : 'Stock / ETF Ticker'}</th>
                            <th className="py-2.5 px-3 text-right">{sec.qtyHeader}</th>
                            <th className="py-2.5 px-3 text-right">{sec.priceHeader}</th>
                            <th className="py-2.5 px-3 text-right">Invested</th>
                            <th className="py-2.5 px-3 text-right">Current Value</th>
                            <th className="py-2.5 px-3 text-right">Total P&amp;L</th>
                            <th className="py-2.5 pl-3 pr-5 text-right w-40">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {sec.items.map((asset) => {
                            const m = getHoldingMetrics(asset);
                            const brokerStyle = BROKER_BADGE_STYLES[asset.broker] || BROKER_BADGE_STYLES.Other;
                            const isGain = m.pnl >= 0;
                            const linkedSip = sipByAssetId[asset._id];
                            const subLabel = asset.subCategory && asset.subCategory !== 'Other'
                              ? asset.subCategory
                              : (asset.assetClass || asset.category || 'Other');

                            return (
                              <tr
                                key={asset._id}
                                onClick={() => onViewHistory(asset)}
                                className="group hover:bg-subtle/45 transition-colors cursor-pointer"
                              >
                                <td className="py-3 pl-5 pr-3">
                                  <div className="flex flex-col gap-1 min-w-0 max-w-[320px]">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="text-[13.5px] font-semibold text-ink truncate" title={asset.assetName}>
                                        {asset.assetName}
                                      </span>
                                      {m.hitTarget && (
                                        <Badge tone="success" className="text-[10px] shrink-0">
                                          <AlertTriangle className="w-3 h-3" /> Buy Zone
                                        </Badge>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-medium leading-none ${brokerStyle}`}>
                                        {asset.broker || 'Other'}
                                      </span>
                                      <span className="text-[10.5px] text-ink-muted font-medium">{subLabel}</span>
                                      {linkedSip && (
                                        <span className="num inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-accent-soft text-accent text-[10px] font-semibold leading-none">
                                          <Repeat className="w-2.5 h-2.5" />
                                          {formatCurrency(linkedSip.amount)} · {getOrdinalShort(linkedSip.dayOfMonth)}
                                        </span>
                                      )}
                                      {asset.tickerOrIsin && (
                                        <span className="text-[10px] font-mono text-ink-muted bg-subtle px-1.5 py-0.5 rounded">
                                          {asset.tickerOrIsin}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                  <div className="num text-[13px] font-medium text-ink">
                                    {formatQty(m.qty, asset.unitType || 'units')}
                                  </div>
                                  <div className="num text-[11px] text-ink-muted">
                                    {m.avgBuyPrice ? `Avg ${formatCurrency(m.avgBuyPrice)}` : 'Avg —'}
                                  </div>
                                </td>

                                <td className="py-3 px-3 text-right num text-[13px] font-medium text-ink whitespace-nowrap">
                                  {m.unitPrice ? formatCurrency(m.unitPrice) : '—'}
                                </td>

                                <td className="py-3 px-3 text-right num text-[13px] text-ink-secondary whitespace-nowrap">
                                  {m.hasCostBasis ? formatCurrency(m.invested) : '—'}
                                </td>

                                <td className="py-3 px-3 text-right num text-[13.5px] font-semibold text-ink whitespace-nowrap">
                                  {formatCurrency(m.currentValue)}
                                </td>

                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                  {m.hasCostBasis ? (
                                    <div className="inline-flex flex-col items-end">
                                      <span className={`num text-[13px] font-semibold ${isGain ? 'text-positive' : 'text-negative'}`}>
                                        {isGain ? '+' : '−'}{formatCurrency(Math.abs(m.pnl))}
                                      </span>
                                      <div className="flex items-center gap-1.5 mt-0.5">
                                        <span
                                          className={`num text-[10.5px] font-semibold px-1.5 py-0.5 rounded leading-none ${
                                            isGain ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative'
                                          }`}
                                        >
                                          {isGain ? '+' : ''}{m.pnlPct.toFixed(2)}%
                                        </span>
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-[11.5px] text-ink-muted">Set avg cost</span>
                                  )}
                                </td>

                                <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center justify-end gap-1 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity duration-150">
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); onUpdatePrice(asset); }}
                                      title="Update Price / NAV"
                                      aria-label={`Update price for ${asset.assetName}`}
                                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-positive bg-positive-soft/70 hover:bg-positive-soft transition-colors"
                                    >
                                      <TrendingUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); onViewHistory(asset); }}
                                      title="Price History"
                                      aria-label={`View history for ${asset.assetName}`}
                                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-secondary hover:text-accent hover:bg-accent-soft transition-colors"
                                    >
                                      <History className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); onEdit(asset); }}
                                      title="Edit Holding"
                                      aria-label={`Edit ${asset.assetName}`}
                                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-secondary hover:text-accent hover:bg-subtle transition-colors"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); onDelete(asset._id); }}
                                      title="Delete Holding"
                                      aria-label={`Delete ${asset.assetName}`}
                                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                );
              })}

            {/* Combined Grand Totals Footer */}
            <div className="px-5 py-3 rounded-2xl bg-subtle/70 border border-line flex items-center justify-between gap-4 text-[12.5px]">
              <span className="num text-ink-secondary font-medium">
                Total Portfolio ({filteredAssets.length} holdings)
              </span>
              <div className="flex items-center gap-6">
                <span className="num text-ink-secondary">
                  Invested <strong className="text-ink ml-1">{filteredTotals.hasCost ? formatCurrency(filteredTotals.totalInvested) : '—'}</strong>
                </span>
                <span className="num text-ink-secondary">
                  Current <strong className="text-ink ml-1">{formatCurrency(filteredTotals.totalCurrent)}</strong>
                </span>
                {filteredTotals.hasCost && (
                  <span className={`num font-semibold ${filteredTotals.pnl >= 0 ? 'text-positive' : 'text-negative'}`}>
                    Net P&amp;L {filteredTotals.pnl >= 0 ? '+' : '−'}{formatCurrency(Math.abs(filteredTotals.pnl))}{' '}
                    ({filteredTotals.pnl >= 0 ? '+' : ''}{filteredTotals.pnlPct.toFixed(2)}%)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* MOBILE — Separated Mutual Funds (SIP) & Stocks / ETFs Lists (< lg) */}
          <div className="lg:hidden space-y-4">
            {[
              { id: 'mf', title: 'Mutual Funds (SIP)', items: mutualFunds, isMf: true },
              { id: 'eq', title: 'Stocks & ETFs', items: stocksAndEtfs, isMf: false },
            ]
              .filter((sec) => sec.items.length > 0)
              .map((sec) => {
                const gt = calcGroupTotals(sec.items);
                const gtGain = gt.pnl >= 0;
                return (
                  <div key={sec.id} className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13.5px] font-bold text-ink">{sec.title}</span>
                        {sec.isMf && totalMonthlySip > 0 && (
                          <span className="num text-[10.5px] font-semibold text-accent bg-accent-soft px-2 py-0.5 rounded-full">
                            {formatCurrency(totalMonthlySip)}/mo
                          </span>
                        )}
                      </div>
                      <span className={`num text-[11.5px] font-semibold ${!gt.hasCost ? 'text-ink-muted' : gtGain ? 'text-positive' : 'text-negative'}`}>
                        {formatCurrency(gt.current)}
                        {gt.hasCost ? ` (${gtGain ? '+' : ''}${gt.pnlPct.toFixed(1)}%)` : ''}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-surface border border-line overflow-hidden divide-y divide-line shadow-xs">
                      {sec.items.map((asset) => {
                        const m = getHoldingMetrics(asset);
                        const brokerStyle = BROKER_BADGE_STYLES[asset.broker] || BROKER_BADGE_STYLES.Other;
                        const isGain = m.pnl >= 0;
                        const linkedSip = sipByAssetId[asset._id];
                        const subLabel = asset.subCategory && asset.subCategory !== 'Other'
                          ? asset.subCategory
                          : (asset.assetClass || asset.category || 'Other');

                        return (
                          <InkWell
                            key={asset._id}
                            haptic="light"
                            onClick={() => setActionAsset(asset)}
                            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[14px] font-semibold text-ink truncate">
                                  {asset.assetName}
                                </span>
                                {m.hitTarget && (
                                  <span className="w-2 h-2 rounded-full bg-positive shrink-0" title="Buy Zone" />
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-semibold leading-none ${brokerStyle}`}>
                                  {asset.broker || 'Other'}
                                </span>
                                <span className="text-[11px] font-medium text-ink-muted">{subLabel}</span>
                                {linkedSip && (
                                  <span className="num px-1.5 py-0.5 rounded bg-accent-soft text-accent text-[9.5px] font-semibold leading-none">
                                    SIP {formatCurrency(linkedSip.amount)} · {getOrdinalShort(linkedSip.dayOfMonth)}
                                  </span>
                                )}
                              </div>
                              <p className="num text-[11.5px] text-ink-muted mt-1 truncate">
                                {formatQty(m.qty, asset.unitType || 'units')}
                                {m.avgBuyPrice ? ` · Avg ${formatCurrency(m.avgBuyPrice)}` : ''}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="num text-[14.5px] font-bold text-ink leading-tight">
                                {formatCurrency(m.currentValue)}
                              </div>
                              {m.hasCostBasis ? (
                                <div className={`num text-[11.5px] font-semibold mt-0.5 ${isGain ? 'text-positive' : 'text-negative'}`}>
                                  {isGain ? '+' : '−'}{formatCurrency(Math.abs(m.pnl))}
                                  <span className="ml-1 opacity-90">({isGain ? '+' : ''}{m.pnlPct.toFixed(1)}%)</span>
                                </div>
                              ) : (
                                <div className="text-[11px] text-ink-muted mt-0.5">Set avg cost</div>
                              )}
                            </div>
                          </InkWell>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Mobile Holding Action Bottom Sheet */}
          <ModalBottomSheet
            isOpen={Boolean(actionAsset)}
            onClose={() => setActionAsset(null)}
            title={actionAsset?.assetName || 'Holding'}
            subtitle={
              actionAsset
                ? `${actionAsset.broker || 'Other'} · ${formatQty(getHoldingMetrics(actionAsset).qty, actionAsset.unitType || 'units')}`
                : ''
            }
          >
            {actionAsset && (() => {
              const m = getHoldingMetrics(actionAsset);
              const isGain = m.pnl >= 0;
              return (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-subtle/80 border border-line grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase text-ink-muted">Current Value</div>
                      <div className="num text-[22px] font-bold text-ink mt-0.5">{formatCurrency(m.currentValue)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] font-semibold uppercase text-ink-muted">Overall P&amp;L</div>
                      <div className={`num text-[18px] font-bold mt-1 ${!m.hasCostBasis ? 'text-ink-muted' : isGain ? 'text-positive' : 'text-negative'}`}>
                        {m.hasCostBasis ? `${isGain ? '+' : '−'}${formatCurrency(Math.abs(m.pnl))}` : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const target = actionAsset;
                        setActionAsset(null);
                        onUpdatePrice(target);
                      }}
                      className="min-h-[48px] rounded-2xl bg-accent text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 active:scale-95 transition-transform"
                    >
                      <TrendingUp className="w-4 h-4" />
                      <span>Update Price</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = actionAsset;
                        setActionAsset(null);
                        onViewHistory(target);
                      }}
                      className="min-h-[48px] rounded-2xl bg-subtle border border-line text-ink text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 active:scale-95 transition-transform"
                    >
                      <History className="w-4 h-4" />
                      <span>Price Chart</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = actionAsset;
                        setActionAsset(null);
                        onEdit(target);
                      }}
                      className="min-h-[48px] rounded-2xl bg-subtle border border-line text-ink text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 active:scale-95 transition-transform"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const id = actionAsset._id;
                        setActionAsset(null);
                        onDelete(id);
                      }}
                      className="min-h-[48px] rounded-2xl bg-negative-soft border border-negative/25 text-negative text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 active:scale-95 transition-transform"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })()}
          </ModalBottomSheet>
        </>
      )}
    </div>
  );
};

export default HoldingsTab;
