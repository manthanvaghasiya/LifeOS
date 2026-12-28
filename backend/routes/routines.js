const express = require('express');
const router = express.Router();
const BusinessRoutine = require('../models/BusinessRoutine');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');
const {
  DATE_REGEX,
  getLocalTodayFallback,
  sanitizeLinkPath,
  formatRoutine,
  seedDefaultsIfNeeded,
  restoreMissingDefaults,
} = require('../services/routineService');
const {
  createRoutineSchema,
  updateRoutineSchema,
  dailyNoteSchema,
} = require('../validators/routineValidators');

const firstError = (parsed) => parsed.error.issues[0]?.message || 'Invalid input';

// 1. GET ALL
router.get('/', protect, async (req, res, next) => {
  try {
    await seedDefaultsIfNeeded(req.user.id);
    const refDate = DATE_REGEX.test(req.query.date) ? req.query.date : getLocalTodayFallback();
    const items = await BusinessRoutine.find({ user: req.user.id }).sort({ kind: 1, order: 1, createdAt: -1 });
    res.json(items.map((item) => formatRoutine(item, refDate)));
  } catch (err) {
    next(err);
  }
});

// 2. RESTORE DEFAULT ROUTINES
router.post('/seed-defaults', protect, async (req, res, next) => {
  try {
    const refDate = DATE_REGEX.test(req.body?.date) ? req.body.date : getLocalTodayFallback();
    const result = await restoreMissingDefaults(req.user.id, refDate);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// 3. CREATE
router.post('/', protect, async (req, res, next) => {
  try {
    const parsed = createRoutineSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: firstError(parsed) });

    const { title, kind, category, note, linkPath, priority, dueDate, date } = parsed.data;
    const lastItem = await BusinessRoutine.findOne({ user: req.user.id, kind }).sort({ order: -1 }).select('order');
    const nextOrder = lastItem ? (lastItem.order || 0) + 1 : 0;

    const item = await BusinessRoutine.create({
      user: req.user.id,
      title,
      kind,
      category: category || 'Operations',
      note,
      linkPath: sanitizeLinkPath(linkPath),
      order: nextOrder,
      priority,
      dueDate: dueDate ? new Date(dueDate) : null,
      isCompleted: false,
      completedDates: [],
      dailyNotes: {},
    });

    if (kind === 'daily') await User.findByIdAndUpdate(req.user.id, { routineInitialized: true });
    res.status(201).json(formatRoutine(item, date));
  } catch (err) {
    next(err);
  }
});

// 4. UPDATE
router.put('/:id', protect, async (req, res, next) => {
  try {
    const parsed = updateRoutineSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: firstError(parsed) });

    const item = await BusinessRoutine.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const { title, kind, category, note, linkPath, priority, dueDate, order, date } = parsed.data;
    if (title !== undefined) item.title = title;
    if (kind !== undefined) item.kind = kind;
    if (category !== undefined) item.category = category || 'Operations';
    if (note !== undefined) item.note = note;
    if (linkPath !== undefined) item.linkPath = sanitizeLinkPath(linkPath);
    if (priority !== undefined) item.priority = priority;
    if (dueDate !== undefined) item.dueDate = dueDate ? new Date(dueDate) : null;
    if (order !== undefined && !Number.isNaN(order)) item.order = order;

    await item.save();
    res.json(formatRoutine(item, date));
  } catch (err) {
    next(err);
  }
});

// 5. TOGGLE COMPLETION
router.put('/:id/toggle', protect, async (req, res, next) => {
  try {
    const item = await BusinessRoutine.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const date = DATE_REGEX.test(req.body?.date) ? req.body.date : getLocalTodayFallback();
    if (item.kind === 'daily') {
      item.completedDates = item.completedDates.includes(date)
        ? item.completedDates.filter((d) => d !== date)
        : [...new Set([...item.completedDates, date])];
    } else {
      item.isCompleted = !item.isCompleted;
      item.completedAt = item.isCompleted ? new Date() : null;
    }

    await item.save();
    res.json(formatRoutine(item, date));
  } catch (err) {
    next(err);
  }
});

// 6. SAVE DAILY NOTE
router.put('/:id/daily-note', protect, async (req, res, next) => {
  try {
    const parsed = dailyNoteSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: firstError(parsed) });

    const item = await BusinessRoutine.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    if (!item.dailyNotes) item.dailyNotes = new Map();
    const { date, note } = parsed.data;
    if (note.trim()) item.dailyNotes.set(date, note.trim());
    else item.dailyNotes.delete(date);

    item.markModified('dailyNotes');
    await item.save();
    res.json(formatRoutine(item, date));
  } catch (err) {
    next(err);
  }
});

// 7. DELETE
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const item = await BusinessRoutine.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    await item.deleteOne();
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
