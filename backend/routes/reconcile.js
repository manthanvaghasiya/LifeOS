/**
 * Month-End Bank Statement AI Reconciliation (ICICI Bank, Jio Payments Bank & any bank)
 * - PDF statements: extracted natively by Gemini failover pool (inline DocumentContent)
 * - CSV / XLS / XLSX statements: parsed client-side + smartly categorized & matched
 * - Deterministic reconciliation engine flags: Matched, Missing in LifeOS, Mismatch, Extra in LifeOS
 */

const express = require('express');
const router = express.Router();
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');
const { executeWithFailover } = require('../services/geminiPool');

const DEFAULT_EXPENSE_CATS = ['Food', 'Transport', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Business', 'Investment', 'Travel', 'Groceries', 'Other'];
const DEFAULT_INCOME_CATS = ['Salary', 'Client', 'Business', 'Investment', 'Interest', 'Refund', 'Other'];

const STATEMENT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    detectedBank: { type: 'string' },
    transactions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'YYYY-MM-DD' },
          description: { type: 'string' },
          type: { type: 'string', enum: ['expense', 'income'] },
          amount: { type: 'number' },
          suggestedTitle: { type: 'string' },
          suggestedCategory: { type: 'string' },
          suggestedScope: { type: 'string', enum: ['personal', 'business'] },
        },
        required: ['date', 'description', 'type', 'amount', 'suggestedTitle', 'suggestedCategory', 'suggestedScope'],
      },
    },
  },
  required: ['transactions'],
};

const toDateKey = (d) => {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  const ist = new Date(dt.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
};

const dayDiff = (aKey, bKey) => {
  const a = new Date(`${aKey}T00:00:00Z`).getTime();
  const b = new Date(`${bKey}T00:00:00Z`).getTime();
  return Math.round(Math.abs(a - b) / (1000 * 60 * 60 * 24));
};

const normText = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const tokenOverlap = (a, b) => {
  const ta = new Set(normText(a).split(/\s+/).filter((t) => t.length >= 3));
  const tb = normText(b).split(/\s+/).filter((t) => t.length >= 3);
  if (ta.size === 0 || tb.length === 0) return 0;
  let hits = 0;
  for (const tok of tb) if (ta.has(tok)) hits++;
  return hits;
};

// Lightweight heuristic categorization when CSV/Excel is parsed locally (or fallback)
const guessMeta = (desc, type) => {
  const d = String(desc || '').toLowerCase();
  if (type === 'income') {
    if (/interest|int\.pd|int pd/.test(d)) return { title: 'Bank Interest', category: 'Interest', scope: 'personal' };
    if (/refund|reversal|cashback/.test(d)) return { title: 'Refund / Cashback', category: 'Refund', scope: 'personal' };
    if (/salary|payroll/.test(d)) return { title: 'Salary', category: 'Salary', scope: 'personal' };
    if (/client|invoice|upwork|razorpay|stripe|webiox|neft.*ltd|imps/.test(d)) {
      return { title: cleanShortTitle(desc), category: 'Client', scope: 'business' };
    }
    return { title: cleanShortTitle(desc), category: 'Other', scope: 'personal' };
  }

  if (/swiggy|zomato|dominos|cafe|restaurant|hotel|bakery|chai|tea|food|kfc|mcd/.test(d)) {
    return { title: cleanShortTitle(desc), category: 'Food', scope: 'personal' };
  }
  if (/petrol|fuel|hpcl|bpcl|iocl|shell|uber|ola|rapido|metro|irctc|fastag|parking/.test(d)) {
    return { title: cleanShortTitle(desc), category: 'Transport', scope: 'personal' };
  }
  if (/jio|airtel|vi |vodafone|bsnl|electricity|torrent|ugvcl|pgvcl|gas|broadband|billdesk|recharge|netflix|spotify|google|openai|vercel|godaddy|hostinger/.test(d)) {
    const isBiz = /vercel|godaddy|hostinger|openai|aws|meta|linkedin/.test(d);
    return { title: cleanShortTitle(desc), category: isBiz ? 'Business' : 'Bills', scope: isBiz ? 'business' : 'personal' };
  }
  if (/groww|zerodha|icici.*sec|iccl|bse|nse|nippon|mf|sip|mutual|gold|cams|kfintech/.test(d)) {
    return { title: cleanShortTitle(desc), category: 'Investment', scope: 'personal' };
  }
  if (/amazon|flipkart|myntra|meesho|dmart|reliance|blinkit|zepto|instamart|bigbasket/.test(d)) {
    const isGroc = /dmart|blinkit|zepto|instamart|bigbasket/.test(d);
    return { title: cleanShortTitle(desc), category: isGroc ? 'Groceries' : 'Shopping', scope: 'personal' };
  }
  if (/apollo|pharmacy|medplus|hospital|clinic|doctor|lab|1mg|pharmeasy/.test(d)) {
    return { title: cleanShortTitle(desc), category: 'Health', scope: 'personal' };
  }
  return { title: cleanShortTitle(desc), category: 'Other', scope: 'personal' };
};

const cleanShortTitle = (desc) => {
  const s = String(desc || '')
    .replace(/^(UPI|IMPS|NEFT|RTGS|POS|ATM|ACH|BIL|MMT|INF)[/\s:-]+/i, '')
    .replace(/\b\d{6,}\b/g, '')
    .replace(/[@#]\S+/g, '')
    .replace(/[|/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return 'Bank Transaction';
  return s.slice(0, 48).replace(/\b\w/g, (c) => c.toUpperCase());
};

const safeJsonParse = (text) => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const match = String(text).match(/\{[\s\S]*\}/);
    if (match) {
      try { return JSON.parse(match[0]); } catch { return null; }
    }
    return null;
  }
};

const BATCH_CAT_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          idx: { type: 'number' },
          title: { type: 'string' },
          category: { type: 'string' },
          scope: { type: 'string', enum: ['personal', 'business'] },
        },
        required: ['idx', 'title', 'category', 'scope'],
      },
    },
  },
  required: ['items'],
};

