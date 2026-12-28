const express = require('express');
const router = express.Router();
const Habit = require('../models/Habit');
const { protect } = require('../middleware/authMiddleware');
const {
  formatHabit,
  evaluateCompletion,
  normalizeHabitConfig,
  reevaluateHabitLogs,
} = require('../services/habitService');
const {
  createHabitSchema,
  updateHabitSchema,
  toggleHabitSchema,
  logHabitSchema,
} = require('../validators/habitValidators');

const firstError = (parsed) => parsed.error.issues[0]?.message || 'Invalid input';

// 1. GET ALL
router.get('/', protect, async (req, res, next) => {
  try {
    const habits = await Habit.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(habits.map(formatHabit));
  } catch (err) {
    next(err);
  }
});

// 2. ADD NEW HABIT
router.post('/', protect, async (req, res, next) => {
  try {
    const parsed = createHabitSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: firstError(parsed) });

    const config = normalizeHabitConfig(parsed.data);
    const habit = await Habit.create({
      user: req.user.id,
      title: parsed.data.title,
      ...config,
      logs: {},
      completedDates: [],
    });

    res.status(200).json(formatHabit(habit));
  } catch (err) {
    next(err);
  }
});

// 3. EDIT HABIT CONFIG
router.put('/:id', protect, async (req, res, next) => {
  try {
    const parsed = updateHabitSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: firstError(parsed) });

    const habit = await Habit.findById(req.params.id);
    if (!habit) return res.status(404).json({ message: 'Not found' });
    if (habit.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    if (parsed.data.title !== undefined) habit.title = parsed.data.title;

    const config = normalizeHabitConfig(parsed.data, habit);
    const configChanged = habit.trackingType !== config.trackingType || habit.dailyTarget !== config.dailyTarget;

    Object.assign(habit, config);
    if (configChanged) reevaluateHabitLogs(habit);

    await habit.save();
    res.json(formatHabit(habit));
  } catch (err) {
    next(err);
  }
});

// 4. TOGGLE DATE
router.put('/:id/toggle', protect, async (req, res, next) => {
  try {
    const parsed = toggleHabitSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: firstError(parsed) });

    const habit = await Habit.findById(req.params.id);
    if (!habit) return res.status(404).json({ message: 'Not found' });
    if (habit.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const { date } = parsed.data;
    const isCompleted = habit.completedDates.includes(date);

    if (isCompleted) {
      habit.completedDates = habit.completedDates.filter((d) => d !== date);
      if (habit.logs?.has(date)) {
        const entry = habit.logs.get(date);
        if (entry?.text) {
          entry.completed = false;
          entry.updatedAt = new Date();
          habit.logs.set(date, entry);
        } else {
          habit.logs.delete(date);
        }
        habit.markModified('logs');
      }
    } else {
      habit.completedDates = [...new Set([...habit.completedDates, date])];
      if (habit.logs?.has(date)) {
        const entry = habit.logs.get(date);
        entry.completed = true;
        entry.updatedAt = new Date();
        habit.logs.set(date, entry);
        habit.markModified('logs');
      }
    }

    await habit.save();
    res.json(formatHabit(habit));
  } catch (err) {
    next(err);
  }
});

// 5. LOG VALUE / TEXT FOR A DATE
router.put('/:id/log', protect, async (req, res, next) => {
  try {
    const parsed = logHabitSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: firstError(parsed) });

    const habit = await Habit.findById(req.params.id);
    if (!habit) return res.status(404).json({ message: 'Not found' });
    if (habit.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const { date, value, text, completed, clear } = parsed.data;
    if (!habit.logs) habit.logs = new Map();

    if (clear === true) {
      habit.logs.delete(date);
      habit.completedDates = habit.completedDates.filter((d) => d !== date);
    } else {
      const result = evaluateCompletion(habit, date, { value, text, completed });
      if (result.shouldRemove) {
        habit.logs.delete(date);
        habit.completedDates = habit.completedDates.filter((d) => d !== date);
      } else {
        habit.logs.set(date, {
          value: result.numValue,
          text: result.cleanText,
          completed: result.isCompleted,
          updatedAt: new Date(),
        });
        habit.completedDates = result.isCompleted
          ? [...new Set([...habit.completedDates, date])]
          : habit.completedDates.filter((d) => d !== date);
      }
    }

    habit.markModified('logs');
    await habit.save();
    res.json(formatHabit(habit));
  } catch (err) {
    next(err);
  }
});

// 6. DELETE HABIT
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const habit = await Habit.findById(req.params.id);
    if (!habit) return res.status(404).json({ message: 'Not found' });
    if (habit.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    await habit.deleteOne();
    res.json({ msg: 'Removed' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
