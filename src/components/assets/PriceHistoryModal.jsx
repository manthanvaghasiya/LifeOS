import React, { useMemo, useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { ResponsiveModal, ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS, Badge } from '../ui/ds';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { formatQty, getHoldingMetrics } from './assetConstants';

const PriceHistoryModal = ({ asset, onClose }) => {
  const [chartMode, setChartMode] = useState('value'); // 'value' | 'unit'

  const chartData = useMemo(() => {
    if (!asset?.priceHistory) return [];
    const sorted = [...asset.priceHistory].sort((a, b) => new Date(a.date) - new Date(b.date));
    return sorted.map((h, idx) => {
      const rec = Number(h.recordedPrice) || 0;
      const unit = Number(h.unitPrice) > 0 ? Number(h.unitPrice) : null;
      const prevRec = idx > 0 ? Number(sorted[idx - 1].recordedPrice) || 0 : null;
      const diff = prevRec !== null ? rec - prevRec : null;
      const pct = prevRec && prevRec > 0 ? (diff / prevRec) * 100 : null;
      return {
        date: h.date,
        displayDate: new Date(h.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        recordedPrice: rec,
        unitPrice: unit,
        diff,
        pct,
      };
    });
  }, [asset]);

  const hasUnitHistory = chartData.some((d) => d.unitPrice !== null);
  const metrics = asset ? getHoldingMetrics(asset) : null;
  const activeKey = chartMode === 'unit' && hasUnitHistory ? 'unitPrice' : 'recordedPrice';
  const tableRows = useMemo(() => [...chartData].reverse(), [chartData]);

  return (
    <ResponsiveModal
      isOpen={Boolean(asset)}
      onClose={onClose}
      title={asset?.assetName || 'Price History'}
      subtitle={
        asset && metrics
          ? `${asset.broker || 'Other'} · ${formatQty(metrics.qty, asset.unitType || 'units')} · Current ${formatCurrency(metrics.currentValue)}`
          : ''
      }
      size="lg"
    >
      {asset && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-accent">
              <BarChart3 className="w-4 h-4" />
              <span className="text-[11.5px] font-semibold uppercase tracking-wider">Historical Trend</span>
              {metrics?.recentChange && (
                <Badge tone={metrics.recentChange.pct >= 0 ? 'success' : 'danger'} className="num ml-1">
                  {metrics.recentChange.pct >= 0 ? '+' : ''}
                  {metrics.recentChange.pct.toFixed(2)}% last log
                </Badge>
              )}
            </div>
            {hasUnitHistory && (
              <div className="inline-flex items-center gap-0.5 p-0.5 bg-subtle border border-line rounded-xl">
                <button
                  type="button"
                  onClick={() => setChartMode('value')}
                  className={`px-3 py-1 rounded-lg text-[11.5px] font-medium transition-colors ${
                    activeKey === 'recordedPrice'
                      ? 'bg-surface text-accent shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Total Value
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('unit')}
                  className={`px-3 py-1 rounded-lg text-[11.5px] font-medium transition-colors ${
                    activeKey === 'unitPrice'
                      ? 'bg-surface text-accent shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Unit / NAV
                </button>
              </div>
            )}
          </div>

          {chartData.length > 0 ? (
            <>
              <div className="w-full h-52 lg:h-64 rounded-2xl border border-line bg-subtle/30 p-2.5 lg:p-3">
                <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                  <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 2 }}>
                    <defs>
                      <linearGradient id="assetHistoryGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid {...CHART_GRID_PROPS} />
                    <XAxis
                      dataKey="displayDate"
                      axisLine={false}
                      tickLine={false}
                      tick={CHART_AXIS_TICK}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      axisLine={false}
                      tickLine={false}
                      tick={CHART_AXIS_TICK}
                      width={64}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip
                          valueFormatter={(val) => formatCurrency(val)}
                        />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey={activeKey}
                      name={activeKey === 'unitPrice' ? 'Unit / NAV' : 'Total Value'}
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      fill="url(#assetHistoryGrad)"
                      dot={{ r: 3.5, fill: 'var(--bg-surface)', stroke: '#2563EB', strokeWidth: 2 }}
                      activeDot={{ r: 5.5, fill: '#2563EB', strokeWidth: 0 }}
                      connectNulls
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Clean Date / Price History Table */}
              <div className="border border-line rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 bg-subtle/60 border-b border-line text-[11px] font-semibold uppercase tracking-wide text-ink-muted flex items-center justify-between">
                  <span>Recorded Entries ({tableRows.length})</span>
                  <span>Newest first</span>
                </div>
                <div className="max-h-52 overflow-y-auto overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-surface/95 backdrop-blur-sm border-b border-line">
                      <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                        <th className="py-2 px-4">Date</th>
                        <th className="py-2 px-3 text-right">Unit / NAV</th>
                        <th className="py-2 px-3 text-right">Total Value</th>
                        <th className="py-2 px-4 text-right">Change</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {tableRows.map((row, idx) => (
                        <tr key={`${row.date}-${idx}`} className="hover:bg-subtle/40 transition-colors">
                          <td className="py-2 px-4 num text-[12px] text-ink-secondary whitespace-nowrap">
                            {formatDate(row.date)}
                          </td>
                          <td className="py-2 px-3 text-right num text-[12.5px] text-ink-secondary whitespace-nowrap">
                            {row.unitPrice !== null ? formatCurrency(row.unitPrice) : '—'}
                          </td>
                          <td className="py-2 px-3 text-right num text-[13px] font-semibold text-ink whitespace-nowrap">
                            {formatCurrency(row.recordedPrice)}
                          </td>
                          <td className="py-2 px-4 text-right num text-[12px] font-medium whitespace-nowrap">
                            {row.diff === null ? (
                              <span className="text-ink-muted">Baseline</span>
                            ) : (
                              <span className={row.diff >= 0 ? 'text-positive' : 'text-negative'}>
                                {row.diff >= 0 ? '+' : '−'}{formatCurrency(Math.abs(row.diff))}
                                {row.pct !== null && (
                                  <span className="text-[11px] opacity-85 ml-1">
                                    ({row.pct >= 0 ? '+' : ''}{row.pct.toFixed(1)}%)
                                  </span>
                                )}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-[13px] text-ink-muted border border-line rounded-2xl">
              No price history recorded yet. Log a price update to build your trend chart.
            </div>
          )}
        </div>
      )}
    </ResponsiveModal>
  );
};

export default PriceHistoryModal;
