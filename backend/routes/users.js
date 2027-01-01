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
const Project = require('../models/Project');
const ProjectPhase = require('../models/ProjectPhase');
const ProjectTask = require('../models/ProjectTask');
const ProjectVendor = require('../models/ProjectVendor');
const PortfolioSnapshot = require('../models/PortfolioSnapshot');
const AiBrief = require('../models/AiBrief');
const AiKeyPool = require('../models/AiKeyPool');
const CalendarConnection = require('../models/CalendarConnection');
const IdempotencyKey = require('../models/IdempotencyKey');
const RecurringExecution = require('../models/RecurringExecution');
const { protect } = require('../middleware/authMiddleware');
const { withTransaction } = require('../utils/dbTx');
const { recordAuditEvent } = require('../utils/auditLogger');
const bcrypt = require('bcryptjs');

const BCRYPT_ROUNDS = 12;

const ALL_DELETE_MODELS = [
  Transaction,
  Habit,
  Goal,
  Note,
  Task,
  BusinessRoutine,
  KhataParty,
  Budget,
  Ipo,
  RecurringItem,
  RecurringExecution,
  Lead,
  Health,
  Asset,
  Project,
  ProjectPhase,
  ProjectTask,
  ProjectVendor,
  PortfolioSnapshot,
  AiBrief,
  AiKeyPool,
  CalendarConnection,
  IdempotencyKey,
];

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

// 2. UPDATE PROFILE (Blocks privilege escalation & enforces strong password length)
router.put('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const ownerEmail = (process.env.OWNER_EMAIL || 'manthanvaghasiya07@gmail.com').toLowerCase().trim();
    const isCurrentlyOwner = String(user.email || '').toLowerCase().trim() === ownerEmail;

    if (typeof req.body.name === 'string' && req.body.name.trim()) {
      user.name = req.body.name.trim().slice(0, 100);
    }
    if (typeof req.body.email === 'string' && req.body.email.trim()) {
      const nextEmail = req.body.email.toLowerCase().trim();
      if (!isCurrentlyOwner && nextEmail === ownerEmail) {
        return res.status(403).json({ message: 'This email address is reserved.' });
      }
      user.email = nextEmail;
    }

    if (typeof req.body.avatar === 'string') {
      const val = req.body.avatar.trim();
      if (val === '' || (val.startsWith('data:image/') && val.length <= 350000) || /^https?:\/\//i.test(val)) {
        user.avatar = val;
      }
    }

    let passwordChanged = false;
    if (req.body.password) {
      if (typeof req.body.password !== 'string' || req.body.password.length < 8) {
        return res.status(400).json({ message: 'Password must be at least 8 characters.' });
      }
      const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
      user.password = await bcrypt.hash(req.body.password, salt);
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      passwordChanged = true;
    }

    const updatedUser = await user.save();
    if (passwordChanged) {
      await recordAuditEvent({ req, userId: updatedUser._id, action: 'user.password.changed', outcome: 'success' });
    }
    const jwt = require('jsonwebtoken');
    const nextToken = passwordChanged && process.env.JWT_SECRET
      ? jwt.sign({ id: updatedUser._id, tv: updatedUser.tokenVersion }, process.env.JWT_SECRET, { expiresIn: '30d', algorithm: 'HS256' })
      : req.headers.authorization.split(' ')[1];
    res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      avatar: updatedUser.avatar || '',
      level: updatedUser.level,
      currentXP: updatedUser.currentXP,
      requiredXP: updatedUser.requiredXP,
      token: nextToken
    });
  } catch (err) { res.status(500).json({ message: 'Update failed' }); }
});

// 3. DELETE ACCOUNT (Atomic ACID cascade across ALL 23 child collections + User)
router.delete('/profile', protect, async (req, res) => {
  try {
    const userId = req.user.id;

    await withTransaction(async (session) => {
      for (const Model of ALL_DELETE_MODELS) {
        await Model.deleteMany({ user: userId }, { session });
      }
      await User.findByIdAndDelete(userId, { session });
    });

    await recordAuditEvent({ req, userId, action: 'user.account.deleted', outcome: 'success' });
    res.json({ message: 'Account and all associated data permanently deleted' });
  } catch (err) {
    res.status(err.status || 500).json({ message: 'Delete failed: ' + err.message });
  }
});

