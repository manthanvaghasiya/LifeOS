const express = require('express');
const router = express.Router();
const Transaction = require('../models/Transaction');
const Ipo = require('../models/Ipo');
const KhataParty = require('../models/KhataParty');
const { protect } = require('../middleware/authMiddleware');
const { withTransaction, isDuplicateKeyError } = require('../utils/dbTx');
const { toPaise } = require('../utils/money');

// 1. GET ALL (active records; supports optional ?limit= & ?from= & ?to=)
router.get('/', protect, async (req, res) => {
  try {
    const filter = { user: req.user.id, deletedAt: null };
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = new Date(req.query.from);
      if (req.query.to) filter.date.$lte = new Date(req.query.to);
    }
    let query = Transaction.find(filter).sort({ date: -1 });
    if (req.query.limit) {
      const lim = Math.min(1000, Math.max(1, Number(req.query.limit) || 100));
      query = query.limit(lim);
    }
    const transactions = await query;
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ... existing imports

// ADD TRANSACTION (With multi-click duplicate protection)
router.post('/', protect, async (req, res) => {
  try {
    const { title, amount, type, scope, category, paymentMode, bankAccountName, date, investmentType, transferTo, transferToAccountName } = req.body;

    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    const numericAmount = Number(amount);
    const safeScope = scope === 'business' ? 'business' : 'personal';
    const rawIdemKey = req.headers['x-idempotency-key'] || req.body?.clientRequestId || null;
    const clientRequestId = typeof rawIdemKey === 'string' && rawIdemKey.trim()
      ? rawIdemKey.trim().slice(0, 128)
      : null;

    if (clientRequestId) {
      const existingByKey = await Transaction.findOne({ user: req.user.id, clientRequestId });
      if (existingByKey) return res.status(200).json(existingByKey);
    }

    // Fast-path anti-duplicate protection for rapid multi-click submits (DB unique index guards explicit keys)
    const threeSecondsAgo = new Date(Date.now() - 3000);
    const existing = await Transaction.findOne({
      user: req.user.id,
      title: trimmedTitle,
      amount: numericAmount,
      type,
      scope: safeScope,
      category,
      deletedAt: null,
      createdAt: { $gte: threeSecondsAgo }
    });

    if (existing) {
      return res.status(200).json(existing);
    }

    const transaction = await Transaction.create({
      user: req.user.id,
      title: trimmedTitle,
      amount: numericAmount,
      amountPaise: Number.isFinite(numericAmount) && numericAmount > 0 ? toPaise(numericAmount) : null,
      type,
      scope: safeScope,
      category,
      paymentMode,
      bankAccountName: bankAccountName || null,
      investmentType: investmentType || null,
      transferTo: type === 'transfer' ? (transferTo || null) : null,
      transferToAccountName: type === 'transfer' ? (transferToAccountName || null) : null,
      date: date || Date.now(),
      clientRequestId,
    });

    return res.status(201).json(transaction);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      const rawIdemKey = req.headers['x-idempotency-key'] || req.body?.clientRequestId;
      if (rawIdemKey) {
        const existing = await Transaction.findOne({
          user: req.user.id,
          clientRequestId: String(rawIdemKey).trim().slice(0, 128),
        });
        if (existing) return res.status(200).json(existing);
      }
      return res.status(409).json({ message: 'Duplicate transaction request.' });
    }
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(val => val.message);
      return res.status(400).json({ message: messages });
    }
    return res.status(500).json({ message: 'Server Error' });
  }
});

// UPDATE TRANSACTION (Updated)
router.put('/:id', protect, async (req, res) => {
  try {
    let transaction = await Transaction.findById(req.params.id);
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' });
    if (transaction.user.toString() !== req.user.id) return res.status(401).json({ message: 'User not authorized' });

    // Whitelist updatable fields so the request body can't overwrite `user`, `_id`, etc.
    const allowed = ['title', 'amount', 'type', 'scope', 'category', 'paymentMode', 'bankAccountName', 'date', 'investmentType', 'transferTo', 'transferToAccountName'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    if (updates.scope !== undefined) {
      updates.scope = updates.scope === 'business' ? 'business' : 'personal';
    }

    if (updates.amount !== undefined && Number.isFinite(Number(updates.amount)) && Number(updates.amount) > 0) {
      updates.amountPaise = toPaise(Number(updates.amount));
    }
    const effectiveType = updates.type || transaction.type;
    if (effectiveType !== 'transfer') {
      updates.transferTo = null;
      updates.transferToAccountName = null;
    }

    transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: updates },
      { new: true, runValidators: true }
    );
    return res.json(transaction);
  } catch (err) {
    return res.status(500).json({ message: 'Server Error' });
  }
});


// 4. DELETE (Atomic ACID transaction: unlink Khata/IPO references and remove tx together)
router.delete('/:id', protect, async (req, res) => {
  try {
    await withTransaction(async (session) => {
      const transaction = await Transaction.findById(req.params.id).session(session);
      if (!transaction) throw Object.assign(new Error('Not found'), { status: 404 });
      if (transaction.user.toString() !== req.user.id) {
        throw Object.assign(new Error('Not authorized'), { status: 401 });
      }

      // Standardized lock order: KhataParty -> Ipo -> Transaction
      await KhataParty.updateMany(
        { user: req.user.id, 'entries.linkedTransactionId': transaction._id },
        { $set: { 'entries.$[e].linkedTransactionId': null } },
        { arrayFilters: [{ 'e.linkedTransactionId': transaction._id }], session }
      );
      await Ipo.updateMany(
        { user: req.user.id, linkedTransactionId: transaction._id },
        { $set: { linkedTransactionId: null } },
        { session }
      );
      await transaction.deleteOne({ session });
    });

    res.json({ success: true });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

module.exports = router;