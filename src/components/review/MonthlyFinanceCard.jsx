import React from 'react';
import { Download, Printer } from 'lucide-react';
import { Card, Button, ProgressBar, SectionHeader } from '../ui/ds';
import { formatCurrency } from '../../utils/helpers';

/**
 * MonthlyFinanceCard — Financial summary, top spending categories, CSV & PDF/Print export.
 */
const MonthlyFinanceCard = ({
  reportMonth,
  onChangeMonth,
  monthlyReport,
  onExportCsv,
  onPrintPdf,
}) => {
  const stats = [
    { label: 'Income', value: formatCurrency(monthlyReport.income), tone: 'text-positive' },
    { label: 'Expenses', value: formatCurrency(monthlyReport.expense), tone: 'text-negative' },
    { label: 'Invested', value: formatCurrency(monthlyReport.invested), tone: 'text-accent' },
    { label: 'Savings Rate', value: `${monthlyReport.savingsRate}%`, tone: 'text-ink' },
    { label: 'Leads / Bids', value: `${monthlyReport.monthLeads} / ${monthlyReport.monthProposals}`, tone: 'text-ink' },
  ];

  return (
    <Card className="p-5 sm:p-6 space-y-5 rounded-[22px] md:rounded-2xl lg:rounded-[24px] border-[#EEF0F6] dark:border-[#28324E] md:border-line/80 bg-white dark:bg-[#1A2138] m-card-shadow md:shadow-bento">
      <SectionHeader
        title="Monthly Financial Summary"
        subtitle="Export a CSV spreadsheet or printable PDF digest."
        action={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <input
              type="month"
              value={reportMonth}
              onChange={(e) => onChangeMonth(e.target.value)}
              aria-label="Report month"
              className="num h-9 px-2.5 rounded-[9px] bg-subtle border border-line text-[12px] font-medium text-ink outline-none"
            />
            <Button variant="secondary" size="sm" leftIcon={Download} onClick={onExportCsv}>
              CSV
            </Button>
            <Button size="sm" leftIcon={Printer} onClick={onPrintPdf}>
              PDF / Print
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
        {stats.map((s, idx) => (
          <div
            key={s.label}
            className={`p-3.5 rounded-2xl lg:rounded-xl bg-subtle/65 border border-line/60 ${
              idx === stats.length - 1 ? 'col-span-2 lg:col-span-1' : ''
            }`}
          >
            <div className="text-[10.5px] font-medium uppercase tracking-wide text-ink-muted">
              {s.label}
            </div>
            <div className={`num text-[17px] sm:text-[18px] font-bold lg:font-semibold mt-1 truncate ${s.tone}`}>
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {monthlyReport.topCategories.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-line">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Top Expense Categories ({reportMonth})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {monthlyReport.topCategories.map((c) => {
              const pct =
                monthlyReport.expense > 0
                  ? Math.round((c.amount / monthlyReport.expense) * 100)
                  : 0;
              return (
                <div key={c.name} className="p-3 rounded-xl glass-well space-y-1.5">
                  <div className="flex items-center justify-between text-[12.5px] gap-2">
                    <span className="font-medium text-ink truncate">{c.name}</span>
                    <span className="num text-ink-secondary shrink-0">
                      {formatCurrency(c.amount)} ({pct}%)
                    </span>
                  </div>
                  <ProgressBar value={pct} tone="negative" label={`${c.name} share`} />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
};

export default MonthlyFinanceCard;
