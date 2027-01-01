import React, { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Sector } from 'recharts';
import { CreditCard, PieChart as PieIcon, ArrowLeft, Calendar, Receipt } from 'lucide-react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { formatCurrency, formatDate } from '../../utils/helpers';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';
import { BENTO_CHART_COLORS, EmptyState } from '../ui/ds';

const INVESTMENT_TYPES = ['SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto'];

const renderActiveShape = (props) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 5}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        cornerRadius={6}
      />
    </g>
  );
};

const ExpenseBreakdown = ({ transactions = [] }) => {
  const { blurCls } = usePrivacyBlur();
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [activeIndex, setActiveIndex] = useState(null);

  const { chartData, detailedTransactions, totalExpense } = useMemo(() => {
    const expenses = transactions.filter(
      (t) =>
        t.type === 'expense' &&
        !t.excludeFromBalance &&
        !t.isCapex &&
        !t.projectId &&
        t.category !== 'Investment' &&
        !INVESTMENT_TYPES.includes(t.category)
    );

    const grouped = {};
    const detailed = {};

    expenses.forEach((t) => {
      const cat = t.category || 'Other';
      if (!grouped[cat]) grouped[cat] = 0;
      grouped[cat] += t.amount;
      if (!detailed[cat]) detailed[cat] = [];
      detailed[cat].push(t);
    });

    const data = Object.keys(grouped)
      .map((key) => ({ name: key, value: grouped[key] }))
      .sort((a, b) => b.value - a.value);

    const total = data.reduce((acc, curr) => acc + curr.value, 0);
    return { chartData: data, detailedTransactions: detailed, totalExpense: total };
  }, [transactions]);

  const activeItem = activeIndex !== null ? chartData[activeIndex] : null;
  const centerLabel = activeItem ? activeItem.name : 'Total Spent';
  const centerValue = activeItem ? activeItem.value : totalExpense;
  const centerSubtext = activeItem
    ? `${totalExpense > 0 ? Math.round((activeItem.value / totalExpense) * 100) : 0}%`
    : `${chartData.length} Categories`;

  if (chartData.length === 0) {
    return (
      <div className="bento-card p-6 h-full min-h-[320px] flex items-center justify-center">
        <EmptyState
          icon={PieIcon}
          title="No expenses yet"
          description="Expenses will appear broken down by category here."
        />
      </div>
    );
  }

  return (
    <div className="bento-card p-5 sm:p-6 h-full flex flex-col gap-5 min-w-0">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 bg-negative-soft rounded-2xl text-negative inline-flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[16px] font-bold text-ink leading-tight truncate">
              {selectedCategory || 'Expenses'}
            </h3>
            <p className="text-[12px] text-ink-muted mt-0.5">
              {selectedCategory ? 'Category transactions' : 'Distribution by category'}
            </p>
          </div>
        </div>

        {selectedCategory && (
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-subtle hover:bg-accent-soft text-ink-secondary hover:text-accent rounded-full text-[12px] font-semibold transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
        )}
      </div>

      <div className="flex-1 min-h-[260px] flex flex-col">
        <AnimatePresence mode="wait">
          {!selectedCategory ? (
            <Motion.div
              key="chart-view"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col sm:flex-row items-center gap-5 h-full"
            >
              <div className="w-full sm:w-[46%] relative flex items-center justify-center shrink-0 min-w-0" style={{ height: 228 }}>
                <ResponsiveContainer width="100%" height={228}>
                  <PieChart>
                    <Pie
                      activeIndex={activeIndex}
                      activeShape={renderActiveShape}
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={84}
                      paddingAngle={3}
                      dataKey="value"
                      cornerRadius={6}
                      onMouseEnter={(_, index) => setActiveIndex(index)}
                      onMouseLeave={() => setActiveIndex(null)}
                      onClick={(data) => setSelectedCategory(data.name)}
                      cursor="pointer"
                    >
                      {chartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={BENTO_CHART_COLORS[index % BENTO_CHART_COLORS.length]}
                          stroke="none"
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>

                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                  <span className="text-[10.5px] font-semibold text-ink-muted truncate max-w-[110px]">
                    {centerLabel}
                  </span>
                  <span className={`num text-[18px] sm:text-[20px] font-bold text-ink tracking-tight mt-0.5 ${blurCls}`}>
                    {formatCurrency(centerValue).split('.')[0]}
                  </span>
                  <span
                    className={`num text-[10px] font-semibold px-2 py-0.5 rounded-full mt-1 ${
                      activeIndex !== null ? 'bg-negative-soft text-negative' : 'bg-subtle text-ink-secondary'
                    }`}
                  >
                    {centerSubtext}
                  </span>
                </div>
              </div>

              <div className="w-full sm:w-[54%] overflow-y-auto max-h-[248px] pr-1 space-y-1">
                {chartData.map((entry, index) => {
                  const isActive = activeIndex === index;
                  const pct = totalExpense > 0 ? Math.round((entry.value / totalExpense) * 100) : 0;
                  return (
                    <button
                      key={entry.name}
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseLeave={() => setActiveIndex(null)}
                      onClick={() => setSelectedCategory(entry.name)}
                      className={`w-full flex justify-between items-center gap-3 px-3 py-2 rounded-2xl text-left transition-colors ${
                        isActive ? 'bg-subtle' : 'hover:bg-subtle/60'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: BENTO_CHART_COLORS[index % BENTO_CHART_COLORS.length] }}
                        />
                        <span className={`text-[12.5px] font-semibold truncate ${isActive ? 'text-ink' : 'text-ink-secondary'}`}>
                          {entry.name}
                        </span>
                      </span>
                      <span className="text-right shrink-0">
                        <span className={`num block text-[12.5px] font-semibold text-ink ${blurCls}`}>
                          {formatCurrency(entry.value)}
                        </span>
                        <span className="num block text-[10px] font-medium text-ink-muted">{pct}%</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Motion.div>
          ) : (
            <Motion.div
              key="list-view"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.16 }}
              className="flex-1 overflow-y-auto max-h-[280px] pr-1 space-y-2"
            >
              {(detailedTransactions[selectedCategory] || [])
                .sort((a, b) => new Date(b.date) - new Date(a.date))
                .map((t) => (
                  <div
                    key={t._id}
                    className="p-3 bg-subtle/60 hover:bg-subtle rounded-2xl transition-colors flex justify-between items-center gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 bg-surface border border-line rounded-xl text-negative inline-flex items-center justify-center shrink-0">
                        <Receipt className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-semibold text-ink text-[13px] truncate">{t.title}</h4>
                        <span className="num text-[11px] font-medium text-ink-muted inline-flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3" /> {formatDate(t.date)}
                        </span>
                      </div>
                    </div>
                    <span className={`num font-semibold text-negative text-[13px] whitespace-nowrap shrink-0 ${blurCls}`}>
                      −{formatCurrency(t.amount)}
                    </span>
                  </div>
                ))}
            </Motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default ExpenseBreakdown;