// Best-effort AI batch categorization for CSV/Excel rows where regex fell back to "Other"
const aiRefineOtherRows = async (userId, rows, expCats, incCats) => {
  const candidates = rows
    .map((r, idx) => ({ idx, r }))
    .filter(({ r }) => r.suggestedCategory === 'Other')
    .slice(0, 60);
  if (candidates.length === 0) return { rows, modelUsed: null };

  const compactInput = candidates.map(({ idx, r }) => ({
    idx,
    type: r.type,
    amount: r.amount,
    desc: String(r.description || '').slice(0, 100),
  }));

  const prompt = [
    'Categorize these Indian bank statement transactions accurately into clean short titles, categories, and scope.',
    `Expense categories: ${expCats.join(', ')}`,
    `Income categories: ${incCats.join(', ')}`,
    'Scope: "business" for clients, Upwork, hosting, domains, ads, invoices, SaaS; else "personal".',
    'Keep idx unchanged for every entry.',
    JSON.stringify(compactInput),
  ].join('\n');

  try {
    const { result, model } = await executeWithFailover(
      userId,
      ({ ai, model: activeModel }) =>
        ai.interactions.create({
          model: activeModel,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: BATCH_CAT_SCHEMA,
          },
          input: prompt,
        }),
      { timeoutMs: 20000 }
    );
    const parsed = safeJsonParse(result?.output_text);
    const map = new Map();
    if (Array.isArray(parsed?.items)) {
      for (const it of parsed.items) {
        if (typeof it?.idx === 'number') map.set(it.idx, it);
      }
    }
    const nextRows = rows.map((r, idx) => {
      const hit = map.get(idx);
      if (!hit) return r;
      const validCats = r.type === 'income' ? incCats : expCats;
      const cat = validCats.includes(hit.category) ? hit.category : hit.category || r.suggestedCategory;
      return {
        ...r,
        suggestedTitle: String(hit.title || r.suggestedTitle).trim().slice(0, 60) || r.suggestedTitle,
        suggestedCategory: String(cat).trim().slice(0, 50) || r.suggestedCategory,
        suggestedScope: hit.scope === 'business' ? 'business' : 'personal',
      };
    });
    return { rows: nextRows, modelUsed: model };
  } catch {
    return { rows, modelUsed: null };
  }
};

