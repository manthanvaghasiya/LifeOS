const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const Note = require('../models/Note');
const Task = require('../models/Task');
const BusinessRoutine = require('../models/BusinessRoutine');
const KhataParty = require('../models/KhataParty');
const Budget = require('../models/Budget');
const Ipo = require('../models/Ipo');
const RecurringItem = require('../models/RecurringItem');
const Lead = require('../models/Lead');
const Health = require('../models/Health');
const Asset = require('../models/Asset');
const { protect } = require('../middleware/authMiddleware');
const bcrypt = require('bcryptjs');

// 1. GET USER PROFILE
router.get('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password -appPinHash').lean();
    if (!user) return res.status(404).json({ message: 'User not found' });
    const ownerEmail = (process.env.OWNER_EMAIL || 'manthanvaghasiya07@gmail.com').toLowerCase().trim();
    res.json({
      ...user,
      hasPin: Boolean(user.appPinEnabled),
      isOwner: String(user.email || '').toLowerCase() === ownerEmail,
    });
  } catch (err) { res.status(500).json({ message: 'Server Error' }); }
});

// 2. UPDATE PROFILE
router.put('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.name = req.body.name || user.name;
    user.email = req.body.email || user.email;

    if (typeof req.body.avatar === 'string') {
      const val = req.body.avatar.trim();
      if (val === '' || (val.startsWith('data:image/') && val.length <= 350000) || /^https?:\/\//i.test(val)) {
        user.avatar = val;
      }
    }

    if (req.body.password) {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(req.body.password, salt);
    }

    const updatedUser = await user.save();
    res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      avatar: updatedUser.avatar || '',
      level: updatedUser.level,
      currentXP: updatedUser.currentXP,
      requiredXP: updatedUser.requiredXP,
      token: req.headers.authorization.split(' ')[1] // Keep same token
    });
  } catch (err) { res.status(500).json({ message: 'Update failed' }); }
});

// 3. DELETE ACCOUNT (and all data owned by this user)
router.delete('/profile', protect, async (req, res) => {
  try {
    const userId = req.user.id;

    // Remove every record belonging to this user, then the account itself.
    await Promise.all([
      Transaction.deleteMany({ user: userId }),
      Habit.deleteMany({ user: userId }),
      Goal.deleteMany({ user: userId }),
      Note.deleteMany({ user: userId }),
      Task.deleteMany({ user: userId }),
      BusinessRoutine.deleteMany({ user: userId }),
      KhataParty.deleteMany({ user: userId }),
      Budget.deleteMany({ user: userId }),
      Ipo.deleteMany({ user: userId }),
      RecurringItem.deleteMany({ user: userId }),
      Lead.deleteMany({ user: userId }),
      Health.deleteMany({ user: userId }),
      Asset.deleteMany({ user: userId }),
    ]);

    await User.findByIdAndDelete(userId);

    res.json({ message: 'Account and all associated data permanently deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Delete failed' });
  }
});

// ... existing imports and routes

// 4. GAIN XP (The Level Up Logic)
router.put('/xp', protect, async (req, res) => {
  try {
    const { xp } = req.body; // e.g., { xp: 20 }
    const user = await User.findById(req.user.id);

    if (!user) return res.status(404).json({ message: 'User not found' });

    user.currentXP += xp;

    // CHECK FOR LEVEL UP
    let leveledUp = false;
    if (user.currentXP >= user.requiredXP) {
      user.level += 1;
      user.currentXP -= user.requiredXP; // Carry over extra XP
      user.requiredXP = user.level * 100; // Harder to reach next level
      leveledUp = true;
    }

    await user.save();

    res.json({
      level: user.level,
      currentXP: user.currentXP,
      requiredXP: user.requiredXP,
      leveledUp // Tell frontend to show fireworks
    });
  } catch (err) {
    res.status(500).json({ message: 'XP Error' });
  }
});

// 5. GET CUSTOM CATEGORIES
router.get('/categories', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('customCategories');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user.customCategories);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch categories' });
  }
});

