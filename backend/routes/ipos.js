const express = require('express');
const router = express.Router();
const Ipo = require('../models/Ipo');
const Transaction = require('../models/Transaction');
const { protect } = require('../middleware/authMiddleware');
const { withTransaction, isDuplicateKeyError } = require('../utils/dbTx');
const { toPaise } = require('../utils/money');

const VALID_ISSUE_TYPES = ['Mainboard', 'SME'];
const VALID_STATUSES = ['Watchlist', 'Applied', 'Allotted', 'Not Allotted', 'Listed'];
const VALID_MANDATE_STATUSES = ['Pending', 'Approved / Locked', 'Revoked / Unblocked', 'Debited'];
const VALID_BROKERS = ['Groww', 'ICICI Direct', 'ASBA / Bank', 'Other'];

const computeIpoDerived = (payload) => {
  const lotSize = Math.max(0, Number(payload.lotSize) || 0);
  const lotsApplied = Math.max(0, Number(payload.lotsApplied) || 0);
  const bidPrice = Math.max(0, Number(payload.bidPrice) || 0);
  const autoAmount = Math.round(lotSize * lotsApplied * bidPrice * 100) / 100;
  const amountBlocked =
    payload.amountBlocked !== undefined && payload.amountBlocked !== '' && Number(payload.amountBlocked) > 0
      ? Number(payload.amountBlocked)
      : autoAmount;

  let realizedGainLoss = null;
  if (payload.realizedGainLoss !== undefined && payload.realizedGainLoss !== '' && payload.realizedGainLoss !== null) {
    realizedGainLoss = Number(payload.realizedGainLoss);
  } else if (
    payload.listingPrice !== undefined &&
    payload.listingPrice !== '' &&
    payload.listingPrice !== null &&
    lotSize > 0 &&
    lotsApplied > 0 &&
    bidPrice > 0 &&
    (payload.status === 'Listed' || payload.status === 'Allotted')
  ) {
    realizedGainLoss = Math.round((Number(payload.listingPrice) - bidPrice) * lotSize * lotsApplied * 100) / 100;
  }

  return { lotSize, lotsApplied, bidPrice, amountBlocked, realizedGainLoss };
};

