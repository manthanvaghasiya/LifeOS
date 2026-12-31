import { formatCurrency } from './helpers';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const INVESTMENT_TYPES = ['SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto'];

const toLocalDateKey = (input = new Date()) => {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getRecentDateKeys = (days = 7, endDate = new Date()) => {
  const keys = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - i);
    keys.push(toLocalDateKey(d));
  }
  return keys;
};

const getTimeContext = () => {
  const hour = new Date().getHours();
  if (hour < 11) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
};

const avg = (arr) => (arr.length ? arr.reduce((s, n) => s + n, 0) / arr.length : 0);

const isNonInvestmentExpense = (t) =>
  t?.type === 'expense' &&
  !t.excludeFromBalance &&
  !t.isCapex &&
  !t.projectId &&
  t.category !== 'Investment' &&
  !INVESTMENT_TYPES.includes(t.category);

// Build automated 7-day cross-module Weekly Review snapshot
export const buildWeeklyReviewSnapshot = ({
  transactions = [],
  habits = [],
  tasks = [],
  routines = [],
  healthHistory = [],
  leads = [],
} = {}) => {
  const today = new Date();
  const weekKeys = getRecentDateKeys(7, today);
  const weekSet = new Set(weekKeys);

  // Finance (last 7 days)
  const weekTx = transactions.filter((t) => weekSet.has(toLocalDateKey(t.date)));
  const weekIncome = weekTx.filter((t) => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const weekExpense = weekTx.filter(isNonInvestmentExpense).reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const netFlow = weekIncome - weekExpense;
  const savingsRate = weekIncome > 0 ? Math.round((netFlow / weekIncome) * 100) : null;

  // Top spend weekday in the last 7 days
  const byDay = {};
  weekTx.filter(isNonInvestmentExpense).forEach((t) => {
    const dayName = WEEKDAYS[new Date(t.date).getDay()];
    byDay[dayName] = (byDay[dayName] || 0) + (Number(t.amount) || 0);
  });
  const topSpendEntry = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0] || null;

  // Tasks completed in last 7 days
  const tasksCompleted = tasks.filter((t) => t.isCompleted && weekSet.has(toLocalDateKey(t.updatedAt || t.dueDate))).length;

  // Habits completion % across last 7 days
  let habitChecks = 0;
  const habitPossible = habits.length * 7;
  habits.forEach((h) => {
    const doneSet = new Set(h.completedDates || []);
    weekKeys.forEach((k) => {
      if (doneSet.has(k)) habitChecks += 1;
    });
  });
  const habitRate = habitPossible > 0 ? Math.round((habitChecks / habitPossible) * 100) : null;

  // Business Daily Routine completion % across last 7 days
  const dailyRoutines = routines.filter((r) => (r.kind || 'daily') === 'daily');
  let routineChecks = 0;
  const routinePossible = dailyRoutines.length * 7;
  dailyRoutines.forEach((r) => {
    const doneSet = new Set(r.completedDates || []);
    weekKeys.forEach((k) => {
      if (doneSet.has(k)) routineChecks += 1;
    });
  });
  const routineRate = routinePossible > 0 ? Math.round((routineChecks / routinePossible) * 100) : null;

  // Health (last 7 days)
  const weekHealth = healthHistory.filter((h) => weekSet.has(toLocalDateKey(h.date)));
  const workoutMins = weekHealth.reduce((s, h) => s + (Number(h.workoutDuration) || 0), 0);
  const avgSteps = weekHealth.length > 0 ? Math.round(avg(weekHealth.map((h) => Number(h.totalSteps) || 0))) : null;

  // Leads contacted in last 7 days
  const leadsContacted = leads.filter(
    (l) => l.lastContactedAt && weekSet.has(toLocalDateKey(l.lastContactedAt))
  ).length;

  return {
    isSunday: today.getDay() === 0,
    rangeLabel: `${weekKeys[0]} → ${weekKeys[weekKeys.length - 1]}`,
    weekIncome,
    weekExpense,
    netFlow,
    savingsRate,
    topSpendDay: topSpendEntry ? `${topSpendEntry[0]} (${formatCurrency(topSpendEntry[1])})` : null,
    tasksCompleted,
    habitRate,
    routineRate,
    workoutMins,
    avgSteps,
    leadsContacted,
  };
};

