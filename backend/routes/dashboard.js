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

    // Ensure default routines exist once & prune goals completed 24+ hours ago
    await Promise.all([
      seedDefaultsIfNeeded(userId),
      cleanupExpiredCompletedGoals(userId),
    ]);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

    const [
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
      Transaction.find({ user: userId }).sort({ date: -1 }).lean(),
      Habit.find({ user: userId }).sort({ createdAt: -1 }),
      Goal.find({ user: userId }).sort({ deadline: 1 }).lean(),
      Task.find({ user: userId }).populate('linkedGoal', 'title').sort({ isCompleted: 1, dueDate: 1 }).lean(),
      BusinessRoutine.find({ user: userId }).sort({ kind: 1, order: 1, createdAt: -1 }),
      Lead.find({ user: userId }).sort({ nextFollowUpDate: 1, createdAt: -1 }).lean(),
      Health.find({ user: req.user._id || userId, date: { $gte: thirtyDaysAgo } }).sort({ date: 1 }).lean(),
      KhataParty.find({ user: userId }).select('-entries').sort({ updatedAt: -1 }).lean(),
      Asset.find({ user: req.user._id || userId }).sort({ createdAt: -1 }).lean(),
      Ipo.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      RecurringItem.find({ user: userId }).sort({ isActive: -1, dayOfMonth: 1, createdAt: -1 }).lean(),
      Budget.find({ user: userId }).sort({ category: 1 }).lean(),
    ]);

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
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