// 6. ADD CUSTOM CATEGORY
router.put('/categories', protect, async (req, res) => {
  try {
    const { type, name } = req.body; // type: 'expense' | 'income' | 'investmentTypes' | 'bankAccounts'

    if (!type || !name) {
      return res.status(400).json({ message: 'Type and name are required' });
    }

    if (!['expense', 'income', 'investmentTypes', 'bankAccounts'].includes(type)) {
      return res.status(400).json({ message: 'Invalid category type' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const trimmed = name.trim();
    const catArray = user.customCategories[type];

    // Prevent duplicates
    if (!catArray.includes(trimmed)) {
      catArray.push(trimmed);
      await user.save();
    }

    res.json(user.customCategories);
  } catch (err) {
    res.status(500).json({ message: 'Failed to add category' });
  }
});

// 7. REMOVE CUSTOM CATEGORY
router.delete('/categories', protect, async (req, res) => {
  try {
    const { type, name } = req.query;

    if (!type || !name) {
      return res.status(400).json({ message: 'Type and name are required' });
    }

    if (!['expense', 'income', 'investmentTypes', 'bankAccounts'].includes(type)) {
      return res.status(400).json({ message: 'Invalid category type' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const catArray = user.customCategories[type];
    const index = catArray.indexOf(name);
    if (index !== -1) {
      catArray.splice(index, 1);
      await user.save();
    }

    res.json(user.customCategories);
  } catch (err) {
    res.status(500).json({ message: 'Failed to remove category' });
  }
});

// 8. FULL JSON BACKUP (All user-owned data)
router.get('/backup', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const [
      user,
      transactions,
      habits,
      goals,
      notes,
      tasks,
      routines,
      khata,
      budgets,
      ipos,
      recurring,
      leads,
      health,
      assets
    ] = await Promise.all([
      User.findById(userId).select('name email level currentXP requiredXP customCategories routineInitialized'),
      Transaction.find({ user: userId }).lean(),
      Habit.find({ user: userId }).lean(),
      Goal.find({ user: userId }).lean(),
      Note.find({ user: userId }).lean(),
      Task.find({ user: userId }).lean(),
      BusinessRoutine.find({ user: userId }).lean(),
      KhataParty.find({ user: userId }).lean(),
      Budget.find({ user: userId }).lean(),
      Ipo.find({ user: userId }).lean(),
      RecurringItem.find({ user: userId }).lean(),
      Lead.find({ user: userId }).lean(),
      Health.find({ user: userId }).lean(),
      Asset.find({ user: userId }).lean(),
    ]);

    res.json({
      app: 'LifeOS',
      version: 2,
      exportedAt: new Date().toISOString(),
      profile: user,
      data: {
        transactions,
        habits,
        goals,
        notes,
        tasks,
        routines,
        khata,
        budgets,
        ipos,
        recurring,
        leads,
        health,
        assets
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to generate backup: ' + err.message });
  }
});

// 9. FULL JSON RESTORE (Merge or Replace user-owned records safely)
router.post('/restore', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const { backup, mode = 'merge' } = req.body;
    if (!backup || typeof backup !== 'object' || !backup.data || typeof backup.data !== 'object') {
      return res.status(400).json({ message: 'Invalid backup file format.' });
    }

    const isReplace = mode === 'replace';
    const d = backup.data;

    const collections = [
      { key: 'transactions', Model: Transaction },
      { key: 'habits', Model: Habit },
      { key: 'goals', Model: Goal },
      { key: 'notes', Model: Note },
      { key: 'tasks', Model: Task },
      { key: 'routines', Model: BusinessRoutine },
      { key: 'khata', Model: KhataParty },
      { key: 'ipos', Model: Ipo },
      { key: 'recurring', Model: RecurringItem },
      { key: 'leads', Model: Lead },
      { key: 'assets', Model: Asset },
    ];

    const restoredCounts = {};
    const skippedCounts = {};

    const sanitizeDoc = (doc) => {
      const copy = { ...doc };
      delete copy._id;
      delete copy.__v;
      copy.user = userId;
      return copy;
    };

    if (isReplace) {
      await Promise.all([
        ...collections.map((c) => c.Model.deleteMany({ user: userId })),
        Budget.deleteMany({ user: userId }),
        Health.deleteMany({ user: userId })
      ]);
    }

    for (const { key, Model } of collections) {
      const docs = Array.isArray(d[key]) ? d[key] : [];
      if (docs.length > 0) {
        const sanitized = docs.map(sanitizeDoc);
        try {
          const inserted = await Model.insertMany(sanitized, { ordered: false });
          restoredCounts[key] = inserted.length;
        } catch (insertErr) {
          const insertedCount = insertErr?.insertedDocs?.length || 0;
          restoredCounts[key] = insertedCount;
          skippedCounts[key] = sanitized.length - insertedCount;
        }
      } else {
        restoredCounts[key] = 0;
      }
    }

    // Health has a unique index (user, date), so upsert each record cleanly
    const healthDocs = Array.isArray(d.health) ? d.health : [];
    let restoredHealth = 0;
    for (const h of healthDocs) {
      if (!h?.date) continue;
      const fields = sanitizeDoc(h);
      delete fields.date;
      await Health.findOneAndUpdate(
        { user: userId, date: new Date(h.date) },
        { $set: fields },
        { upsert: true, new: true }
      );
      restoredHealth++;
    }
    restoredCounts.health = restoredHealth;

    // Budgets have a unique index (user, category, scope), so upsert each cleanly
    const budgetDocs = Array.isArray(d.budgets) ? d.budgets : [];
    let restoredBudgets = 0;
    for (const b of budgetDocs) {
      if (!b?.category || !b?.monthlyLimit) continue;
      await Budget.findOneAndUpdate(
        { user: userId, category: b.category, scope: ['all', 'personal', 'business'].includes(b.scope) ? b.scope : 'all' },
        { $set: { monthlyLimit: Number(b.monthlyLimit) } },
        { upsert: true, new: true }
      );
      restoredBudgets++;
    }
    restoredCounts.budgets = restoredBudgets;

    // Restore customCategories if present
    if (backup.profile?.customCategories) {
      const user = await User.findById(userId);
      if (user) {
        const cc = backup.profile.customCategories;
        ['expense', 'income', 'investmentTypes', 'bankAccounts'].forEach((field) => {
          if (Array.isArray(cc[field])) {
            const merged = isReplace
              ? [...new Set(cc[field])]
              : [...new Set([...(user.customCategories[field] || []), ...cc[field]])];
            user.customCategories[field] = merged;
          }
        });
        await user.save();
      }
    }

    res.json({
      message: `Backup restored successfully (${isReplace ? 'replaced' : 'merged'}).`,
      restoredCounts,
      ...(Object.keys(skippedCounts).length > 0 ? { skippedCounts } : {})
    });
  } catch (err) {
    res.status(500).json({ message: 'Restore failed: ' + err.message });
  }
});

module.exports = router;