const express = require('express');
const router = express.Router();
const Budget = require('../models/Budget');
const { protect } = require('../middleware/authMiddleware');

const VALID_SCOPES = ['all', 'personal', 'business'];

// 1. GET ALL BUDGETS
router.get('/', protect, async (req, res) => {
  try {
    const budgets = await Budget.find({ user: req.user.id }).sort({ category: 1 });
    res.json(budgets);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. UPSERT CATEGORY BUDGET
router.post('/', protect, async (req, res) => {
  try {
    const { category, monthlyLimit, scope } = req.body;
    const cleanCategory = typeof category === 'string' ? category.trim().slice(0, 60) : '';
    const numericLimit = Number(monthlyLimit);
    const safeScope = VALID_SCOPES.includes(scope) ? scope : 'all';

    if (!cleanCategory) {
      return res.status(400).json({ message: 'Category is required' });
    }
    if (Number.isNaN(numericLimit) || numericLimit <= 0) {
      return res.status(400).json({ message: 'Monthly limit must be greater than 0' });
    }

    const budget = await Budget.findOneAndUpdate(
      { user: req.user.id, category: cleanCategory, scope: safeScope },
      { $set: { monthlyLimit: numericLimit } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    res.status(200).json(budget);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 3. UPDATE BUDGET LIMIT
router.put('/:id', protect, async (req, res) => {
  try {
    const budget = await Budget.findById(req.params.id);
    if (!budget) return res.status(404).json({ message: 'Budget not found' });
    if (budget.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const { category, monthlyLimit, scope } = req.body;
    if (category !== undefined && String(category).trim()) {
      budget.category = String(category).trim().slice(0, 60);
    }
    if (monthlyLimit !== undefined) {
      const numericLimit = Number(monthlyLimit);
      if (Number.isNaN(numericLimit) || numericLimit <= 0) {
        return res.status(400).json({ message: 'Monthly limit must be greater than 0' });
      }
      budget.monthlyLimit = numericLimit;
    }
    if (scope !== undefined && VALID_SCOPES.includes(scope)) {
      budget.scope = scope;
    }

    await budget.save();
    res.json(budget);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. DELETE BUDGET
router.delete('/:id', protect, async (req, res) => {
  try {
    const budget = await Budget.findById(req.params.id);
    if (!budget) return res.status(404).json({ message: 'Budget not found' });
    if (budget.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    await budget.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
