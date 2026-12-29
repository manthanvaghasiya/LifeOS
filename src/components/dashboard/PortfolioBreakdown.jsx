import React, { useMemo, useState } from 'react';
import { Briefcase, TrendingUp } from 'lucide-react';
import { BarChart, Bar, Cell, Tooltip, ResponsiveContainer, XAxis, CartesianGrid } from 'recharts';
import { formatCurrency } from '../../utils/helpers';
import { ChartTooltip, BENTO_CHART_COLORS, CHART_AXIS_TICK, CHART_GRID_PROPS, EmptyState } from '../ui/ds';

const DEFAULT_INVESTMENT_TYPES = ['SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto'];

const PortfolioBreakdown = ({ transactions = [] }) => {
  const [activeIndex, setActiveIndex] = useState(null);

  const { breakdown, totalPortfolioValue } = useMemo(() => {
    const allTypes = new Set(DEFAULT_INVESTMENT_TYPES);
    transactions.forEach((t) => { if (t.investmentType) allTypes.add(t.investmentType); });

    let totalVal = 0;
    const data = Array.from(allTypes)
      .map((type) => {
        const total = transactions.reduce((acc, t) => {
          const isMatchType = t.investmentType === type || t.category === type;
          if (isMatchType) {
            if (t.type === 'expense' || (t.type === 'transfer' && t.paymentMode !== 'Investment')) {
              return acc + t.amount;
            }
            if (t.type === 'transfer' && t.paymentMode === 'Investment') {
              return acc - t.amount;
            }
          }
          return acc;
        }, 0);
        if (total > 0) totalVal += total;
        return { name: type, value: total };
      })
      .filter((i) => i.value > 0)
      .sort((a, b) => b.value - a.value);

    return { breakdown: data, totalPortfolioValue: totalVal };
  }, [transactions]);

  return (
    <div className="bento-card p-5 sm:p-6 h-full flex flex-col gap-5 min-w-0">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 bg-accent-soft rounded-2xl text-accent inline-flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[16px] font-bold text-ink leading-tight">Portfolio</h3>
            <p className="text-[12px] text-ink-muted mt-0.5">Allocation by asset type</p>
          </div>
        </div>

        <span className="num hidden sm:inline-flex items-center gap-1.5 px-3 py-1 bg-subtle border border-line rounded-full text-[12px] font-semibold text-ink shrink-0">
          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
          {formatCurrency(totalPortfolioValue)}
        </span>
      </div>

      {breakdown.length > 0 ? (
        <div className="flex-1 flex flex-col justify-between gap-4 min-w-0">
          <div className="w-full min-w-0" style={{ height: 210 }}>
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={breakdown} margin={{ top: 10, right: 4, left: 4, bottom: 0 }} barSize={32}>
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ ...CHART_AXIS_TICK, fontSize: 10.5 }}
                  dy={8}
                  interval={0}
                  tickFormatter={(val) => (val.length > 6 ? `${val.slice(0, 6)}…` : val)}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(37, 99, 235, 0.05)', radius: 8 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload;
                    const pct = totalPortfolioValue > 0 ? ((item.value / totalPortfolioValue) * 100).toFixed(1) : '0.0';
                    return (
                      <ChartTooltip
                        active={active}
                        label={item.name}
                        payload={[{ name: 'Invested', value: item.value, color: payload[0].color || '#2563EB' }]}
                        valueFormatter={(v) => formatCurrency(v)}
                        subtitle={`${pct}% of total invested`}
                      />
                    );
                  }}
                />
                <Bar
                  dataKey="value"
                  radius={[8, 8, 2, 2]}
                  onMouseEnter={(_, index) => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                >
                  {breakdown.map((entry, index) => (
                    <Cell
                      key={`cell-${entry.name}`}
                      fill={BENTO_CHART_COLORS[index % BENTO_CHART_COLORS.length]}
                      fillOpacity={activeIndex === null || activeIndex === index ? 1 : 0.35}
                      className="transition-opacity duration-150 cursor-pointer"
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2.5 overflow-y-auto max-h-[180px] pr-1">
            {breakdown.map((item, index) => (
              <div
                key={item.name}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(null)}
                className={`flex items-center gap-2.5 p-2.5 rounded-2xl border transition-colors ${
                  activeIndex === index ? 'bg-subtle border-accent/25' : 'bg-subtle/50 border-line/70'
                }`}
              >
                <span
                  className="w-1 h-7 rounded-full shrink-0"
                  style={{ backgroundColor: BENTO_CHART_COLORS[index % BENTO_CHART_COLORS.length] }}
                />
                <div className="min-w-0">
                  <p className="text-[10.5px] font-medium text-ink-muted truncate">{item.name}</p>
                  <span className="num text-[13px] font-bold text-ink truncate block">
                    {formatCurrency(item.value)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center min-h-[260px]">
          <EmptyState
            icon={TrendingUp}
            title="No active investments"
            description="Record SIPs, stocks, ETFs, or mutual funds to see allocation here."
          />
        </div>
      )}
    </div>
  );
};

export default PortfolioBreakdown;
