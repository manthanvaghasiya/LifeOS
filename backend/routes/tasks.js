const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const { protect } = require('../middleware/authMiddleware');
const User = require('../models/User');
const {
  syncTaskToGoogle,
  deleteTaskFromGoogle,
  pullGoogleTasksIntoLifeOS,
} = require('../services/taskCalendarSync');

// 1. GET ALL TASKS (Sorted: Pending > Urgent > High Priority)
//    Automatically pulls latest Google Tasks (throttled 60s) so tasks added on Google appear here too!
router.get('/', protect, async (req, res) => {
  try {
    await pullGoogleTasksIntoLifeOS(req.user.id, { throttleMs: 60_000 }).catch(() => {});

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
