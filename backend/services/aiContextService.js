/**
 * Server-side read-only LifeOS context aggregator for Ask LifeOS & Daily AI Brief.
 * Pre-computes exact verified totals in Node/MongoDB so Gemini never guesses math.
 */
const Transaction = require('../models/Transaction');
const KhataParty = require('../models/KhataParty');
const Habit = require('../models/Habit');
const Task = require('../models/Task');
const Goal = require('../models/Goal');
const Health = require('../models/Health');
const Project = require('../models/Project');
const Asset = require('../models/Asset');
const Ipo = require('../models/Ipo');
const RecurringItem = require('../models/RecurringItem');
const Budget = require('../models/Budget');
const Note = require('../models/Note');
const User = require('../models/User');

const INVESTMENT_TYPES = ['SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto'];

const getIstNow = () => {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const dateKey = ist.toISOString().slice(0, 10);
  const hour = ist.getUTCHours();
  return { dateKey, hour };
};

const toDateKey = (val) => {
  if (!val) return '';
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
};

const shiftDateKey = (key, deltaDays) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + deltaDays)).toISOString().slice(0, 10);
};

const prevMonthKey = (monthKey) => {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 7);
};

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const isInvestmentTx = (t) =>
  t.category === 'Investment' ||
  INVESTMENT_TYPES.includes(t.category) ||
  Boolean(t.investmentType);

const computeStreak = (completedDates = [], todayKey) => {
  const set = new Set(completedDates);
  let cursor = set.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  let streak = 0;
  while (set.has(cursor) && streak < 366) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
};