// 4. GAIN XP (Atomic transaction prevents lost-update race on rapid habit/task check-ins)
router.put('/xp', protect, async (req, res) => {
  try {
    const xp = Number(req.body?.xp);
    if (!Number.isFinite(xp) || xp <= 0) {
      return res.status(400).json({ message: 'XP must be a positive number' });
    }

    const result = await withTransaction(async (session) => {
      const user = await User.findById(req.user.id).session(session);
      if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

      user.currentXP += Math.round(xp);
      let leveledUp = false;
      while (user.currentXP >= user.requiredXP) {
        user.currentXP -= user.requiredXP;
        user.level += 1;
        user.requiredXP = user.level * 100;
        leveledUp = true;
      }

      await user.save({ session });
      return {
        level: user.level,
        currentXP: user.currentXP,
        requiredXP: user.requiredXP,
        leveledUp,
      };
    });

    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ message: 'XP Error' });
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

// 6. ADD CUSTOM CATEGORY (Atomic $addToSet prevents race overwrite)
router.put('/categories', protect, async (req, res) => {
  try {
    const { type, name } = req.body;
    if (!type || !name) {
      return res.status(400).json({ message: 'Type and name are required' });
    }
    if (!['expense', 'income', 'investmentTypes', 'bankAccounts'].includes(type)) {
      return res.status(400).json({ message: 'Invalid category type' });
    }

    const trimmed = String(name).trim().slice(0, 60);
    if (!trimmed) return res.status(400).json({ message: 'Category name cannot be empty' });

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $addToSet: { [`customCategories.${type}`]: trimmed } },
      { new: true, select: 'customCategories' }
    );
    if (!user) return res.status(404).json({ message: 'User not found' });

    res.json(user.customCategories);
  } catch (err) {
    res.status(500).json({ message: 'Failed to add category' });
  }
});

// 7. REMOVE CUSTOM CATEGORY (Atomic $pull)
router.delete('/categories', protect, async (req, res) => {
  try {
    const { type, name } = req.query;
    if (!type || !name) {
      return res.status(400).json({ message: 'Type and name are required' });
    }
    if (!['expense', 'income', 'investmentTypes', 'bankAccounts'].includes(type)) {
      return res.status(400).json({ message: 'Invalid category type' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $pull: { [`customCategories.${type}`]: String(name) } },
      { new: true, select: 'customCategories' }
    );
    if (!user) return res.status(404).json({ message: 'User not found' });

    res.json(user.customCategories);
  } catch (err) {
    res.status(500).json({ message: 'Failed to remove category' });
  }
});

// 8. FULL JSON BACKUP (All non-secret user-owned collections — excludes encrypted API/OAuth tokens)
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
      assets,
      projects,
      projectPhases,
      projectTasks,
      projectVendors,
      portfolioSnapshots,
      aiBriefs,
    ] = await Promise.all([
      User.findById(userId).select('name email level currentXP requiredXP customCategories routineInitialized').lean(),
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
      Project.find({ user: userId }).lean(),
      ProjectPhase.find({ user: userId }).lean(),
      ProjectTask.find({ user: userId }).lean(),
      ProjectVendor.find({ user: userId }).lean(),
      PortfolioSnapshot.find({ user: userId }).lean(),
      AiBrief.find({ user: userId }).lean(),
    ]);

    await recordAuditEvent({ req, userId, action: 'user.backup.exported', outcome: 'success' });
    res.json({
      app: 'LifeOS',
      version: 3,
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
        assets,
        projects,
        projectPhases,
        projectTasks,
        projectVendors,
        portfolioSnapshots,
        aiBriefs,
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to generate backup: ' + err.message });
  }
});