// Reconcile extracted bank statement lines against MongoDB Transaction records
const runReconciliation = (statementTxns, lifeosTxns, bankName) => {
  const normalizedBank = String(bankName || '').trim().toLowerCase();
  const bankMatches = (tx) => {
    if (!normalizedBank) return true;
    const tb = String(tx.bankAccountName || '').trim().toLowerCase();
    if (!tb) return false;
    return tb.includes(normalizedBank) || normalizedBank.includes(tb);
  };

  // Deduplicate exact statement rows with same date+amount+type+description? Keep real repeat buys (e.g. 2 coffees)
  const usedLifeosIds = new Set();
  const matched = [];
  const mismatches = [];
  const missing = [];

  // Sort deterministically by date ascending
  const sortedStmt = [...statementTxns].sort((a, b) => a.date.localeCompare(b.date));

  for (let idx = 0; idx < sortedStmt.length; idx++) {
    const st = sortedStmt[idx];
    const stAmount = Math.round(Number(st.amount) * 100) / 100;

    // 1. Try exact match: same type (or transfer matching debit/credit), amount within ₹1, date within ±3 days
    let bestExact = null;
    let bestExactScore = Infinity;

    for (const tx of lifeosTxns) {
      if (usedLifeosIds.has(String(tx._id))) continue;
      const txTypeMatches =
        tx.type === st.type ||
        (tx.type === 'transfer' && ((st.type === 'expense' && bankMatches(tx)) || st.type === 'income'));
      if (!txTypeMatches) continue;

      const amtDiff = Math.abs(Number(tx.amount) - stAmount);
      if (amtDiff > 1.01) continue;

      const txDateKey = toDateKey(tx.date);
      if (!txDateKey) continue;
      const dDiff = dayDiff(st.date, txDateKey);
      if (dDiff > 3) continue;

      const bankPenalty = bankMatches(tx) ? 0 : 1.5;
      const score = dDiff + amtDiff * 0.5 + bankPenalty;
      if (score < bestExactScore) {
        bestExactScore = score;
        bestExact = { tx, txDateKey, dDiff, amtDiff };
      }
    }

    if (bestExact) {
      usedLifeosIds.add(String(bestExact.tx._id));
      matched.push({
        id: `m-${idx}`,
        statement: st,
        lifeos: {
          _id: bestExact.tx._id,
          title: bestExact.tx.title,
          amount: bestExact.tx.amount,
          type: bestExact.tx.type,
          category: bestExact.tx.category,
          scope: bestExact.tx.scope,
          bankAccountName: bestExact.tx.bankAccountName,
          date: bestExact.txDateKey,
        },
        dateDiffDays: bestExact.dDiff,
        amountDiff: Math.round((stAmount - bestExact.tx.amount) * 100) / 100,
      });
      continue;
    }

    // 2. Try mismatch check: same type, within ±4 days, small amount diff OR strong narration match
    let bestMismatch = null;
    for (const tx of lifeosTxns) {
      if (usedLifeosIds.has(String(tx._id))) continue;
      if (tx.type !== st.type) continue;
      const txDateKey = toDateKey(tx.date);
      if (!txDateKey) continue;
      const dDiff = dayDiff(st.date, txDateKey);
      if (dDiff > 4) continue;

      const amtDiff = Math.abs(Number(tx.amount) - stAmount);
      const pctDiff = stAmount > 0 ? amtDiff / stAmount : 1;
      const overlap = tokenOverlap(`${st.description} ${st.suggestedTitle}`, tx.title);

      if ((amtDiff <= 500 && pctDiff <= 0.15) || overlap >= 2) {
        bestMismatch = { tx, txDateKey, dDiff, amtDiff };
        break;
      }
    }

    if (bestMismatch) {
      usedLifeosIds.add(String(bestMismatch.tx._id));
      mismatches.push({
        id: `mm-${idx}`,
        statement: st,
        lifeos: {
          _id: bestMismatch.tx._id,
          title: bestMismatch.tx.title,
          amount: bestMismatch.tx.amount,
          type: bestMismatch.tx.type,
          category: bestMismatch.tx.category,
          scope: bestMismatch.tx.scope,
          bankAccountName: bestMismatch.tx.bankAccountName,
          date: bestMismatch.txDateKey,
        },
        dateDiffDays: bestMismatch.dDiff,
        amountDiff: Math.round((stAmount - bestMismatch.tx.amount) * 100) / 100,
      });
      continue;
    }

    // 3. Otherwise missing in LifeOS!
    missing.push({
      id: `miss-${idx}`,
      ...st,
      amount: stAmount,
      bankAccountName: bankName || '',
    });
  }

  // 4. Find extra entries in LifeOS (recorded on this bank inside statement's exact date range, not in PDF/CSV)
  const dates = sortedStmt.map((s) => s.date).filter(Boolean).sort();
  const minDate = dates[0];
  const maxDate = dates[dates.length - 1];

  const extras = lifeosTxns
    .filter((tx) => {
      if (usedLifeosIds.has(String(tx._id))) return false;
      if (tx.excludeFromBalance) return false;
      if (tx.paymentMode !== 'Bank') return false;
      if (normalizedBank && tx.bankAccountName && !bankMatches(tx)) return false;
      const txDateKey = toDateKey(tx.date);
      if (!txDateKey || !minDate || !maxDate) return false;
      return txDateKey >= minDate && txDateKey <= maxDate;
    })
    .map((tx) => ({
      _id: tx._id,
      title: tx.title,
      amount: tx.amount,
      type: tx.type,
      category: tx.category,
      scope: tx.scope,
      bankAccountName: tx.bankAccountName,
      date: toDateKey(tx.date),
    }));

  const stmtDebit = Math.round(sortedStmt.filter((s) => s.type === 'expense').reduce((a, b) => a + b.amount, 0) * 100) / 100;
  const stmtCredit = Math.round(sortedStmt.filter((s) => s.type === 'income').reduce((a, b) => a + b.amount, 0) * 100) / 100;

  return {
    dateRange: { from: minDate || '', to: maxDate || '' },
    summary: {
      totalStatementRows: sortedStmt.length,
      matchedCount: matched.length,
      mismatchCount: mismatches.length,
      missingCount: missing.length,
      extraCount: extras.length,
      statementDebit: stmtDebit,
      statementCredit: stmtCredit,
      missingTotal: Math.round(missing.reduce((a, b) => a + b.amount, 0) * 100) / 100,
    },
    matched,
    mismatches,
    missing,
    extras,
  };
};

