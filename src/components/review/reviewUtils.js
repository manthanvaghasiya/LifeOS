import { isInvestmentTransaction } from '../../utils/transactionFilters';

export const LEAD_STAGES = ['New', 'Contacted', 'Follow-up', 'Proposal Sent', 'Won', 'Lost'];

export const toLocalKey = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const getWeekDays = (offsetWeeks = 0) => {
  const now = new Date();
  const day = now.getDay();
  const diffToMon = day === 0 ? 6 : day - 1;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMon + offsetWeeks * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      key: toLocalKey(d),
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      date: d,
    };
  });
};

export const computeWeeklyMetrics = ({ routines, habits, leads, transactions, weekDays, todayKey }) => {
  const weekStartKey = weekDays[0].key;
  const weekEndKey = weekDays[6].key;
  const elapsedCount = Math.max(weekDays.filter((d) => d.key <= todayKey).length, 1);

  const dailyRoutines = routines.filter((r) => (r.kind || 'daily') === 'daily');
  let routineChecks = 0;
  let habitChecks = 0;

  const chartData = weekDays.map((day) => {
    const rDone = dailyRoutines.filter((r) => r.completedDates?.includes(day.key)).length;
    const hDone = habits.filter((h) => h.completedDates?.includes(day.key)).length;
    if (day.key <= todayKey) {
      routineChecks += rDone;
      habitChecks += hDone;
    }
    return { name: day.label, Routine: rDone, Habits: hDone };
  });

  const routineConsistency = dailyRoutines.length > 0
    ? Math.round((routineChecks / (dailyRoutines.length * elapsedCount)) * 100)
    : 0;
  const habitConsistency = habits.length > 0
    ? Math.round((habitChecks / (habits.length * elapsedCount)) * 100)
    : 0;
  const bestHabitStreak = habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);

  const leadsContacted = leads.filter((l) => {
    const key = toLocalKey(l.lastContactedAt || l.createdAt);
    return key >= weekStartKey && key <= weekEndKey;
  }).length;

  const proposalsSent = leads.filter((l) => {
    if (!l.proposalSentAt) return false;
    const key = toLocalKey(l.proposalSentAt);
    return key >= weekStartKey && key <= weekEndKey;
  }).length;

  const weekTx = transactions.filter((t) => {
    const key = toLocalKey(t.date);
    return key >= weekStartKey && key <= weekEndKey;
  });

  const income = weekTx.filter((t) => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const expList = weekTx.filter(
    (t) => t.type === 'expense' && !t.excludeFromBalance && !t.isCapex && !t.projectId && !isInvestmentTransaction(t)
  );
  const expense = expList.reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const net = income - expense;
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : null;

  const catTotals = {};
  expList.forEach((t) => {
    catTotals[t.category] = (catTotals[t.category] || 0) + (Number(t.amount) || 0);
  });
  const topCatEntry = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0] || null;

  // Honest composite digest score from available signals
  const activeSignals = [];
  if (dailyRoutines.length > 0) activeSignals.push(routineConsistency);
  if (habits.length > 0) activeSignals.push(habitConsistency);
  const overallScore = activeSignals.length > 0
    ? Math.round(activeSignals.reduce((a, b) => a + b, 0) / activeSignals.length)
    : 0;

  return {
    overallScore,
    routineConsistency,
    habitConsistency,
    bestHabitStreak,
    leadsContacted,
    proposalsSent,
    income,
    expense,
    net,
    savingsRate,
    topCategory: topCatEntry ? { name: topCatEntry[0], amount: topCatEntry[1] } : null,
    chartData,
  };
};

export const computeMonthlyReport = ({ transactions, leads, reportMonth }) => {
  const monthTx = transactions.filter((t) => toLocalKey(t.date).startsWith(reportMonth));
  const income = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const expList = monthTx.filter(
    (t) => t.type === 'expense' && !t.excludeFromBalance && !t.isCapex && !t.projectId && !isInvestmentTransaction(t)
  );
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

  return {
    monthTx,
    income,
    expense,
    invested,
    net: income - expense,
    savingsRate,
    topCategories,
    monthLeads: leads.filter((l) => toLocalKey(l.createdAt).startsWith(reportMonth)).length,
    monthProposals: leads.filter((l) => l.proposalSentAt && toLocalKey(l.proposalSentAt).startsWith(reportMonth)).length,
  };
};

// Build 10-week (70-day) habit consistency heatmap ending today
export const buildHeatmapWeeks = (habits = [], numWeeks = 10) => {
  const total = Math.max(habits.length, 1);
  const now = new Date();
  const totalDays = numWeeks * 7;
  const cells = [];
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = toLocalKey(d);
    const done = habits.filter((h) => h.completedDates?.includes(key)).length;
    const ratio = habits.length > 0 ? done / total : 0;
    const level = ratio === 0 ? 0 : ratio < 0.34 ? 1 : ratio < 0.67 ? 2 : ratio < 1 ? 3 : 4;
    cells.push({
      key,
      dateLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      done,
      total: habits.length,
      level,
    });
  }
  const weeks = [];
  for (let w = 0; w < numWeeks; w++) {
    weeks.push(cells.slice(w * 7, w * 7 + 7));
  }
  return weeks;
};