// Ranked cross-module insight feed
export const generateInsightFeed = (
  arg1,
  legacyHabits,
  legacyTasks
) => {
  // Support both object signature and legacy positional (transactions, habits, tasks)
  const ctx = Array.isArray(arg1)
    ? { transactions: arg1, habits: legacyHabits || [], tasks: legacyTasks || [] }
    : (arg1 || {});

  const {
    transactions = [],
    habits = [],
    tasks = [],
    routines = [],
    healthHistory = [],
    leads = [],
  } = ctx;

  const insights = [];
  const today = new Date();
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const startOfTodayMs = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const todayStr = toLocalDateKey(today);
  const timeContext = getTimeContext();

  // --- 0. AUTOMATED SUNDAY WEEKLY REVIEW ---
  if (today.getDay() === 0) {
    const snap = buildWeeklyReviewSnapshot(ctx);
    insights.push({
      id: 'sunday-weekly-review',
      type: 'info',
      tag: 'Sunday Review',
      weight: 14,
      isWeeklyReview: true,
      title: 'Weekly Review Snapshot',
      message: `Last 7 days: ${snap.tasksCompleted} tasks done${snap.routineRate !== null ? `, ${snap.routineRate}% routine` : ''}${snap.habitRate !== null ? `, ${snap.habitRate}% habits` : ''}, net ${snap.netFlow >= 0 ? '+' : '-'}${formatCurrency(Math.abs(snap.netFlow))}.`,
      linkTo: '/review',
      linkLabel: 'Open Full Report',
    });
  }

  // --- 1. CROSS-MODULE: DAY-OF-WEEK IMPULSE SPENDING (Finance × Calendar) ---
  const sixtyDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 60);
  const recentPersonalSpend = transactions.filter(
    (t) =>
      isNonInvestmentExpense(t) &&
      (t.scope || 'personal') === 'personal' &&
      new Date(t.date) >= sixtyDaysAgo
  );

  if (recentPersonalSpend.length >= 5) {
    const dayTotals = Array(7).fill(0);
    const dayCounts = Array(7).fill(0);
    const dayCats = Array.from({ length: 7 }, () => ({}));

    recentPersonalSpend.forEach((t) => {
      const dow = new Date(t.date).getDay();
      const amt = Number(t.amount) || 0;
      dayTotals[dow] += amt;
      dayCounts[dow] += 1;
      const cat = t.category || 'Other';
      dayCats[dow][cat] = (dayCats[dow][cat] || 0) + amt;
    });

    const overallAvg = recentPersonalSpend.reduce((s, t) => s + (Number(t.amount) || 0), 0) / recentPersonalSpend.length;
    let peakDow = -1;
    let peakAvg = 0;

    for (let d = 0; d < 7; d++) {
      if (dayCounts[d] >= 2) {
        const dAvg = dayTotals[d] / dayCounts[d];
        if (dAvg > peakAvg) {
          peakAvg = dAvg;
          peakDow = d;
        }
      }
    }

    if (peakDow >= 0 && overallAvg > 0 && peakAvg >= overallAvg * 1.45) {
      const topCat = Object.entries(dayCats[peakDow]).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Misc';
      const mult = (peakAvg / overallAvg).toFixed(1);
      insights.push({
        id: 'impulse-weekday',
        type: 'warning',
        tag: 'Finance × Pattern',
        weight: 13,
        title: `${WEEKDAYS[peakDow]} Spending Spike`,
        message: `Your personal spend averages ${formatCurrency(Math.round(peakAvg))} on ${WEEKDAYS[peakDow]}s (${mult}× your typical transaction), led by ${topCat}.`,
        linkTo: '/transactions',
        linkLabel: 'Inspect Ledger',
      });
    }
  }

  // --- 2. CROSS-MODULE: WORKOUT / ACTIVITY -> TASK EXECUTION (Health × Tasks) ---
  if (healthHistory.length >= 3 && tasks.length > 0) {
    const tasksDoneByDate = {};
    tasks.forEach((t) => {
      if (!t.isCompleted) return;
      const k = toLocalDateKey(t.updatedAt || t.dueDate);
      if (k) tasksDoneByDate[k] = (tasksDoneByDate[k] || 0) + 1;
    });

    const activeDayTasks = [];
    const restDayTasks = [];
    healthHistory.forEach((h) => {
      const k = toLocalDateKey(h.date);
      const count = tasksDoneByDate[k] || 0;
      const isActive = (Number(h.workoutDuration) || 0) > 0 || (Number(h.totalSteps) || 0) >= 6000;
      if (isActive) activeDayTasks.push(count);
      else restDayTasks.push(count);
    });

    if (activeDayTasks.length >= 2 && restDayTasks.length >= 1) {
      const activeAvg = avg(activeDayTasks);
      const restAvg = avg(restDayTasks);
      if (activeAvg > restAvg + 0.5) {
        insights.push({
          id: 'health-task-corr',
          type: 'success',
          tag: 'Health × Focus',
          weight: 11,
          title: 'Active Days Boost Execution',
          message: `You finish ${activeAvg.toFixed(1)} tasks/day on workout/high-step days vs ${restAvg.toFixed(1)} on low-activity days.`,
          linkTo: '/health',
          linkLabel: 'Health Dashboard',
        });
      }
    }
  }

  // --- 3. CROSS-MODULE: HABITS -> BUSINESS ROUTINE (Habits × Routines) ---
  const dailyRoutines = routines.filter((r) => (r.kind || 'daily') === 'daily');
  if (habits.length >= 2 && dailyRoutines.length >= 2) {
    const last14 = getRecentDateKeys(14, today);
    const highHabitRates = [];
    const lowHabitRates = [];

    last14.forEach((k) => {
      const habitDone = habits.filter((h) => (h.completedDates || []).includes(k)).length;
      const habitPct = habitDone / habits.length;
      const rtDone = dailyRoutines.filter((r) => (r.completedDates || []).includes(k)).length;
      const rtPct = Math.round((rtDone / dailyRoutines.length) * 100);
      if (habitDone === 0 && rtDone === 0) return;
      if (habitPct >= 0.5) highHabitRates.push(rtPct);
      else lowHabitRates.push(rtPct);
    });

    if (highHabitRates.length >= 2 && lowHabitRates.length >= 2) {
      const highAvg = Math.round(avg(highHabitRates));
      const lowAvg = Math.round(avg(lowHabitRates));
      if (highAvg >= lowAvg + 15) {
        insights.push({
          id: 'habit-routine-corr',
          type: 'success',
          tag: 'Habits × Routine',
          weight: 10,
          title: 'Habit Momentum Drives Work',
          message: `On days you hit 50%+ habits, your Business Routine averages ${highAvg}% vs ${lowAvg}% on off days.`,
          linkTo: '/routine',
          linkLabel: 'Open Routine',
        });
      }
    }
  }

  // --- 4. CROSS-MODULE: SCREEN-TIME LIMIT -> FOCUS (Limit Habits × Tasks) ---
  const limitHabits = habits.filter((h) => h.trackingType === 'limit');
  if (limitHabits.length > 0 && tasks.length > 0) {
    const primaryLimit = limitHabits[0];
    const last14 = getRecentDateKeys(14, today);
    const tasksByDay = {};
    tasks.forEach((t) => {
      if (!t.isCompleted) return;
      const k = toLocalDateKey(t.updatedAt || t.dueDate);
      if (k) tasksByDay[k] = (tasksByDay[k] || 0) + 1;
    });

    const underTasks = [];
    const overTasks = [];
    last14.forEach((k) => {
      const entry = primaryLimit.logs?.[k];
      if (!entry) return;
      const count = tasksByDay[k] || 0;
      if (entry.completed) underTasks.push(count);
      else overTasks.push(count);
    });

    if (underTasks.length >= 2 && overTasks.length >= 2) {
      const underAvg = avg(underTasks);
      const overAvg = avg(overTasks);
      if (underAvg > overAvg + 0.4) {
        insights.push({
          id: 'limit-focus-corr',
          type: 'info',
          tag: 'Habits × Focus',
          weight: 9,
          title: `Less "${primaryLimit.title}" = More Output`,
          message: `Staying within your "${primaryLimit.title}" limit correlates with ${underAvg.toFixed(1)} tasks/day vs ${overAvg.toFixed(1)} when exceeded.`,
          linkTo: '/habits',
          linkLabel: 'View Habits',
        });
      }
    }
  }

  // --- 5. CROSS-MODULE: OVERDUE LEADS × ROUTINE ---
  const overdueLeads = leads.filter(
    (l) =>
      l.nextFollowUpDate &&
      !['Won', 'Lost'].includes(l.stage) &&
      new Date(l.nextFollowUpDate).getTime() < startOfTodayMs
  );
  if (overdueLeads.length > 0) {
    insights.push({
      id: 'overdue-leads',
      type: 'warning',
      tag: 'Leads × Routine',
      weight: 12,
      title: `${overdueLeads.length} Overdue Follow-up${overdueLeads.length > 1 ? 's' : ''}`,
      message: `You have ${overdueLeads.length} client follow-up${overdueLeads.length > 1 ? 's' : ''} past due. Pair it with today's cold-call routine block.`,
      linkTo: '/review',
      linkLabel: 'View Leads',
    });
  }

  // --- 6. FINANCE CORE ALERTS ---
  const thisMonthTx = transactions.filter((t) => new Date(t.date) >= startOfMonth);
  const income = thisMonthTx.filter((t) => t.type === 'income').reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  const expense = thisMonthTx.filter(isNonInvestmentExpense).reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  const daysPassed = today.getDate();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const monthProgress = daysPassed / daysInMonth;

  if (income > 0) {
    const spendRatio = expense / income;
    if (spendRatio > 0.8 && monthProgress < 0.6) {
      insights.push({
        id: 'rapid-burn',
        type: 'danger',
        tag: 'Finance Alert',
        weight: 20,
        title: 'Rapid Burn Rate',
        message: `Careful! You've spent ${Math.round(spendRatio * 100)}% of this month's income with ${daysInMonth - daysPassed} days left.`,
        linkTo: '/transactions?tab=budgets',
        linkLabel: 'Check Budgets',
      });
    } else if (expense > income) {
      insights.push({
        id: 'negative-cashflow',
        type: 'danger',
        tag: 'Finance Alert',
        weight: 16,
        title: 'Negative Cashflow',
        message: `Deficit Alert: You are ${formatCurrency(expense - income)} over income this month.`,
        linkTo: '/transactions',
        linkLabel: 'View Ledger',
      });
    }
  }

  if (expense > 0) {
    const categoryTotals = {};
    thisMonthTx.filter(isNonInvestmentExpense).forEach((t) => {
      categoryTotals[t.category] = (categoryTotals[t.category] || 0) + (Number(t.amount) || 0);
    });
    const topEntry = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];
    if (topEntry && topEntry[1] > expense * 0.4) {
      insights.push({
        id: 'spending-leak',
        type: 'warning',
        tag: 'Finance',
        weight: 8,
        title: 'Spending Leak',
        message: `${topEntry[0]} accounts for ${Math.round((topEntry[1] / expense) * 100)}% of your expenses (${formatCurrency(topEntry[1])}) this month.`,
        linkTo: '/transactions?tab=budgets',
        linkLabel: 'Set Budget',
      });
    }
  }

  // --- 7. HABIT STREAK & TIME CONTEXT ---
  if (habits.length > 0) {
    const bestStreak = Math.max(...habits.map((h) => h.streak || 0));
    const bestHabit = habits.find((h) => (h.streak || 0) === bestStreak);
    const doneTodayIds = new Set(habits.filter((h) => (h.completedDates || []).includes(todayStr)).map((h) => h._id));

    if (bestHabit && bestStreak > 0 && bestStreak % 7 === 0 && doneTodayIds.has(bestHabit._id)) {
      insights.push({
        id: 'streak-milestone',
        type: 'success',
        tag: 'Habits',
        weight: 10,
        title: 'Consistency King',
        message: `${bestStreak}-day streak on "${bestHabit.title}"! Keep the chain alive.`,
      });
    } else if (bestHabit && timeContext === 'evening' && bestStreak > 3 && !doneTodayIds.has(bestHabit._id)) {
      insights.push({
        id: 'streak-risk',
        type: 'warning',
        tag: 'Habits',
        weight: 11,
        title: 'Streak at Risk',
        message: `Don't lose your ${bestStreak}-day streak on "${bestHabit.title}". Log it before midnight!`,
        linkTo: '/habits',
        linkLabel: 'Log Habit',
      });
    }
  }

  const overdueTasks = tasks.filter((t) => !t.isCompleted && new Date(t.dueDate).getTime() < startOfTodayMs);
  if (overdueTasks.length > 5) {
    insights.push({
      id: 'task-overload',
      type: 'danger',
      tag: 'Tasks',
      weight: 12,
      title: 'Task Overload',
      message: `You have ${overdueTasks.length} overdue tasks. Pick the top 2 high-impact items first.`,
      linkTo: '/goals',
      linkLabel: 'Review Tasks',
    });
  }

  if (timeContext === 'morning' && insights.length < 2) {
    const highPri = tasks.filter((t) => !t.isCompleted && t.priority === 'High').length;
    if (highPri > 0) {
      insights.push({
        id: 'morning-brief',
        type: 'info',
        tag: 'Morning Brief',
        weight: 6,
        title: 'Morning Briefing',
        message: `You have ${highPri} high-priority task${highPri > 1 ? 's' : ''} lined up today.`,
      });
    }
  }

  if (insights.length === 0) {
    return [{
      id: 'fallback',
      type: 'info',
      tag: 'LifeOS',
      weight: 1,
      title: 'LifeOS Insight',
      message: 'Keep logging habits, health, routines, and expenses — cross-module correlations unlock automatically as data grows.',
    }];
  }

  return insights.sort((a, b) => b.weight - a.weight).slice(0, 6);
};

// Backward-compatible single-insight export
export const generateInsights = (transactions, habits, tasks) =>
  generateInsightFeed(transactions, habits, tasks)[0];
