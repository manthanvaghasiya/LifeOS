import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Papa from 'papaparse';
import {
  BarChart3, ChevronLeft, ChevronRight, Download, Printer,
  ClipboardList, Flame, Users, Send, Wallet, PieChart,
  Loader2, Phone, MessageCircle, Trash2, CheckCircle2, AlertCircle
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import API from '../services/api';
import { formatCurrency, formatDate } from '../utils/helpers';
import { isInvestmentTransaction, getTransactionScope } from '../utils/transactionFilters';
import { useToast } from '../context/ToastContext';

const LEAD_STAGES = ['New', 'Contacted', 'Follow-up', 'Proposal Sent', 'Won', 'Lost'];

const toLocalKey = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getWeekDays = (offsetWeeks = 0) => {
  const now = new Date();
  const day = now.getDay();
  const diffToMon = day === 0 ? 6 : day - 1;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMon + offsetWeeks * 7);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    days.push({
      key: toLocalKey(d),
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      date: d
    });
  }
  return days;
};

const Review = () => {
  const toast = useToast();
  const todayKey = toLocalKey(new Date());

  const [loading, setLoading] = useState(true);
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
        API.get('/leads').catch(() => ({ data: [] }))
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
  const weekStartKey = weekDays[0].key;
  const weekEndKey = weekDays[6].key;
  const elapsedWeekDays = useMemo(
    () => weekDays.filter((d) => d.key <= todayKey),
    [weekDays, todayKey]
  );

  // --- WEEKLY SCORECARD ---
  const weeklyMetrics = useMemo(() => {
    const dailyRoutines = routines.filter((r) => r.kind === 'daily');
    const elapsedCount = Math.max(elapsedWeekDays.length, 1);

    let routineChecks = 0;
    let habitChecks = 0;

    const chartData = weekDays.map((day) => {
      const rDone = dailyRoutines.filter((r) => r.completedDates?.includes(day.key)).length;
      const hDone = habits.filter((h) => h.completedDates?.includes(day.key)).length;
      if (day.key <= todayKey) {
        routineChecks += rDone;
        habitChecks += hDone;
      }
      return {
        name: day.label,
        Routine: rDone,
        Habits: hDone
      };
    });

    const routineConsistency = dailyRoutines.length > 0
      ? Math.round((routineChecks / (dailyRoutines.length * elapsedCount)) * 100)
      : 0;

    const habitConsistency = habits.length > 0
      ? Math.round((habitChecks / (habits.length * elapsedCount)) * 100)
      : 0;

    const bestHabitStreak = habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);

    // Leads contacted & proposals sent inside selected week
    const leadsContacted = leads.filter((l) => {
      const ref = l.lastContactedAt || l.createdAt;
      const key = toLocalKey(ref);
      return key >= weekStartKey && key <= weekEndKey;
    }).length;

    const proposalsSent = leads.filter((l) => {
      if (!l.proposalSentAt) return false;
      const key = toLocalKey(l.proposalSentAt);
      return key >= weekStartKey && key <= weekEndKey;
    }).length;

    // Transactions inside selected week
    const weekTx = transactions.filter((t) => {
      const key = toLocalKey(t.date);
      return key >= weekStartKey && key <= weekEndKey;
    });

    const income = weekTx.filter((t) => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const expensesList = weekTx.filter((t) => t.type === 'expense' && !isInvestmentTransaction(t));
    const expense = expensesList.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const net = income - expense;
    const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;

    const catTotals = {};
    expensesList.forEach((t) => {
      catTotals[t.category] = (catTotals[t.category] || 0) + (Number(t.amount) || 0);
    });
    const topCategoryEntry = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0] || null;

    return {
      routineConsistency,
      habitConsistency,
      bestHabitStreak,
      leadsContacted,
      proposalsSent,
      income,
      expense,
      net,
      savingsRate,
      topCategory: topCategoryEntry ? { name: topCategoryEntry[0], amount: topCategoryEntry[1] } : null,
      chartData
    };
  }, [routines, habits, leads, transactions, weekDays, elapsedWeekDays, weekStartKey, weekEndKey, todayKey]);

  // --- MONTHLY REPORT DATA (for PDF/Print & CSV) ---
  const monthlyReport = useMemo(() => {
    const monthTx = transactions.filter((t) => toLocalKey(t.date).startsWith(reportMonth));
    const income = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const expList = monthTx.filter((t) => t.type === 'expense' && !isInvestmentTransaction(t));
    const expense = expList.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const invested = monthTx.reduce((s, t) => {
      if (t.type === 'expense' && isInvestmentTransaction(t)) return s + (Number(t.amount) || 0);
      if (t.type === 'transfer' && t.transferTo === 'Investment') return s + (Number(t.amount) || 0);
      return s;
    }, 0);
    const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;

    const catMap = {};
    expList.forEach((t) => {
      catMap[t.category] = (catMap[t.category] || 0) + (Number(t.amount) || 0);
    });
    const topCategories = Object.entries(catMap)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);

    const monthLeads = leads.filter((l) => toLocalKey(l.createdAt).startsWith(reportMonth)).length;
    const monthProposals = leads.filter((l) => l.proposalSentAt && toLocalKey(l.proposalSentAt).startsWith(reportMonth)).length;

    return {
      txCount: monthTx.length,
      monthTx,
      income,
      expense,
      invested,
      net: income - expense,
      savingsRate,
      topCategories,
      monthLeads,
      monthProposals
    };
  }, [transactions, leads, reportMonth]);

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
      Amount: t.amount
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `LifeOS_Monthly_Report_${reportMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${reportMonth} CSV report!`);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  // --- LEAD QUICK MANAGEMENT ---
  const handleLeadStageChange = async (lead, stage) => {
    try {
      const res = await API.put(`/leads/${lead._id}`, { stage });
      setLeads((prev) => prev.map((l) => (l._id === lead._id ? res.data : l)));
      toast.success(`${lead.name} → ${stage}`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to update lead stage.');
    }
  };

  const handleDeleteLead = async (id) => {
    if (!window.confirm('Delete this lead?')) return;
    try {
      await API.delete(`/leads/${id}`);
      setLeads((prev) => prev.filter((l) => l._id !== id));
      toast.success('Lead deleted.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete lead.');
    }
  };

  const weekRangeLabel = `${weekDays[0].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${weekDays[6].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          <p className="text-sm font-medium">Building your scorecard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/50 dark:bg-gray-950/20 p-4 sm:p-6 pb-20">
      <div className="max-w-7xl mx-auto space-y-8 animate-fade-in">

        {/* HEADER */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
              Weekly Review &amp; Reports
              <BarChart3 className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm sm:text-base font-medium mt-1">
              Auto-generated scorecard across routines, habits, leads, and finances.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500"
                aria-label="Previous week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="px-3 text-xs font-bold text-slate-700 dark:text-slate-200 min-w-[140px] text-center"
              >
                {weekOffset === 0 ? 'This Week' : weekRangeLabel}
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
                disabled={weekOffset >= 0}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 disabled:opacity-30"
                aria-label="Next week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* WEEKLY SCORECARD KPIS */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-widest text-slate-400 px-1">
            Weekly Scorecard · {weekRangeLabel}
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[1.75rem] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Routine Consistency</span>
                <ClipboardList className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-3xl font-black text-slate-900 dark:text-white">{weeklyMetrics.routineConsistency}%</div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
                <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${weeklyMetrics.routineConsistency}%` }} />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[1.75rem] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">Habit Streak Score</span>
                <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900 dark:text-white">{weeklyMetrics.habitConsistency}%</span>
                <span className="text-xs font-bold text-orange-500">Best {weeklyMetrics.bestHabitStreak}d</span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
                <div className="h-full bg-orange-500 rounded-full" style={{ width: `${weeklyMetrics.habitConsistency}%` }} />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[1.75rem] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Leads &amp; Proposals</span>
                <Users className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="flex items-baseline gap-4">
                <div>
                  <div className="text-3xl font-black text-slate-900 dark:text-white">{weeklyMetrics.leadsContacted}</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Contacted</div>
                </div>
                <div>
                  <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400">{weeklyMetrics.proposalsSent}</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-0.5"><Send className="w-2.5 h-2.5" /> Proposals</div>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[1.75rem] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Income vs Expense</span>
                <Wallet className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {weeklyMetrics.net >= 0 ? '+' : '-'}{formatCurrency(Math.abs(weeklyMetrics.net))}
              </div>
              <div className="flex items-center gap-3 text-[11px] font-bold mt-1">
                <span className="text-emerald-600 dark:text-emerald-400">In: {formatCurrency(weeklyMetrics.income)}</span>
                <span className="text-rose-600 dark:text-rose-400">Out: {formatCurrency(weeklyMetrics.expense)}</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[1.75rem] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Savings Rate</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
              <div className={`text-3xl font-black ${
                weeklyMetrics.savingsRate >= 20
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : weeklyMetrics.savingsRate >= 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
              }`}>
                {weeklyMetrics.savingsRate}%
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-1">
                {weeklyMetrics.income === 0 ? 'No income recorded this week' : 'Of weekly income retained'}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[1.75rem] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-500">Top Spending</span>
                <PieChart className="w-4 h-4 text-rose-500" />
              </div>
              {weeklyMetrics.topCategory ? (
                <>
                  <div className="text-2xl font-black text-slate-900 dark:text-white truncate">
                    {weeklyMetrics.topCategory.name}
                  </div>
                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-1">
                    {formatCurrency(weeklyMetrics.topCategory.amount)}
                  </p>
                </>
              ) : (
                <div className="text-sm font-bold text-slate-400 mt-2">No expenses this week</div>
              )}
            </div>
          </div>
        </div>

        {/* WEEKLY ACTIVITY BAR CHART */}
        <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 shadow-sm">
          <h3 className="text-base font-black text-slate-900 dark:text-white mb-4">Daily Execution (Routine vs Habits)</h3>
          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <BarChart data={weeklyMetrics.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={0.15} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 700 }} />
                <YAxis axisLine={false} tickLine={false} allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', backgroundColor: '#0f172a', color: '#fff', fontSize: '12px' }} />
                <Bar dataKey="Routine" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Habits" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* MONTHLY PDF / CSV REPORT PANEL */}
        <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Monthly Financial &amp; Activity Report</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Export as CSV spreadsheet or printable PDF summary</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <input
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
              />
              <button
                type="button"
                onClick={handleExportMonthlyCsv}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 transition"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
              >
                <Printer className="w-3.5 h-3.5" /> PDF / Print
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-[10px] font-bold uppercase text-slate-400">Income</div>
              <div className="text-lg font-black text-emerald-600 dark:text-emerald-400">{formatCurrency(monthlyReport.income)}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-[10px] font-bold uppercase text-slate-400">Expenses</div>
              <div className="text-lg font-black text-rose-600 dark:text-rose-400">{formatCurrency(monthlyReport.expense)}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-[10px] font-bold uppercase text-slate-400">Invested</div>
              <div className="text-lg font-black text-indigo-600 dark:text-indigo-400">{formatCurrency(monthlyReport.invested)}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-[10px] font-bold uppercase text-slate-400">Savings Rate</div>
              <div className="text-lg font-black text-slate-900 dark:text-white">{monthlyReport.savingsRate}%</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-[10px] font-bold uppercase text-slate-400">Leads / Bids</div>
              <div className="text-lg font-black text-slate-900 dark:text-white">{monthlyReport.monthLeads} / {monthlyReport.monthProposals}</div>
            </div>
          </div>

          {monthlyReport.topCategories.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Top Expense Categories ({reportMonth})</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {monthlyReport.topCategories.map((c) => {
                  const pct = monthlyReport.expense > 0 ? Math.round((c.amount / monthlyReport.expense) * 100) : 0;
                  return (
                    <div key={c.name} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-slate-700 dark:text-slate-200">{c.name}</span>
                        <span className="text-slate-900 dark:text-white">{formatCurrency(c.amount)} ({pct}%)</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-rose-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* LEADS PIPELINE QUICK LIST (Manage leads captured from Quick-Add FAB) */}
        <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-[2rem] overflow-hidden shadow-sm print:hidden">
          <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Leads &amp; Follow-Ups</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Track leads added from your mobile FAB and update pipeline stages</p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {leads.length} Total
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto custom-scrollbar">
            {leads.length > 0 ? leads.map((lead) => {
              const dueKey = lead.nextFollowUpDate ? toLocalKey(lead.nextFollowUpDate) : '';
              const isOverdue = dueKey && dueKey < todayKey && lead.stage !== 'Won' && lead.stage !== 'Lost';
              const waPhone = (lead.phone || '').replace(/[^\d]/g, '');
              return (
                <div key={lead._id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">{lead.name}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300">
                        {lead.source}
                      </span>
                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                          <AlertCircle className="w-3 h-3" /> Follow-up Overdue ({formatDate(lead.nextFollowUpDate)})
                        </span>
                      )}
                      {!isOverdue && lead.nextFollowUpDate && (
                        <span className="text-[10px] font-semibold text-slate-400">
                          Next: {formatDate(lead.nextFollowUpDate)}
                        </span>
                      )}
                    </div>
                    {lead.notes && <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xl">{lead.notes}</p>}
                    {lead.phone && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <a href={`tel:${lead.phone}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                          <Phone className="w-3 h-3" /> {lead.phone}
                        </a>
                        <a href={`https://wa.me/${waPhone}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
                          <MessageCircle className="w-3 h-3" /> WhatsApp
                        </a>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={lead.stage}
                      onChange={(e) => handleLeadStageChange(lead, e.target.value)}
                      className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
                    >
                      {LEAD_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteLead(lead._id)}
                      className="p-2 text-slate-400 hover:text-rose-600 rounded-lg"
                      aria-label="Delete lead"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            }) : (
              <div className="p-10 text-center text-xs font-semibold text-slate-400">
                No leads yet. Use the mobile Quick-Add (+) menu → &ldquo;New Lead&rdquo; to capture leads fast.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Review;
