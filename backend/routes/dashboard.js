const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const Transaction = require('../models/Transaction');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const Task = require('../models/Task');
const BusinessRoutine = require('../models/BusinessRoutine');
const Lead = require('../models/Lead');
const Health = require('../models/Health');
const KhataParty = require('../models/KhataParty');
const Asset = require('../models/Asset');
const Ipo = require('../models/Ipo');
const RecurringItem = require('../models/RecurringItem');
const Budget = require('../models/Budget');
const { formatHabit } = require('../services/habitService');
const { cleanupExpiredCompletedGoals } = require('./goals');
const {
  DATE_REGEX,
  getLocalTodayFallback,
  formatRoutine,
  seedDefaultsIfNeeded,
} = require('../services/routineService');

// @desc    Fetch all Dashboard slices in ONE round-trip (replaces 12 parallel HTTP requests)
// @route   GET /api/dashboard/summary?date=YYYY-MM-DD
// @access  Private
router.get('/summary', protect, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const refDate = DATE_REGEX.test(req.query.date) ? req.query.date : getLocalTodayFallback();

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

    // Parallelize maintenance checks WITH read queries (saves 1 full DB round-trip per dashboard load)
    const [
      ,
      ,
      transactions,
      habits,
      goals,
      tasks,
      routines,
      leads,
      healthHistory,
      khataParties,
      assets,
      ipos,
      recurring,
      budgets,
    ] = await Promise.all([
      seedDefaultsIfNeeded(userId),
      cleanupExpiredCompletedGoals(userId),
      Transaction.find({ user: userId, deletedAt: null }).sort({ date: -1 }).lean(),
      Habit.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      Goal.find({ user: userId }).sort({ deadline: 1 }).lean(),
      Task.find({ user: userId }).populate('linkedGoal', 'title').sort({ isCompleted: 1, dueDate: 1 }).lean(),
      BusinessRoutine.find({ user: userId }).sort({ kind: 1, order: 1, createdAt: -1 }).lean(),
      Lead.find({ user: userId }).sort({ nextFollowUpDate: 1, createdAt: -1 }).lean(),
      Health.find({ user: req.user._id || userId, date: { $gte: thirtyDaysAgo } }).sort({ date: 1 }).lean(),
      KhataParty.find({ user: userId, deletedAt: null }).select('-entries').sort({ updatedAt: -1 }).lean(),
      Asset.find({ user: req.user._id || userId, deletedAt: null }).select('-priceHistory').sort({ createdAt: -1 }).lean(),
      Ipo.find({ user: userId, deletedAt: null }).sort({ createdAt: -1 }).lean(),
      RecurringItem.find({ user: userId }).sort({ isActive: -1, dayOfMonth: 1, createdAt: -1 }).lean(),
      Budget.find({ user: userId }).sort({ category: 1 }).lean(),
    ]);

    const todayStart = new Date();
    const ninetyDaysAgo = new Date(todayStart);
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    const chipMap = new Map();
    const fallbackChips = [];
    const seenFallback = new Set();

    for (const t of transactions) {
      if (!t || t.type === 'transfer' || t.excludeFromBalance || t.isCapex || t.projectId) continue;
      const cat = String(t.category || '');
      if (cat === 'Investment' || cat === 'IPO') continue;
      const txDate = t.date ? new Date(t.date) : null;
      const rawTitle = String(t.title || '').trim();
      const amount = Number(t.amount) || 0;
      if (!rawTitle || amount <= 0 || rawTitle.toLowerCase().startsWith('khata:') || rawTitle.toLowerCase().startsWith('ipo:')) continue;

      const mode = t.paymentMode === 'Cash' ? 'Cash' : 'Bank';
      const bank = mode === 'Bank' ? (t.bankAccountName || null) : null;
      const normKey = `${rawTitle.toLowerCase()}|${t.type}|${cat.toLowerCase()}|${mode}|${bank || ''}|${Math.round(amount)}`;

      if (txDate && txDate >= ninetyDaysAgo) {
        const existing = chipMap.get(normKey);
        if (existing) {
          existing.count += 1;
        } else {
          chipMap.set(normKey, {
            id: normKey,
            title: rawTitle,
            amount,
            type: t.type,
            scope: t.scope === 'business' ? 'business' : 'personal',
            category: cat || 'Other',
            paymentMode: mode,
            bankAccountName: bank,
            count: 1,
          });
        }
      }

      const fallbackKey = `${rawTitle.toLowerCase()}|${Math.round(amount)}`;
      if (!seenFallback.has(fallbackKey) && fallbackChips.length < 8) {
        seenFallback.add(fallbackKey);
        fallbackChips.push({
          id: normKey,
          title: rawTitle,
          amount,
          type: t.type,
          scope: t.scope === 'business' ? 'business' : 'personal',
          category: cat || 'Other',
          paymentMode: mode,
          bankAccountName: bank,
          count: 1,
        });
      }
    }

    const repeatedChips = Array.from(chipMap.values())
      .filter((c) => c.count >= 2)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
    const repeatedIds = new Set(repeatedChips.map((r) => r.id));
    const quickChips = repeatedChips.length >= 4
      ? repeatedChips
      : [
          ...repeatedChips,
          ...fallbackChips.filter((f) => !repeatedIds.has(f.id)),
        ].slice(0, 8);

    res.set('Cache-Control', 'private, max-age=0, must-revalidate');
    res.json({
      transactions,
      habits: habits.map(formatHabit),
      goals,
      tasks,
      routines: routines.map((item) => formatRoutine(item, refDate)),
      leads,
      healthHistory,
      khataParties,
      assets,
      ipos,
      recurring,
      budgets,
      quickChips,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
