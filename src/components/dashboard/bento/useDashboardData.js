import { useState, useEffect, useMemo, useCallback } from 'react';
import confetti from 'canvas-confetti';
import API from '../../../services/api';
import { generateInsightFeed, buildWeeklyReviewSnapshot } from '../../../utils/smartInsights';
import { addXP } from '../../../utils/gamification';
import { isHabitCompletedOnDate, getTodayStr } from '../../../utils/habitUtils';
import { getHoldingMetrics } from '../../assets/assetConstants';
import { formatCurrency } from '../../../utils/helpers';
import { useToast } from '../../../context/ToastContext';
import { Haptics } from '../../../utils/haptics';

const INVESTMENT_TYPES = ['SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto'];
const getLocalMonthStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const toLocalKey = (val) => {
  const d = val ? new Date(val) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function useDashboardData() {
  const toast = useToast();
  const todayStr = getTodayStr();
  const currentMonthStr = getLocalMonthStr();

  const [transactions, setTransactions] = useState([]);
  const [habits, setHabits] = useState([]);
  const [goals, setGoals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [leads, setLeads] = useState([]);
  const [healthHistory, setHealthHistory] = useState([]);
  const [khataParties, setKhataParties] = useState([]);
  const [assets, setAssets] = useState([]);
  const [ipos, setIpos] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAllData = useCallback(async () => {
    setError(null);
    try {
      const [
        txRes, habitRes, goalRes, taskRes, routineRes, leadRes,
        healthRes, khataRes, assetRes, ipoRes, recRes, budgetRes,
      ] = await Promise.all([
        API.get('/transactions'),
        API.get('/habits'),
        API.get('/goals'),
        API.get('/tasks'),
        API.get('/routines').catch(() => ({ data: [] })),
        API.get('/leads').catch(() => ({ data: [] })),
        API.get('/health/history').catch(() => ({ data: [] })),
        API.get('/khata').catch(() => ({ data: [] })),
        API.get('/assets').catch(() => ({ data: [] })),
        API.get('/ipos').catch(() => ({ data: [] })),
        API.get('/recurring').catch(() => ({ data: [] })),
        API.get('/budgets').catch(() => ({ data: [] })),
      ]);
      setTransactions(Array.isArray(txRes.data) ? txRes.data : []);
      setHabits(Array.isArray(habitRes.data) ? habitRes.data : []);
      setGoals(Array.isArray(goalRes.data) ? goalRes.data : []);
      setTasks(Array.isArray(taskRes.data) ? taskRes.data : []);
      setRoutines(Array.isArray(routineRes.data) ? routineRes.data : []);
      setLeads(Array.isArray(leadRes.data) ? leadRes.data : []);
      setHealthHistory(Array.isArray(healthRes.data) ? healthRes.data : []);
      setKhataParties(Array.isArray(khataRes.data) ? khataRes.data : []);
      setAssets(Array.isArray(assetRes.data) ? assetRes.data : []);
      setIpos(Array.isArray(ipoRes.data) ? ipoRes.data : []);
      setRecurring(Array.isArray(recRes.data) ? recRes.data : []);
      setBudgets(Array.isArray(budgetRes.data) ? budgetRes.data : []);
    } catch (err) {
      console.error(err);
      setError('Unable to load data. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Financial derived metrics
  const thisMonthTransactions = useMemo(() => {
    const now = new Date();
    return transactions.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }, [transactions]);

  const financialStats = useMemo(() => {
    const calcBalance = (mode) =>
      transactions.reduce((acc, t) => {
        const src = t.paymentMode || 'Bank';
        const dst = t.transferTo || null;
        if (mode === 'Bank' || mode === 'Cash') {
          if (src === mode && t.type === 'income') return acc + t.amount;
          if (t.type === 'transfer' && dst === mode && src !== mode) return acc + t.amount;
          if (t.type === 'transfer' && !dst && src === 'Investment' && mode === 'Bank') return acc + t.amount;
          if (src === mode && t.type === 'expense') return acc - t.amount;
          if (src === mode && t.type === 'transfer' && dst !== mode) return acc - t.amount;
        }
        if (mode === 'Investment') {
          const isInv = t.category === 'Investment' || INVESTMENT_TYPES.includes(t.category);
          if (t.type === 'expense' && isInv) return acc + t.amount;
          if (t.type === 'transfer') {
            if (dst === 'Investment') return acc + t.amount;
            if (!dst && src !== 'Investment' && isInv) return acc + t.amount;
          }
          if (src === 'Investment' && t.type === 'transfer' && (dst === 'Bank' || dst === 'Cash' || !dst)) {
            return acc - t.amount;
          }
        }
        return acc;
      }, 0);

    const bankBalance = calcBalance('Bank');
    const cashBalance = calcBalance('Cash');
    const investmentBalance = calcBalance('Investment');
    const monthlyIncome = thisMonthTransactions.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0);
    const monthlyExpenses = thisMonthTransactions
      .filter((t) => t.type === 'expense' && t.category !== 'Investment' && !INVESTMENT_TYPES.includes(t.category))
      .reduce((a, b) => a + b.amount, 0);
    const monthlyInvested = thisMonthTransactions.reduce((a, t) => {
      const isInv = t.category === 'Investment' || INVESTMENT_TYPES.includes(t.category) || t.investmentType;
      if (isInv && (t.type === 'expense' || (t.type === 'transfer' && t.paymentMode !== 'Investment'))) {
        return a + t.amount;
      }
      return a;
    }, 0);

    return {
      bankBalance,
      cashBalance,
      investmentBalance,
      totalNetWorth: bankBalance + cashBalance + investmentBalance,
      monthlyIncome,
      monthlyExpenses,
      monthlyInvested,
    };
  }, [transactions, thisMonthTransactions]);

  // Portfolio & IPO stats
  const portfolioStats = useMemo(() => {
    let totalValue = 0;
    let totalInvested = 0;
    assets.forEach((a) => {
      const m = getHoldingMetrics(a);
      totalValue += m.currentValue;
      totalInvested += m.invested;
    });
    const lockedIpos = ipos.filter((i) => i.status === 'Applied' && i.mandateStatus === 'Approved / Locked');
    const lockedAmount = lockedIpos.reduce((s, i) => s + (Number(i.amountBlocked) || 0), 0);
    const pnl = totalInvested > 0 ? totalValue - totalInvested : 0;
    return { totalValue, totalInvested, pnl, lockedAmount, lockedCount: lockedIpos.length, count: assets.length };
  }, [assets, ipos]);

  // Habits stats
  const habitStats = useMemo(() => {
    const doneToday = habits.filter((h) => isHabitCompletedOnDate(h, todayStr)).length;
    const pct = habits.length > 0 ? Math.round((doneToday / habits.length) * 100) : 0;
    const bestStreak = habits.length > 0 ? Math.max(...habits.map((h) => h.streak || 0)) : 0;
    return { doneToday, total: habits.length, pct, bestStreak };
  }, [habits, todayStr]);

  // Monthly Budget / SIPs completion ring
  const budgetRing = useMemo(() => {
    const totalLimit = budgets.reduce((s, b) => s + (Number(b.monthlyLimit) || 0), 0);
    if (totalLimit > 0) {
      const spent = thisMonthTransactions
        .filter((t) => t.type === 'expense' && t.category !== 'Investment' && !INVESTMENT_TYPES.includes(t.category))
        .reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const pct = Math.min(100, Math.round((spent / totalLimit) * 100));
      return { label: 'Monthly Budget', pct, sublabel: `${formatCurrency(spent)} / ${formatCurrency(totalLimit)}`, path: '/transactions?tab=budgets' };
    }
    const activeSips = recurring.filter((r) => r.kind === 'sip' && r.isActive !== false);
    const loggedSips = activeSips.filter((r) => r.lastLoggedMonth === currentMonthStr).length;
    const pct = activeSips.length > 0 ? Math.round((loggedSips / activeSips.length) * 100) : 0;
    return { label: 'SIPs Logged', pct, sublabel: `${loggedSips} of ${activeSips.length} done`, path: '/assets?tab=sips' };
  }, [budgets, thisMonthTransactions, recurring, currentMonthStr]);

  // Smart Alerts feed (urgent SIPs, locked IPOs, overdue leads + cross-module insights)
  const insightFeed = useMemo(
    () => generateInsightFeed({ transactions, habits, tasks, routines, healthHistory, leads }),
    [transactions, habits, tasks, routines, healthHistory, leads]
  );

  const weeklySnapshot = useMemo(
    () => buildWeeklyReviewSnapshot({ transactions, habits, tasks, routines, healthHistory, leads }),
    [transactions, habits, tasks, routines, healthHistory, leads]
  );

  const smartAlerts = useMemo(() => {
    const list = [];
    const todayDay = new Date().getDate();
    const pendingSips = recurring.filter((r) => r.kind === 'sip' && r.isActive !== false && r.lastLoggedMonth !== currentMonthStr);
    pendingSips.forEach((sip) => {
      const isDue = sip.dayOfMonth <= todayDay;
      list.push({
        id: `sip-${sip._id}`,
        urgent: isDue,
        title: sip.title,
        subtitle: `${formatCurrency(sip.amount)} · Day ${sip.dayOfMonth}${isDue ? ' (Due)' : ''}`,
        tag: 'SIP',
        linkTo: '/assets?tab=sips',
      });
    });

    ipos.filter((i) => i.status === 'Applied' && i.mandateStatus === 'Approved / Locked').forEach((ipo) => {
      list.push({
        id: `ipo-${ipo._id}`,
        urgent: true,
        title: `${ipo.companyName} IPO Locked`,
        subtitle: `${formatCurrency(ipo.amountBlocked)} · ${ipo.applicantName || 'Self'}`,
        tag: 'IPO',
        linkTo: '/assets?tab=ipos',
      });
    });

    insightFeed.slice(0, 4).forEach((ins) => {
      list.push({
        id: `ins-${ins.id || ins.title}`,
        urgent: ins.type === 'danger' || ins.type === 'warning',
        title: ins.title,
        subtitle: ins.message,
        tag: ins.tag || 'Insight',
        linkTo: ins.linkTo || '/review',
      });
    });

    return list.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  }, [recurring, ipos, insightFeed, currentMonthStr]);

  // Next Checkpoint (upcoming unlogged SIP, upcoming IPO event, or next pending daily routine)
  const nextCheckpoint = useMemo(() => {
    const pendingSip = [...recurring]
      .filter((r) => r.kind === 'sip' && r.isActive !== false && r.lastLoggedMonth !== currentMonthStr)
      .sort((a, b) => a.dayOfMonth - b.dayOfMonth)[0];
    if (pendingSip) {
      return {
        id: `cp-sip-${pendingSip._id}`,
        kind: 'sip',
        item: pendingSip,
        title: pendingSip.title,
        subtitle: `${formatCurrency(pendingSip.amount)} · Due day ${pendingSip.dayOfMonth} · ${pendingSip.bankAccountName || 'Bank'}`,
        badge: 'Upcoming SIP',
      };
    }

    const upcomingIpo = ipos.find((i) => i.status === 'Applied' || i.status === 'Allotted');
    if (upcomingIpo) {
      return {
        id: `cp-ipo-${upcomingIpo._id}`,
        kind: 'ipo',
        item: upcomingIpo,
        title: `${upcomingIpo.companyName} (${upcomingIpo.status})`,
        subtitle: `${formatCurrency(upcomingIpo.amountBlocked)} · ${upcomingIpo.mandateStatus || 'Pending'}`,
        badge: 'IPO Event',
      };
    }

    const nextRoutine = routines.find((r) => (r.kind || 'daily') === 'daily' && !r.completedDates?.includes(todayStr));
    if (nextRoutine) {
      return {
        id: `cp-rt-${nextRoutine._id}`,
        kind: 'routine',
        item: nextRoutine,
        title: nextRoutine.title,
        subtitle: `${nextRoutine.category || 'Routine'} · Scheduled for today`,
        badge: 'Daily Block',
      };
    }
    return null;
  }, [recurring, ipos, routines, currentMonthStr, todayStr]);

  // Derived lists
  const pendingTasks = useMemo(
    () => [...tasks].filter((t) => !t.isCompleted).sort((a, b) => ({ High: 0, Medium: 1, Low: 2 }[a.priority] ?? 2) - ({ High: 0, Medium: 1, Low: 2 }[b.priority] ?? 2)),
    [tasks]
  );
  const pendingShortTermGoals = useMemo(
    () => goals.filter((g) => !g.isCompleted && g.type === 'Short Term').sort((a, b) => new Date(a.deadline) - new Date(b.deadline)),
    [goals]
  );
  const waterHabit = useMemo(() => habits.find((h) => /water|hydra|paani|pani/i.test(h.title || '')) || null, [habits]);
  const screenTimeHabit = useMemo(() => habits.find((h) => h.trackingType === 'limit' || /instagram|insta|screen|phone|social|reel/i.test(h.title || '')) || null, [habits]);
  const dailyRoutines = useMemo(() => routines.filter((r) => (r.kind || 'daily') === 'daily'), [routines]);
  const routineDoneCount = useMemo(() => dailyRoutines.filter((r) => r.completedDates?.includes(todayStr)).length, [dailyRoutines, todayStr]);

  // Handlers
  const triggerCelebration = () => {
    Haptics.success();
    confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
  };

  const handleToggleHabit = async (habitId) => {
    const target = habits.find((h) => h._id === habitId);
    if (!target) return;
    const wasDone = isHabitCompletedOnDate(target, todayStr);
    try {
      const res = await API.put(`/habits/${habitId}/toggle`, { date: todayStr });
      setHabits((prev) => prev.map((h) => (h._id === habitId ? res.data : h)));
      if (!wasDone) { triggerCelebration(); addXP(10); }
    } catch {
      toast.error('Failed to update habit.');
    }
  };

  const handleLogHabit = async (habitId, dateOrPayload, maybePayload) => {
    // Support both (id, date, payload) from HabitLogModal/HabitSection and (id, payload)
    const date = typeof dateOrPayload === 'string' ? dateOrPayload : (dateOrPayload?.date || todayStr);
    const payload = typeof dateOrPayload === 'string' ? (maybePayload || {}) : (dateOrPayload || {});
    const target = habits.find((h) => h._id === habitId);
    const wasDone = target ? isHabitCompletedOnDate(target, date) : false;
    try {
      const res = await API.put(`/habits/${habitId}/log`, { date, ...payload });
      const updated = res.data;
      setHabits((prev) => prev.map((h) => (h._id === habitId ? updated : h)));
      const nowDone = isHabitCompletedOnDate(updated, date);
      if (!wasDone && nowDone) {
        triggerCelebration();
        addXP(10);
      } else {
        Haptics.light();
      }
      toast.success(payload.clear ? 'Log cleared.' : 'Habit logged.');
      return updated;
    } catch (err) {
      toast.error('Failed to log habit.');
      throw err;
    }
  };

  const handleToggleTask = async (id) => {
    const target = tasks.find((t) => t._id === id);
    if (!target) return;
    const nextDone = !target.isCompleted;
    setTasks((prev) => prev.map((t) => (t._id === id ? { ...t, isCompleted: nextDone, updatedAt: new Date().toISOString() } : t)));
    if (nextDone) triggerCelebration();
    try {
      await API.put(`/tasks/${id}/toggle`);
      if (nextDone) addXP(target.isUrgent ? 20 : 10);
    } catch {
      setTasks((prev) => prev.map((t) => (t._id === id ? { ...t, isCompleted: !nextDone } : t)));
      toast.error('Failed to toggle task.');
    }
  };

  const handleToggleGoal = async (id) => {
    const target = goals.find((g) => g._id === id);
    if (!target) return;
    const nextDone = !target.isCompleted;
    setGoals((prev) => prev.map((g) => (g._id === id ? { ...g, isCompleted: nextDone } : g)));
    if (nextDone) triggerCelebration();
    try {
      await API.put(`/goals/${id}/toggle`);
      if (nextDone) addXP(25);
    } catch {
      setGoals((prev) => prev.map((g) => (g._id === id ? { ...g, isCompleted: !nextDone } : g)));
      toast.error('Failed to toggle goal.');
    }
  };

  const handleToggleRoutine = async (item, dateStr = todayStr) => {
    const wasDone = item.completedDates?.includes(dateStr);
    const nextDates = wasDone ? item.completedDates.filter((d) => d !== dateStr) : [...(item.completedDates || []), dateStr];
    setRoutines((prev) => prev.map((r) => (r._id === item._id ? { ...r, completedDates: nextDates } : r)));
    if (!wasDone) Haptics.success();
    try {
      const res = await API.put(`/routines/${item._id}/toggle`, { date: dateStr });
      setRoutines((prev) => prev.map((r) => (r._id === item._id ? res.data : r)));
      if (!wasDone) addXP(5);
    } catch {
      toast.error('Failed to update routine.');
    }
  };

  const handleQuickAddTask = async (title) => {
    if (!title.trim()) return false;
    try {
      const res = await API.post('/tasks', { title: title.trim(), priority: 'High', isUrgent: false, dueDate: todayStr });
      setTasks((prev) => [res.data, ...prev]);
      toast.success('Task added.');
      return true;
    } catch {
      toast.error('Could not add task.');
      return false;
    }
  };

  const handleConfirmCheckpoint = async (cp) => {
    if (!cp) return;
    if (cp.kind === 'sip') {
      try {
        const res = await API.post(`/recurring/${cp.item._id}/confirm`, { month: currentMonthStr });
        setRecurring((prev) => prev.map((r) => (r._id === cp.item._id ? res.data.item : r)));
        if (res.data.transaction) setTransactions((prev) => [res.data.transaction, ...prev]);
        toast.success(`SIP logged: ${cp.title}`);
      } catch {
        toast.error('Failed to confirm SIP.');
      }
    } else if (cp.kind === 'routine') {
      await handleToggleRoutine(cp.item, todayStr);
    }
  };

  return {
    todayStr,
    toLocalKey,
    loading,
    error,
    fetchAllData,
    transactions,
    setTransactions,
    habits,
    goals,
    tasks,
    routines,
    setRoutines,
    leads,
    setLeads,
    khataParties,
    assets,
    sips: recurring,
    financialStats,
    portfolioStats,
    habitStats,
    budgetRing,
    insightFeed,
    weeklySnapshot,
    smartAlerts,
    nextCheckpoint,
    pendingTasks,
    pendingShortTermGoals,
    waterHabit,
    screenTimeHabit,
    dailyRoutines,
    routineDoneCount,
    handleToggleHabit,
    handleLogHabit,
    handleToggleTask,
    handleToggleGoal,
    handleToggleRoutine,
    handleQuickAddTask,
    handleConfirmCheckpoint,
  };
}
