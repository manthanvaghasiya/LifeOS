import React, { useMemo } from 'react';
import {
  Plus, TrendingUp, Pencil, Trash2, Coins, AlertTriangle, ShieldCheck, History
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts';
import { formatCurrency } from '../../utils/helpers';
import {
  Card, Badge, Button, EmptyState,
  ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS
} from '../ui/ds';
import { BROKER_BADGE_STYLES, formatQty, getHoldingMetrics, isMetalAsset } from './assetConstants';
import InkWell from '../ui/InkWell';

const MetalsTab = ({ assets = [], onAddMetal, onEdit, onUpdatePrice, onDelete, onViewHistory }) => {
  const metalAssets = useMemo(() => assets.filter(isMetalAsset), [assets]);

  const stats = useMemo(() => {
    const totalPortfolio = assets.reduce((s, a) => s + getHoldingMetrics(a).currentValue, 0);
    let metalValue = 0;
    let metalInvested = 0;
    let goldValue = 0;
    let silverValue = 0;
    let copperValue = 0;
    const alertAssets = [];

    metalAssets.forEach((a) => {
      const m = getHoldingMetrics(a);
      metalValue += m.currentValue;
      metalInvested += m.invested;
      const txt = `${a.assetClass} ${a.assetName} ${a.tickerOrIsin || ''}`;
      if (/silver/i.test(txt)) silverValue += m.currentValue;
      else if (/copper|hindcopper/i.test(txt)) copperValue += m.currentValue;
      else goldValue += m.currentValue;
      if (m.hitTarget) alertAssets.push(a);
    });

    const hedgeRatio = totalPortfolio > 0 ? (metalValue / totalPortfolio) * 100 : 0;
    const pnl = metalInvested > 0 ? metalValue - metalInvested : 0;
    const pnlPct = metalInvested > 0 ? (pnl / metalInvested) * 100 : 0;

    // Aggregate real recorded price history across metals by date (no fabricated points)
    const dateMap = new Map();
    metalAssets.forEach((asset) => {
      (asset.priceHistory || []).forEach((h) => {
        const dt = new Date(h.date);
        if (Number.isNaN(dt.getTime())) return;
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        if (!dateMap.has(key)) dateMap.set(key, { key, label: dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), perAsset: {} });
        dateMap.get(key).perAsset[asset._id] = Number(h.recordedPrice) || 0;
      });
    });

    const sortedDates = Array.from(dateMap.values()).sort((a, b) => a.key.localeCompare(b.key));
    const latestKnown = {};
    const trendData = sortedDates.map((entry) => {
      Object.entries(entry.perAsset).forEach(([id, val]) => {
        latestKnown[id] = val;
      });
      const total = Object.values(latestKnown).reduce((s, v) => s + v, 0);
      return { date: entry.label, Value: Math.round(total) };
    });

    return {
      metalValue,
      metalInvested,
      hedgeRatio,
      pnl,
      pnlPct,
      goldValue,
      silverValue,
      copperValue,
      alertAssets,
      trendData,
    };
  }, [assets, metalAssets]);

  const goldPct = stats.metalValue > 0 ? (stats.goldValue / stats.metalValue) * 100 : 0;
  const silverPct = stats.metalValue > 0 ? (stats.silverValue / stats.metalValue) * 100 : 0;
  const copperPct = stats.metalValue > 0 ? (stats.copperValue / stats.metalValue) * 100 : 0;

  return (
    <div className="space-y-4">
      {/* Desktop 2-Column Split: Summary Metrics (Left) + Real Price-Trend Area Chart (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Summary Stack */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
          <Card padding="md" className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-warning flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" /> Total Metals Value
                </span>
                <div className="num text-[26px] font-bold tracking-[-0.025em] text-ink mt-1 leading-none">
                  {formatCurrency(stats.metalValue)}
                </div>
              </div>
              {stats.metalInvested > 0 && (
                <Badge tone={stats.pnl >= 0 ? 'success' : 'danger'} className="num">
                  {stats.pnl >= 0 ? '+' : '−'}{formatCurrency(Math.abs(stats.pnl))} ({stats.pnl >= 0 ? '+' : ''}{stats.pnlPct.toFixed(1)}%)
                </Badge>
              )}
            </div>

            {/* Gold / Silver / Copper Split Bar */}
            {stats.metalValue > 0 && (
              <div className="space-y-1.5">
                <div className="w-full h-2 bg-subtle rounded-full overflow-hidden flex">
                  <div className="h-full bg-[#D97706] transition-all" style={{ width: `${goldPct}%` }} />
                  <div className="h-full bg-[#94A3B8] transition-all" style={{ width: `${silverPct}%` }} />
                  {stats.copperValue > 0 && (
                    <div className="h-full bg-[#EA580C] transition-all" style={{ width: `${copperPct}%` }} />
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-medium">
                  <span className="num text-ink-secondary inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                    Gold {formatCurrency(stats.goldValue)} ({goldPct.toFixed(0)}%)
                  </span>
                  <span className="num text-ink-secondary inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#94A3B8]" />
                    Silver {formatCurrency(stats.silverValue)} ({silverPct.toFixed(0)}%)
                  </span>
                  {stats.copperValue > 0 && (
                    <span className="num text-ink-secondary inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#EA580C]" />
                      Copper {formatCurrency(stats.copperValue)} ({copperPct.toFixed(0)}%)
                    </span>
                  )}
                </div>
              </div>
            )}
          </Card>

          <div className="grid grid-cols-2 gap-3.5">
            <Card padding="md" className="flex flex-col justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-positive" /> Hedge Ratio
              </span>
              <div className="num text-[22px] font-bold text-ink leading-none">
                {stats.hedgeRatio.toFixed(1)}%
              </div>
              <div className="w-full h-1.5 bg-subtle rounded-full overflow-hidden">
                <div
                  className="h-full bg-positive rounded-full transition-all"
                  style={{ width: `${Math.min((stats.hedgeRatio / 15) * 100, 100)}%` }}
                />
              </div>
              <span className="text-[10.5px] text-ink-muted">Target zone: 10–15%</span>
            </Card>

            <Card padding="md" className="flex flex-col justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-warning" /> Buy Alerts
              </span>
              <div className="num text-[22px] font-bold text-ink leading-none">
                {stats.alertAssets.length}
              </div>
              <span className="text-[11px] text-ink-secondary truncate">
                {stats.alertAssets.length > 0
                  ? stats.alertAssets.map((a) => a.assetName).join(', ')
                  : 'No dips hit target'}
              </span>
            </Card>
          </div>
        </div>

        {/* Right Smooth Price-Trend Area Chart */}
        <Card padding="md" className="lg:col-span-7 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-[14px] font-semibold text-ink leading-tight">
                Precious Metals Valuation Trend
              </h3>
              <p className="text-[11.5px] text-ink-muted mt-0.5">
                Aggregated from your logged Gold/Silver ETF &amp; physical price history
              </p>
            </div>
            <Badge tone="warning" className="num">
              {stats.trendData.length} logs
            </Badge>
          </div>

          {stats.trendData.length >= 2 ? (
            <div className="w-full h-40 lg:flex-1 lg:min-h-[196px]">
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <AreaChart data={stats.trendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="metalsTrendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#D97706" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#D97706" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  <YAxis
                    domain={['auto', 'auto']}
                    axisLine={false}
                    tickLine={false}
                    tick={CHART_AXIS_TICK}
                    width={58}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                  />
                  <Tooltip
                    content={<ChartTooltip valueFormatter={(val) => formatCurrency(val)} />}
                  />
                  <Area
                    type="monotone"
                    dataKey="Value"
                    stroke="#D97706"
                    strokeWidth={2.5}
                    fill="url(#metalsTrendGrad)"
                    dot={{ r: 3.5, fill: 'var(--bg-surface)', stroke: '#D97706', strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: '#D97706', strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 min-h-[168px] rounded-xl bg-subtle/45 border border-dashed border-line flex flex-col items-center justify-center p-6 text-center">
              <Coins className="w-8 h-8 text-warning/60 mb-2" />
              <p className="text-[12.5px] font-medium text-ink-secondary">
                Log at least 2 price updates to chart your metals trend
              </p>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Only real recorded entries are plotted—no estimated history.
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* Header Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div>
          <h3 className="text-[15.5px] font-semibold text-ink leading-tight">
            Gold ETFs, Silver ETFs &amp; Physical Gold
          </h3>
          <p className="text-[12px] text-ink-muted">
            Track GOLDBEES, SILVERBEES, SGBs, or 24K gold with target dip-buy alerts
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" leftIcon={Plus} onClick={() => onAddMetal('Gold ETF')}>
            Gold ETF
          </Button>
          <Button size="sm" variant="secondary" leftIcon={Plus} onClick={() => onAddMetal('Silver ETF')}>
            Silver ETF
          </Button>
        </div>
      </div>

      {/* Metals Table (lg+) / Cards (< lg) */}
      {metalAssets.length === 0 ? (
        <Card>
          <EmptyState
            icon={Coins}
            title="No Gold or Silver tracked yet"
            description="Add your first Gold ETF, Silver ETF, or physical gold holding above."
          />
        </Card>
      ) : (
        <>
          <Card className="hidden lg:block overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="border-b border-line bg-subtle/40">
                <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 pl-5 pr-3">Metal Holding</th>
                  <th className="py-2.5 px-3">Broker</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Current / Target</th>
                  <th className="py-2.5 px-3 text-right">Avg Cost</th>
                  <th className="py-2.5 px-3 text-right">Current Value</th>
                  <th className="py-2.5 px-3 text-right">Total P&amp;L</th>
                  <th className="py-2.5 pl-3 pr-5 text-right w-40">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {metalAssets.map((asset) => {
                  const m = getHoldingMetrics(asset);
                  const isGain = m.pnl >= 0;
                  const brokerStyle = BROKER_BADGE_STYLES[asset.broker] || BROKER_BADGE_STYLES.Other;

                  return (
                    <tr
                      key={asset._id}
                      onClick={() => onViewHistory(asset)}
                      className="group hover:bg-subtle/45 transition-colors cursor-pointer"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13.5px] font-semibold text-ink">{asset.assetName}</span>
                          <Badge tone="warning">{asset.assetClass || asset.category}</Badge>
                          {m.hitTarget && (
                            <Badge tone="success">
                              <AlertTriangle className="w-3 h-3" /> Target Hit
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-medium ${brokerStyle}`}>
                          {asset.broker || 'Other'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right num text-[13px] text-ink">
                        {formatQty(m.qty, asset.unitType || 'units')}
                      </td>
                      <td className="py-3 px-3 text-right num whitespace-nowrap">
                        <div className="text-[13px] font-medium text-ink">
                          {m.unitPrice ? formatCurrency(m.unitPrice) : '—'}
                        </div>
                        {asset.targetPurchasePrice > 0 && (
                          <div className="text-[10.5px] text-ink-muted">
                            Target {formatCurrency(asset.targetPurchasePrice)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right num text-[13px] text-ink-secondary">
                        {m.avgBuyPrice ? formatCurrency(m.avgBuyPrice) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right num text-[13.5px] font-semibold text-ink">
                        {formatCurrency(m.currentValue)}
                      </td>
                      <td className="py-3 px-3 text-right num text-[13px] font-semibold whitespace-nowrap">
                        {m.hasCostBasis ? (
                          <span className={isGain ? 'text-positive' : 'text-negative'}>
                            {isGain ? '+' : '−'}{formatCurrency(Math.abs(m.pnl))}
                            <span className="text-[11px] opacity-85 ml-1">
                              ({isGain ? '+' : ''}{m.pnlPct.toFixed(1)}%)
                            </span>
                          </span>
                        ) : (
                          <span className="text-ink-muted font-normal">—</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onUpdatePrice(asset); }}
                            title="Update Price"
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-positive bg-positive-soft/70 hover:bg-positive-soft"
                          >
                            <TrendingUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onViewHistory(asset); }}
                            title="Price History"
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-secondary hover:text-accent hover:bg-accent-soft"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onEdit(asset); }}
                            title="Edit"
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-secondary hover:text-accent hover:bg-subtle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onDelete(asset._id); }}
                            title="Delete"
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft"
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
          </Card>

          <div className="space-y-2.5 lg:hidden">
            {metalAssets.map((asset) => {
              const m = getHoldingMetrics(asset);
              const isGain = m.pnl >= 0;
              const brokerStyle = BROKER_BADGE_STYLES[asset.broker] || BROKER_BADGE_STYLES.Other;

              return (
                <InkWell
                  key={asset._id}
                  haptic="light"
                  onClick={() => onViewHistory(asset)}
                  className="w-full rounded-2xl bg-surface border border-line p-4 text-left shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <Badge tone="warning">{asset.assetClass || asset.category}</Badge>
                        <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-semibold leading-none ${brokerStyle}`}>
                          {asset.broker || 'Other'}
                        </span>
                        {m.hitTarget && (
                          <Badge tone="success">
                            <AlertTriangle className="w-3 h-3" /> Target Hit
                          </Badge>
                        )}
                      </div>
                      <h4 className="font-semibold text-[15px] text-ink truncate">{asset.assetName}</h4>
                      <p className="num text-[11.5px] text-ink-muted mt-0.5">
                        {formatQty(m.qty, asset.unitType || 'units')}
                        {m.unitPrice ? ` · ₹${Number(m.unitPrice).toLocaleString('en-IN')}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="num text-[15.5px] font-bold text-ink">{formatCurrency(m.currentValue)}</div>
                      {m.hasCostBasis && (
                        <div className={`num text-[11.5px] font-semibold mt-0.5 ${isGain ? 'text-positive' : 'text-negative'}`}>
                          {isGain ? '+' : '−'}{formatCurrency(Math.abs(m.pnl))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-line">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onEdit(asset); }}
                        aria-label={`Edit ${asset.assetName}`}
                        className="w-9 h-9 rounded-full bg-subtle text-ink-secondary inline-flex items-center justify-center active:scale-90"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onDelete(asset._id); }}
                        aria-label={`Delete ${asset.assetName}`}
                        className="w-9 h-9 rounded-full bg-subtle text-ink-muted hover:text-negative inline-flex items-center justify-center active:scale-90"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onUpdatePrice(asset); }}
                      className="min-h-[38px] px-4 rounded-full bg-positive-soft text-positive text-[12.5px] font-semibold inline-flex items-center gap-1.5 active:scale-95"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Update Price</span>
                    </button>
                  </div>
                </InkWell>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default MetalsTab;
