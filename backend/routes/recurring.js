const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const RecurringItem = require('../models/RecurringItem');
const RecurringExecution = require('../models/RecurringExecution');
const Transaction = require('../models/Transaction');
const Asset = require('../models/Asset');
const { protect } = require('../middleware/authMiddleware');
const { withTransaction, isDuplicateKeyError } = require('../utils/dbTx');
const { toPaise } = require('../utils/money');

const VALID_KINDS = ['sip', 'bill', 'subscription', 'income'];
const VALID_FUND_CATEGORIES = ['Index', 'Large-Cap', 'Mid-Cap', 'Flexi-Cap', 'Small-Cap', 'Liquid Fund', 'Gold/Silver ETF', 'Debt', 'Other'];
const VALID_BROKERS = ['Groww', 'ICICI Direct', 'Other'];
const MONTH_REGEX = /^\d{4}-\d{2}$/;

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const round4 = (n) => Math.round((Number(n) || 0) * 10000) / 10000;

const getCurrentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

// 1. GET ALL RECURRING SIPS & BILLS
router.get('/', protect, async (req, res) => {
  try {
    const items = await RecurringItem.find({ user: req.user.id }).sort({ isActive: -1, dayOfMonth: 1, createdAt: -1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. CREATE RECURRING ITEM
router.post('/', protect, async (req, res) => {
  try {
    const {
      title, kind, amount, category, investmentType, fundCategory,
      broker, linkedAssetId, scope, paymentMode, bankAccountName, dayOfMonth, notes
    } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Title is required' });
    }
    const numericAmount = Number(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Amount must be greater than 0' });
    }

    const safeKind = VALID_KINDS.includes(kind) ? kind : 'bill';
    const safeMode = paymentMode === 'Cash' ? 'Cash' : 'Bank';
    const safeDay = Math.min(31, Math.max(1, Number(dayOfMonth) || 1));
    const safeFundCategory = VALID_FUND_CATEGORIES.includes(fundCategory) ? fundCategory : 'Other';
    const safeBroker = VALID_BROKERS.includes(broker) ? broker : 'Groww';

    let validLinkedId = null;
    if (safeKind === 'sip' && linkedAssetId && mongoose.Types.ObjectId.isValid(linkedAssetId)) {
      const ownedAsset = await Asset.findOne({ _id: linkedAssetId, user: req.user.id }).select('_id');
      if (ownedAsset) validLinkedId = ownedAsset._id;
    }

    const item = await RecurringItem.create({
      user: req.user.id,
      title: String(title).trim().slice(0, 120),
      kind: safeKind,
      amount: numericAmount,
      category: typeof category === 'string' && category.trim()
        ? category.trim().slice(0, 60)
        : (safeKind === 'sip' ? 'Investment' : safeKind === 'income' ? 'Salary' : 'Bills'),
      investmentType: safeKind === 'sip'
        ? (typeof investmentType === 'string' && investmentType.trim() ? investmentType.trim().slice(0, 60) : 'SIP')
        : null,
      fundCategory: safeFundCategory,
      broker: safeBroker,
      linkedAssetId: validLinkedId,
      scope: scope === 'business' ? 'business' : 'personal',
      paymentMode: safeMode,
      bankAccountName: safeMode === 'Bank' && bankAccountName ? String(bankAccountName).trim().slice(0, 60) : null,
      dayOfMonth: safeDay,
      isActive: true,
      lastLoggedMonth: '',
      notes: typeof notes === 'string' ? notes.trim().slice(0, 300) : ''
    });

    res.status(201).json(item);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 3. UPDATE RECURRING ITEM
router.put('/:id', protect, async (req, res) => {
  try {
    const item = await RecurringItem.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const {
      title, kind, amount, category, investmentType, fundCategory,
      broker, linkedAssetId, scope, paymentMode, bankAccountName, dayOfMonth, isActive, notes
    } = req.body;
    if (title !== undefined) {
      if (!String(title).trim()) return res.status(400).json({ message: 'Title cannot be empty' });
      item.title = String(title).trim().slice(0, 120);
    }
    if (kind !== undefined && VALID_KINDS.includes(kind)) item.kind = kind;
    if (amount !== undefined) {
      const numericAmount = Number(amount);
      if (Number.isNaN(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({ message: 'Amount must be greater than 0' });
      }
      item.amount = numericAmount;
    }
    if (category !== undefined && typeof category === 'string' && category.trim()) {
      item.category = category.trim().slice(0, 60);
    }
    if (investmentType !== undefined) {
      item.investmentType = investmentType ? String(investmentType).trim().slice(0, 60) : null;
    }
    if (fundCategory !== undefined && VALID_FUND_CATEGORIES.includes(fundCategory)) {
      item.fundCategory = fundCategory;
    }
    if (broker !== undefined && VALID_BROKERS.includes(broker)) {
      item.broker = broker;
    }
    if (linkedAssetId !== undefined) {
      if (!linkedAssetId) {
        item.linkedAssetId = null;
      } else if (mongoose.Types.ObjectId.isValid(linkedAssetId)) {
        const ownedAsset = await Asset.findOne({ _id: linkedAssetId, user: req.user.id }).select('_id');
        if (ownedAsset) item.linkedAssetId = ownedAsset._id;
      }
    }
    if (scope !== undefined) item.scope = scope === 'business' ? 'business' : 'personal';
    if (paymentMode !== undefined) {
      item.paymentMode = paymentMode === 'Cash' ? 'Cash' : 'Bank';
    }
    if (bankAccountName !== undefined) {
      item.bankAccountName = item.paymentMode === 'Bank' && bankAccountName ? String(bankAccountName).trim().slice(0, 60) : null;
    }
    if (dayOfMonth !== undefined) {
      item.dayOfMonth = Math.min(31, Math.max(1, Number(dayOfMonth) || 1));
    }
    if (isActive !== undefined) item.isActive = Boolean(isActive);
    if (notes !== undefined && typeof notes === 'string') item.notes = notes.trim().slice(0, 300);

    await item.save();
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. 1-CLICK CONFIRM & LOG FOR MONTH (ACID + once-per-month DB lock + atomic Asset sync)
router.post('/:id/confirm', protect, async (req, res) => {
  try {
    const monthStr = MONTH_REGEX.test(req.body?.month) ? req.body.month : getCurrentMonthStr();
    const txDate = req.body?.date ? new Date(req.body.date) : new Date();

    const result = await withTransaction(async (session) => {
      // Standardized lock order: RecurringItem -> RecurringExecution -> Asset -> Transaction
      const item = await RecurringItem.findOne({ _id: req.params.id, user: req.user.id }).session(session);
      if (!item) throw Object.assign(new Error('Item not found'), { status: 404 });

      const existingExec = await RecurringExecution.findOne({
        user: req.user.id,
        recurringItem: item._id,
        month: monthStr,
      }).session(session);
      if (existingExec) {
        throw Object.assign(
          new Error(`Already confirmed and logged for ${monthStr}.`),
          { status: 409 }
        );
      }

      const overrideAmount = req.body?.amount !== undefined && Number(req.body.amount) > 0
        ? Number(req.body.amount)
        : item.amount;
      const amountPaise = toPaise(overrideAmount);

      const safeMode = req.body?.paymentMode
        ? (req.body.paymentMode === 'Cash' ? 'Cash' : 'Bank')
        : item.paymentMode;
      const safeBank = safeMode === 'Bank'
        ? (req.body?.bankAccountName !== undefined ? (req.body.bankAccountName || null) : item.bankAccountName)
        : null;

      let txPayload;
      const clientRequestId = `rec:${item._id}:${monthStr}`;
      if (item.kind === 'sip') {
        txPayload = {
          user: req.user.id,
          title: item.title,
          amount: overrideAmount,
          amountPaise,
          type: 'transfer',
          scope: item.scope || 'personal',
          category: 'Investment',
          investmentType: item.investmentType || 'SIP',
          paymentMode: safeMode,
          bankAccountName: safeBank,
          transferTo: 'Investment',
          transferToAccountName: null,
          date: txDate,
          clientRequestId,
        };
      } else if (item.kind === 'income') {
        txPayload = {
          user: req.user.id,
          title: item.title,
          amount: overrideAmount,
          amountPaise,
          type: 'income',
          scope: item.scope || 'personal',
          category: item.category || 'Salary',
          paymentMode: safeMode,
          bankAccountName: safeBank,
          date: txDate,
          clientRequestId,
        };
      } else {
        txPayload = {
          user: req.user.id,
          title: item.title,
          amount: overrideAmount,
          amountPaise,
          type: 'expense',
          scope: item.scope || 'personal',
          category: item.category || 'Bills',
          paymentMode: safeMode,
          bankAccountName: safeBank,
          date: txDate,
          clientRequestId,
        };
      }

      const [tx] = await Transaction.create([txPayload], { session });

      // DB unique index { user, recurringItem, month } guarantees once-per-month even under race conditions
      await RecurringExecution.create(
        [
          {
            user: req.user.id,
            recurringItem: item._id,
            month: monthStr,
            transactionId: tx._id,
            amountPaise,
          },
        ],
        { session }
      );

      item.lastLoggedMonth = monthStr;
      await item.save({ session });

      // Opt-in SIP -> Holding sync (no fake P&L drop on SIP day!)
      let updatedAsset = null;
      const shouldSync = item.kind === 'sip' && item.linkedAssetId && req.body?.syncHolding !== false;
      if (shouldSync) {
        const asset = await Asset.findOne({ _id: item.linkedAssetId, user: req.user.id }).session(session);
        if (asset) {
          const unitsAllotted = Number(req.body?.unitsAllotted) > 0 ? Number(req.body.unitsAllotted) : null;
          const nav = Number(req.body?.nav) > 0 ? Number(req.body.nav) : null;

          const prevQty = Number(asset.quantity) || 0;
          const prevInvested = Number(asset.investedAmount) || 0;
          const prevCurrentVal = Number(asset.currentValue) || 0;
          const prevUnitPrice = Number(asset.unitPrice) > 0 ? Number(asset.unitPrice) : null;

          if (unitsAllotted || nav) {
            const addedUnits = unitsAllotted || (overrideAmount / nav);
            const effectiveUnitPrice = nav || prevUnitPrice || (overrideAmount / addedUnits);
            const newQty = round4(prevQty + addedUnits);
            const newInvested = round2(prevInvested + overrideAmount);
            asset.quantity = newQty;
            asset.investedAmount = newInvested;
            asset.avgBuyPrice = newQty > 0 ? round4(newInvested / newQty) : null;
            asset.unitPrice = round4(effectiveUnitPrice);
            asset.currentValue = round2(newQty * effectiveUnitPrice);
          } else if (prevUnitPrice) {
            const estUnits = overrideAmount / prevUnitPrice;
            const newQty = round4(prevQty + estUnits);
            const newInvested = round2(prevInvested + overrideAmount);
            asset.quantity = newQty;
            asset.investedAmount = newInvested;
            asset.avgBuyPrice = newQty > 0 ? round4(newInvested / newQty) : null;
            asset.currentValue = round2(newQty * prevUnitPrice);
          } else {
            asset.investedAmount = round2(prevInvested + overrideAmount);
            asset.currentValue = round2(prevCurrentVal + overrideAmount);
          }

          asset.priceHistory.push({
            date: txDate,
            recordedPrice: asset.currentValue,
            unitPrice: asset.unitPrice
          });
          await asset.save({ session });
          updatedAsset = asset;
        }
      }

      return { item, transaction: tx, updatedAsset };
    });

    res.status(201).json(result);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({ message: 'This recurring item is already logged for the selected month.' });
    }
    res.status(err.status || 500).json({ message: err.message });
  }
});

// 4b. UNCONFIRM / REVERSE A LOGGED MONTH (ACID: deletes created Transaction, clears lock & rolls back Asset sync)
router.post('/:id/unconfirm', protect, async (req, res) => {
  try {
    const requestedMonth = MONTH_REGEX.test(req.body?.month) ? req.body.month : '';

    const result = await withTransaction(async (session) => {
      const item = await RecurringItem.findOne({ _id: req.params.id, user: req.user.id }).session(session);
      if (!item) throw Object.assign(new Error('Item not found'), { status: 404 });

      const monthStr = requestedMonth || item.lastLoggedMonth || getCurrentMonthStr();
      const exec = await RecurringExecution.findOne({
        user: req.user.id,
        recurringItem: item._id,
        month: monthStr,
      }).session(session);

      const clientRequestId = `rec:${item._id}:${monthStr}`;
      let tx = null;
      if (exec?.transactionId) {
        tx = await Transaction.findOne({ _id: exec.transactionId, user: req.user.id }).session(session);
      }
      if (!tx) {
        tx = await Transaction.findOne({ user: req.user.id, clientRequestId }).session(session);
      }
      if (!exec && !tx && item.lastLoggedMonth !== monthStr) {
        throw Object.assign(new Error(`No logged entry found for ${monthStr}.`), { status: 404 });
      }

      const reversedAmount = Number(tx?.amount || item.amount) || 0;

      if (tx) {
        await Transaction.deleteOne({ _id: tx._id, user: req.user.id }).session(session);
      }
      if (exec) {
        await RecurringExecution.deleteOne({ _id: exec._id }).session(session);
      }

      // Reset lastLoggedMonth cleanly so the SIP/bill shows as pending again
      if (item.lastLoggedMonth === monthStr) {
        const prevExec = await RecurringExecution.findOne({
          user: req.user.id,
          recurringItem: item._id,
          month: { $ne: monthStr },
        }).sort({ month: -1 }).session(session);
        item.lastLoggedMonth = prevExec?.month || '';
        await item.save({ session });
      }

      // Roll back synced MF/Asset holding safely if linked
      let updatedAsset = null;
      if (item.kind === 'sip' && item.linkedAssetId && reversedAmount > 0) {
        const asset = await Asset.findOne({ _id: item.linkedAssetId, user: req.user.id }).session(session);
        if (asset) {
          const prevQty = Number(asset.quantity) || 0;
          const prevInvested = Number(asset.investedAmount) || 0;
          const prevUnitPrice = Number(asset.unitPrice) > 0 ? Number(asset.unitPrice) : null;
          const newInvested = Math.max(0, round2(prevInvested - reversedAmount));
          if (prevUnitPrice && prevQty > 0) {
            const estUnits = reversedAmount / prevUnitPrice;
            const newQty = Math.max(0, round4(prevQty - estUnits));
            asset.quantity = newQty;
            asset.investedAmount = newInvested;
            asset.avgBuyPrice = newQty > 0 ? round4(newInvested / newQty) : null;
            asset.currentValue = round2(newQty * prevUnitPrice);
          } else {
            asset.investedAmount = newInvested;
            asset.currentValue = Math.max(0, round2((Number(asset.currentValue) || 0) - reversedAmount));
          }
          if (Array.isArray(asset.priceHistory) && asset.priceHistory.length > 0) {
            asset.priceHistory.pop();
          }
          await asset.save({ session });
          updatedAsset = asset;
        }
      }

      return { item, reversedMonth: monthStr, deletedTransactionId: tx?._id || null, updatedAsset };
    });

    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

// 5. DELETE RECURRING ITEM
router.delete('/:id', protect, async (req, res) => {
  try {
    const item = await RecurringItem.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    if (item.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    await item.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