// 9. FULL JSON RESTORE (Atomic ACID replace + bulkWrite upserts — zero data-wipe risk)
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
      { key: 'projects', Model: Project },
      { key: 'projectPhases', Model: ProjectPhase },
      { key: 'projectTasks', Model: ProjectTask },
      { key: 'projectVendors', Model: ProjectVendor },
    ];

    const sanitizeDoc = (doc, key) => {
      const copy = { ...doc };
      delete copy._id;
      delete copy.__v;
      copy.user = userId;
      if (key === 'transactions' && copy.type === 'transfer' && !copy.transferTo) {
        copy.transferTo = copy.paymentMode === 'Investment' ? 'Bank' : copy.category === 'Investment' ? 'Investment' : 'Cash';
      }
      return copy;
    };

    const runRestore = async (session = null) => {
      const opts = session ? { session } : {};
      const restoredCounts = {};
      const skippedCounts = {};

      if (isReplace) {
        // Delete inside the SAME transaction so any downstream failure rolls back 100%
        for (const { key, Model } of collections) {
          // Only wipe new v3 collections if backup contains that key (backward-compat for v2 backups!)
          if (key.startsWith('project') && !Array.isArray(d[key])) continue;
          await Model.deleteMany({ user: userId }, opts);
        }
        await Budget.deleteMany({ user: userId }, opts);
        await Health.deleteMany({ user: userId }, opts);
        if (Array.isArray(d.portfolioSnapshots)) {
          await PortfolioSnapshot.deleteMany({ user: userId }, opts);
        }
      }

      for (const { key, Model } of collections) {
        const docs = Array.isArray(d[key]) ? d[key] : [];
        if (docs.length > 0) {
          const sanitized = docs.map((doc) => sanitizeDoc(doc, key));
          const inserted = await Model.insertMany(sanitized, { ordered: false, ...opts });
          restoredCounts[key] = inserted.length;
        } else {
          restoredCounts[key] = 0;
        }
      }

      // Batched bulkWrite upsert for Health (unique: user + date)
      const healthOps = (Array.isArray(d.health) ? d.health : [])
        .filter((h) => h?.date)
        .map((h) => {
          const fields = sanitizeDoc(h);
          delete fields.date;
          return {
            updateOne: {
              filter: { user: userId, date: new Date(h.date) },
              update: { $set: fields },
              upsert: true,
            },
          };
        });
      if (healthOps.length > 0) {
        await Health.bulkWrite(healthOps, { ordered: false, ...opts });
      }
      restoredCounts.health = healthOps.length;

      // Batched bulkWrite upsert for Budgets (unique: user + category + scope)
      const budgetOps = (Array.isArray(d.budgets) ? d.budgets : [])
        .filter((b) => b?.category && Number(b?.monthlyLimit) > 0)
        .map((b) => ({
          updateOne: {
            filter: {
              user: userId,
              category: b.category,
              scope: ['all', 'personal', 'business'].includes(b.scope) ? b.scope : 'all',
            },
            update: { $set: { monthlyLimit: Number(b.monthlyLimit) } },
            upsert: true,
          },
        }));
      if (budgetOps.length > 0) {
        await Budget.bulkWrite(budgetOps, { ordered: false, ...opts });
      }
      restoredCounts.budgets = budgetOps.length;

      // Batched bulkWrite upsert for PortfolioSnapshot (unique: user + month)
      const snapOps = (Array.isArray(d.portfolioSnapshots) ? d.portfolioSnapshots : [])
        .filter((s) => s?.month && /^\d{4}-\d{2}$/.test(s.month))
        .map((s) => {
          const fields = sanitizeDoc(s);
          delete fields.month;
          return {
            updateOne: {
              filter: { user: userId, month: s.month },
              update: { $set: fields },
              upsert: true,
            },
          };
        });
      if (snapOps.length > 0) {
        await PortfolioSnapshot.bulkWrite(snapOps, { ordered: false, ...opts });
      }
      restoredCounts.portfolioSnapshots = snapOps.length;

      // Restore customCategories atomically
      if (backup.profile?.customCategories) {
        const cc = backup.profile.customCategories;
        const userUpdate = isReplace ? { $set: {} } : { $addToSet: {} };
        ['expense', 'income', 'investmentTypes', 'bankAccounts'].forEach((field) => {
          if (Array.isArray(cc[field])) {
            const cleanVals = [...new Set(cc[field].map((v) => String(v).trim()).filter(Boolean))];
            if (isReplace) userUpdate.$set[`customCategories.${field}`] = cleanVals;
            else userUpdate.$addToSet[`customCategories.${field}`] = { $each: cleanVals };
          }
        });
        if (Object.keys(userUpdate.$set || userUpdate.$addToSet || {}).length > 0) {
          await User.findByIdAndUpdate(userId, userUpdate, opts);
        }
      }

      return { restoredCounts, skippedCounts };
    };

    const { restoredCounts, skippedCounts } = isReplace
      ? await withTransaction(runRestore)
      : await runRestore(null);

    await recordAuditEvent({
      req,
      userId,
      action: isReplace ? 'user.backup.restored_replace' : 'user.backup.restored_merge',
      outcome: 'success',
      metadata: { restoredCounts },
    });
    res.json({
      message: `Backup restored successfully (${isReplace ? 'replaced atomically' : 'merged'}).`,
      restoredCounts,
      ...(Object.keys(skippedCounts).length > 0 ? { skippedCounts } : {})
    });
  } catch (err) {
    res.status(err.status || 500).json({ message: 'Restore failed (zero data wiped): ' + err.message });
  }
});

module.exports = router;