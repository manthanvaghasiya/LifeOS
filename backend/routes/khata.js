const express = require('express');
const router = express.Router();
const KhataParty = require('../models/KhataParty');
const Transaction = require('../models/Transaction');
const { protect } = require('../middleware/authMiddleware');
const { withTransaction, isDuplicateKeyError } = require('../utils/dbTx');
const { toPaise } = require('../utils/money');

const VALID_ENTRY_TYPES = ['receivable', 'payable', 'payment_in', 'payment_out'];
const VALID_PARTY_TYPES = ['client', 'vendor', 'other'];

// Computes running balance per entry & overall party balance (positive = You Will Get, negative = You Will Give)
const formatParty = (doc) => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const sortedEntries = [...(obj.entries || [])].sort((a, b) => {
    const dDiff = new Date(a.date) - new Date(b.date);
    if (dDiff !== 0) return dDiff;
    return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
  });

  let runningBalance = 0;
  let totalReceivable = 0;
  let totalPayable = 0;
  let totalReceived = 0;
  let totalPaid = 0;
  let nextDueDate = null;

  const entriesWithBalance = sortedEntries.map((entry) => {
    const amt = Number(entry.amount) || 0;
    if (entry.entryType === 'receivable') {
      runningBalance += amt;
      totalReceivable += amt;
    } else if (entry.entryType === 'payment_in') {
      runningBalance -= amt;
      totalReceived += amt;
    } else if (entry.entryType === 'payable') {
      runningBalance -= amt;
      totalPayable += amt;
    } else if (entry.entryType === 'payment_out') {
      runningBalance += amt;
      totalPaid += amt;
    }

    return {
      ...entry,
      runningBalance: Math.round(runningBalance * 100) / 100
    };
  });

  // Track earliest upcoming/overdue due date while party still has an unsettled balance
  const roundedBalance = Math.round(runningBalance * 100) / 100;
  if (Math.abs(roundedBalance) > 0.009) {
    const dueCandidates = sortedEntries
      .filter((e) => e.dueDate && (e.entryType === 'receivable' || e.entryType === 'payable'))
      .map((e) => new Date(e.dueDate))
      .filter((d) => !Number.isNaN(d.getTime()))
      .sort((a, b) => a - b);

    if (dueCandidates.length > 0) {
      nextDueDate = dueCandidates[0];
    }
  }

  return {
    ...obj,
    balance: roundedBalance,
    totalReceivable: Math.round(totalReceivable * 100) / 100,
    totalPayable: Math.round(totalPayable * 100) / 100,
    totalReceived: Math.round(totalReceived * 100) / 100,
    totalPaid: Math.round(totalPaid * 100) / 100,
    nextDueDate,
    entries: entriesWithBalance.reverse() // newest first for UI statement view
  };
};

