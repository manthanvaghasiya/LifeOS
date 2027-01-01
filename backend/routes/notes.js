const express = require('express');
const router = express.Router();
const Note = require('../models/Note');
const { protect } = require('../middleware/authMiddleware');

// 1. GET ALL NOTES
router.get('/', protect, async (req, res) => {
  try {
    const notes = await Note.find({ user: req.user.id }).sort({ isPinned: -1, createdAt: -1 });
    res.json(notes);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// 2. ADD NOTE
router.post('/', protect, async (req, res) => {
  try {
    const { title, content, color, isPinned, tags } = req.body; // <--- Added tags
    const note = await Note.create({
      user: req.user.id,
      title,
      content,
      color: color || 'bg-white',
      isPinned: isPinned || false,
      tags: tags || [] // <--- Save tags
    });
    res.status(201).json(note);
  } catch (err) { res.status(400).json({ message: err.message }); }
});

// 3. UPDATE NOTE (Strict allow-list blocks mass-assignment of `user` / `_id`)
router.put('/:id', protect, async (req, res) => {
  try {
    const allowed = ['title', 'content', 'color', 'isPinned', 'tags'];
    const updates = {};
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) updates[key] = req.body[key];
    }
    if (updates.tags !== undefined && !Array.isArray(updates.tags)) {
      return res.status(400).json({ message: 'Tags must be an array of strings.' });
    }
    if (Array.isArray(updates.tags)) {
      updates.tags = updates.tags.slice(0, 20).map((t) => String(t).trim().slice(0, 40)).filter(Boolean);
    }

    const updatedNote = await Note.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!updatedNote) return res.status(404).json({ msg: 'Note not found' });
    res.json(updatedNote);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// 4. DELETE NOTE (Ownership-scoped query prevents IDOR)
router.delete('/:id', protect, async (req, res) => {
  try {
    const note = await Note.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!note) return res.status(404).json({ msg: 'Note not found' });
    res.json({ msg: 'Note removed' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;