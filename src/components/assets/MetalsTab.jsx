import React, { useMemo } from 'react';
import { Plus, TrendingUp, Pencil, Trash2, Coins, AlertTriangle, ShieldCheck } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { formatCurrency } from '../../utils/helpers';
import { BROKER_BADGE_STYLES, formatQty, getHoldingMetrics, isMetalAsset } from './assetConstants';

const MetalsTab = ({ assets = [], onAddMetal, onEdit, onUpdatePrice, onDelete, onViewHistory }) => {
  const metalAssets = useMemo(() => assets.filter(isMetalAsset), [assets]);

  const stats = useMemo(() => {
    const totalPortfolio = assets.reduce((s, a) => s + getHoldingMetrics(a).currentValue, 0);
    let metalValue = 0;
    let metalInvested = 0;
    let goldValue = 0;
    let silverValue = 0;

    metalAssets.forEach((a) => {
      const m = getHoldingMetrics(a);
      metalValue += m.currentValue;
      metalInvested += m.invested;
      if (/silver/i.test(`${a.assetClass} ${a.assetName}`)) {
        silverValue += m.currentValue;
      } else {
        goldValue += m.currentValue;
      }
    });

    const hedgeRatio = totalPortfolio > 0 ? (metalValue / totalPortfolio) * 100 : 0;
    const pnl = metalInvested > 0 ? metalValue - metalInvested : 0;
    const splitData = [
      { name: 'Gold / SGB', value: Math.round(goldValue), color: '#f59e0b' },
      { name: 'Silver ETF', value: Math.round(silverValue), color: '#94a3b8' },
    ].filter((d) => d.value > 0);

    return { metalValue, metalInvested, hedgeRatio, pnl, splitData, goldValue, silverValue };
  }, [assets, metalAssets]);

  return (
    <div className="space-y-6">
      {/* Hedge Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-amber-50/70 dark:bg-amber-900/20 border border-amber-200/80 dark:border-amber-800/50 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Total Gold &amp; Silver
            </span>
            <Coins size={16} className="text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-950 dark:text-amber-100">
            {formatCurrency(stats.metalValue)}
          </div>
          <div className="text-[11px] font-semibold text-amber-700/80 dark:text-amber-300/80 mt-1">
            {stats.metalInvested > 0
              ? `P&L ${stats.pnl >= 0 ? '+' : '-'}${formatCurrency(Math.abs(stats.pnl))}`
              : `${metalAssets.length} precious metal holdings`}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Portfolio Hedge Ratio
            </span>
            <ShieldCheck size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {stats.hedgeRatio.toFixed(1)}%
          </div>
          <div className="text-[11px] font-semibold text-slate-400 mt-1">
            Typical retail target: 10%–15%
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Gold vs Silver Split
          </span>
          {stats.splitData.length > 0 ? (
            <div className="h-20 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <BarChart data={stats.splitData} layout="vertical" margin={{ left: 8, right: 12 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={72} axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 700 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={18}>
                    {stats.splitData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-xs text-slate-400 font-semibold">Add Gold/Silver ETFs to view split.</div>
          )}
        </div>
      </div>

      {/* Header Action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Gold ETFs, Silver ETFs &amp; Physical Gold
          </h3>
          <p className="text-xs text-slate-500">
            Track GOLDBEES, SILVERBEES, SGBs, or 24K gold with target dip-buy alerts
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAddMetal('Gold ETF')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            <Plus size={14} /> Gold ETF
          </button>
          <button
            type="button"
            onClick={() => onAddMetal('Silver ETF')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold shadow-sm transition"
          >
            <Plus size={14} /> Silver ETF
          </button>
        </div>
      </div>

      {/* Metal Cards */}
      {metalAssets.length === 0 ? (
        <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
          <Coins className="w-12 h-12 mx-auto text-amber-300 dark:text-amber-700 mb-3" />
          <h4 className="font-bold text-slate-900 dark:text-white mb-1">No Gold or Silver tracked yet</h4>
          <p className="text-xs text-slate-500">Add your first Gold ETF, Silver ETF, or physical gold holding above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {metalAssets.map((asset) => {
            const m = getHoldingMetrics(asset);
            const isGain = m.pnl >= 0;
            const brokerStyle = BROKER_BADGE_STYLES[asset.broker] || BROKER_BADGE_STYLES.Other;

            return (
              <div
                key={asset._id}
                onClick={() => onViewHistory(asset)}
                className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700 rounded-2xl p-5 shadow-sm transition cursor-pointer space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                        {asset.assetClass || asset.category}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${brokerStyle}`}>
                        {asset.broker || 'Other'}
                      </span>
                      {m.hitTarget && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          <AlertTriangle size={10} /> Target Buy Hit
                        </span>
                      )}
                    </div>
                    <h4 className="font-black text-base text-slate-900 dark:text-white">{asset.assetName}</h4>
                    <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                      {formatQty(m.qty, asset.unitType || 'units')}
                      {m.unitPrice ? ` · Current ${formatCurrency(m.unitPrice)}` : ''}
                      {asset.targetPurchasePrice ? ` · Target ${formatCurrency(asset.targetPurchasePrice)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onUpdatePrice(asset); }}
                      className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
                      title="Update Price"
                    >
                      <TrendingUp size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onEdit(asset); }}
                      className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600"
                      title="Edit"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onDelete(asset._id); }}
                      className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600"
                      title="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Current</div>
                    <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white">{formatCurrency(m.currentValue)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Avg Cost</div>
                    <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      {m.avgBuyPrice ? formatCurrency(m.avgBuyPrice) : (m.hasCostBasis ? formatCurrency(m.invested) : '—')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase text-slate-400">P&amp;L</div>
                    <div className={`text-sm font-black ${!m.hasCostBasis ? 'text-slate-400' : isGain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {m.hasCostBasis ? `${isGain ? '+' : '-'}${formatCurrency(Math.abs(m.pnl))}` : '—'}
                    </div>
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

export default MetalsTab;