async function buildLifeOsAiContext(userId, dateKeyOverride) {
  const ist = getIstNow();
  const todayKey = /^\d{4}-\d{2}-\d{2}$/.test(dateKeyOverride || '') ? dateKeyOverride : ist.dateKey;
  const thisMonthKey = todayKey.slice(0, 7);
  const lastMonthKey = prevMonthKey(thisMonthKey);
  const last7Keys = Array.from({ length: 7 }, (_, i) => shiftDateKey(todayKey, -i));
  const sevenDaysAhead = shiftDateKey(todayKey, 7);

  const [
    user,
    transactions,
    khataParties,
    habits,
    tasks,
    goals,
    healthRows,
    projects,
    assets,
    ipos,
    recurring,
    budgets,
    notes,
  ] = await Promise.all([
    User.findById(userId).select('name level currentXP customCategories').lean(),
    Transaction.find({ user: userId }).sort({ date: -1 }).lean(),
    KhataParty.find({ user: userId }).lean(),
    Habit.find({ user: userId }).lean(),
    Task.find({ user: userId }).sort({ dueDate: 1 }).lean(),
    Goal.find({ user: userId }).lean(),
    Health.find({ user: userId }).sort({ date: -1 }).limit(14).lean(),
    Project.find({ user: userId }).lean(),
    Asset.find({ user: userId }).lean(),
    Ipo.find({ user: userId }).lean(),
    RecurringItem.find({ user: userId }).lean(),
    Budget.find({ user: userId }).lean(),
    Note.find({ user: userId }).sort({ isPinned: -1, updatedAt: -1 }).limit(10).lean(),
  ]);

  // --- 1. FINANCE (exact balances + this month vs last month + category breakdown) ---
  let bankBalance = 0;
  let cashBalance = 0;
  let investmentLedgerBalance = 0;
  const bankBalances = {};

  const addBankDelta = (name, delta) => {
    const key = (name || 'Bank').trim();
    const existing = Object.keys(bankBalances).find((k) => k.toLowerCase() === key.toLowerCase());
    const target = existing || key;
    bankBalances[target] = round2((bankBalances[target] || 0) + delta);
  };

  const monthStats = {
    [thisMonthKey]: { income: 0, expense: 0, invested: 0, byCategory: {} },
    [lastMonthKey]: { income: 0, expense: 0, invested: 0, byCategory: {} },
  };
  const projectPaidMap = {};

  for (const t of transactions) {
    const amt = Number(t.amount) || 0;
    const src = t.paymentMode || 'Bank';
    const dst = t.transferTo || null;

    if (t.projectId) {
      const pid = String(t.projectId);
      if (t.type === 'expense') projectPaidMap[pid] = round2((projectPaidMap[pid] || 0) + amt);
    }

    if (!t.excludeFromBalance) {
      if (src === 'Bank') {
        if (t.type === 'income') { bankBalance += amt; addBankDelta(t.bankAccountName, amt); }
        else if (t.type === 'expense') { bankBalance -= amt; addBankDelta(t.bankAccountName, -amt); }
        else if (t.type === 'transfer' && dst !== 'Bank') { bankBalance -= amt; addBankDelta(t.bankAccountName, -amt); }
      }
      if (src === 'Cash') {
        if (t.type === 'income') cashBalance += amt;
        else if (t.type === 'expense') cashBalance -= amt;
        else if (t.type === 'transfer' && dst !== 'Cash') cashBalance -= amt;
      }
      if (t.type === 'transfer' && dst === 'Bank' && src !== 'Bank') {
        bankBalance += amt;
        addBankDelta(t.transferToAccountName, amt);
      }
      if (t.type === 'transfer' && dst === 'Cash' && src !== 'Cash') {
        cashBalance += amt;
      }
      if (t.type === 'transfer' && !dst && src === 'Investment') {
        bankBalance += amt;
        addBankDelta(t.bankAccountName, amt);
      }
      const isInv = t.category === 'Investment' || INVESTMENT_TYPES.includes(t.category);
      if (t.type === 'expense' && isInv) investmentLedgerBalance += amt;
      if (t.type === 'transfer') {
        if (dst === 'Investment') investmentLedgerBalance += amt;
        else if (!dst && src !== 'Investment' && isInv) investmentLedgerBalance += amt;
        else if (src === 'Investment' && (dst === 'Bank' || dst === 'Cash' || !dst)) investmentLedgerBalance -= amt;
      }
    }

    const dk = toDateKey(t.date);
    const mk = dk.slice(0, 7);
    if (monthStats[mk]) {
      const bucket = monthStats[mk];
      if (t.type === 'income') bucket.income = round2(bucket.income + amt);
      else if (t.type === 'expense' && !t.excludeFromBalance && !t.isCapex && !t.projectId && !isInvestmentTx(t)) {
        bucket.expense = round2(bucket.expense + amt);
        const cat = t.category || 'Other';
        bucket.byCategory[cat] = round2((bucket.byCategory[cat] || 0) + amt);
      }
      if (isInvestmentTx(t) && (t.type === 'expense' || (t.type === 'transfer' && t.paymentMode !== 'Investment'))) {
        bucket.invested = round2(bucket.invested + amt);
      }
    }
  }

  const todayExpense = round2(
    transactions
      .filter((t) => toDateKey(t.date) === todayKey && t.type === 'expense' && !t.excludeFromBalance && !t.isCapex && !t.projectId && !isInvestmentTx(t))
      .reduce((s, t) => s + (Number(t.amount) || 0), 0)
  );

  const recentTransactions = transactions.slice(0, 25).map((t) => ({
    date: toDateKey(t.date),
    title: t.title,
    type: t.type,
    amount: Number(t.amount) || 0,
    category: t.category,
    mode: t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : t.paymentMode,
    scope: t.scope || 'personal',
  }));

  // --- 2. BUDGETS ---
  const budgetSummary = budgets.map((b) => {
    const spent = monthStats[thisMonthKey].byCategory[b.category] || 0;
    return {
      category: b.category,
      limit: Number(b.monthlyLimit) || 0,
      spent: round2(spent),
      pct: Math.round((spent / Math.max(1, Number(b.monthlyLimit) || 1)) * 100),
    };
  });

  // --- 3. KHATA ---
  let khataToGet = 0;
  let khataToGive = 0;
  const khataList = khataParties.map((p) => {
    let bal = 0;
    for (const e of (p.entries || [])) {
      const a = Number(e.amount) || 0;
      if (e.entryType === 'receivable' || e.entryType === 'payment_out') bal += a;
      else if (e.entryType === 'payable' || e.entryType === 'payment_in') bal -= a;
    }
    bal = round2(bal);
    if (bal > 0) khataToGet += bal;
    else if (bal < 0) khataToGive += Math.abs(bal);
    return {
      name: p.name,
      type: p.partyType,
      balance: bal,
      status: bal > 0 ? 'will_get' : bal < 0 ? 'will_give' : 'settled',
      entryCount: (p.entries || []).length,
    };
  }).filter((p) => p.balance !== 0 || p.entryCount > 0);

  // --- 4. MY FLAT / PROJECTS ---
  const projectSummary = projects.map((p) => {
    const paid = projectPaidMap[String(p._id)] || 0;
    const unpaidPlanned = (p.plannedPayments || [])
      .filter((pp) => !pp.isPaid)
      .map((pp) => ({ label: pp.label, amount: Number(pp.amount) || 0, dueNote: pp.dueNote || '' }));
    return {
      name: p.name,
      type: p.type,
      status: p.status,
      totalBudget: Number(p.totalBudget) || 0,
      totalPaid: paid,
      remainingBudget: Math.max(0, round2((Number(p.totalBudget) || 0) - paid)),
      unpaidPlanned: unpaidPlanned.slice(0, 6),
    };
  });

  // --- 5. INVESTMENTS, SIPS & IPOS ---
  let portfolioInvested = 0;
  let portfolioValue = 0;
  let mfValue = 0;
  for (const a of assets) {
    const cur = Number(a.currentValue) || 0;
    const inv = Number(a.investedAmount) || (a.avgBuyPrice && a.quantity ? Number(a.avgBuyPrice) * Number(a.quantity) : cur);
    portfolioInvested += inv;
    portfolioValue += cur;
    if (a.assetClass === 'Mutual Fund' || a.assetClass === 'Index Fund' || a.assetClass === 'Liquid Fund') {
      mfValue += cur;
    }
  }
  const activeSips = recurring
    .filter((r) => r.kind === 'sip' && r.isActive !== false)
    .map((s) => ({
      title: s.title,
      amount: Number(s.amount) || 0,
      dayOfMonth: s.dayOfMonth,
      loggedThisMonth: s.lastLoggedMonth === thisMonthKey,
    }));
  const activeIpos = ipos
    .filter((i) => i.status === 'Applied' || i.status === 'Allotted')
    .map((i) => ({
      company: i.companyName,
      status: i.status,
      amountBlocked: Number(i.amountBlocked) || 0,
      mandate: i.mandateStatus,
    }));

  // --- 6. TASKS ---
  const pendingToday = [];
  const overdueTasks = [];
  const upcomingWeek = [];
  let completedTodayCount = 0;
  for (const t of tasks) {
    const due = toDateKey(t.dueDate);
    if (t.isCompleted) {
      if (toDateKey(t.updatedAt) === todayKey || t.lastCompletedDate === todayKey) completedTodayCount += 1;
      continue;
    }
    const lite = { title: t.title, priority: t.priority, dueDate: due || 'none', time: t.meetingTime || t.scheduledTime || '' };
    if (!due || due === todayKey) pendingToday.push(lite);
    else if (due < todayKey) overdueTasks.push(lite);
    else if (due <= sevenDaysAhead) upcomingWeek.push(lite);
  }

  // --- 7. HABITS ---
  const habitSummary = habits.map((h) => {
    const doneDates = Array.isArray(h.completedDates) ? h.completedDates : [];
    const doneToday = doneDates.includes(todayKey);
    const last7Done = last7Keys.filter((k) => doneDates.includes(k)).length;
    return {
      title: h.title,
      timeOfDay: h.timeOfDay || 'anytime',
      doneToday,
      streak: computeStreak(doneDates, todayKey),
      last7Days: `${last7Done}/7`,
      monthDone: doneDates.filter((d) => String(d).startsWith(thisMonthKey)).length,
      monthTarget: h.target || 21,
    };
  });

  // --- 8. GOALS ---
  const goalSummary = {
    shortTerm: goals.filter((g) => !g.isCompleted && g.type === 'Short Term').map((g) => ({ title: g.title, deadline: toDateKey(g.deadline) })),
    longTerm: goals.filter((g) => !g.isCompleted && g.type === 'Long Term').map((g) => ({ title: g.title, deadline: toDateKey(g.deadline) })),
    lifeDev: goals.filter((g) => !g.isCompleted && g.type === 'Life Development').map((g) => ({ title: g.title, area: g.lifeArea })),
  };

  // --- 9. HEALTH (today + 7-day avg) ---
  const todayHealth = healthRows.find((r) => toDateKey(r.date) === todayKey) || null;
  const recentHealth = healthRows.slice(0, 7);
  const avg = (arr, field) => {
    const vals = arr.map((x) => Number(x[field]) || 0).filter((v) => v > 0);
    if (vals.length === 0) return 0;
    return round2(vals.reduce((a, b) => a + b, 0) / vals.length);
  };
  const healthSummary = {
    today: todayHealth
      ? {
          waterMl: todayHealth.waterMl || 0,
          waterGoalMl: todayHealth.waterGoalMl || 3000,
          sleepHours: todayHealth.sleepHours || 0,
          steps: todayHealth.totalSteps || 0,
          stepGoal: todayHealth.dailyStepGoal || 10000,
          workoutMin: todayHealth.workoutDuration || 0,
          weight: todayHealth.weight ?? null,
        }
      : null,
    avg7Days: {
      sleepHours: avg(recentHealth, 'sleepHours'),
      waterMl: avg(recentHealth, 'waterMl'),
      steps: Math.round(avg(recentHealth, 'totalSteps')),
      workoutMin: Math.round(avg(recentHealth, 'workoutDuration')),
    },
  };

  // --- 10. NOTES ---
  const noteSummary = notes.map((n) => ({
    title: n.title,
    pinned: Boolean(n.isPinned),
    tags: n.tags || [],
    preview: String(n.content || '').replace(/\s+/g, ' ').trim().slice(0, 110),
  }));

  return {
    meta: {
      todayIst: todayKey,
      hourIst: ist.hour,
      thisMonth: thisMonthKey,
      lastMonth: lastMonthKey,
      userName: user?.name || 'User',
      level: user?.level || 1,
      xp: user?.currentXP || 0,
    },
    finance: {
      bankBalance: round2(bankBalance),
      cashBalance: round2(cashBalance),
      totalLiquid: round2(bankBalance + cashBalance),
      investmentLedgerBalance: round2(investmentLedgerBalance),
      bankBalances,
      todayExpense,
      thisMonth: {
        income: monthStats[thisMonthKey].income,
        expense: monthStats[thisMonthKey].expense,
        invested: monthStats[thisMonthKey].invested,
        netCashflow: round2(monthStats[thisMonthKey].income - monthStats[thisMonthKey].expense),
        byCategory: monthStats[thisMonthKey].byCategory,
      },
      lastMonth: {
        income: monthStats[lastMonthKey].income,
        expense: monthStats[lastMonthKey].expense,
        invested: monthStats[lastMonthKey].invested,
        netCashflow: round2(monthStats[lastMonthKey].income - monthStats[lastMonthKey].expense),
        byCategory: monthStats[lastMonthKey].byCategory,
      },
      budgets: budgetSummary,
      recentTransactions,
    },
    khata: {
      totalToGet: round2(khataToGet),
      totalToGive: round2(khataToGive),
      netPosition: round2(khataToGet - khataToGive),
      parties: khataList,
    },
    projects: projectSummary,
    investments: {
      holdingsCount: assets.length,
      portfolioInvested: round2(portfolioInvested),
      portfolioValue: round2(portfolioValue),
      mutualFundValue: round2(mfValue),
      pnl: round2(portfolioValue - portfolioInvested),
      activeSips,
      pendingSipsThisMonth: activeSips.filter((s) => !s.loggedThisMonth),
      activeIpos,
    },
    tasks: {
      completedTodayCount,
      overdue: overdueTasks.slice(0, 8),
      pendingToday: pendingToday.slice(0, 10),
      upcomingNext7Days: upcomingWeek.slice(0, 8),
    },
    habits: {
      doneToday: habitSummary.filter((h) => h.doneToday).length,
      total: habitSummary.length,
      items: habitSummary,
    },
    goals: goalSummary,
    health: healthSummary,
    notes: noteSummary,
  };
}

module.exports = {
  buildLifeOsAiContext,
  getIstNow,
};
