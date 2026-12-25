const express = require('express');
const router = express.Router();
const BusinessRoutine = require('../models/BusinessRoutine');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_KINDS = ['daily', 'general'];
const VALID_PRIORITIES = ['High', 'Medium', 'Low'];

const DEFAULT_BUSINESS_ROUTINES = [
  {
    title: 'LifeOS daily update',
    category: 'Operations',
    note: 'Review today’s goals, habits, and pending tasks.',
    linkPath: '/',
    order: 0
  },
  {
    title: 'If business transaction, add in Khata',
    category: 'Finance',
    note: 'Log any business income, expense, or payment in Finance.',
    linkPath: '/transactions',
    order: 1
  },
  {
    title: 'Cold call and follow-up',
    category: 'Sales & Leads',
    note: 'Make outbound calls and follow up with warm prospects.',
    linkPath: '',
    order: 2
  },
  {
    title: 'Upwork account update and chat',
    category: 'Freelance',
    note: 'Reply to client messages, update proposals, and check invites.',
    linkPath: '',
    order: 3
  },
  {
    title: 'LinkedIn manage both accounts',
    category: 'Marketing',
    note: 'Check DMs, post/engage, and manage both LinkedIn profiles.',
    linkPath: '',
    order: 4
  },
  {
    title: 'Investment check and IPO check',
    category: 'Finance',
    note: 'Review portfolio, open IPOs, and allotment updates.',
    linkPath: '/transactions',
    order: 5
  },
  {
    title: 'Freelancer job check',
    category: 'Freelance',
    note: 'Browse new jobs and submit targeted bids on Freelancer.',
    linkPath: '',
    order: 6
  },
  {
    title: 'Note down lead chat',
    category: 'Sales & Leads',
    note: 'Record client details, requirements, and chat summaries in Notes.',
    linkPath: '/notes',
    order: 7
  },
  {
    title: 'Gmail and mail check',
    category: 'Comms',
    note: 'Check inbox, reply to important emails, and clear follow-ups.',
    linkPath: '',
    order: 8
  }
];

const getLocalTodayFallback = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const calculateStreak = (completedDates, referenceDateStr) => {
  if (!completedDates || completedDates.length === 0) return 0;

  const sorted = [...new Set(completedDates)].sort((a, b) => (a < b ? 1 : -1));
  const refStr = DATE_REGEX.test(referenceDateStr) ? referenceDateStr : getLocalTodayFallback();

  const refDate = new Date(`${refStr}T00:00:00.000Z`);
  const yesterdayDate = new Date(refDate);
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const yestStr = yesterdayDate.toISOString().split('T')[0];

  if (sorted[0] !== refStr && sorted[0] !== yestStr) return 0;

  let streak = 0;
  const cursor = new Date(`${sorted[0]}T00:00:00.000Z`);
  const dateSet = new Set(sorted);

  while (dateSet.has(cursor.toISOString().split('T')[0])) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
};

const sanitizeLinkPath = (raw) => {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Allow only internal app paths starting with '/' (avoid open-redirect/javascript: URIs)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed.slice(0, 120);
  }
  return '';
};

const formatRoutine = (doc, referenceDateStr) => {
  const obj = doc.toObject({ flattenMaps: true });
  return {
    ...obj,
    completedDates: [...new Set(obj.completedDates || [])],
    dailyNotes: obj.dailyNotes || {},
    streak: obj.kind === 'daily' ? calculateStreak(obj.completedDates, referenceDateStr) : 0
  };
};

// Ensure default business daily routines are seeded once for each user
const seedDefaultsIfNeeded = async (userId) => {
  const user = await User.findById(userId).select('routineInitialized');
  if (!user) return;

  if (user.routineInitialized) return;

  const existingDailyCount = await BusinessRoutine.countDocuments({ user: userId, kind: 'daily' });
  if (existingDailyCount === 0) {
    await BusinessRoutine.insertMany(
      DEFAULT_BUSINESS_ROUTINES.map((item) => ({
        ...item,
        user: userId,
        kind: 'daily',
        completedDates: [],
        dailyNotes: {}
      }))
    );
  }

  user.routineInitialized = true;
  await user.save();
};