// 1. GET ALL IPOS
router.get('/', protect, async (req, res) => {
  try {
    const ipos = await Ipo.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(ipos);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 1B. BULK IMPORT REALIZED IPOs / TRADES (e.g. from ICICI Direct EQProfitLossDetails .xls)
router.post('/import', protect, async (req, res) => {
  try {
    const items = Array.isArray(req.body?.ipos) ? req.body.ipos : [];
    if (items.length === 0) {
      return res.status(400).json({ message: 'No realized trades provided to import.' });
    }
    if (items.length > 200) {
      return res.status(400).json({ message: 'Please import up to 200 items at a time.' });
    }

    let imported = 0;
    let updated = 0;
    for (const item of items) {
      const companyName = String(item?.companyName || '').trim().slice(0, 120);
      if (!companyName) continue;
      const broker = VALID_BROKERS.includes(item?.broker) ? item.broker : 'ICICI Direct';
      const applicationRef = String(item?.applicationRef || '').trim().toUpperCase().slice(0, 80);
      const lotSize = Math.max(0, Number(item?.lotSize) || 0);
      const bidPrice = Math.max(0, Number(item?.bidPrice) || 0);
      const amountBlocked = Math.max(0, Number(item?.amountBlocked) || 0);
      const listingPrice = item?.listingPrice !== null && item?.listingPrice !== undefined && item?.listingPrice !== ''
        ? Number(item.listingPrice)
        : null;
      const realizedGainLoss = item?.realizedGainLoss !== null && item?.realizedGainLoss !== undefined && item?.realizedGainLoss !== ''
        ? Number(item.realizedGainLoss)
        : null;

      const filter = applicationRef
        ? { user: req.user.id, applicationRef, broker }
        : { user: req.user.id, companyName, broker };

      const existing = await Ipo.findOne(filter);
      const fields = {
        user: req.user.id,
        companyName,
        issueType: VALID_ISSUE_TYPES.includes(item?.issueType) ? item.issueType : 'Mainboard',
        status: 'Listed',
        allotmentDate: item?.allotmentDate ? new Date(item.allotmentDate) : null,
        listingDate: item?.listingDate ? new Date(item.listingDate) : null,
        lotSize,
        lotsApplied: 1,
        bidPrice,
        amountBlocked,
        mandateStatus: 'Debited',
        broker,
        applicantName: String(item?.applicantName || 'Self').trim().slice(0, 60) || 'Self',
        applicationRef,
        listingPrice,
        realizedGainLoss,
        gainRecordedManually: true,
        notes: String(item?.notes || '').trim().slice(0, 400),
      };

      if (existing) {
        Object.assign(existing, fields);
        await existing.save();
        updated++;
      } else {
        await Ipo.create(fields);
        imported++;
      }
    }

    const ipos = await Ipo.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json({ imported, updated, ipos });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. CREATE IPO
router.post('/', protect, async (req, res) => {
  try {
    const {
      companyName, issueType, status, openDate, closeDate, allotmentDate,
      listingDate, upiBank, mandateStatus, broker, applicantName, applicationRef,
      listingPrice, notes
    } = req.body;
    if (!companyName || !String(companyName).trim()) {
      return res.status(400).json({ message: 'Company name is required' });
    }

    const safeIssueType = VALID_ISSUE_TYPES.includes(issueType) ? issueType : 'Mainboard';
    const safeStatus = VALID_STATUSES.includes(status) ? status : 'Watchlist';
    const safeMandateStatus = VALID_MANDATE_STATUSES.includes(mandateStatus)
      ? mandateStatus
      : (safeStatus === 'Not Allotted' ? 'Revoked / Unblocked' : (safeStatus === 'Allotted' || safeStatus === 'Listed' ? 'Debited' : 'Pending'));
    const safeBroker = VALID_BROKERS.includes(broker) ? broker : 'Groww';
    const derived = computeIpoDerived({ ...req.body, status: safeStatus });

    const ipo = await Ipo.create({
      user: req.user.id,
      companyName: String(companyName).trim().slice(0, 120),
      issueType: safeIssueType,
      status: safeStatus,
      openDate: openDate ? new Date(openDate) : null,
      closeDate: closeDate ? new Date(closeDate) : null,
      allotmentDate: allotmentDate ? new Date(allotmentDate) : null,
      listingDate: listingDate ? new Date(listingDate) : null,
      lotSize: derived.lotSize,
      lotsApplied: derived.lotsApplied,
      bidPrice: derived.bidPrice,
      amountBlocked: derived.amountBlocked,
      upiBank: typeof upiBank === 'string' ? upiBank.trim().slice(0, 60) : '',
      mandateStatus: safeMandateStatus,
      broker: safeBroker,
      applicantName: typeof applicantName === 'string' && applicantName.trim() ? applicantName.trim().slice(0, 60) : 'Self',
      applicationRef: typeof applicationRef === 'string' ? applicationRef.trim().slice(0, 80) : '',
      listingPrice: listingPrice !== undefined && listingPrice !== '' && listingPrice !== null ? Number(listingPrice) : null,
      realizedGainLoss: derived.realizedGainLoss,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 400) : ''
    });

    res.status(201).json(ipo);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 3. UPDATE IPO
router.put('/:id', protect, async (req, res) => {
  try {
    const ipo = await Ipo.findById(req.params.id);
    if (!ipo) return res.status(404).json({ message: 'IPO not found' });
    if (ipo.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const {
      companyName, issueType, status, openDate, closeDate, allotmentDate,
      listingDate, upiBank, mandateStatus, broker, applicantName, applicationRef,
      listingPrice, notes
    } = req.body;
    if (companyName !== undefined) {
      if (!String(companyName).trim()) return res.status(400).json({ message: 'Company name cannot be empty' });
      ipo.companyName = String(companyName).trim().slice(0, 120);
    }
    if (issueType !== undefined && VALID_ISSUE_TYPES.includes(issueType)) ipo.issueType = issueType;
    if (status !== undefined && VALID_STATUSES.includes(status)) {
      ipo.status = status;
      // Auto-sync mandate status when flipping allotment result unless explicitly passed
      if (mandateStatus === undefined) {
        if (status === 'Not Allotted' && (ipo.mandateStatus === 'Approved / Locked' || ipo.mandateStatus === 'Pending')) {
          ipo.mandateStatus = 'Revoked / Unblocked';
        } else if ((status === 'Allotted' || status === 'Listed') && (ipo.mandateStatus === 'Approved / Locked' || ipo.mandateStatus === 'Pending')) {
          ipo.mandateStatus = 'Debited';
        }
      }
    }
    if (mandateStatus !== undefined && VALID_MANDATE_STATUSES.includes(mandateStatus)) {
      ipo.mandateStatus = mandateStatus;
    }
    if (broker !== undefined && VALID_BROKERS.includes(broker)) {
      ipo.broker = broker;
    }
    if (applicantName !== undefined && typeof applicantName === 'string') {
      ipo.applicantName = applicantName.trim().slice(0, 60) || 'Self';
    }
    if (applicationRef !== undefined && typeof applicationRef === 'string') {
      ipo.applicationRef = applicationRef.trim().slice(0, 80);
    }
    if (openDate !== undefined) ipo.openDate = openDate ? new Date(openDate) : null;
    if (closeDate !== undefined) ipo.closeDate = closeDate ? new Date(closeDate) : null;
    if (allotmentDate !== undefined) ipo.allotmentDate = allotmentDate ? new Date(allotmentDate) : null;
    if (listingDate !== undefined) ipo.listingDate = listingDate ? new Date(listingDate) : null;
    if (upiBank !== undefined && typeof upiBank === 'string') ipo.upiBank = upiBank.trim().slice(0, 60);
    if (listingPrice !== undefined) {
      ipo.listingPrice = listingPrice !== '' && listingPrice !== null ? Number(listingPrice) : null;
    }
    if (notes !== undefined && typeof notes === 'string') ipo.notes = notes.trim().slice(0, 400);

    const derived = computeIpoDerived({
      lotSize: req.body.lotSize !== undefined ? req.body.lotSize : ipo.lotSize,
      lotsApplied: req.body.lotsApplied !== undefined ? req.body.lotsApplied : ipo.lotsApplied,
      bidPrice: req.body.bidPrice !== undefined ? req.body.bidPrice : ipo.bidPrice,
      amountBlocked: req.body.amountBlocked !== undefined ? req.body.amountBlocked : ipo.amountBlocked,
      listingPrice: ipo.listingPrice,
      realizedGainLoss: req.body.realizedGainLoss,
      status: ipo.status
    });

    ipo.lotSize = derived.lotSize;
    ipo.lotsApplied = derived.lotsApplied;
    ipo.bidPrice = derived.bidPrice;
    ipo.amountBlocked = derived.amountBlocked;
    ipo.realizedGainLoss = derived.realizedGainLoss;

    await ipo.save();
    res.json(ipo);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. LOG LISTING GAIN/LOSS INTO FINANCE (ACID + CAS race-free)
router.post('/:id/log-gain', protect, async (req, res) => {
  try {
    const result = await withTransaction(async (session) => {
      // Atomic CAS guard prevents double-clicks from ever logging duplicate profit
      const ipo = await Ipo.findOne({ _id: req.params.id, user: req.user.id }).session(session);
      if (!ipo) throw Object.assign(new Error('IPO not found'), { status: 404 });

      if (ipo.realizedGainLoss === null || ipo.realizedGainLoss === undefined || ipo.realizedGainLoss === 0) {
        throw Object.assign(new Error('Enter a listing price or non-zero gain/loss first.'), { status: 400 });
      }
      if (ipo.linkedTransactionId || ipo.gainRecordedManually) {
        throw Object.assign(new Error('Listing gain/loss is already recorded in Finance.'), { status: 409 });
      }

      const claimed = await Ipo.findOneAndUpdate(
        {
          _id: ipo._id,
          user: req.user.id,
          linkedTransactionId: null,
          gainRecordedManually: { $ne: true },
        },
        { $set: { status: 'Listed' } },
        { new: true, session }
      );
      if (!claimed) {
        throw Object.assign(new Error('Listing gain/loss is already recorded in Finance.'), { status: 409 });
      }

      const isProfit = claimed.realizedGainLoss > 0;
      const absAmt = Math.abs(claimed.realizedGainLoss);
      const bankName = (req.body?.bankAccountName || claimed.upiBank || '').trim() || null;

      const [tx] = await Transaction.create(
        [
          {
            user: req.user.id,
            title: `IPO ${isProfit ? 'Listing Gain' : 'Listing Loss'}: ${claimed.companyName}`,
            amount: absAmt,
            amountPaise: toPaise(absAmt),
            type: isProfit ? 'income' : 'expense',
            scope: 'personal',
            category: isProfit ? 'Investment' : 'Other',
            investmentType: 'IPO',
            paymentMode: 'Bank',
            bankAccountName: bankName,
            date: claimed.listingDate || new Date(),
            clientRequestId: `ipo-gain:${claimed._id}`,
          },
        ],
        { session }
      );

      claimed.linkedTransactionId = tx._id;
      await claimed.save({ session });
      return { ipo: claimed, transaction: tx };
    });

    res.json(result);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({ message: 'Listing gain/loss is already recorded in Finance.' });
    }
    res.status(err.status || 500).json({ message: err.message });
  }
});

// 5. DELETE IPO
router.delete('/:id', protect, async (req, res) => {
  try {
    const ipo = await Ipo.findById(req.params.id);
    if (!ipo) return res.status(404).json({ message: 'IPO not found' });
    if (ipo.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    await ipo.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
