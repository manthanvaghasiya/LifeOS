import React, { useState, useMemo } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';
import { ChartTooltip, CHART_AXIS_TICK, CHART_GRID_PROPS, EmptyState } from '../ui/ds';

const INVESTMENT_TYPES = ['SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto'];

const SERIES_META = [
  { key: 'income', label: 'Income', color: '#10B981', activeText: 'text-positive' },
  { key: 'expense', label: 'Expense', color: '#FB7185', activeText: 'text-negative' },
  { key: 'investment', label: 'Invest', color: '#2563EB', activeText: 'text-accent' },
];

const FinancialAnalytics = ({ transactions = [] }) => {
  const [activeSeries, setActiveSeries] = useState({
    income: true,
    expense: true,
    investment: true,
  });
  const [includeCapex, setIncludeCapex] = useState(false);

  const hasCapex = useMemo(
    () => transactions.some((t) => Boolean(t?.isCapex || t?.projectId || t?.excludeFromBalance)),
    [transactions]
  );

  const dailyData = useMemo(() => {
    if (!transactions.length) return [];
    const grouped = {};
    const sortedTx = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date));

    sortedTx.forEach((t) => {
      if (!includeCapex && (t?.isCapex || t?.projectId || t?.excludeFromBalance)) return;
      const dateObj = new Date(t.date);
      const day = dateObj.getDate();
      const monthShort = dateObj.toLocaleString('default', { month: 'short' });
      const key = `${day} ${monthShort}`;
      const sortKey = dateObj.getTime();

      if (!grouped[key]) {
        grouped[key] = { name: key, income: 0, expense: 0, investment: 0, sortId: sortKey };
      }

      if (t.type === 'income') {
        grouped[key].income += t.amount;
      } else if (
        t.category === 'Investment' ||
        INVESTMENT_TYPES.includes(t.category) ||
        t.investmentType
      ) {
        if (t.type === 'expense' || (t.type === 'transfer' && t.paymentMode !== 'Investment')) {
          grouped[key].investment += t.amount;
        }
      } else if (t.type === 'expense') {
        grouped[key].expense += t.amount;
      }
    });

    return Object.values(grouped).sort((a, b) => a.sortId - b.sortId);
  }, [transactions, includeCapex]);

  const toggleSeries = (key) => {
    setActiveSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (transactions.length === 0) {
    return (
      <div className="bento-card p-6 h-full min-h-[360px] flex items-center justify-center">
        <EmptyState
          icon={TrendingUp}
          title="Financial Trends"
          description="Add transactions to visualize your income, expense, and investment flow."
        />
      </div>
    );
  }

  return (
    <div className="bento-card p-5 sm:p-6 h-full flex flex-col gap-5 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-[16px] font-bold text-ink tracking-tight">Wealth Velocity</h3>
          <p className="text-[12px] text-ink-muted mt-0.5">
            Income, expense, and investment flow
            {hasCapex && !includeCapex ? ' (excluding project Capex).' : '.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          {hasCapex && (
            <button
              type="button"
              aria-pressed={includeCapex}
              onClick={() => setIncludeCapex((v) => !v)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                includeCapex
                  ? 'bg-warning-soft border-warning/35 text-warning'
                  : 'bg-subtle border-line text-ink-muted hover:text-ink'
              }`}
            >
              {includeCapex ? 'Capex Included' : 'Capex Excluded'}
            </button>
          )}
          <div className="inline-flex items-center gap-1 bg-subtle p-1 rounded-full border border-line">
          {SERIES_META.map((s) => {
            const on = activeSeries[s.key];
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleSeries(s.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-semibold transition-all duration-150 ${
                  on ? `bg-surface ${s.activeText} shadow-xs` : 'text-ink-muted hover:text-ink-secondary'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full transition-opacity"
                  style={{ backgroundColor: s.color, opacity: on ? 1 : 0.3 }}
                />
                {s.label}
              </button>
            );
          })}
          </div>
        </div>
      </div>

      <div className="w-full min-w-0" style={{ height: 310 }}>
        <ResponsiveContainer width="100%" height={310}>
          <AreaChart data={dailyData} margin={{ top: 8, right: 10, left: -14, bottom: 0 }}>
            <defs>
              <linearGradient id="bentoIncomeFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="bentoExpenseFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#FB7185" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#FB7185" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="bentoInvestFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid {...CHART_GRID_PROPS} />

            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={CHART_AXIS_TICK}
              dy={8}
            />

            <YAxis
              axisLine={false}
              tickLine={false}
              tick={CHART_AXIS_TICK}
              tickFormatter={(val) => (val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`)}
            />

            <Tooltip
              cursor={{ stroke: 'var(--accent)', strokeWidth: 1, strokeDasharray: '4 4', strokeOpacity: 0.4 }}
              content={<ChartTooltip valueFormatter={(v) => formatCurrency(v)} />}
            />

            {activeSeries.investment && (
              <Area
                type="monotone"
                dataKey="investment"
                name="Invest"
                stroke="#2563EB"
                strokeWidth={2.25}
                fillOpacity={1}
                fill="url(#bentoInvestFill)"
              />
            )}
            {activeSeries.income && (
              <Area
                type="monotone"
                dataKey="income"
                name="Income"
                stroke="#10B981"
                strokeWidth={2.25}
                fillOpacity={1}
                fill="url(#bentoIncomeFill)"
              />
            )}
            {activeSeries.expense && (
              <Area
                type="monotone"
                dataKey="expense"
                name="Expense"
                stroke="#FB7185"
                strokeWidth={2.25}
                fillOpacity={1}
                fill="url(#bentoExpenseFill)"
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default FinancialAnalytics;