// @route   POST /api/reconcile/analyze
// @desc    Parse bank statement (PDF via Gemini AI, or CSV/XLS rows) & reconcile against LifeOS Transactions
// @access  Private
router.post('/analyze', protect, async (req, res) => {
  try {
    const bankName = String(req.body?.bankName || 'ICICI').trim().slice(0, 40);
    const pdfBase64 = typeof req.body?.pdfBase64 === 'string' ? req.body.pdfBase64.trim() : '';
    const statementRows = Array.isArray(req.body?.statementRows) ? req.body.statementRows : [];
    const fileName = String(req.body?.fileName || 'statement').slice(0, 120);

    let extracted = [];
    let aiModelUsed = null;
    let detectedBank = bankName;

    const user = await User.findById(req.user.id).select('customCategories').lean();
    const expCats = [...new Set([...DEFAULT_EXPENSE_CATS, ...(user?.customCategories?.expense || [])])];
    const incCats = [...new Set([...DEFAULT_INCOME_CATS, ...(user?.customCategories?.income || [])])];

    if (pdfBase64) {
      const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/, '');
      if (cleanBase64.length > 4_600_000) {
        return res.status(413).json({
          message: 'PDF is too large (max ~3 MB). Split by month or export CSV/Excel from your bank app.',
        });
      }

      const prompt = [
        `You are a strict Indian bank statement parser for LifeOS (Bank hint: ${bankName}, File: ${fileName}).`,
        'Extract EVERY real transaction row from this monthly bank statement PDF (ICICI Bank, Jio Payments Bank, HDFC, SBI, etc.).',
        'Rules:',
        '- Ignore Opening Balance, Closing Balance, Total rows, headers, disclaimers, and personal info (PAN/mobile/address).',
        '- Debit / Withdrawal / Paid / Dr -> type: "expense". Credit / Deposit / Received / Cr -> type: "income".',
        '- Convert dates strictly to YYYY-MM-DD (Indian statements use DD-MM-YYYY or DD/MM/YYYY).',
        '- amount must be a positive number (no commas, no ₹ symbol).',
        `- suggestedCategory for expense should pick from: ${expCats.join(', ')}.`,
        `- suggestedCategory for income should pick from: ${incCats.join(', ')}.`,
        '- suggestedTitle should be a short clean human-readable name (e.g. "Swiggy", "Jio Recharge", "Hindustan Copper", "Client Payment", max 45 chars).',
        '- suggestedScope: "business" for client payments, SaaS hosting, LinkedIn, Upwork, invoices; otherwise "personal".',
      ].join('\n');

      try {
        const { result, model } = await executeWithFailover(
          req.user.id,
          async ({ ai, model: activeModel }) =>
            ai.interactions.create({
              model: activeModel,
              store: false,
              response_format: STATEMENT_JSON_SCHEMA,
              input: [
                { type: 'text', text: prompt },
                { type: 'document', data: cleanBase64, mime_type: 'application/pdf' },
              ],
            }),
          { timeoutMs: 50000 }
        );

        aiModelUsed = model;
        const parsed = safeJsonParse(result?.output_text);
        if (!parsed || !Array.isArray(parsed.transactions)) {
          return res.status(422).json({
            message: 'AI could not read transactions from this PDF. If it is password-protected, unlock it first or upload CSV/Excel.',
          });
        }
        if (parsed.detectedBank) detectedBank = String(parsed.detectedBank).slice(0, 40);
        extracted = parsed.transactions
          .filter((t) => t && /^\d{4}-\d{2}-\d{2}$/.test(t.date) && Number(t.amount) > 0 && ['expense', 'income'].includes(t.type))
          .map((t) => ({
            date: t.date,
            description: String(t.description || '').slice(0, 200),
            type: t.type,
            amount: Math.round(Number(t.amount) * 100) / 100,
            suggestedTitle: String(t.suggestedTitle || cleanShortTitle(t.description)).slice(0, 80),
            suggestedCategory: String(t.suggestedCategory || 'Other').slice(0, 50),
            suggestedScope: t.suggestedScope === 'business' ? 'business' : 'personal',
          }));
      } catch (err) {
        return res.status(err.status || 502).json({
          message: err.message || 'AI failed to parse the PDF. Try uploading CSV/Excel or check Settings → AI Keys.',
        });
      }
    } else if (statementRows.length > 0) {
      extracted = statementRows
        .filter((r) => r && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || '')) && Number(r.amount) > 0 && ['expense', 'income'].includes(r.type))
        .slice(0, 600)
        .map((r) => {
          const g = guessMeta(r.description, r.type);
          return {
            date: String(r.date),
            description: String(r.description || '').slice(0, 200),
            type: r.type,
            amount: Math.round(Number(r.amount) * 100) / 100,
            suggestedTitle: g.title,
            suggestedCategory: g.category,
            suggestedScope: g.scope,
          };
        });

      const refined = await aiRefineOtherRows(req.user.id, extracted, expCats, incCats);
      extracted = refined.rows;
      if (refined.modelUsed) aiModelUsed = refined.modelUsed;
    } else {
      return res.status(400).json({ message: 'Please upload a PDF, CSV, or Excel bank statement.' });
    }

    if (extracted.length === 0) {
      return res.status(422).json({
        message: 'No valid transactions were found in this statement.',
      });
    }

    // Fetch LifeOS transactions covering statement date range ± 5 days
    const sortedDates = extracted.map((e) => e.date).sort();
    const minStart = new Date(`${sortedDates[0]}T00:00:00.000Z`);
    minStart.setUTCDate(minStart.getUTCDate() - 5);
    const maxEnd = new Date(`${sortedDates[sortedDates.length - 1]}T23:59:59.999Z`);
    maxEnd.setUTCDate(maxEnd.getUTCDate() + 5);

    const lifeosTxns = await Transaction.find({
      user: req.user.id,
      date: { $gte: minStart, $lte: maxEnd },
    }).lean();

    const reconciliation = runReconciliation(extracted, lifeosTxns, bankName || detectedBank);

    res.json({
      bankName: bankName || detectedBank,
      detectedBank,
      fileName,
      aiModelUsed,
      ...reconciliation,
    });
  } catch (err) {
    console.error('[RECONCILE] analyze error:', err.message);
    res.status(500).json({ message: 'Failed to analyze bank statement.' });
  }
});

