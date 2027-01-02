const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const ActivityEvent = require('../models/ActivityEvent');
const RecurringItem = require('../models/RecurringItem');
const RecurringExecution = require('../models/RecurringExecution');
const Transaction = require('../models/Transaction');
const Asset = require('../models/Asset');
const Task = require('../models/Task');
const Note = require('../models/Note');
const Goal = require('../models/Goal');
const Budget = require('../models/Budget');
const KhataParty = require('../models/KhataParty');
const { protect } = require('../middleware/authMiddleware');
const { getIstDateKey } = require('../middleware/activityTracker');
const { withTransaction } = require('../utils/dbTx');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const round4 = (n) => Math.round((Number(n) || 0) * 10000) / 10000;

const isReversibleEvent = (ev) => {
  if (!ev || ev.reversedAt) return false;
  const p = String(ev.path || '').toLowerCase();
  if (/^\/api\/recurring\/[a-f0-9]{24}\/confirm$/i.test(p)) return true;
  if (ev.method === 'POST' && /^\/api\/(transactions|tasks|notes|goals|budgets|recurring)$/i.test(p)) return true;
  if (ev.method === 'POST' && /^\/api\/khata\/[a-f0-9]{24}\/entries$/i.test(p)) return true;
  return false;
};

// GET /api/activity — Date/time-first chronological sequence of every app action
router.get('/', protect, async (req, res) => {
  try {
    const query = { user: req.user.id };
    const { date, module: mod, method, q, order = 'desc', before, limit = 120 } = req.query;

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      query.dateKey = String(date);
    }
    if (mod && mod !== 'all') {
      query.module = String(mod).trim().slice(0, 30);
    }
    if (method && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method).toUpperCase())) {
      query.method = String(method).toUpperCase();
    }
    if (q && String(q).trim()) {
      const safe = String(q).trim().slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.summary = { $regex: safe, $options: 'i' };
    }
    if (before) {
      const cursor = new Date(String(before));
      if (!Number.isNaN(cursor.getTime())) {
        query.createdAt = { $lt: cursor };
      }
    }

    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 120));
    const sortDir = order === 'asc' ? 1 : -1;

    const [rows, totalCount, todayCount, moduleCounts] = await Promise.all([
      ActivityEvent.find(query)
        .sort({ createdAt: sortDir })
        .limit(safeLimit + 1)
        .lean(),
      ActivityEvent.countDocuments({ user: req.user.id, ...(query.dateKey ? { dateKey: query.dateKey } : {}) }),
      ActivityEvent.countDocuments({ user: req.user.id, dateKey: getIstDateKey() }),
      ActivityEvent.aggregate([
        { $match: { user: req.user._id || new mongoose.Types.ObjectId(String(req.user.id)), ...(query.dateKey ? { dateKey: query.dateKey } : {}) } },
        { $group: { _id: '$module', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    const hasMore = rows.length > safeLimit;
    const events = hasMore ? rows.slice(0, safeLimit) : rows;
    const nextCursor = hasMore ? events[events.length - 1]?.createdAt : null;

    const firstEvent = events.length > 0 ? (sortDir === 1 ? events[0] : events[events.length - 1]) : null;
    const lastEvent = events.length > 0 ? (sortDir === 1 ? events[events.length - 1] : events[0]) : null;

    res.json({
      events: events.map((ev) => ({ ...ev, reversible: isReversibleEvent(ev) })),
      hasMore,
      nextCursor,
      summary: {
        total: totalCount,
        todayCount,
        firstTime: firstEvent?.createdAt || null,
        lastTime: lastEvent?.createdAt || null,
        activeModules: moduleCounts.length,
        byModule: moduleCounts.reduce((acc, m) => {
          acc[m._id] = m.count;
          return acc;
        }, {}),
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to load activity timeline.' });
  }
});

// POST /api/activity/:id/undo — Atomically reverse supported logged actions (SIP/Bill confirm, added records, Khata entries)
router.post('/:id/undo', protect, async (req, res) => {
  try {
    const result = await withTransaction(async (session) => {
      const ev = await ActivityEvent.findOne({ _id: req.params.id, user: req.user.id }).session(session);
      if (!ev) throw Object.assign(new Error('Activity record not found.'), { status: 404 });
      if (ev.reversedAt) throw Object.assign(new Error('This action was already reversed.'), { status: 409 });

      const p = String(ev.path || '').toLowerCase();
      const evTime = new Date(ev.createdAt).getTime();
      const winStart = new Date(evTime - 2 * 60 * 1000);
      const winEnd = new Date(evTime + 2 * 60 * 1000);
      let message = 'Action reversed.';

      // 1. Reverse SIP / Bill monthly confirm (deletes Transaction, clears RecurringExecution, rolls back MF Asset sync)
      const recConfirmMatch = p.match(/^\/api\/recurring\/([a-f0-9]{24})\/confirm$/i);
      if (recConfirmMatch) {
        const recId = recConfirmMatch[1];
        const item = await RecurringItem.findOne({ _id: recId, user: req.user.id }).session(session);
        const monthStr = ev.meta?.month || item?.lastLoggedMonth || ev.dateKey?.slice(0, 7);
        const exec = await RecurringExecution.findOne({
          user: req.user.id,
          recurringItem: recId,
          month: monthStr,
        }).session(session);

        let tx = exec?.transactionId
          ? await Transaction.findOne({ _id: exec.transactionId, user: req.user.id }).session(session)
          : null;
        if (!tx) {
          tx = await Transaction.findOne({ user: req.user.id, clientRequestId: `rec:${recId}:${monthStr}` }).session(session);
        }

        const reversedAmount = Number(tx?.amount || ev.meta?.amount || item?.amount) || 0;
        if (tx) await Transaction.deleteOne({ _id: tx._id, user: req.user.id }).session(session);
        if (exec) await RecurringExecution.deleteOne({ _id: exec._id }).session(session);

        if (item && item.lastLoggedMonth === monthStr) {
          const prevExec = await RecurringExecution.findOne({
            user: req.user.id,
            recurringItem: item._id,
            month: { $ne: monthStr },
          }).sort({ month: -1 }).session(session);
          item.lastLoggedMonth = prevExec?.month || '';
          await item.save({ session });
        }

        if (item && item.kind === 'sip' && item.linkedAssetId && reversedAmount > 0) {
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
            if (Array.isArray(asset.priceHistory) && asset.priceHistory.length > 0) asset.priceHistory.pop();
            await asset.save({ session });
          }
        }
        message = `Reversed ${item?.kind === 'sip' ? 'SIP' : 'bill'} log for ${monthStr}.`;
      } else if (ev.method === 'POST' && /^\/api\/transactions$/i.test(p)) {
        const matchQuery = { user: req.user.id, createdAt: { $gte: winStart, $lte: winEnd } };
        if (ev.meta?.amount) matchQuery.amount = Number(ev.meta.amount);
        if (ev.meta?.title) matchQuery.title = ev.meta.title;
        const found = await Transaction.findOne(matchQuery).sort({ createdAt: -1 }).session(session);
        if (!found) throw Object.assign(new Error('Matching transaction not found (may already be deleted).'), { status: 404 });
        await Transaction.deleteOne({ _id: found._id, user: req.user.id }).session(session);
        message = `Deleted transaction "${found.title}".`;
      } else if (ev.method === 'POST' && /^\/api\/tasks$/i.test(p)) {
        const found = await Task.findOne({
          user: req.user.id,
          createdAt: { $gte: winStart, $lte: winEnd },
          ...(ev.meta?.title ? { title: ev.meta.title } : {}),
        }).sort({ createdAt: -1 }).session(session);
        if (!found) throw Object.assign(new Error('Matching task not found.'), { status: 404 });
        await Task.deleteOne({ _id: found._id, user: req.user.id }).session(session);
        message = `Deleted task "${found.title}".`;
      } else if (ev.method === 'POST' && /^\/api\/notes$/i.test(p)) {
        const found = await Note.findOne({
          user: req.user.id,
          createdAt: { $gte: winStart, $lte: winEnd },
          ...(ev.meta?.title ? { title: ev.meta.title } : {}),
        }).sort({ createdAt: -1 }).session(session);
        if (!found) throw Object.assign(new Error('Matching note not found.'), { status: 404 });
        await Note.deleteOne({ _id: found._id, user: req.user.id }).session(session);
        message = `Deleted note "${found.title}".`;
      } else if (ev.method === 'POST' && /^\/api\/goals$/i.test(p)) {
        const found = await Goal.findOne({
          user: req.user.id,
          createdAt: { $gte: winStart, $lte: winEnd },
          ...(ev.meta?.title ? { title: ev.meta.title } : {}),
        }).sort({ createdAt: -1 }).session(session);
        if (!found) throw Object.assign(new Error('Matching goal not found.'), { status: 404 });
        await Goal.deleteOne({ _id: found._id, user: req.user.id }).session(session);
        message = `Deleted goal "${found.title}".`;
      } else if (ev.method === 'POST' && /^\/api\/budgets$/i.test(p)) {
        const found = await Budget.findOne({
          user: req.user.id,
          createdAt: { $gte: winStart, $lte: winEnd },
          ...(ev.meta?.category ? { category: ev.meta.category } : {}),
        }).sort({ createdAt: -1 }).session(session);
        if (!found) throw Object.assign(new Error('Matching budget not found.'), { status: 404 });
        await Budget.deleteOne({ _id: found._id, user: req.user.id }).session(session);
        message = `Deleted budget "${found.category}".`;
      } else if (ev.method === 'POST' && /^\/api\/recurring$/i.test(p)) {
        const found = await RecurringItem.findOne({
          user: req.user.id,
          createdAt: { $gte: winStart, $lte: winEnd },
          ...(ev.meta?.title ? { title: ev.meta.title } : {}),
        }).sort({ createdAt: -1 }).session(session);
        if (!found) throw Object.assign(new Error('Matching recurring item not found.'), { status: 404 });
        await RecurringItem.deleteOne({ _id: found._id, user: req.user.id }).session(session);
        message = `Deleted recurring item "${found.title}".`;
      } else {
        const khataMatch = p.match(/^\/api\/khata\/([a-f0-9]{24})\/entries$/i);
        if (khataMatch) {
          const party = await KhataParty.findOne({ _id: khataMatch[1], user: req.user.id }).session(session);
          if (!party) throw Object.assign(new Error('Khata party not found.'), { status: 404 });
          const target = [...(party.entries || [])]
            .reverse()
            .find((e) => {
              const t = new Date(e.createdAt || 0).getTime();
              const closeTime = t >= winStart.getTime() && t <= winEnd.getTime();
              const sameAmt = !ev.meta?.amount || Number(e.amount) === Number(ev.meta.amount);
              return closeTime && sameAmt;
            });
          if (!target) throw Object.assign(new Error('Matching Khata entry not found.'), { status: 404 });
          if (target.linkedTransactionId) {
            await Transaction.deleteOne({ _id: target.linkedTransactionId, user: req.user.id }).session(session);
          }
          target.deleteOne();
          await party.save({ session });
          message = `Removed Khata entry for ${party.name}.`;
        } else {
          throw Object.assign(new Error('This action type cannot be reversed automatically. Open it directly to edit.'), { status: 400 });
        }
      }

      ev.reversedAt = new Date();
      await ev.save({ session });
      return { event: ev, message };
    });

    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Could not reverse this action.' });
  }
});

module.exports = router;
