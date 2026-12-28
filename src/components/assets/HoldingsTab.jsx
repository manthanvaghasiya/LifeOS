import React, { useMemo, useState } from 'react';
import {
  Plus, Search, TrendingUp, Pencil, Trash2, Briefcase, AlertTriangle
} from 'lucide-react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { formatCurrency } from '../../utils/helpers';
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
    <div className="space-y-6">
      {/* Charts Row */}
      {assets.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Allocation Donut */}
          <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-black text-slate-900 dark:text-white mb-1">
              Allocation by Sub-Category
            </h3>
            <p className="text-[11px] text-slate-500 mb-3">
              Index, Mid-Cap, Flexi-Cap, Liquid &amp; asset classes
            </p>
            {allocationData.length > 0 ? (
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="w-44 h-44 shrink-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                    <PieChart>
                      <Pie
                        data={allocationData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={72}
                        paddingAngle={2}
                      >
                        {allocationData.map((entry, idx) => (
                          <Cell key={entry.name} fill={ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => formatCurrency(val)}
                        contentStyle={{
                          backgroundColor: 'rgba(15, 23, 42, 0.94)',
                          border: 'none',
                          borderRadius: '10px',
                          color: '#fff',
                          fontSize: '12px',
                          fontWeight: 700,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 w-full space-y-2">
                  {allocationData.map((item, idx) => {
                    const total = allocationData.reduce((s, d) => s + d.value, 0) || 1;
                    const pct = (item.value / total) * 100;
                    return (
                      <div key={item.name} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length] }}
                          />
                          <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                            {item.name}
                          </span>
                        </div>
                        <span className="font-black text-slate-900 dark:text-white ml-2 shrink-0">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                No value data yet.
              </div>
            )}
          </div>

          {/* Broker Split Bar */}
          <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-black text-slate-900 dark:text-white mb-1">
              Broker Split
            </h3>
            <p className="text-[11px] text-slate-500 mb-3">
              Invested vs Current value across Groww, ICICI Direct &amp; Physical
            </p>
            <div className="w-full h-44">
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <BarChart data={brokerSplitData} margin={{ top: 5, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" vertical={false} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 700 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                  <Tooltip
                    formatter={(val) => formatCurrency(val)}
                    contentStyle={{
                      backgroundColor: 'rgba(15, 23, 42, 0.94)',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  />
                  <Bar dataKey="Invested" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="Current" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {['All', ...BROKERS].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBrokerFilter(b)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                  brokerFilter === b
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onAdd(null)}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition shrink-0"
          >
            <Plus size={14} /> Add Holding
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search holdings, ticker (e.g. GOLDBEES), sub-category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="All">All Asset Classes</option>
            {ASSET_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* Holdings List */}
      {filteredAssets.length === 0 ? (
        <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
          <Briefcase className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">No matching holdings</h3>
          <p className="text-xs text-slate-500 mb-4">
            Add your Groww, ICICI Direct, ETF, or mutual fund positions to track portfolio P&amp;L.
          </p>
          <button
            type="button"
            onClick={() => onAdd(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
          >
            <Plus size={14} /> Add First Holding
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAssets.map((asset) => {
            const m = getHoldingMetrics(asset);
            const brokerStyle = BROKER_BADGE_STYLES[asset.broker] || BROKER_BADGE_STYLES.Other;
            const isGain = m.pnl >= 0;

            return (
              <div
                key={asset._id}
                onClick={() => onViewHistory(asset)}
                className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-2xl p-5 shadow-sm transition cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${brokerStyle}`}>
                        {asset.broker || 'Other'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        {asset.subCategory && asset.subCategory !== 'Other'
                          ? asset.subCategory
                          : (asset.assetClass || asset.category || 'Other')}
                      </span>
                      {m.hitTarget && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          <AlertTriangle size={10} /> Buy Zone
                        </span>
                      )}
                    </div>
                    <h4 className="font-black text-base text-slate-900 dark:text-white truncate">
                      {asset.assetName}
                    </h4>
                    <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                      {asset.tickerOrIsin ? `${asset.tickerOrIsin} · ` : ''}
                      {formatQty(m.qty, asset.unitType || 'units')}
                      {m.unitPrice ? ` × ${formatCurrency(m.unitPrice)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onUpdatePrice(asset); }}
                      className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 transition"
                      title="Update Price / NAV"
                    >
                      <TrendingUp size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onEdit(asset); }}
                      className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 transition"
                      title="Edit Holding"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onDelete(asset._id); }}
                      className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600 transition"
                      title="Delete Holding"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Current</div>
                    <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      {formatCurrency(m.currentValue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Invested</div>
                    <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      {m.hasCostBasis ? formatCurrency(m.invested) : '—'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase text-slate-400">P&amp;L</div>
                    {m.hasCostBasis ? (
                      <div className={`text-sm font-black ${isGain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {isGain ? '+' : '-'}{formatCurrency(Math.abs(m.pnl))}
                        <span className="block text-[10px] font-bold">
                          {isGain ? '+' : ''}{m.pnlPct.toFixed(1)}%
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs font-semibold text-slate-400">Set avg cost</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default HoldingsTab;
