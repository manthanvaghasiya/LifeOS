const express = require('express');
const router = express.Router();
const Goal = require('../models/Goal');
const Task = require('../models/Task');
const { protect } = require('../middleware/authMiddleware');

const GOAL_RETENTION_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes goals that were ticked complete 24+ hours ago and safely unlinks
 * any tasks referencing them so tasks remain intact.
 */
const cleanupExpiredCompletedGoals = async (userId) => {
  const cutoff = new Date(Date.now() - GOAL_RETENTION_MS);
  const expired = await Goal.find({
    user: userId,
    isCompleted: true,
    $or: [
      { completedAt: { $ne: null, $lte: cutoff } },
      { completedAt: null, updatedAt: { $lte: cutoff } },
      { completedAt: { $exists: false }, updatedAt: { $lte: cutoff } },
    ],
  }).select('_id').lean();

  if (expired.length === 0) return 0;

  const ids = expired.map((g) => g._id);
  await Task.updateMany(
    { user: userId, linkedGoal: { $in: ids } },
    { $set: { linkedGoal: null } }
  );
  const result = await Goal.deleteMany({ user: userId, _id: { $in: ids } });
  return result.deletedCount || 0;
};

// 1. GET ALL
router.get('/', protect, async (req, res) => {
  try {
    await cleanupExpiredCompletedGoals(req.user.id);
    const goals = await Goal.find({ user: req.user.id }).sort({ deadline: 1 });
    res.json(goals);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. ADD GOAL
router.post('/', protect, async (req, res) => {
  try {
    const { title, type, deadline, lifeArea, notes } = req.body;
    const goal = await Goal.create({
      user: req.user.id,
      title,
      type,
      lifeArea: lifeArea || 'General',
      notes: typeof notes === 'string' ? notes.trim().slice(0, 300) : '',
      deadline: deadline || null,
      isCompleted: false,
      completedAt: null,
    });
    res.status(201).json(goal);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 3. TOGGLE COMPLETION
router.put('/:id/toggle', protect, async (req, res) => {
  try {
    const goal = await Goal.findById(req.params.id);
    if (!goal) return res.status(404).json({ msg: 'Goal not found' });
    if (goal.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    goal.isCompleted = !goal.isCompleted;
    goal.completedAt = goal.isCompleted ? new Date() : null;
    await goal.save();
    res.json(goal);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. UPDATE GOAL
router.put('/:id', protect, async (req, res) => {
  try {
    const goal = await Goal.findById(req.params.id);
    if (!goal) return res.status(404).json({ msg: 'Goal not found' });
    if (goal.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    const allowed = ['title', 'type', 'deadline', 'lifeArea', 'notes', 'isCompleted'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    if (updates.type === 'Life Development' && updates.deadline === '') {
      updates.deadline = null;
    }
    if (updates.isCompleted !== undefined && updates.isCompleted !== goal.isCompleted) {
      updates.completedAt = updates.isCompleted ? new Date() : null;
    }

    const updatedGoal = await Goal.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: updates },
      { new: true, runValidators: true }
    );
    res.json(updatedGoal);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. DELETE GOAL
router.delete('/:id', protect, async (req, res) => {
  try {
    const goal = await Goal.findById(req.params.id);
    if (!goal) return res.status(404).json({ msg: 'Goal not found' });
    if (goal.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    await Task.updateMany(
      { user: req.user.id, linkedGoal: goal._id },
      { $set: { linkedGoal: null } }
    );
    await goal.deleteOne();
    res.json({ msg: 'Goal removed' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.cleanupExpiredCompletedGoals = cleanupExpiredCompletedGoals;

module.exports = router;