// 1. GET ALL ROUTINE ITEMS & GENERAL TASKS (auto-seeds default daily list on first visit)
router.get('/', protect, async (req, res) => {
  try {
    await seedDefaultsIfNeeded(req.user.id);
    const refDate = DATE_REGEX.test(req.query.date) ? req.query.date : getLocalTodayFallback();
    const items = await BusinessRoutine.find({ user: req.user.id }).sort({
      kind: 1,
      order: 1,
      createdAt: -1
    });
    res.json(items.map((item) => formatRoutine(item, refDate)));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. RESTORE ANY MISSING DEFAULT BUSINESS ROUTINES
router.post('/seed-defaults', protect, async (req, res) => {
  try {
    const existing = await BusinessRoutine.find({ user: req.user.id, kind: 'daily' });
    const existingTitles = new Set(existing.map((item) => item.title.trim().toLowerCase()));
    const maxOrder = existing.reduce((max, item) => Math.max(max, item.order || 0), -1);

    const toInsert = DEFAULT_BUSINESS_ROUTINES
      .filter((d) => !existingTitles.has(d.title.trim().toLowerCase()))
      .map((d, idx) => ({
        ...d,
        user: req.user.id,
        kind: 'daily',
        order: maxOrder + 1 + idx,
        completedDates: [],
        dailyNotes: {}
      }));

    if (toInsert.length > 0) {
      await BusinessRoutine.insertMany(toInsert);
    }

    await User.findByIdAndUpdate(req.user.id, { routineInitialized: true });

    const refDate = DATE_REGEX.test(req.body?.date) ? req.body.date : getLocalTodayFallback();
    const allItems = await BusinessRoutine.find({ user: req.user.id }).sort({
      kind: 1,
      order: 1,
      createdAt: -1
    });

    res.json({
      addedCount: toInsert.length,
      items: allItems.map((item) => formatRoutine(item, refDate))
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. CREATE NEW DAILY ROUTINE ITEM OR GENERAL TASK
router.post('/', protect, async (req, res) => {
  try {
    const { title, kind, category, note, linkPath, priority, dueDate, date } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Title is required' });
    }

    const safeKind = VALID_KINDS.includes(kind) ? kind : 'daily';
    const safePriority = VALID_PRIORITIES.includes(priority) ? priority : 'Medium';

    const lastItem = await BusinessRoutine.findOne({ user: req.user.id, kind: safeKind })
      .sort({ order: -1 })
      .select('order');
    const nextOrder = lastItem ? (lastItem.order || 0) + 1 : 0;

    const item = await BusinessRoutine.create({
      user: req.user.id,
      title: String(title).trim().slice(0, 160),
      kind: safeKind,
      category: typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : 'Operations',
      note: typeof note === 'string' ? note.trim().slice(0, 500) : '',
      linkPath: sanitizeLinkPath(linkPath),
      order: nextOrder,
      priority: safePriority,
      dueDate: dueDate ? new Date(dueDate) : null,
      isCompleted: false,
      completedDates: [],
      dailyNotes: {}
    });

    if (safeKind === 'daily') {
      await User.findByIdAndUpdate(req.user.id, { routineInitialized: true });
    }

    res.status(201).json(formatRoutine(item, date));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 4. UPDATE ROUTINE ITEM / GENERAL TASK
router.put('/:id', protect, async (req, res) => {
  try {
    const item = await BusinessRoutine.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const { title, kind, category, note, linkPath, priority, dueDate, order, date } = req.body;

    if (title !== undefined) {
      if (!String(title).trim()) {
        return res.status(400).json({ message: 'Title cannot be empty' });
      }
      item.title = String(title).trim().slice(0, 160);
    }
    if (kind !== undefined && VALID_KINDS.includes(kind)) item.kind = kind;
    if (category !== undefined && typeof category === 'string') {
      item.category = category.trim().slice(0, 40) || 'Operations';
    }
    if (note !== undefined && typeof note === 'string') {
      item.note = note.trim().slice(0, 500);
    }
    if (linkPath !== undefined) item.linkPath = sanitizeLinkPath(linkPath);
    if (priority !== undefined && VALID_PRIORITIES.includes(priority)) item.priority = priority;
    if (dueDate !== undefined) item.dueDate = dueDate ? new Date(dueDate) : null;
    if (order !== undefined && !Number.isNaN(Number(order))) item.order = Number(order);

    await item.save();
    res.json(formatRoutine(item, date));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. TOGGLE COMPLETION (date-scoped for 'daily', boolean for 'general')
router.put('/:id/toggle', protect, async (req, res) => {
  try {
    const item = await BusinessRoutine.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const date = DATE_REGEX.test(req.body?.date) ? req.body.date : getLocalTodayFallback();

    if (item.kind === 'daily') {
      if (item.completedDates.includes(date)) {
        item.completedDates = item.completedDates.filter((d) => d !== date);
      } else {
        item.completedDates = [...new Set([...item.completedDates, date])];
      }
    } else {
      item.isCompleted = !item.isCompleted;
      item.completedAt = item.isCompleted ? new Date() : null;
    }

    await item.save();
    res.json(formatRoutine(item, date));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 6. SAVE DAILY NOTE FOR A RECURRING ROUTINE ITEM (e.g., "Called 6 leads, 2 callbacks")
router.put('/:id/daily-note', protect, async (req, res) => {
  try {
    const item = await BusinessRoutine.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const { date, note } = req.body;
    if (!DATE_REGEX.test(date)) {
      return res.status(400).json({ message: 'Valid date (YYYY-MM-DD) is required' });
    }

    if (!item.dailyNotes) {
      item.dailyNotes = new Map();
    }

    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 500) : '';
    if (cleanNote) {
      item.dailyNotes.set(date, cleanNote);
    } else {
      item.dailyNotes.delete(date);
    }

    item.markModified('dailyNotes');
    await item.save();
    res.json(formatRoutine(item, date));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 7. DELETE ROUTINE ITEM / GENERAL TASK
router.delete('/:id', protect, async (req, res) => {
  try {
    const item = await BusinessRoutine.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    await item.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
