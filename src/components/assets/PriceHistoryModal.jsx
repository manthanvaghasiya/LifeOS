import React, { useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { BarChart3 } from 'lucide-react';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { formatCurrency } from '../../utils/helpers';
import { formatQty, getHoldingMetrics } from './assetConstants';

const PriceHistoryModal = ({ asset, onClose }) => {
  const [chartMode, setChartMode] = useState('value'); // 'value' | 'unit'

  const chartData = useMemo(() => {
    if (!asset?.priceHistory) return [];
    return asset.priceHistory.map((h) => ({
      displayDate: new Date(h.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      recordedPrice: Number(h.recordedPrice) || 0,
      unitPrice: Number(h.unitPrice) > 0 ? Number(h.unitPrice) : null,
    }));
  }, [asset]);

  const hasUnitHistory = chartData.some((d) => d.unitPrice !== null);
  const metrics = asset ? getHoldingMetrics(asset) : null;
  const activeKey = chartMode === 'unit' && hasUnitHistory ? 'unitPrice' : 'recordedPrice';

  return (
    <ModalBottomSheet
      isOpen={Boolean(asset)}
      onClose={onClose}
      title={asset?.assetName || 'Price History'}
      subtitle={
        asset && metrics
          ? `${asset.broker || 'Other'} · ${formatQty(metrics.qty, asset.unitType || 'units')} · Current ${formatCurrency(metrics.currentValue)}`
          : ''
      }
      maxHeight="max-h-[85vh]"
    >
      {asset && (
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <BarChart3 size={16} />
              <span className="text-xs font-bold uppercase tracking-wider">Historical Trend</span>
            </div>
            {hasUnitHistory && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setChartMode('value')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    activeKey === 'recordedPrice'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Total Value
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('unit')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    activeKey === 'unitPrice'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Unit / NAV
                </button>
              </div>
            )}
          </div>

          {chartData.length > 0 ? (
            <div className="w-full h-72">
              <ResponsiveContainer width="99%" height="100%" minWidth={1} minHeight={1}>
                <LineChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" vertical={false} />
                  <XAxis
                    dataKey="displayDate"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(15, 23, 42, 0.94)',
                      border: 'none',
                      borderRadius: '12px',
                      color: '#fff',
                      fontWeight: 700,
                    }}
                    formatter={(val) => [formatCurrency(val), activeKey === 'unitPrice' ? 'Unit / NAV' : 'Total Value']}
                  />
                  <Line
                    type="monotone"
                    dataKey={activeKey}
                    stroke="#6366f1"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#fff', stroke: '#6366f1', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: '#6366f1', strokeWidth: 0 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-12 text-center text-xs font-semibold text-slate-400">
              No price history recorded yet.
            </div>
          )}
        </div>
      )}
    </ModalBottomSheet>
  );
};

export default PriceHistoryModal;