// @route   POST /api/reconcile/import-missing
// @desc    Bulk-add selected missing bank transactions into LifeOS with duplicate guard
// @access  Private
router.post('/import-missing', protect, async (req, res) => {
  try {
    const items = Array.isArray(req.body?.transactions) ? req.body.transactions : [];
    if (items.length === 0) {
      return res.status(400).json({ message: 'No transactions selected.' });
    }
    if (items.length > 300) {
      return res.status(400).json({ message: 'Import up to 300 transactions at a time.' });
    }

    let inserted = 0;
    let skipped = 0;

    for (const item of items) {
      const amount = Math.round((Number(item?.amount) || 0) * 100) / 100;
      const type = item?.type === 'income' ? 'income' : 'expense';
      const dateStr = String(item?.date || '');
      const title = String(item?.title || item?.suggestedTitle || '').trim().slice(0, 160);
      if (!title || !(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        skipped++;
        continue;
      }

      const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
      const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);
      const dup = await Transaction.findOne({
        user: req.user.id,
        type,
        amount,
        title,
        date: { $gte: dayStart, $lte: dayEnd },
      }).lean();

      if (dup) {
        skipped++;
        continue;
      }

      await Transaction.create({
        user: req.user.id,
        title,
        amount,
        type,
        scope: item?.scope === 'business' ? 'business' : 'personal',
        category: String(item?.category || item?.suggestedCategory || 'Other').trim().slice(0, 60) || 'Other',
        paymentMode: 'Bank',
        bankAccountName: String(item?.bankAccountName || '').trim().slice(0, 60) || null,
        date: new Date(`${dateStr}T12:00:00.000Z`),
        createdAt: new Date(),
      });
      inserted++;
    }

    const transactions = await Transaction.find({ user: req.user.id }).sort({ date: -1 });
    res.json({ inserted, skipped, transactions });
  } catch (err) {
    console.error('[RECONCILE] import-missing error:', err.message);
    res.status(500).json({ message: 'Failed to import selected transactions.' });
  }
});

