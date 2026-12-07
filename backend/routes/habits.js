const express = require('express');
const router = express.Router();
const Habit = require('../models/Habit');
const { protect } = require('../middleware/authMiddleware');

const VALID_TRACKING_TYPES = ['boolean', 'target', 'limit', 'text'];
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// ✨ HELPER: Calculate Streak Logic
const calculateStreak = (completedDates) => {
  if (!completedDates || completedDates.length === 0) return 0;

  // 1. Sort dates descending (Newest first)
  const sorted = [...new Set(completedDates)].sort((a, b) => new Date(b) - new Date(a));

  // 2. Get Today & Yesterday Strings (consistent with "YYYY-MM-DD" stored dates)
  const getISODate = (d) => d.toISOString().split('T')[0];
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);

  const todayStr = getISODate(today);
  const yestStr = getISODate(yesterday);

  // 3. Check if the streak is alive (Must have done it Today OR Yesterday)
  if (sorted[0] !== todayStr && sorted[0] !== yestStr) return 0;

  // 4. Count Consecutive Days
  let streak = 0;
  const currentCheckDate = new Date(`${sorted[0]}T00:00:00.000Z`);

  for (let i = 0; i < sorted.length; i++) {
    const dateToCheck = getISODate(currentCheckDate);

    if (sorted[i] === dateToCheck) {
      streak++;
      currentCheckDate.setUTCDate(currentCheckDate.getUTCDate() - 1);
    } else {
      break;
    }
  }
  return streak;
};

// Serialize habit cleanly (flatten Mongoose Map into plain object + include streak)
const formatHabit = (habit) => {
  const obj = habit.toObject({ flattenMaps: true });
  return {
    ...obj,
    trackingType: obj.trackingType || 'boolean',
    dailyTarget: obj.dailyTarget ?? null,
    unit: obj.unit || '',
    logs: obj.logs || {},
    completedDates: [...new Set(obj.completedDates || [])],
    streak: calculateStreak(obj.completedDates)
  };
};

// Find most recent logged numeric entry strictly prior to targetDate
const getPreviousNumericValue = (logsMap, targetDate) => {
  if (!logsMap) return null;
  const keys = Array.from(logsMap.keys())
    .filter((d) => d < targetDate)
    .sort((a, b) => (a < b ? 1 : -1));

  for (const key of keys) {
    const entry = logsMap.get(key);
    if (entry && entry.value !== null && entry.value !== undefined && !Number.isNaN(Number(entry.value))) {
      return Number(entry.value);
    }
  }
  return null;
};

// Authoritatively determine whether a log entry counts as completed for its habit type
const evaluateCompletion = (habit, date, { value, text, completed }) => {
  const trackingType = habit.trackingType || 'boolean';
  const hasValue = value !== null && value !== undefined && value !== '' && !Number.isNaN(Number(value));
  const numValue = hasValue ? Number(value) : null;
  const cleanText = typeof text === 'string' ? text.trim() : '';

  if (trackingType === 'boolean') {
    const isDone = typeof completed === 'boolean' ? completed : true;
    return {
      shouldRemove: !isDone && !cleanText,
      numValue: null,
      cleanText,
      isCompleted: isDone
    };
  }

  if (!hasValue && !cleanText) {
    return {
      shouldRemove: true,
      numValue: null,
      cleanText: '',
      isCompleted: false
    };
  }

  let isCompleted = false;

  if (trackingType === 'target') {
    if (hasValue) {
      isCompleted = (habit.dailyTarget != null && habit.dailyTarget > 0)
        ? numValue >= habit.dailyTarget
        : numValue > 0;
    } else {
      isCompleted = cleanText.length > 0;
    }
  } else if (trackingType === 'limit') {
    if (hasValue) {
      if (habit.dailyTarget != null && habit.dailyTarget >= 0) {
        isCompleted = numValue <= habit.dailyTarget;
      } else {
        const prevVal = getPreviousNumericValue(habit.logs, date);
        isCompleted = prevVal === null ? true : numValue <= prevVal;
      }
    } else {
      isCompleted = cleanText.length > 0;
    }
  } else if (trackingType === 'text') {
    isCompleted = cleanText.length > 0 || hasValue;
  }

  return {
    shouldRemove: false,
    numValue,
    cleanText,
    isCompleted
  };
};

// Parse and normalize habit config fields from request body
const parseHabitConfig = (body, fallback = {}) => {
  const trackingType = VALID_TRACKING_TYPES.includes(body.trackingType)
    ? body.trackingType
    : (fallback.trackingType || 'boolean');

  const needsDailyTarget = trackingType === 'target' || trackingType === 'limit';
  let dailyTarget = null;
  if (needsDailyTarget) {
    const rawDaily = body.dailyTarget !== undefined ? body.dailyTarget : fallback.dailyTarget;
    if (rawDaily !== null && rawDaily !== undefined && rawDaily !== '') {
      const parsed = Number(rawDaily);
      if (!Number.isNaN(parsed) && parsed >= 0) {
        dailyTarget = parsed;
      }
    }
  }

  const rawUnit = body.unit !== undefined ? body.unit : (fallback.unit || '');
  const unit = needsDailyTarget && typeof rawUnit === 'string'
    ? rawUnit.trim().slice(0, 30)
    : '';

  const parsedMonthly = Number(body.target ?? fallback.target ?? 21);
  const target = !Number.isNaN(parsedMonthly) && parsedMonthly > 0 ? parsedMonthly : 21;

  return { trackingType, dailyTarget, unit, target };
};

