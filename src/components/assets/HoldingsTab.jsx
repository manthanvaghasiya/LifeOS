import React, { useMemo, useState } from 'react';
import {
  Plus, TrendingUp, Pencil, Trash2, Briefcase, AlertTriangle, History
} from 'lucide-react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { formatCurrency } from '../../utils/helpers';
import {
  Card, Badge, Button, SearchInput, EmptyState,
  ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS
} from '../ui/ds';
import {
  ALLOCATION_COLORS,
  ASSET_CLASSES,
  BROKER_BADGE_STYLES,
  BROKERS,
  formatQty,
  getHoldingMetrics,
} from './assetConstants';

const HoldingsTab = ({ assets = [], onAdd, onEdit, onUpdatePrice, onDelete, onViewHistory }) => {
  const [brokerFilter, setBrokerFilter] = useState('All');
  const [classFilter, setClassFilter] = useState('All');
  const [search, setSearch] = useState('');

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
      {/* Compact Balanced Top Analytics Row */}
      {assets.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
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

      {/* Single-Row Desktop Filter Bar */}
      <Card padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {['All', ...BROKERS].map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBrokerFilter(b)}
              className={`h-8 px-3 rounded-full text-[12px] font-medium border whitespace-nowrap transition-colors ${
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
          {/* DESKTOP STICKY-HEADER FINANCIAL DATA TABLE */}
          <Card className="hidden lg:block overflow-hidden">
            <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-surface/95 backdrop-blur-sm border-b border-line z-10">
                  <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-3 pl-5 pr-3">Asset / Ticker</th>
                    <th className="py-3 px-3 text-right">Qty &amp; Avg Cost</th>
                    <th className="py-3 px-3 text-right">Live Unit / NAV</th>
                    <th className="py-3 px-3 text-right">Invested</th>
                    <th className="py-3 px-3 text-right">Current Value</th>
                    <th className="py-3 px-3 text-right">Day / Total P&amp;L</th>
                    <th className="py-3 pl-3 pr-5 text-right w-40">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredAssets.map((asset) => {
                    const m = getHoldingMetrics(asset);
                    const brokerStyle = BROKER_BADGE_STYLES[asset.broker] || BROKER_BADGE_STYLES.Other;
                    const isGain = m.pnl >= 0;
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
                          <div className="flex flex-col gap-1 min-w-0 max-w-[300px]">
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
                                {m.recentChange && (
                                  <span
                                    className={`num text-[10px] font-medium ${
                                      m.recentChange.pct >= 0 ? 'text-positive' : 'text-negative'
                                    }`}
                                    title="Change vs previous logged price"
                                  >
                                    {m.recentChange.pct >= 0 ? '▲' : '▼'}{Math.abs(m.recentChange.pct).toFixed(1)}%
                                  </span>
                                )}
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

            {/* Sticky Totals Footer */}
            <div className="px-5 py-3 bg-subtle/60 border-t border-line flex items-center justify-between gap-4 text-[12px]">
              <span className="num text-ink-secondary font-medium">
                {filteredAssets.length} {filteredAssets.length === 1 ? 'holding' : 'holdings'} shown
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
          </Card>

          {/* MOBILE & TABLET CARD GRID (UNCHANGED UX) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:hidden">
            {filteredAssets.map((asset) => {
              const m = getHoldingMetrics(asset);
              const brokerStyle = BROKER_BADGE_STYLES[asset.broker] || BROKER_BADGE_STYLES.Other;
              const isGain = m.pnl >= 0;

              return (
                <Card
                  key={asset._id}
                  variant="interactive"
                  padding="md"
                  onClick={() => onViewHistory(asset)}
                  className="flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${brokerStyle}`}>
                          {asset.broker || 'Other'}
                        </span>
                        <Badge tone="neutral">
                          {asset.subCategory && asset.subCategory !== 'Other'
                            ? asset.subCategory
                            : (asset.assetClass || asset.category || 'Other')}
                        </Badge>
                        {m.hitTarget && (
                          <Badge tone="success">
                            <AlertTriangle className="w-3 h-3" /> Buy Zone
                          </Badge>
                        )}
                      </div>
                      <h4 className="font-semibold text-[15px] text-ink truncate">{asset.assetName}</h4>
                      <p className="num text-[11.5px] text-ink-muted mt-0.5">
                        {asset.tickerOrIsin ? `${asset.tickerOrIsin} · ` : ''}
                        {formatQty(m.qty, asset.unitType || 'units')}
                        {m.unitPrice ? ` × ${formatCurrency(m.unitPrice)}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onUpdatePrice(asset); }}
                        className="p-2 rounded-lg bg-positive-soft text-positive"
                        title="Update Price / NAV"
                      >
                        <TrendingUp size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onEdit(asset); }}
                        className="p-2 rounded-lg bg-subtle text-ink-secondary hover:text-accent"
                        title="Edit Holding"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onDelete(asset._id); }}
                        className="p-2 rounded-lg bg-subtle text-ink-secondary hover:text-negative"
                        title="Delete Holding"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-line">
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-ink-muted">Current</div>
                      <div className="num text-[14px] font-semibold text-ink">
                        {formatCurrency(m.currentValue)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-ink-muted">Invested</div>
                      <div className="num text-[13.5px] font-medium text-ink-secondary">
                        {m.hasCostBasis ? formatCurrency(m.invested) : '—'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-semibold uppercase text-ink-muted">P&amp;L</div>
                      {m.hasCostBasis ? (
                        <div className={`num text-[13.5px] font-semibold ${isGain ? 'text-positive' : 'text-negative'}`}>
                          {isGain ? '+' : '−'}{formatCurrency(Math.abs(m.pnl))}
                          <span className="block text-[10px]">
                            {isGain ? '+' : ''}{m.pnlPct.toFixed(1)}%
                          </span>
                        </div>
                      ) : (
                        <div className="text-[11px] text-ink-muted">Set avg cost</div>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default HoldingsTab;
