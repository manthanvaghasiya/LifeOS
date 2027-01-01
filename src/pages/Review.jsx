import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Papa from 'papaparse';
import { ChevronLeft, ChevronRight, Loader2, Sparkles } from 'lucide-react';
import API from '../services/api';
import { formatDate } from '../utils/helpers';
import { getTransactionScope } from '../utils/transactionFilters';
import { useToast } from '../context/ToastContext';
import { PageContainer, PageHeader } from '../components/ui/ds';
import HeadlineScoreCard from '../components/review/HeadlineScoreCard';
import HabitHeatmapCard from '../components/review/HabitHeatmapCard';
import MonthlyFinanceCard from '../components/review/MonthlyFinanceCard';
import ReflectionNotesCard from '../components/review/ReflectionNotesCard';
import MobileAnalyticsView from '../components/review/MobileAnalyticsView';
import LifeOsWrappedModal from '../components/review/LifeOsWrappedModal';
import {
  toLocalKey,
  getWeekDays,
  computeWeeklyMetrics,
  computeMonthlyReport,
} from '../components/review/reviewUtils';

const Review = () => {
  const toast = useToast();
  const todayKey = toLocalKey(new Date());

  const [loading, setLoading] = useState(true);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [reportMonth, setReportMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const [transactions, setTransactions] = useState([]);
  const [habits, setHabits] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [leads, setLeads] = useState([]);

  const loadAll = useCallback(async () => {
    try {
      const [txRes, habitRes, routineRes, leadRes] = await Promise.all([
        API.get('/transactions'),
        API.get('/habits'),
        API.get('/routines').catch(() => ({ data: [] })),
        API.get('/leads').catch(() => ({ data: [] })),
      ]);
      setTransactions(Array.isArray(txRes.data) ? txRes.data : []);
      setHabits(Array.isArray(habitRes.data) ? habitRes.data : []);
      setRoutines(Array.isArray(routineRes.data) ? routineRes.data : []);
      setLeads(Array.isArray(leadRes.data) ? leadRes.data : []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load review data.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const prevWeekDays = useMemo(() => getWeekDays(weekOffset - 1), [weekOffset]);
  const weekStartKey = weekDays[0].key;
  const weekRangeLabel = `${weekDays[0].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${weekDays[6].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  const weeklyMetrics = useMemo(
    () => computeWeeklyMetrics({ routines, habits, leads, transactions, weekDays, todayKey }),
    [routines, habits, leads, transactions, weekDays, todayKey]
  );

  const previousWeeklyMetrics = useMemo(
    () => computeWeeklyMetrics({ routines, habits, leads, transactions, weekDays: prevWeekDays, todayKey }),
    [routines, habits, leads, transactions, prevWeekDays, todayKey]
  );

  const dailyRoutinesCount = useMemo(
    () => routines.filter((r) => (r.kind || 'daily') === 'daily').length,
    [routines]
  );

  const monthlyReport = useMemo(
    () => computeMonthlyReport({ transactions, leads, reportMonth }),
    [transactions, leads, reportMonth]
  );

  const handleExportMonthlyCsv = () => {
    if (monthlyReport.monthTx.length === 0) {
      toast.error(`No transactions found for ${reportMonth}.`);
      return;
    }
    const rows = monthlyReport.monthTx.map((t) => ({
      Date: formatDate(t.date),
      Title: t.title,
      Category: t.category,
      Type: t.type.toUpperCase(),
      Scope: getTransactionScope(t).toUpperCase(),
      Source: t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : (t.paymentMode || 'Bank'),
      TransferTo: t.transferTo === 'Bank' ? (t.transferToAccountName || 'Bank') : (t.transferTo || ''),
      InvestmentType: t.investmentType || '',
      Amount: t.amount,
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `LifeOS_Monthly_Report_${reportMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${reportMonth} CSV report.`);
  };

  const handleLeadStageChange = async (lead, stage) => {
    try {
      const res = await API.put(`/leads/${lead._id}`, { stage });
      setLeads((prev) => prev.map((l) => (l._id === lead._id ? res.data : l)));
      toast.success(`${lead.name} → ${stage}`);
    } catch {
      toast.error('Failed to update lead stage.');
    }
  };

  const handleDeleteLead = async (id) => {
    if (!window.confirm('Delete this lead?')) return;
    try {
      await API.delete(`/leads/${id}`);
      setLeads((prev) => prev.filter((l) => l._id !== id));
      toast.success('Lead deleted.');
    } catch {
      toast.error('Failed to delete lead.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <>
      <MobileAnalyticsView
        weekOffset={weekOffset}
        setWeekOffset={setWeekOffset}
        weekRangeLabel={weekRangeLabel}
        weeklyMetrics={weeklyMetrics}
        previousWeeklyMetrics={previousWeeklyMetrics}
        dailyRoutinesCount={dailyRoutinesCount}
        habits={habits}
        reportMonth={reportMonth}
        setReportMonth={setReportMonth}
        monthlyReport={monthlyReport}
        onExportCsv={handleExportMonthlyCsv}
        onPrintPdf={() => window.print()}
        weekStartKey={weekStartKey}
        leads={leads}
        todayKey={todayKey}
        onStageChange={handleLeadStageChange}
        onDeleteLead={handleDeleteLead}
        onOpenWrapped={() => setWrappedOpen(true)}
      />

      <PageContainer className="hidden md:block lg:max-w-[1280px] lg:mx-auto space-y-6 animate-fade-in">
        <PageHeader
          eyebrow="Personal · Executive Digest"
          title="Weekly Review"
          subtitle="Curated weekly scorecard, consistency heatmap, cashflow snapshot, and reflection journal."
          secondaryActions={
            <button
              type="button"
              onClick={() => setWrappedOpen(true)}
              className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#5B67F1] to-[#EC4899] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(91,103,241,0.5)] hover:opacity-95 transition-all active:scale-95 print:hidden"
            >
              <Sparkles className="w-4 h-4" />
              <span>LifeOS Wrapped</span>
            </button>
          }
          primaryAction={
            <div className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-surface border border-line print:hidden">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="w-8 h-8 rounded-[8px] hover:bg-subtle text-ink-secondary inline-flex items-center justify-center"
                aria-label="Previous week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="num px-3 text-[12px] font-semibold text-ink min-w-[140px] text-center"
              >
                {weekOffset === 0 ? 'This Week' : weekRangeLabel}
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
                disabled={weekOffset >= 0}
                className="w-8 h-8 rounded-[8px] hover:bg-subtle text-ink-secondary disabled:opacity-35 inline-flex items-center justify-center"
                aria-label="Next week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          }
        />

        <HeadlineScoreCard metrics={weeklyMetrics} weekRangeLabel={weekRangeLabel} />

        {/* Balanced 2-Column Executive Analytics Row on lg+ */}
        <HabitHeatmapCard habits={habits} chartData={weeklyMetrics.chartData} />

        <MonthlyFinanceCard
          reportMonth={reportMonth}
          onChangeMonth={setReportMonth}
          monthlyReport={monthlyReport}
          onExportCsv={handleExportMonthlyCsv}
          onPrintPdf={() => window.print()}
        />

        <ReflectionNotesCard
          weekStartKey={weekStartKey}
          leads={leads}
          todayKey={todayKey}
          onStageChange={handleLeadStageChange}
          onDeleteLead={handleDeleteLead}
        />
      </PageContainer>

      <LifeOsWrappedModal isOpen={wrappedOpen} onClose={() => setWrappedOpen(false)} />
    </>
  );
};

export default Review;