// @route   GET /api/reconcile/audit
// @desc    Smart Finance Audit: duplicates, spend spikes vs 3-mo avg, recurring charges & "Other" count
// @access  Private
router.get('/audit', protect, async (req, res) => {
  try {
    const txns = await Transaction.find({ user: req.user.id }).sort({ date: -1 }).lean();
    const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const thisMonth = istNow.toISOString().slice(0, 7);
    const prevMonths = [1, 2, 3].map((offset) => {
      const d = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth() - offset, 1));
      return d.toISOString().slice(0, 7);
    });

    const duplicates = [];
    const seenPairs = new Set();
    const recent = txns.slice(0, 400);
    for (let i = 0; i < recent.length; i += 1) {
      const a = recent[i];
      if (a.type === 'transfer') continue;
      const aKey = toDateKey(a.date);
      if (!aKey) continue;
      for (let j = i + 1; j < recent.length; j += 1) {
        const b = recent[j];
        if (b.type !== a.type) continue;
        if (Math.abs((Number(a.amount) || 0) - (Number(b.amount) || 0)) > 0.01) continue;
        const bKey = toDateKey(b.date);
        if (!bKey) continue;
        const dDiff = dayDiff(aKey, bKey);
        if (dDiff > 1) break;
        const na = normText(a.title);
        const nb = normText(b.title);
        if (na && nb && (na === nb || tokenOverlap(a.title, b.title) >= 1)) {
          const pairId = `${a._id}_${b._id}`;
          if (!seenPairs.has(pairId)) {
            seenPairs.add(pairId);
            duplicates.push({
              id: pairId,
              amount: a.amount,
              type: a.type,
              dateDiffDays: dDiff,
              a: { _id: a._id, title: a.title, date: aKey, category: a.category, mode: a.bankAccountName || a.paymentMode },
              b: { _id: b._id, title: b.title, date: bKey, category: b.category, mode: b.bankAccountName || b.paymentMode },
            });
          }
        }
      }
    }

    const invSet = new Set(['Investment', 'SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto']);
    const curCat = {};
    const prevCat = {};
    const recurringMap = new Map();

    for (const t of txns) {
      if (t.type !== 'expense' || t.excludeFromBalance || t.isCapex || t.projectId || invSet.has(t.category) || t.investmentType) continue;
      const dk = toDateKey(t.date);
      if (!dk) continue;
      const mk = dk.slice(0, 7);
      const amt = Number(t.amount) || 0;
      const cat = t.category || 'Other';

      if (mk === thisMonth) curCat[cat] = (curCat[cat] || 0) + amt;
      else if (prevMonths.includes(mk)) prevCat[cat] = (prevCat[cat] || 0) + amt;

      const normTitle = normText(t.title);
      if (normTitle.length >= 3) {
        const entry = recurringMap.get(normTitle) || { title: t.title, months: new Set(), amounts: [], category: cat };
        entry.months.add(mk);
        entry.amounts.push(amt);
        recurringMap.set(normTitle, entry);
      }
    }

    const spikes = [];
    for (const [cat, curTotal] of Object.entries(curCat)) {
      const avg3 = (prevCat[cat] || 0) / 3;
      if (avg3 >= 200 && curTotal > avg3 * 1.35 && curTotal - avg3 >= 500) {
        spikes.push({
          category: cat,
          thisMonth: Math.round(curTotal),
          avg3Months: Math.round(avg3),
          deltaPct: Math.round(((curTotal - avg3) / avg3) * 100),
        });
      }
    }
    spikes.sort((a, b) => b.deltaPct - a.deltaPct);

    const recurring = [];
    for (const entry of recurringMap.values()) {
      if (entry.months.size >= 2) {
        const avgAmt = entry.amounts.reduce((s, x) => s + x, 0) / entry.amounts.length;
        recurring.push({
          title: entry.title,
          category: entry.category,
          monthsCount: entry.months.size,
          avgAmount: Math.round(avgAmt),
        });
      }
    }
    recurring.sort((a, b) => b.monthsCount - a.monthsCount || b.avgAmount - a.avgAmount);

    const otherCount = txns.filter((t) => (t.category || 'Other') === 'Other' && t.type !== 'transfer').length;

    res.json({
      thisMonth,
      otherCount,
      duplicates: duplicates.slice(0, 12),
      spikes: spikes.slice(0, 8),
      recurring: recurring.slice(0, 10),
    });
  } catch (err) {
    console.error('[RECONCILE] audit error:', err.message);
    res.status(500).json({ message: 'Failed to run finance audit.' });
  }
});