// 1. GET ALL KHATA PARTIES (with computed balances & running statements)
router.get('/', protect, async (req, res) => {
  try {
    const parties = await KhataParty.find({ user: req.user.id }).sort({ updatedAt: -1 });
    res.json(parties.map(formatParty));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. CREATE NEW PARTY (optional opening balance entry)
router.post('/', protect, async (req, res) => {
  try {
    const { name, phone, partyType, notes, openingAmount, openingType, openingDueDate } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Party name is required' });
    }

    const entries = [];
    const parsedOpening = Number(openingAmount);
    if (!Number.isNaN(parsedOpening) && parsedOpening > 0 && ['receivable', 'payable'].includes(openingType)) {
      entries.push({
        entryType: openingType,
        amount: parsedOpening,
        date: new Date(),
        dueDate: openingDueDate ? new Date(openingDueDate) : null,
        note: 'Opening balance'
      });
    }

    const party = await KhataParty.create({
      user: req.user.id,
      name: String(name).trim().slice(0, 120),
      phone: typeof phone === 'string' ? phone.trim().slice(0, 30) : '',
      partyType: VALID_PARTY_TYPES.includes(partyType) ? partyType : 'client',
      notes: typeof notes === 'string' ? notes.trim().slice(0, 400) : '',
      entries
    });

    res.status(201).json(formatParty(party));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 3. UPDATE PARTY INFO
router.put('/:id', protect, async (req, res) => {
  try {
    const party = await KhataParty.findById(req.params.id);
    if (!party) return res.status(404).json({ message: 'Party not found' });
    if (party.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const { name, phone, partyType, notes } = req.body;
    if (name !== undefined) {
      if (!String(name).trim()) return res.status(400).json({ message: 'Party name cannot be empty' });
      party.name = String(name).trim().slice(0, 120);
    }
    if (phone !== undefined && typeof phone === 'string') party.phone = phone.trim().slice(0, 30);
    if (partyType !== undefined && VALID_PARTY_TYPES.includes(partyType)) party.partyType = partyType;
    if (notes !== undefined && typeof notes === 'string') party.notes = notes.trim().slice(0, 400);

    await party.save();
    res.json(formatParty(party));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. DELETE PARTY
router.delete('/:id', protect, async (req, res) => {
  try {
    const party = await KhataParty.findById(req.params.id);
    if (!party) return res.status(404).json({ message: 'Party not found' });
    if (party.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    await party.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. ADD ENTRY (Atomic ACID: Khata entry + optional Finance Transaction)
router.post('/:id/entries', protect, async (req, res) => {
  try {
    const { entryType, amount, date, dueDate, note, recordInFinance, paymentMode, bankAccountName } = req.body;
    if (!VALID_ENTRY_TYPES.includes(entryType)) {
      return res.status(400).json({ message: 'Invalid entry type' });
    }
    const numericAmount = Number(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Amount must be greater than 0' });
    }

    const entryDate = date ? new Date(date) : new Date();
    const safeMode = paymentMode === 'Cash' ? 'Cash' : 'Bank';
    const safeBank = safeMode === 'Bank' && bankAccountName ? String(bankAccountName).trim().slice(0, 60) : null;
    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 300) : '';
    const amountPaise = toPaise(numericAmount);
    const rawIdemKey = req.headers['x-idempotency-key'] || req.body?.clientRequestId || null;
    const clientRequestId = typeof rawIdemKey === 'string' && rawIdemKey.trim()
      ? `khata:${rawIdemKey.trim()}`.slice(0, 128)
      : null;

    const result = await withTransaction(async (session) => {
      // Standardized lock order: KhataParty -> Transaction
      const party = await KhataParty.findOne({ _id: req.params.id, user: req.user.id }).session(session);
      if (!party) throw Object.assign(new Error('Party not found'), { status: 404 });

      let createdTx = null;
      const canRecordInFinance =
        entryType === 'payment_in' || entryType === 'payment_out' || entryType === 'receivable';
      if (recordInFinance && canRecordInFinance) {
        const isIncome = entryType === 'payment_in';
        const isUdharOut = entryType === 'receivable';
        const [tx] = await Transaction.create(
          [
            {
              user: req.user.id,
              title: cleanNote ? `Khata: ${party.name} — ${cleanNote}` : `Khata: ${party.name}`,
              amount: numericAmount,
              amountPaise,
              type: isIncome ? 'income' : 'expense',
              scope: isUdharOut ? 'personal' : 'business',
              category: isIncome ? 'Business' : isUdharOut ? 'Khata / Udhar' : 'Bills',
              isCapex: isUdharOut, // Reduces real bank/cash balance without inflating monthly spend charts
              paymentMode: safeMode,
              bankAccountName: safeBank,
              date: entryDate,
              clientRequestId,
            },
          ],
          { session }
        );
        createdTx = tx;
      }

      party.entries.push({
        entryType,
        amount: numericAmount,
        amountPaise,
        date: entryDate,
        dueDate: dueDate ? new Date(dueDate) : null,
        note: cleanNote,
        paymentMode: createdTx ? safeMode : (paymentMode ? safeMode : null),
        bankAccountName: createdTx ? safeBank : null,
        linkedTransactionId: createdTx ? createdTx._id : null,
      });

      await party.save({ session });
      return { party: formatParty(party), transaction: createdTx };
    });

    res.status(201).json(result);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({ message: 'Duplicate Khata entry request.' });
    }
    res.status(err.status || 500).json({ message: err.message });
  }
});

// 6. 1-CLICK SETTLE -> RECORD IN FINANCE (Atomic ACID)
router.post('/:id/settle', protect, async (req, res) => {
  try {
    const { paymentMode, bankAccountName, date, note, recordInFinance = true } = req.body;
    const settleDate = date ? new Date(date) : new Date();
    const safeMode = paymentMode === 'Cash' ? 'Cash' : 'Bank';
    const safeBank = safeMode === 'Bank' && bankAccountName ? String(bankAccountName).trim().slice(0, 60) : null;
    const cleanNote = typeof note === 'string' && note.trim()
      ? note.trim().slice(0, 300)
      : 'Full settlement';

    const result = await withTransaction(async (session) => {
      const party = await KhataParty.findOne({ _id: req.params.id, user: req.user.id }).session(session);
      if (!party) throw Object.assign(new Error('Party not found'), { status: 404 });

      const current = formatParty(party);
      const absBalance = Math.round(Math.abs(current.balance) * 100) / 100;
      if (absBalance <= 0.009) {
        throw Object.assign(new Error('This party is already settled.'), { status: 400 });
      }

      const isReceiving = current.balance > 0;
      const entryType = isReceiving ? 'payment_in' : 'payment_out';
      const amountPaise = toPaise(absBalance);

      let createdTx = null;
      if (recordInFinance) {
        const [tx] = await Transaction.create(
          [
            {
              user: req.user.id,
              title: `Khata Settled: ${party.name}`,
              amount: absBalance,
              amountPaise,
              type: isReceiving ? 'income' : 'expense',
              scope: 'business',
              category: isReceiving ? 'Business' : 'Bills',
              paymentMode: safeMode,
              bankAccountName: safeBank,
              date: settleDate,
            },
          ],
          { session }
        );
        createdTx = tx;
      }

      party.entries.push({
        entryType,
        amount: absBalance,
        amountPaise,
        date: settleDate,
        note: cleanNote,
        paymentMode: safeMode,
        bankAccountName: safeBank,
        linkedTransactionId: createdTx ? createdTx._id : null,
      });

      await party.save({ session });
      return { party: formatParty(party), transaction: createdTx };
    });

    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

// 6b. LINK / DEDUCT AN EXISTING UNLINKED KHATA ENTRY IN FINANCE (Atomic ACID, prevents double-deduct)
router.post('/:id/entries/:entryId/link-finance', protect, async (req, res) => {
  try {
    const { paymentMode, bankAccountName } = req.body;
    const safeMode = paymentMode === 'Cash' ? 'Cash' : 'Bank';
    const safeBank = safeMode === 'Bank' && bankAccountName ? String(bankAccountName).trim().slice(0, 60) : null;

    const result = await withTransaction(async (session) => {
      const party = await KhataParty.findOne({ _id: req.params.id, user: req.user.id }).session(session);
      if (!party) throw Object.assign(new Error('Party not found'), { status: 404 });

      const entry = party.entries.id(req.params.entryId);
      if (!entry) throw Object.assign(new Error('Entry not found'), { status: 404 });
      if (entry.linkedTransactionId) {
        throw Object.assign(new Error('This entry is already linked to Finance.'), { status: 409 });
      }
      if (!['receivable', 'payment_in', 'payment_out'].includes(entry.entryType)) {
        throw Object.assign(new Error('Vendor bills cannot be deducted before payment.'), { status: 400 });
      }

      const isIncome = entry.entryType === 'payment_in';
      const isUdharOut = entry.entryType === 'receivable';
      const amount = Number(entry.amount) || 0;
      const amountPaise = entry.amountPaise || toPaise(amount);
      const cleanNote = String(entry.note || '').trim();

      const [tx] = await Transaction.create(
        [
          {
            user: req.user.id,
            title: cleanNote ? `Khata: ${party.name} — ${cleanNote}` : `Khata: ${party.name}`,
            amount,
            amountPaise,
            type: isIncome ? 'income' : 'expense',
            scope: isUdharOut ? 'personal' : 'business',
            category: isIncome ? 'Business' : isUdharOut ? 'Khata / Udhar' : 'Bills',
            isCapex: isUdharOut,
            paymentMode: safeMode,
            bankAccountName: safeBank,
            date: entry.date || new Date(),
            clientRequestId: `khata-link:${entry._id}`,
          },
        ],
        { session }
      );

      entry.paymentMode = safeMode;
      entry.bankAccountName = safeBank;
      entry.linkedTransactionId = tx._id;
      await party.save({ session });
      return { party: formatParty(party), transaction: tx };
    });

    res.status(201).json(result);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({ message: 'This entry is already linked to Finance.' });
    }
    res.status(err.status || 500).json({ message: err.message });
  }
});

// 7. DELETE A SINGLE ENTRY (Atomic ACID: removes linked Finance transaction if any)
router.delete('/:id/entries/:entryId', protect, async (req, res) => {
  try {
    const result = await withTransaction(async (session) => {
      const party = await KhataParty.findOne({ _id: req.params.id, user: req.user.id }).session(session);
      if (!party) throw Object.assign(new Error('Party not found'), { status: 404 });

      const entry = party.entries.id(req.params.entryId);
      if (!entry) throw Object.assign(new Error('Entry not found'), { status: 404 });

      const deletedTxId = entry.linkedTransactionId ? String(entry.linkedTransactionId) : null;
      if (deletedTxId) {
        await Transaction.deleteOne({ _id: deletedTxId, user: req.user.id }).session(session);
      }

      entry.deleteOne();
      await party.save({ session });
      return { party: formatParty(party), deletedTransactionId: deletedTxId };
    });

    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

module.exports = router;
