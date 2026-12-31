const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const { protect } = require('../middleware/authMiddleware');
const User = require('../models/User');
const {
  syncTaskToGoogle,
  deleteTaskFromGoogle,
  pullGoogleTasksIntoLifeOS,
  pullGoogleEventsIntoLifeOS,
} = require('../services/taskCalendarSync');

const getLocalKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const getNextWeekdayDate = (days = [], reference = new Date(), timeStr = '08:00') => {
  if (!Array.isArray(days) || days.length === 0) return null;
  const [hh, mm] = String(timeStr || '08:00').split(':').map((n) => Number(n) || 0);
  for (let add = 0; add <= 7; add += 1) {
    const d = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate() + add, hh, mm, 0, 0);
    if (days.includes(d.getDay())) return d;
  }
  return null;
};

// Keep weekly recurring tasks (e.g. Tuesday Gud Dan, Thursday Dal Dan) rolling cleanly
const rollRecurringTasks = async (userId) => {
  try {
    const now = new Date();
    const todayKey = getLocalKey(now);
    const recurring = await Task.find({
      user: userId,
      recurrenceDays: { $exists: true, $not: { $size: 0 } },
    });

    for (const t of recurring) {
      const dueKey = t.dueDate ? getLocalKey(new Date(t.dueDate)) : '';
      // If completed on a prior day, reset for the next upcoming matching weekday
      if (t.isCompleted && t.lastCompletedDate && t.lastCompletedDate < todayKey) {
        const nextDt = getNextWeekdayDate(t.recurrenceDays, now, t.scheduledTime || '08:00');
        if (nextDt) {
          t.isCompleted = false;
          t.dueDate = nextDt;
          await t.save();
        }
      } else if (!t.isCompleted && dueKey && dueKey < todayKey) {
        // Missed occurrence rolls cleanly to the next matching weekday
        const nextDt = getNextWeekdayDate(t.recurrenceDays, now, t.scheduledTime || '08:00');
        if (nextDt && getLocalKey(nextDt) !== dueKey) {
          t.dueDate = nextDt;
          await t.save();
        }
      }
    }
  } catch (err) {
    console.warn('rollRecurringTasks failed:', err.message);
  }
};

// 1. GET ALL TASKS (Sorted: Pending > Urgent > High Priority)
//    Automatically pulls latest Google Tasks & Calendar Meetings (throttled 60s)
//    and rolls weekly recurring tasks forward cleanly.
router.get('/', protect, async (req, res) => {
  try {
    await Promise.all([
      pullGoogleTasksIntoLifeOS(req.user.id, { throttleMs: 60_000 }).catch(() => {}),
      pullGoogleEventsIntoLifeOS(req.user.id, { daysAhead: 14 }).catch(() => {}),
      rollRecurringTasks(req.user.id),
    ]);

    const tasks = await Task.find({ user: req.user.id })
      .populate('linkedGoal', 'title')
      .sort({ isCompleted: 1, isUrgent: -1, priority: 1, dueDate: 1 });
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. ADD NEW TASK (With Urgency + Automatic Google Calendar/Tasks Sync)
router.post('/', protect, async (req, res) => {
  try {
    const { title, priority, dueDate, linkedGoal, isUrgent, notes } = req.body;

    const task = await Task.create({
      user: req.user.id,
      title,
      notes: notes || '',
      priority: priority || 'Medium',
      isUrgent: isUrgent || false,
      dueDate: dueDate || Date.now(),
      linkedGoal: linkedGoal || null,
      syncSource: 'lifeos',
    });

    // Automatically push to Google Calendar / Google Tasks (non-blocking if not connected)
    await syncTaskToGoogle(req.user.id, task, { safe: true });

    const populatedTask = await Task.findById(task._id).populate('linkedGoal', 'title');
    res.status(201).json(populatedTask);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Error creating task' });
  }
});

// 3. UPDATE TASK DETAILS (With Automatic Google Calendar/Tasks Update)
router.put('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Not found' });
    if (task.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const { title, priority, isUrgent, dueDate, linkedGoal, notes } = req.body;

    if (title) task.title = title;
    if (notes !== undefined) task.notes = notes;
    if (priority) task.priority = priority;
    if (isUrgent !== undefined) task.isUrgent = isUrgent;
    if (dueDate) task.dueDate = dueDate;
    if (linkedGoal !== undefined) task.linkedGoal = linkedGoal;

    await task.save();
    await syncTaskToGoogle(req.user.id, task, { safe: true });

    const updatedTask = await Task.findById(task._id).populate('linkedGoal', 'title');
    res.json(updatedTask);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. TOGGLE COMPLETE, AWARD XP & SYNC STATUS TO GOOGLE
router.put('/:id/toggle', protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Not found' });
    if (task.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    task.isCompleted = !task.isCompleted;
    if (task.isCompleted) {
      task.lastCompletedDate = getLocalKey(new Date());
    }
    await task.save();

    if (task.isCompleted) {
      const user = await User.findById(req.user.id);
      if (user) {
        const xpAmount = task.isUrgent ? 20 : 10;
        user.currentXP += xpAmount;

        if (user.currentXP >= user.requiredXP) {
          user.level += 1;
          user.currentXP -= user.requiredXP;
          user.requiredXP = user.level * 100;
        }
        await user.save();
      }
    }

    await syncTaskToGoogle(req.user.id, task, { safe: true });

    const updatedTask = await Task.findById(task._id).populate('linkedGoal', 'title');
    res.json(updatedTask);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. DELETE (Also deletes linked Google Task / Google Calendar Event)
router.delete('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Not found' });
    if (task.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    await deleteTaskFromGoogle(req.user.id, task);
    await task.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