// @route   POST /api/reconcile/recategorize-other
// @desc    Preview or apply AI category fixes for "Other" transactions
// @access  Private
router.post('/recategorize-other', protect, async (req, res) => {
  try {
    const action = req.body?.action === 'apply' ? 'apply' : 'preview';

    if (action === 'apply') {
      const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
      if (updates.length === 0) {
        return res.status(400).json({ message: 'No updates selected.' });
      }
      const ops = [];
      for (const u of updates.slice(0, 100)) {
        const id = String(u?.id || '');
        const category = String(u?.category || '').trim().slice(0, 60);
        const scope = u?.scope === 'business' ? 'business' : 'personal';
        if (!id || !category) continue;
        ops.push({
          updateOne: {
            filter: { _id: id, user: req.user.id },
            update: { $set: { category, scope } },
          },
        });
      }
      const bulkRes = ops.length > 0 ? await Transaction.bulkWrite(ops, { ordered: false }) : { modifiedCount: 0 };
      const updatedCount = bulkRes.modifiedCount || 0;
      const transactions = await Transaction.find({ user: req.user.id, deletedAt: null }).sort({ date: -1 });
      return res.json({ updatedCount, transactions });
    }

    const user = await User.findById(req.user.id).select('customCategories').lean();
    const expCats = [...new Set([...DEFAULT_EXPENSE_CATS, ...(user?.customCategories?.expense || [])])];
    const incCats = [...new Set([...DEFAULT_INCOME_CATS, ...(user?.customCategories?.income || [])])];

    const others = await Transaction.find({
      user: req.user.id,
      category: 'Other',
      type: { $in: ['expense', 'income'] },
    })
      .sort({ date: -1 })
      .limit(40)
      .lean();

    if (others.length === 0) {
      return res.json({ suggestions: [], modelUsed: null });
    }

    const rows = others.map((t) => {
      const g = guessMeta(t.title, t.type);
      return {
        id: String(t._id),
        title: t.title,
        description: t.title,
        type: t.type,
        amount: t.amount,
        date: toDateKey(t.date),
        currentCategory: 'Other',
        suggestedTitle: t.title,
        suggestedCategory: g.category,
        suggestedScope: g.scope,
      };
    });

    const refined = await aiRefineOtherRows(req.user.id, rows, expCats, incCats);
    const suggestions = refined.rows
      .filter((r) => r.suggestedCategory && r.suggestedCategory !== 'Other')
      .map((r) => ({
        id: r.id,
        title: r.title,
        type: r.type,
        amount: r.amount,
        date: r.date,
        currentCategory: 'Other',
        suggestedCategory: r.suggestedCategory,
        suggestedScope: r.suggestedScope,
      }));

    res.json({
      totalOtherScanned: others.length,
      suggestions,
      modelUsed: refined.modelUsed,
    });
  } catch (err) {
    console.error('[RECONCILE] recategorize-other error:', err.message);
    res.status(500).json({ message: 'Failed to categorize Other transactions.' });
  }
});

module.exports = router;