// 1. GET ALL (Includes 'streak' and serialized 'logs')
router.get('/', protect, async (req, res) => {
  try {
    const habits = await Habit.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(habits.map(formatHabit));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. ADD NEW HABIT
router.post('/', protect, async (req, res) => {
  try {
    const { title } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Habit title is required' });
    }

    const config = parseHabitConfig(req.body);
    const habit = await Habit.create({
      user: req.user.id,
      title: String(title).trim(),
      ...config,
      logs: {},
      completedDates: []
    });

    res.status(200).json(formatHabit(habit));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 3. EDIT HABIT CONFIG
router.put('/:id', protect, async (req, res) => {
  try {
    const habit = await Habit.findById(req.params.id);
    if (!habit) return res.status(404).json({ msg: 'Not found' });
    if (habit.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    if (req.body.title !== undefined) {
      if (!String(req.body.title).trim()) {
        return res.status(400).json({ message: 'Habit title cannot be empty' });
      }
      habit.title = String(req.body.title).trim();
    }

    const config = parseHabitConfig(req.body, habit);
    const configChanged =
      habit.trackingType !== config.trackingType ||
      habit.dailyTarget !== config.dailyTarget;

    habit.trackingType = config.trackingType;
    habit.dailyTarget = config.dailyTarget;
    habit.unit = config.unit;
    habit.target = config.target;

    // Re-evaluate existing log entries if tracking rules changed
    if (configChanged && habit.logs && habit.logs.size > 0) {
      const completedSet = new Set(habit.completedDates || []);
      const dates = Array.from(habit.logs.keys()).sort();
      for (const date of dates) {
        const entry = habit.logs.get(date);
        if (!entry) continue;
        const result = evaluateCompletion(habit, date, entry);
        if (result.shouldRemove) {
          habit.logs.delete(date);
          completedSet.delete(date);
        } else {
          entry.completed = result.isCompleted;
          habit.logs.set(date, entry);
          if (result.isCompleted) {
            completedSet.add(date);
          } else {
            completedSet.delete(date);
          }
        }
      }
      habit.completedDates = Array.from(completedSet);
      habit.markModified('logs');
    }

    await habit.save();
    res.json(formatHabit(habit));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. TOGGLE DATE (For classic boolean habits, recalculates streak immediately)
router.put('/:id/toggle', protect, async (req, res) => {
  try {
    const habit = await Habit.findById(req.params.id);
    if (!habit) return res.status(404).json({ msg: 'Not found' });
    if (habit.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    const date = req.body.date;
    if (!date || !DATE_REGEX.test(date)) {
      return res.status(400).json({ message: 'Valid date (YYYY-MM-DD) is required' });
    }

    const isAlreadyCompleted = habit.completedDates.includes(date);
    if (isAlreadyCompleted) {
      habit.completedDates = habit.completedDates.filter((d) => d !== date);
      if (habit.logs && habit.logs.has(date)) {
        const existing = habit.logs.get(date);
        if (existing && existing.text) {
          existing.completed = false;
          existing.updatedAt = new Date();
          habit.logs.set(date, existing);
        } else {
          habit.logs.delete(date);
        }
        habit.markModified('logs');
      }
    } else {
      habit.completedDates = [...new Set([...habit.completedDates, date])];
      if (habit.logs && habit.logs.has(date)) {
        const existing = habit.logs.get(date);
        existing.completed = true;
        existing.updatedAt = new Date();
        habit.logs.set(date, existing);
        habit.markModified('logs');
      }
    }

    await habit.save();
    res.json(formatHabit(habit));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. LOG VALUE / TEXT FOR A DATE (Target, Limit, Text, or Boolean + Note)
router.put('/:id/log', protect, async (req, res) => {
  try {
    const habit = await Habit.findById(req.params.id);
    if (!habit) return res.status(404).json({ msg: 'Not found' });
    if (habit.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    const { date, value, text, completed, clear } = req.body;
    if (!date || !DATE_REGEX.test(date)) {
      return res.status(400).json({ message: 'Valid date (YYYY-MM-DD) is required' });
    }

    if (!habit.logs) {
      habit.logs = new Map();
    }

    if (clear === true) {
      habit.logs.delete(date);
      habit.completedDates = habit.completedDates.filter((d) => d !== date);
      habit.markModified('logs');
      await habit.save();
      return res.json(formatHabit(habit));
    }

    const { shouldRemove, numValue, cleanText, isCompleted } = evaluateCompletion(habit, date, {
      value,
      text,
      completed
    });

    if (shouldRemove) {
      habit.logs.delete(date);
      habit.completedDates = habit.completedDates.filter((d) => d !== date);
    } else {
      habit.logs.set(date, {
        value: numValue,
        text: cleanText,
        completed: isCompleted,
        updatedAt: new Date()
      });

      if (isCompleted) {
        habit.completedDates = [...new Set([...habit.completedDates, date])];
      } else {
        habit.completedDates = habit.completedDates.filter((d) => d !== date);
      }
    }

    habit.markModified('logs');
    await habit.save();
    res.json(formatHabit(habit));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 6. DELETE HABIT
router.delete('/:id', protect, async (req, res) => {
  try {
    const habit = await Habit.findById(req.params.id);
    if (!habit) return res.status(404).json({ msg: 'Not found' });
    if (habit.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    await habit.deleteOne();
    res.json({ msg: 'Removed' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;