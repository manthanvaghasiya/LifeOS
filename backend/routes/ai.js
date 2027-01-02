const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const User = require('../models/User');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const KhataParty = require('../models/KhataParty');
const Project = require('../models/Project');
const BusinessRoutine = require('../models/BusinessRoutine');
const Transaction = require('../models/Transaction');
const AiBrief = require('../models/AiBrief');
const { protect } = require('../middleware/authMiddleware');
const { buildLifeOsAiContext, getIstNow } = require('../services/aiContextService');
const {
  MODEL_CHAIN,
  fingerprintKey,
  encryptString,
  decryptString,
  formatMaskedKey,
  getOrCreatePool,
  getPoolStatus,
  executeWithFailover,
  testSingleKey,
} = require('../services/geminiPool');

const MODEL_ID = MODEL_CHAIN[0];

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { message: 'Too many AI capture requests. Please try again shortly.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const getLocalToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Lightweight DB-backed merchant memory injected into Gemini Quick/Multi-Capture prompts
const getLearnedMerchantHints = async (userId) => {
  try {
    const uid = userId instanceof mongoose.Types.ObjectId ? userId : new mongoose.Types.ObjectId(String(userId));
    const rows = await Transaction.aggregate([
      { $match: { user: uid, type: { $in: ['expense', 'income'] } } },
      { $sort: { date: -1 } },
      { $limit: 300 },
      {
        $group: {
          _id: { $toLower: { $trim: { input: '$title' } } },
          title: { $first: '$title' },
          category: { $first: '$category' },
          paymentMode: { $first: '$paymentMode' },
          bankAccountName: { $first: '$bankAccountName' },
          scope: { $first: '$scope' },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gte: 2 }, category: { $ne: 'Other' } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]);
    if (!rows.length) return '';
    return rows
      .map((r) => `"${r.title}" => cat=${r.category}, mode=${r.paymentMode}${r.bankAccountName ? `(${r.bankAccountName})` : ''}, scope=${r.scope || 'personal'}`)
      .join('; ');
  } catch {
    return '';
  }
};

// Strict Zod schema validating Gemini's JSON output before returning to the frontend
const QuickCaptureSchema = z.object({
  entityType: z.enum(['transaction', 'task', 'habit', 'note']),
  detectedLanguage: z.enum(['en', 'hi', 'hinglish', 'gu', 'mixed']).default('en'),
  confidence: z.number().min(0).max(1).default(0.8),
  summary: z.string().min(1).max(160),

  // Transaction payload fields
  transaction: z.object({
    type: z.enum(['expense', 'income', 'transfer']),
    scope: z.enum(['personal', 'business']),
    amount: z.number().positive(),
    title: z.string().min(1).max(160),
    category: z.string().min(1).max(60),
    paymentMode: z.enum(['Bank', 'Cash', 'Investment']),
    bankAccountName: z.string().nullable(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).nullable().optional(),

  // Task payload fields
  task: z.object({
    title: z.string().min(1).max(200),
    priority: z.enum(['High', 'Medium', 'Low']),
    isUrgent: z.boolean(),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dueTime: z.string().nullable().optional(),
    linkedGoalId: z.string().nullable().optional(),
  }).nullable().optional(),

  // Habit payload fields
  habit: z.object({
    habitId: z.string().nullable().optional(),
    habitTitle: z.string().min(1).max(160),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    value: z.number().nullable().optional(),
    text: z.string().max(300).optional(),
    completed: z.boolean(),
  }).nullable().optional(),

  // Note payload fields
  health: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    waterAddMl: z.number().min(0).max(5000).nullable().optional(),
    sleepHours: z.number().min(0).max(24).nullable().optional(),
    steps: z.number().min(0).max(100000).nullable().optional(),
    workoutMin: z.number().min(0).max(600).nullable().optional(),
    workoutType: z.enum(['Gym', 'Walk', 'Run', 'Yoga', 'Sports', 'Cycle', 'Stretch', 'Other']).nullable().optional(),
    weight: z.number().min(20).max(300).nullable().optional(),
    note: z.string().max(240).optional(),
  }).nullable().optional(),
  routine: z.object({
    routineId: z.string().nullable().optional(),
    routineTitle: z.string().min(1).max(160),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    completed: z.boolean().default(true),
  }).nullable().optional(),
  goal: z.object({
    title: z.string().min(1).max(180),
    type: z.enum(['Short Term', 'Long Term', 'Life Development']).default('Short Term'),
    lifeArea: z.enum([
      'Career & Business', 'Health & Fitness', 'Wealth & Finance', 'Skills & Learning',
      'Communication', 'Mindset & Habits', 'Relationships', 'General',
    ]).optional(),
    deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    notes: z.string().max(260).optional(),
  }).nullable().optional(),
  note: z.object({
    title: z.string().min(1).max(160),
    content: z.string().min(1).max(2000),
    tags: z.array(z.string().max(30)).max(5).optional(),
  }).nullable().optional(),
});

// Subset of JSON Schema accepted by Gemini Interactions response_format
const CAPTURE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    entityType: {
      type: 'string',
      enum: ['transaction', 'task', 'habit', 'note'],
      description: 'Best matching LifeOS record type for the user input.',
    },
    detectedLanguage: {
      type: 'string',
      enum: ['en', 'hi', 'hinglish', 'gu', 'mixed'],
    },
    confidence: {
      type: 'number',
      description: 'Confidence score between 0 and 1.',
    },
    summary: {
      type: 'string',
      description: 'Short 1-line English confirmation preview.',
    },
    transaction: {
      type: ['object', 'null'],
      properties: {
        type: { type: 'string', enum: ['expense', 'income', 'transfer'] },
        scope: { type: 'string', enum: ['personal', 'business'] },
        amount: { type: 'number' },
        title: { type: 'string' },
        category: { type: 'string' },
        paymentMode: { type: 'string', enum: ['Bank', 'Cash', 'Investment'] },
        bankAccountName: { type: ['string', 'null'] },
        date: { type: 'string', description: 'YYYY-MM-DD local date.' },
      },
      required: ['type', 'scope', 'amount', 'title', 'category', 'paymentMode', 'bankAccountName', 'date'],
    },
    task: {
      type: ['object', 'null'],
      properties: {
        title: { type: 'string' },
        priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
        isUrgent: { type: 'boolean' },
        dueDate: { type: 'string', description: 'YYYY-MM-DD local date.' },
        dueTime: { type: ['string', 'null'], description: 'Optional HH:mm or short time label.' },
        linkedGoalId: { type: ['string', 'null'] },
      },
      required: ['title', 'priority', 'isUrgent', 'dueDate'],
    },
    habit: {
      type: ['object', 'null'],
      properties: {
        habitId: { type: ['string', 'null'] },
        habitTitle: { type: 'string' },
        date: { type: 'string', description: 'YYYY-MM-DD local date.' },
        value: { type: ['number', 'null'] },
        text: { type: 'string' },
        completed: { type: 'boolean' },
      },
      required: ['habitTitle', 'date', 'completed'],
    },
    note: {
      type: ['object', 'null'],
      properties: {
        title: { type: 'string' },
        content: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'content'],
    },
  },
  required: ['entityType', 'detectedLanguage', 'confidence', 'summary'],
};

// 1. CHECK AI POOL STATUS (never exposes secrets)
router.get('/status', protect, async (req, res) => {
  try {
    const status = await getPoolStatus(req.user.id);
    res.json(status);
  } catch (err) {
    res.status(500).json({ configured: false, message: err.message });
  }
});

// 1b. LIST MASKED GEMINI API KEYS (auto-failover pool)
router.get('/keys', protect, async (req, res) => {
  try {
    const [pool, status] = await Promise.all([
      getOrCreatePool(req.user.id),
      getPoolStatus(req.user.id),
    ]);
    res.json({
      status,
      keys: (pool.keys || []).map(formatMaskedKey),
    });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to load AI keys.' });
  }
});

// 1c. ADD ONE OR MULTIPLE GEMINI API KEYS (encrypted AES-256-GCM at rest)
router.post('/keys', protect, async (req, res) => {
  try {
    const rawInput = typeof req.body?.apiKeys === 'string'
      ? req.body.apiKeys
      : (typeof req.body?.apiKey === 'string' ? req.body.apiKey : '');
    const label = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 60) : '';

    const parts = rawInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 16);

    if (parts.length === 0) {
      return res.status(400).json({ message: 'Paste at least one valid Gemini API key.' });
    }

    const pool = await getOrCreatePool(req.user.id);
    const existingFps = new Set((pool.keys || []).map((k) => k.fingerprint));

    let added = 0;
    let skipped = 0;
    for (let i = 0; i < parts.length; i += 1) {
      const rawKey = parts[i];
      const fp = fingerprintKey(rawKey);
      if (existingFps.has(fp)) {
        skipped += 1;
        continue;
      }
      const last4 = rawKey.slice(-4);
      pool.keys.push({
        label: parts.length === 1 && label ? label : (label ? `${label} #${i + 1}` : `Gemini ••••${last4}`),
        last4,
        encryptedKey: encryptString(rawKey),
        fingerprint: fp,
      });
      existingFps.add(fp);
      added += 1;
    }

    await pool.save();
    const status = await getPoolStatus(req.user.id);
    res.status(added > 0 ? 201 : 200).json({
      added,
      skipped,
      status,
      keys: (pool.keys || []).map(formatMaskedKey),
    });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to save API key(s).' });
  }
});

// 1d. ENABLE / DISABLE KEY
router.post('/keys/:keyId/toggle', protect, async (req, res) => {
  try {
    const pool = await getOrCreatePool(req.user.id);
    const entry = pool.keys.id(req.params.keyId);
    if (!entry) return res.status(404).json({ message: 'Key not found.' });
    entry.isDisabled = !entry.isDisabled;
    await pool.save();
    res.json({
      status: await getPoolStatus(req.user.id),
      keys: (pool.keys || []).map(formatMaskedKey),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 1e. RESET COOLDOWN / INVALID FLAG ON KEY
router.post('/keys/:keyId/reset', protect, async (req, res) => {
  try {
    const pool = await getOrCreatePool(req.user.id);
    const entry = pool.keys.id(req.params.keyId);
    if (!entry) return res.status(404).json({ message: 'Key not found.' });
    entry.isInvalid = false;
    entry.exhaustedUntil = null;
    entry.consecutive429s = 0;
    entry.lastError = '';
    await pool.save();
    res.json({
      status: await getPoolStatus(req.user.id),
      keys: (pool.keys || []).map(formatMaskedKey),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 1f. TEST SINGLE KEY LIVE
router.post('/keys/:keyId/test', protect, aiLimiter, async (req, res) => {
  try {
    const pool = await getOrCreatePool(req.user.id);
    const entry = pool.keys.id(req.params.keyId);
    if (!entry) return res.status(404).json({ message: 'Key not found.' });
    const rawKey = decryptString(entry.encryptedKey);
    if (!rawKey) return res.status(400).json({ message: 'Stored key could not be decrypted.' });

    const outcome = await testSingleKey(rawKey);
    entry.lastUsedAt = new Date();
    if (outcome.ok) {
      entry.isInvalid = false;
      entry.exhaustedUntil = null;
      entry.consecutive429s = 0;
      entry.lastError = '';
      entry.successCount = (entry.successCount || 0) + 1;
    } else {
      entry.errorCount = (entry.errorCount || 0) + 1;
      entry.lastError = String(outcome.error || '').slice(0, 180);
      if (outcome.kind === 'invalid_key') entry.isInvalid = true;
    }
    await pool.save();

    res.json({
      ...outcome,
      status: await getPoolStatus(req.user.id),
      keys: (pool.keys || []).map(formatMaskedKey),
    });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// 1g. DELETE KEY
router.delete('/keys/:keyId', protect, async (req, res) => {
  try {
    const pool = await getOrCreatePool(req.user.id);
    const entry = pool.keys.id(req.params.keyId);
    if (!entry) return res.status(404).json({ message: 'Key not found.' });
    entry.deleteOne();
    await pool.save();
    res.json({
      status: await getPoolStatus(req.user.id),
      keys: (pool.keys || []).map(formatMaskedKey),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. PARSE MULTILINGUAL NATURAL INPUT INTO STRICT LIFEOS PAYLOAD (multi-key failover!)
router.post('/quick-capture', protect, aiLimiter, async (req, res) => {
  try {
    const poolStatus = await getPoolStatus(req.user.id);
    if (!poolStatus.configured) {
      return res.status(503).json({
        configured: false,
        message: 'No Gemini API keys configured yet. Add one or more keys in Settings → AI Keys for auto-failover.',
      });
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      return res.status(400).json({ message: 'Please enter or speak something to parse.' });
    }
    if (rawText.length > 600) {
      return res.status(400).json({ message: 'Input is too long (max 600 characters).' });
    }

    const todayStr = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.contextDate) ? req.body.contextDate : getLocalToday();
    const preferredMode = ['transaction', 'task', 'any'].includes(req.body?.preferredMode)
      ? req.body.preferredMode
      : 'any';

    // Pull user context so Gemini maps real bank accounts, categories, habits, and goals
    const [user, habits, goals, merchantHints] = await Promise.all([
      User.findById(req.user.id).select('customCategories').lean(),
      Habit.find({ user: req.user.id }).select('_id title trackingType dailyTarget unit').lean(),
      Goal.find({ user: req.user.id, isCompleted: false }).select('_id title type').lean(),
      getLearnedMerchantHints(req.user.id),
    ]);

    const bankAccounts = user?.customCategories?.bankAccounts || [];
    const expenseCategories = [
      'Food', 'Shopping', 'Transport', 'Travel', 'Bills', 'Health',
      'Education', 'Grocery', 'Entertainment', 'Fuel', 'Other',
      ...(user?.customCategories?.expense || []),
    ];
    const incomeCategories = [
      'Salary', 'Business', 'Freelance', 'Investment', 'Gift', 'Rental', 'Other',
      ...(user?.customCategories?.income || []),
    ];

    const systemInstruction = [
      'You are the multilingual Quick-Capture parser for LifeOS (an Indian personal & business OS).',
      'Understand English, Hindi (Devanagari), Hinglish (Romanized Hindi), Gujarati (Gujarati script), and Romanized Gujarati, plus mixed sentences.',
      `Today's local date (IST) is ${todayStr}. Resolve relative dates ("today", "tomorrow", "kal", "aaj", "aavti kale", "parson") accurately to YYYY-MM-DD.`,
      'Classify the input into exactly ONE entityType: "transaction", "task", "habit", or "note", and populate ONLY that matching sub-object (set the other 3 sub-objects to null).',
      preferredMode !== 'any'
        ? `Context hint: the user opened Quick-Capture from the ${preferredMode} modal. Prefer "${preferredMode}" when ambiguous, otherwise pick the clearest entityType.`
        : '',
      'Rules for transaction:',
      '- UPI, GPay, PhonePe, Paytm, Kotak, HDFC, SBI, ICICI, bank transfer, card => paymentMode: "Bank". Cash, rokda, nagad => paymentMode: "Cash".',
      '- Match bankAccountName to one of the user banks when mentioned (or default to the first bank if paymentMode is "Bank" and none specified).',
      '- Default scope to "personal" unless business/client/vendor/office/khata/freelance/invoice words appear, then "business".',
      '- Output clean concise English titles (keep proper nouns/names intact). Amount must be a positive number.',
      `User bank accounts: ${bankAccounts.length ? bankAccounts.join(', ') : '(none configured)'}.`,
      `Expense categories: ${[...new Set(expenseCategories)].join(', ')}.`,
      `Income categories: ${[...new Set(incomeCategories)].join(', ')}.`,
      merchantHints ? `User learned merchant patterns (prefer these exact mappings): ${merchantHints}.` : '',
      'Rules for habit:',
      '- Only match an existing habitId from the list below when the input clearly refers to logging a habit (water/paani/pani, instagram/screen time, workout, reading, etc.).',
      `User habits: ${habits.length ? habits.map((h) => `[id=${h._id}, title="${h.title}", type=${h.trackingType}, target=${h.dailyTarget ?? 'none'}, unit="${h.unit || ''}"]`).join('; ') : '(none)'}.`,
      'Rules for task:',
      '- Set isUrgent true only for urgent/asap/jaldi/turant/important today items. Set priority appropriately.',
      '- Include dueTime (e.g., "11:00 AM") inside both dueTime and the task title if a specific time is mentioned so the time is never lost.',
      `Active goals: ${goals.length ? goals.map((g) => `[id=${g._id}, title="${g.title}"]`).join('; ') : '(none)'}.`,
      'Rules for note:',
      '- Use for reminders without concrete task intent, ideas, lead chat summaries, memos, or "note:/yaad rakhna" phrases.',
    ].filter(Boolean).join('\n');

    const { result: interaction, model: usedModel } = await executeWithFailover(
      req.user.id,
      ({ ai, model }) =>
        ai.interactions.create({
          model,
          store: false,
          system_instruction: systemInstruction,
          input: rawText,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: CAPTURE_JSON_SCHEMA,
          },
        })
    );

    const outputText = interaction?.output_text;
    if (!outputText) {
      return res.status(502).json({ message: 'Gemini returned an empty response. Please try again.' });
    }

    let rawJson;
    try {
      rawJson = JSON.parse(outputText);
    } catch {
      return res.status(502).json({ message: 'Failed to decode structured JSON from Gemini.' });
    }

    const validated = QuickCaptureSchema.safeParse(rawJson);
    if (!validated.success) {
      return res.status(502).json({
        message: 'AI output did not match the expected schema.',
        issues: validated.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    const parsed = validated.data;

    // Ground IDs against real user-owned records so hallucinations can never leak through
    const validHabitIds = new Set(habits.map((h) => String(h._id)));
    const validGoalIds = new Set(goals.map((g) => String(g._id)));

    if (parsed.habit?.habitId && !validHabitIds.has(parsed.habit.habitId)) {
      parsed.habit.habitId = null;
    }
    if (parsed.task?.linkedGoalId && !validGoalIds.has(parsed.task.linkedGoalId)) {
      parsed.task.linkedGoalId = null;
    }
    if (parsed.transaction?.paymentMode === 'Bank' && !parsed.transaction.bankAccountName && bankAccounts.length > 0) {
      parsed.transaction.bankAccountName = bankAccounts[0];
    }

    res.json({
      configured: true,
      model: usedModel || MODEL_ID,
      parsed,
    });
  } catch (err) {
    console.error('AI quick-capture error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'AI parsing failed.' });
  }
});

// Multi-item Quick-Capture Zod schema (parses 1 sentence or note into 1–8 actions across LifeOS)
const MultiItemSchema = z.object({
  entityType: z.enum(['transaction', 'khata', 'task', 'habit', 'health', 'routine', 'goal', 'note']),
  detectedLanguage: z.enum(['en', 'hi', 'hinglish', 'gu', 'mixed']).default('en'),
  confidence: z.number().min(0).max(1).default(0.85),
  summary: z.string().min(1).max(160),
  transaction: z.object({
    type: z.enum(['expense', 'income', 'transfer']),
    scope: z.enum(['personal', 'business']),
    amount: z.number().positive(),
    title: z.string().min(1).max(160),
    category: z.string().min(1).max(60),
    paymentMode: z.enum(['Bank', 'Cash', 'Investment']),
    bankAccountName: z.string().nullable(),
    projectId: z.string().nullable().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).nullable().optional(),
  khata: z.object({
    partyId: z.string().nullable().optional(),
    partyName: z.string().min(1).max(120),
    entryType: z.enum(['receivable', 'payable', 'payment_in', 'payment_out']),
    amount: z.number().positive(),
    recordInFinance: z.boolean().default(true),
    paymentMode: z.enum(['Bank', 'Cash']).default('Bank'),
    bankAccountName: z.string().nullable().optional(),
    note: z.string().max(200).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).nullable().optional(),
  task: z.object({
    title: z.string().min(1).max(200),
    priority: z.enum(['High', 'Medium', 'Low']),
    isUrgent: z.boolean(),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dueTime: z.string().nullable().optional(),
    linkedGoalId: z.string().nullable().optional(),
  }).nullable().optional(),
  habit: z.object({
    habitId: z.string().nullable().optional(),
    habitTitle: z.string().min(1).max(160),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    value: z.number().nullable().optional(),
    text: z.string().max(300).optional(),
    completed: z.boolean(),
  }).nullable().optional(),
  health: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    waterAddMl: z.number().min(0).max(5000).nullable().optional(),
    sleepHours: z.number().min(0).max(24).nullable().optional(),
    steps: z.number().min(0).max(100000).nullable().optional(),
    workoutMin: z.number().min(0).max(600).nullable().optional(),
    workoutType: z.enum(['Gym', 'Walk', 'Run', 'Yoga', 'Sports', 'Cycle', 'Stretch', 'Other']).nullable().optional(),
    weight: z.number().min(20).max(300).nullable().optional(),
    note: z.string().max(240).optional(),
  }).nullable().optional(),
  routine: z.object({
    routineId: z.string().nullable().optional(),
    routineTitle: z.string().min(1).max(160),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    completed: z.boolean().default(true),
  }).nullable().optional(),
  goal: z.object({
    title: z.string().min(1).max(180),
    type: z.enum(['Short Term', 'Long Term', 'Life Development']).default('Short Term'),
    lifeArea: z.enum([
      'Career & Business', 'Health & Fitness', 'Wealth & Finance', 'Skills & Learning',
      'Communication', 'Mindset & Habits', 'Relationships', 'General',
    ]).optional(),
    deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    notes: z.string().max(260).optional(),
  }).nullable().optional(),
  note: z.object({
    title: z.string().min(1).max(160),
    content: z.string().min(1).max(2000),
    tags: z.array(z.string().max(30)).max(5).optional(),
  }).nullable().optional(),
});

const MultiCaptureResponseSchema = z.object({
  items: z.array(MultiItemSchema).min(1).max(8),
});

const MULTI_CAPTURE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      description: '1 to 8 separate LifeOS actions extracted from the user sentence/voice note.',
      items: {
        type: 'object',
        properties: {
          entityType: { type: 'string', enum: ['transaction', 'khata', 'task', 'habit', 'health', 'routine', 'goal', 'note'] },
          detectedLanguage: { type: 'string', enum: ['en', 'hi', 'hinglish', 'gu', 'mixed'] },
          confidence: { type: 'number' },
          summary: { type: 'string' },
          transaction: {
            type: ['object', 'null'],
            properties: {
              type: { type: 'string', enum: ['expense', 'income', 'transfer'] },
              scope: { type: 'string', enum: ['personal', 'business'] },
              amount: { type: 'number' },
              title: { type: 'string' },
              category: { type: 'string' },
              paymentMode: { type: 'string', enum: ['Bank', 'Cash', 'Investment'] },
              bankAccountName: { type: ['string', 'null'] },
              projectId: { type: ['string', 'null'] },
              date: { type: 'string' },
            },
            required: ['type', 'scope', 'amount', 'title', 'category', 'paymentMode', 'bankAccountName', 'date'],
          },
          khata: {
            type: ['object', 'null'],
            properties: {
              partyId: { type: ['string', 'null'] },
              partyName: { type: 'string' },
              entryType: { type: 'string', enum: ['receivable', 'payable', 'payment_in', 'payment_out'] },
              amount: { type: 'number' },
              recordInFinance: { type: 'boolean' },
              paymentMode: { type: 'string', enum: ['Bank', 'Cash'] },
              bankAccountName: { type: ['string', 'null'] },
              note: { type: 'string' },
              date: { type: 'string' },
            },
            required: ['partyName', 'entryType', 'amount', 'recordInFinance', 'paymentMode', 'date'],
          },
          task: {
            type: ['object', 'null'],
            properties: {
              title: { type: 'string' },
              priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
              isUrgent: { type: 'boolean' },
              dueDate: { type: 'string' },
              dueTime: { type: ['string', 'null'] },
              linkedGoalId: { type: ['string', 'null'] },
            },
            required: ['title', 'priority', 'isUrgent', 'dueDate'],
          },
          habit: {
            type: ['object', 'null'],
            properties: {
              habitId: { type: ['string', 'null'] },
              habitTitle: { type: 'string' },
              date: { type: 'string' },
              value: { type: ['number', 'null'] },
              text: { type: 'string' },
              completed: { type: 'boolean' },
            },
            required: ['habitTitle', 'date', 'completed'],
          },
          health: {
            type: ['object', 'null'],
            properties: {
              date: { type: 'string' },
              waterAddMl: { type: ['number', 'null'] },
              sleepHours: { type: ['number', 'null'] },
              steps: { type: ['number', 'null'] },
              workoutMin: { type: ['number', 'null'] },
              workoutType: { type: ['string', 'null'], enum: ['Gym', 'Walk', 'Run', 'Yoga', 'Sports', 'Cycle', 'Stretch', 'Other', null] },
              weight: { type: ['number', 'null'] },
              note: { type: 'string' },
            },
            required: ['date'],
          },
          routine: {
            type: ['object', 'null'],
            properties: {
              routineId: { type: ['string', 'null'] },
              routineTitle: { type: 'string' },
              date: { type: 'string' },
              completed: { type: 'boolean' },
            },
            required: ['routineTitle', 'date', 'completed'],
          },
          goal: {
            type: ['object', 'null'],
            properties: {
              title: { type: 'string' },
              type: { type: 'string', enum: ['Short Term', 'Long Term', 'Life Development'] },
              lifeArea: {
                type: ['string', 'null'],
                enum: [
                  'Career & Business', 'Health & Fitness', 'Wealth & Finance', 'Skills & Learning',
                  'Communication', 'Mindset & Habits', 'Relationships', 'General', null,
                ],
              },
              deadline: { type: ['string', 'null'] },
              notes: { type: 'string' },
            },
            required: ['title', 'type'],
          },
          note: {
            type: ['object', 'null'],
            properties: {
              title: { type: 'string' },
              content: { type: 'string' },
              tags: { type: 'array', items: { type: 'string' } },
            },
            required: ['title', 'content'],
          },
        },
        required: ['entityType', 'detectedLanguage', 'confidence', 'summary'],
      },
    },
  },
  required: ['items'],
};

// 2b. MULTI-ITEM PARSER (splits 1 voice/text sentence into multiple Finance/Khata/Task/Habit/Note actions!)
router.post('/multi-capture', protect, aiLimiter, async (req, res) => {
  try {
    const poolStatus = await getPoolStatus(req.user.id);
    if (!poolStatus.configured) {
      return res.status(503).json({
        configured: false,
        message: 'No Gemini API keys configured yet. Add one or more keys in Settings → AI Keys for auto-failover.',
      });
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      return res.status(400).json({ message: 'Please enter or speak at least one item.' });
    }
    if (rawText.length > 4000) {
      return res.status(400).json({ message: 'Input is too long (max 4000 characters).' });
    }

    const todayStr = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.contextDate) ? req.body.contextDate : getLocalToday();
    const preferredMode = ['transaction', 'task', 'any'].includes(req.body?.preferredMode)
      ? req.body.preferredMode
      : 'any';

    const [user, habits, goals, parties, projects, routines, merchantHints] = await Promise.all([
      User.findById(req.user.id).select('customCategories').lean(),
      Habit.find({ user: req.user.id }).select('_id title trackingType dailyTarget unit').lean(),
      Goal.find({ user: req.user.id, isCompleted: false }).select('_id title').lean(),
      KhataParty.find({ user: req.user.id }).select('_id name partyType').lean(),
      Project.find({ user: req.user.id, status: { $ne: 'completed' } }).select('_id name type').lean(),
      BusinessRoutine.find({ user: req.user.id, kind: 'daily' }).select('_id title category').lean(),
      getLearnedMerchantHints(req.user.id),
    ]);

    const bankAccounts = user?.customCategories?.bankAccounts || [];
    const expenseCategories = [
      'Food', 'Shopping', 'Transport', 'Travel', 'Bills', 'Health',
      'Education', 'Grocery', 'Entertainment', 'Fuel', 'Other',
      ...(user?.customCategories?.expense || []),
    ];
    const incomeCategories = [
      'Salary', 'Business', 'Freelance', 'Investment', 'Gift', 'Rental', 'Other',
      ...(user?.customCategories?.income || []),
    ];

    const systemInstruction = [
      'You are the ultra-fast multilingual Multi-Item Quick-Capture engine for LifeOS (an Indian personal & business OS).',
      'Understand English, Hindi (Devanagari), Hinglish, Gujarati (script & Romanized), and mixed voice transcripts.',
      `Today's local date (IST) is ${todayStr}. Resolve relative dates ("today", "tomorrow", "kal", "aaj", "aavti kale") accurately to YYYY-MM-DD.`,
      'Split the input into 1 to 8 separate actionable items inside `items[]`. Each item must have exactly ONE matching sub-object populated (set the other 7 to null).',
      preferredMode !== 'any'
        ? `Hint: user opened from ${preferredMode} view; prefer "${preferredMode}" when genuinely ambiguous.`
        : '',
      'Rules for transaction:',
      '- UPI, GPay, PhonePe, Paytm, ICICI, JIO, Kotak, HDFC, SBI, bank, card => paymentMode: "Bank". Cash, rokda, nagad => paymentMode: "Cash".',
      '- Match bankAccountName to one of the user banks when mentioned (or default to first bank when paymentMode="Bank").',
      '- If flat/home/interior/electrician/plumber/cement/construction/builder or a project name is mentioned, set projectId to the matching project ID below.',
      `User bank accounts: ${bankAccounts.length ? bankAccounts.join(', ') : '(none)'}.`,
      `Expense categories: ${[...new Set(expenseCategories)].join(', ')}.`,
      `Income categories: ${[...new Set(incomeCategories)].join(', ')}.`,
      merchantHints ? `User learned merchant patterns (prefer these exact mappings): ${merchantHints}.` : '',
      `Active projects: ${projects.length ? projects.map((p) => `[id=${p._id}, name="${p.name}", type=${p.type}]`).join('; ') : '(none)'}.`,
      'Rules for khata (use when user says khata/udhar/baki/gave to <person>/got from <person>/paid <party>):',
      '- "gave 2000 to Ramesh khata" (udhar/receivable) => entryType: "receivable", recordInFinance: false unless "cash/icici/bank/paid" clearly happened.',
      '- "got 5000 from Ramesh" / "Ramesh paid 5000 icici" => entryType: "payment_in", recordInFinance: true.',
      '- "paid 3000 vendor X" => entryType: "payment_out", recordInFinance: true.',
      '- "owe 1000 to X / baki" => entryType: "payable", recordInFinance: false.',
      '- Match partyId from the user Khata parties below when similar; otherwise set partyId: null and put the clean partyName.',
      `Khata parties: ${parties.length ? parties.map((p) => `[id=${p._id}, name="${p.name}", type=${p.partyType}]`).join('; ') : '(none)'}.`,
      'Rules for task:',
      '- Include dueTime (e.g., "11:00 AM") inside dueTime and task title when mentioned.',
      '- Set isUrgent true only for urgent/asap/jaldi/turant.',
      `Active goals: ${goals.length ? goals.map((g) => `[id=${g._id}, title="${g.title}"]`).join('; ') : '(none)'}.`,
      'Rules for habit:',
      `User habits: ${habits.length ? habits.map((h) => `[id=${h._id}, title="${h.title}", type=${h.trackingType}, target=${h.dailyTarget ?? 'none'}, unit="${h.unit || ''}"]`).join('; ') : '(none)'}.`,
      'Rules for health (use for water/paani, sleep/soya, steps/walk, gym/workout duration, body weight):',
      '- "drank 500ml water" / "2 glass pani" (1 glass = 250ml, 1L = 1000ml) => waterAddMl: 500.',
      '- "slept 7.5 hours" => sleepHours: 7.5. "walked 4000 steps" => steps: 4000. "gym 45 min" => workoutMin: 45, workoutType: "Gym". "weight 72.4 kg" => weight: 72.4.',
      'Rules for routine (use when user says completed a daily routine block below):',
      `Daily routine blocks: ${routines.length ? routines.map((r) => `[id=${r._id}, title="${r.title}"]`).join('; ') : '(none)'}.`,
      'Rules for goal (use ONLY when user explicitly says "add goal" / "new goal" / "target by <date>" / "life goal"): ',
      '- Use type="Life Development" for ongoing personal growth without a deadline (e.g., better communication, fitness lifestyle); otherwise "Short Term" or "Long Term".',
      'Rules for note:',
      '- Memos, ideas, lead chat notes, reminders without task intent.',
    ].filter(Boolean).join('\n');

    const { result: interaction, model: usedModel } = await executeWithFailover(
      req.user.id,
      ({ ai, model }) =>
        ai.interactions.create({
          model,
          store: false,
          system_instruction: systemInstruction,
          input: rawText,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: MULTI_CAPTURE_JSON_SCHEMA,
          },
        })
    );

    const outputText = interaction?.output_text;
    if (!outputText) {
      return res.status(502).json({ message: 'Gemini returned an empty response. Please try again.' });
    }

    let rawJson;
    try {
      rawJson = JSON.parse(outputText);
    } catch {
      return res.status(502).json({ message: 'Failed to decode structured JSON from Gemini.' });
    }

    const validated = MultiCaptureResponseSchema.safeParse(rawJson);
    if (!validated.success) {
      return res.status(502).json({
        message: 'AI output did not match the expected multi-capture schema.',
        issues: validated.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    const validHabitIds = new Set(habits.map((h) => String(h._id)));
    const validGoalIds = new Set(goals.map((g) => String(g._id)));
    const validPartyIds = new Set(parties.map((p) => String(p._id)));
    const validProjectIds = new Set(projects.map((p) => String(p._id)));
    const validRoutineIds = new Set(routines.map((r) => String(r._id)));

    const items = validated.data.items.map((item) => {
      if (item.habit?.habitId && !validHabitIds.has(item.habit.habitId)) item.habit.habitId = null;
      if (item.task?.linkedGoalId && !validGoalIds.has(item.task.linkedGoalId)) item.task.linkedGoalId = null;
      if (item.khata?.partyId && !validPartyIds.has(item.khata.partyId)) item.khata.partyId = null;
      if (item.transaction?.projectId && !validProjectIds.has(item.transaction.projectId)) item.transaction.projectId = null;
      if (item.routine?.routineId && !validRoutineIds.has(item.routine.routineId)) item.routine.routineId = null;
      if (item.transaction?.paymentMode === 'Bank' && !item.transaction.bankAccountName && bankAccounts.length > 0) {
        item.transaction.bankAccountName = bankAccounts[0];
      }
      if (item.khata?.paymentMode === 'Bank' && !item.khata.bankAccountName && bankAccounts.length > 0) {
        item.khata.bankAccountName = bankAccounts[0];
      }
      return item;
    });

    res.json({
      configured: true,
      model: usedModel || MODEL_ID,
      items,
    });
  } catch (err) {
    console.error('AI multi-capture error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'AI multi-parsing failed.' });
  }
});

// --- ALLOWLISTED ROUTES FOR AI DEEP-LINKS ---
const ALLOWED_ROUTES = new Set([
  '/',
  '/transactions',
  '/transactions?tab=khata',
  '/transactions?tab=budgets',
  '/transactions?tab=bills',
  '/transactions?tab=transactions',
  '/assets',
  '/assets?tab=sips',
  '/assets?tab=metals',
  '/assets?tab=ipos',
  '/projects',
  '/routine',
  '/routine?tab=tasks',
  '/routine?tab=goals',
  '/habits',
  '/health',
  '/notes',
  '/calendar',
  '/review',
  '/settings',
]);

const sanitizeRoute = (r) => (ALLOWED_ROUTES.has(String(r || '').trim()) ? String(r).trim() : '/');

// --- ASK LIFEOS SCHEMAS ---
const AskResponseSchema = z.object({
  headline: z.string().min(1).max(140),
  answer: z.string().min(1).max(900),
  bullets: z.array(z.string().max(220)).max(6).default([]),
  metrics: z
    .array(
      z.object({
        label: z.string().min(1).max(40),
        value: z.string().min(1).max(40),
        tone: z.enum(['neutral', 'positive', 'negative', 'accent']).default('neutral'),
      })
    )
    .max(4)
    .default([]),
  links: z
    .array(
      z.object({
        label: z.string().min(1).max(40),
        path: z.string().min(1).max(80),
      })
    )
    .max(3)
    .default([]),
});

const ASK_JSON_SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string', description: 'Direct 1-line headline answering the question.' },
    answer: { type: 'string', description: 'Clear concise 1-3 sentence answer using exact numbers from the snapshot.' },
    bullets: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 6 short factual bullet points with exact ₹ values, dates, or names.',
    },
    metrics: {
      type: 'array',
      description: 'Up to 4 compact key metric pills (e.g. Total Spent: ₹12,450).',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
          tone: { type: 'string', enum: ['neutral', 'positive', 'negative', 'accent'] },
        },
        required: ['label', 'value', 'tone'],
      },
    },
    links: {
      type: 'array',
      description: 'Up to 3 relevant LifeOS routes from the allowlist.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          path: { type: 'string' },
        },
        required: ['label', 'path'],
      },
    },
  },
  required: ['headline', 'answer', 'bullets', 'metrics', 'links'],
};

// --- DAILY BRIEF SCHEMAS ---
const BriefResponseSchema = z.object({
  headline: z.string().min(1).max(160),
  bullets: z
    .array(
      z.object({
        text: z.string().min(1).max(200),
        tag: z.string().min(1).max(24).default('Focus'),
        route: z.string().max(80).default('/'),
      })
    )
    .min(1)
    .max(4),
  focusTip: z.string().max(240).default(''),
  tone: z.enum(['positive', 'steady', 'alert']).default('steady'),
});

const BRIEF_JSON_SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string', description: 'Crisp 1-line summary of the morning plan or evening wrap.' },
    bullets: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'Actionable bullet with real numbers/names from snapshot.' },
          tag: { type: 'string', description: 'Short 1-word tag: Tasks, Money, Khata, Habits, Health, SIP, Flat, IPO.' },
          route: { type: 'string', description: 'Matching LifeOS route from allowlist.' },
        },
        required: ['text', 'tag', 'route'],
      },
    },
    focusTip: { type: 'string', description: 'One concise practical coaching nudge for today/tomorrow.' },
    tone: { type: 'string', enum: ['positive', 'steady', 'alert'] },
  },
  required: ['headline', 'bullets', 'focusTip', 'tone'],
};

const generateDailyBrief = async (userId, dateKey, period) => {
  const snapshot = await buildLifeOsAiContext(userId, dateKey);
  const routeList = Array.from(ALLOWED_ROUTES).join(', ');
  const isMorning = period === 'morning';

  const systemInstruction = [
    `You are the personal daily coach inside LifeOS for ${snapshot.meta.userName}.`,
    `Generate a crisp, motivating, grounded ${isMorning ? 'MORNING BRIEF' : 'EVENING WRAP'} for ${dateKey} (IST).`,
    'RULES:',
    '- Use ONLY exact numbers, task titles, habit names, Khata parties, and project names from the JSON snapshot below. Never invent facts.',
    '- Keep every bullet short (under 18 words) and actionable. Use ₹ formatting for Indian rupees.',
    isMorning
      ? '- Morning focus: highlight top pending/overdue tasks, morning habits left, pending SIPs or Khata follow-ups, and today’s liquid balance or budget watch.'
      : '- Evening focus: celebrate what got done today (tasks/habits/health), note today’s spend vs monthly pace, highlight slipped items gently, and suggest 1 clear win for tomorrow morning.',
    `- Pick 3 to 4 bullets max. Only use routes from: ${routeList}`,
    '- Set tone: "positive" if strong momentum, "alert" if overdue urgent items/low balance/budget exceeded, else "steady".',
  ].join('\n');

  const { result: interaction, model } = await executeWithFailover(
    userId,
    ({ ai, model: usedModel }) =>
      ai.interactions.create({
        model: usedModel,
        store: false,
        system_instruction: systemInstruction,
        input: JSON.stringify(snapshot),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BRIEF_JSON_SCHEMA,
        },
      }),
    { tier: 'smart' }
  );

  const outputText = interaction?.output_text;
  if (!outputText) {
    const err = new Error('Gemini returned an empty brief response.');
    err.status = 502;
    throw err;
  }

  let rawJson;
  try {
    rawJson = JSON.parse(outputText);
  } catch {
    const err = new Error('Failed to parse brief JSON from Gemini.');
    err.status = 502;
    throw err;
  }

  const validated = BriefResponseSchema.safeParse(rawJson);
  if (!validated.success) {
    const err = new Error('AI brief did not match expected format.');
    err.status = 502;
    throw err;
  }

  const cleanBullets = validated.data.bullets.map((b) => ({
    text: b.text,
    tag: b.tag,
    route: sanitizeRoute(b.route),
  }));

  const saved = await AiBrief.findOneAndUpdate(
    { user: userId, date: dateKey, period },
    {
      $set: {
        headline: validated.data.headline,
        bullets: cleanBullets,
        focusTip: validated.data.focusTip,
        tone: validated.data.tone,
        model: model || MODEL_ID,
        generatedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  ).lean();

  return saved;
};

// 3. ASK LIFEOS (Natural-language Q&A across real Finance, Khata, Tasks, Habits, Goals, Flat, Health, Assets & Notes)
router.post('/ask', protect, aiLimiter, async (req, res) => {
  try {
    const poolStatus = await getPoolStatus(req.user.id);
    if (!poolStatus.configured) {
      return res.status(503).json({
        configured: false,
        message: 'No Gemini API keys configured yet. Add one in Settings → AI Keys.',
      });
    }

    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question) {
      return res.status(400).json({ message: 'Please enter a question to ask LifeOS.' });
    }
    if (question.length > 500) {
      return res.status(400).json({ message: 'Question is too long (max 500 characters).' });
    }

    const snapshot = await buildLifeOsAiContext(req.user.id, req.body?.contextDate);
    const routeList = Array.from(ALLOWED_ROUTES).join(', ');

    const systemInstruction = [
      `You are "Ask LifeOS", the personal AI analyst for ${snapshot.meta.userName}.`,
      'Understand questions in English, Hindi, Hinglish, or Gujarati. Reply in clean, concise English (matching Indian ₹ formatting like ₹12,450).',
      'STRICT ACCURACY RULES:',
      '- Answer ONLY from the exact pre-computed JSON data snapshot below. Never invent transactions, balances, parties, or habits.',
      '- If something is missing or zero in the snapshot, say so clearly and honestly.',
      '- Keep the answer crisp, practical, and scannable (no fluff).',
      '- Use metrics[] for up to 4 exact headline numbers (with tone: positive/negative/accent/neutral).',
      `- Use links[] for up to 3 relevant routes chosen ONLY from: ${routeList}`,
      '',
      'LIFEOS DATA SNAPSHOT:',
      JSON.stringify(snapshot),
    ].join('\n');

    const { result: interaction, model } = await executeWithFailover(
      req.user.id,
      ({ ai, model: usedModel }) =>
        ai.interactions.create({
          model: usedModel,
          store: false,
          system_instruction: systemInstruction,
          input: question,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: ASK_JSON_SCHEMA,
          },
        }),
      { tier: 'smart' }
    );

    const outputText = interaction?.output_text;
    if (!outputText) {
      return res.status(502).json({ message: 'Gemini returned an empty answer.' });
    }

    let rawJson;
    try {
      rawJson = JSON.parse(outputText);
    } catch {
      return res.status(502).json({ message: 'Failed to decode structured answer from Gemini.' });
    }

    const validated = AskResponseSchema.safeParse(rawJson);
    if (!validated.success) {
      return res.status(502).json({ message: 'AI answer did not match expected format.' });
    }

    const data = validated.data;
    res.json({
      configured: true,
      model: model || MODEL_ID,
      generatedAt: new Date().toISOString(),
      result: {
        ...data,
        links: (data.links || []).map((l) => ({
          label: l.label,
          path: sanitizeRoute(l.path),
        })),
      },
    });
  } catch (err) {
    console.error('AI ask error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'Ask LifeOS failed.' });
  }
});

// 4. GET CACHED DAILY MORNING / EVENING AI BRIEF (generates once per period, caches in MongoDB)
router.get('/daily-brief', protect, async (req, res) => {
  try {
    const ist = getIstNow();
    const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(req.query?.date || '') ? req.query.date : ist.dateKey;
    const period = req.query?.period === 'morning' || req.query?.period === 'evening'
      ? req.query.period
      : (ist.hour >= 18 ? 'evening' : 'morning');

    const cached = await AiBrief.findOne({ user: req.user.id, date: dateKey, period }).lean();
    if (cached) {
      return res.json({ configured: true, cached: true, period, date: dateKey, brief: cached });
    }

    const poolStatus = await getPoolStatus(req.user.id);
    if (!poolStatus.configured) {
      return res.json({
        configured: false,
        cached: false,
        period,
        date: dateKey,
        brief: null,
      });
    }

    const brief = await generateDailyBrief(req.user.id, dateKey, period);
    res.json({ configured: true, cached: false, period, date: dateKey, brief });
  } catch (err) {
    console.error('AI daily-brief error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'Could not load daily brief.' });
  }
});

// 5. FORCE-REFRESH DAILY AI BRIEF
router.post('/daily-brief/refresh', protect, aiLimiter, async (req, res) => {
  try {
    const poolStatus = await getPoolStatus(req.user.id);
    if (!poolStatus.configured) {
      return res.status(503).json({
        configured: false,
        message: 'No Gemini API keys configured yet. Add one in Settings → AI Keys.',
      });
    }

    const ist = getIstNow();
    const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.date || '') ? req.body.date : ist.dateKey;
    const period = req.body?.period === 'morning' || req.body?.period === 'evening'
      ? req.body.period
      : (ist.hour >= 18 ? 'evening' : 'morning');

    const brief = await generateDailyBrief(req.user.id, dateKey, period);
    res.json({ configured: true, cached: false, period, date: dateKey, brief });
  } catch (err) {
    console.error('AI daily-brief refresh error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'Could not refresh daily brief.' });
  }
});

// --- RECEIPT / BILL VISION SCANNER ---
const ReceiptResponseSchema = z.object({
  vendor: z.string().min(1).max(120),
  suggestedTitle: z.string().min(1).max(160),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalAmount: z.number().positive(),
  taxAmount: z.number().min(0).nullable().optional(),
  category: z.string().min(1).max(60),
  scope: z.enum(['personal', 'business']).default('personal'),
  paymentMode: z.enum(['Bank', 'Cash']).default('Bank'),
  bankAccountName: z.string().nullable().optional(),
  projectId: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1).default(0.85),
  lineItems: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        amount: z.number().min(0),
      })
    )
    .max(12)
    .default([]),
  notes: z.string().max(260).optional(),
});

const RECEIPT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    vendor: { type: 'string', description: 'Shop, store, contractor, or vendor name.' },
    suggestedTitle: { type: 'string', description: 'Short clean LifeOS transaction title (max 45 chars).' },
    date: { type: 'string', description: 'YYYY-MM-DD invoice/receipt date.' },
    totalAmount: { type: 'number', description: 'Final payable grand total in INR (positive number).' },
    taxAmount: { type: ['number', 'null'], description: 'GST/tax amount if printed.' },
    category: { type: 'string' },
    scope: { type: 'string', enum: ['personal', 'business'] },
    paymentMode: { type: 'string', enum: ['Bank', 'Cash'] },
    bankAccountName: { type: ['string', 'null'] },
    projectId: { type: ['string', 'null'] },
    confidence: { type: 'number' },
    lineItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          amount: { type: 'number' },
        },
        required: ['name', 'amount'],
      },
    },
    notes: { type: 'string' },
  },
  required: ['vendor', 'suggestedTitle', 'date', 'totalAmount', 'category', 'scope', 'paymentMode', 'confidence', 'lineItems'],
};

const ALLOWED_RECEIPT_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

// 6. RECEIPT / BILL PHOTO & PDF SCANNER (Gemini Vision)
router.post('/scan-receipt', protect, aiLimiter, async (req, res) => {
  try {
    const poolStatus = await getPoolStatus(req.user.id);
    if (!poolStatus.configured) {
      return res.status(503).json({
        configured: false,
        message: 'No Gemini API keys configured yet. Add one in Settings → AI Keys.',
      });
    }

    const rawData = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.trim() : '';
    const rawMime = String(req.body?.mimeType || '').toLowerCase().trim();
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

    if (!rawData || !ALLOWED_RECEIPT_MIMES.has(mimeType)) {
      return res.status(400).json({ message: 'Upload a valid receipt photo (JPG/PNG/WebP) or PDF.' });
    }

    const cleanBase64 = rawData.replace(/^data:[^;]+;base64,/, '');
    if (cleanBase64.length > 4_800_000) {
      return res.status(413).json({ message: 'File is too large (max ~3.5 MB). Try a smaller photo.' });
    }

    const todayStr = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.contextDate) ? req.body.contextDate : getLocalToday();
    const [user, projects] = await Promise.all([
      User.findById(req.user.id).select('customCategories').lean(),
      Project.find({ user: req.user.id, status: { $ne: 'completed' } }).select('_id name type').lean(),
    ]);

    const bankAccounts = user?.customCategories?.bankAccounts || [];
    const expenseCategories = [
      ...new Set([
        'Food', 'Grocery', 'Shopping', 'Transport', 'Fuel', 'Bills', 'Health',
        'Business', 'Travel', 'Education', 'Entertainment', 'Other',
        ...(user?.customCategories?.expense || []),
      ]),
    ];

    const prompt = [
      'You are an accurate Indian bill & receipt scanner for LifeOS.',
      `Today's local date (IST) is ${todayStr}. If the receipt has no readable date, use ${todayStr}.`,
      'Extract the vendor name, final grand total payable (INR), date (YYYY-MM-DD), GST/tax if shown, up to 10 key line items, and clean transaction title.',
      `Pick category strictly from: ${expenseCategories.join(', ')}.`,
      'Payment mode rules: UPI / GPay / PhonePe / Paytm / Card / NEFT / Bank -> "Bank". Cash / Rokda -> "Cash". Default to "Bank".',
      `User banks: ${bankAccounts.length ? bankAccounts.join(', ') : '(none)'}.`,
      'Scope rules: "business" for SaaS, client, office, marketing, hosting, invoice; otherwise "personal".',
      `Active projects (set projectId ONLY if bill clearly relates to construction, flat, hardware, cement, paint, electrical, plumbing, tiles, furniture, interior, or matches a project name): ${projects.length ? projects.map((p) => `[id=${p._id}, name="${p.name}", type=${p.type}]`).join('; ') : '(none)'}.`,
    ].join('\n');

    const mediaPart =
      mimeType === 'application/pdf'
        ? { type: 'document', data: cleanBase64, mime_type: 'application/pdf' }
        : { type: 'image', data: cleanBase64, mime_type: mimeType };

    const { result: interaction, model } = await executeWithFailover(
      req.user.id,
      ({ ai, model: usedModel }) =>
        ai.interactions.create({
          model: usedModel,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: RECEIPT_JSON_SCHEMA,
          },
          input: [{ type: 'text', text: prompt }, mediaPart],
        }),
      { tier: 'smart', timeoutMs: 30000 }
    );

    const outputText = interaction?.output_text;
    if (!outputText) {
      return res.status(502).json({ message: 'Gemini could not read this receipt. Try a clearer photo.' });
    }

    let rawJson;
    try {
      rawJson = JSON.parse(outputText);
    } catch {
      return res.status(502).json({ message: 'Failed to decode receipt JSON from Gemini.' });
    }

    const validated = ReceiptResponseSchema.safeParse(rawJson);
    if (!validated.success) {
      return res.status(502).json({ message: 'Extracted receipt did not match expected format.' });
    }

    const receipt = validated.data;
    const validProjectIds = new Set(projects.map((p) => String(p._id)));
    if (receipt.projectId && !validProjectIds.has(receipt.projectId)) receipt.projectId = null;
    if (receipt.paymentMode === 'Bank' && !receipt.bankAccountName && bankAccounts.length > 0) {
      receipt.bankAccountName = bankAccounts[0];
    }

    res.json({
      configured: true,
      model: model || MODEL_ID,
      receipt,
      projects: projects.map((p) => ({ _id: String(p._id), name: p.name })),
    });
  } catch (err) {
    console.error('AI receipt scan error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'Receipt scanning failed.' });
  }
});

// --- UNIFIED JARVIS 2.0 BRAIN (Actions + Q&A + Mixed + Navigate + Clarify + Multi-Turn Memory) ---
const JarvisResponseSchema = z.object({
  mode: z.enum(['actions', 'answer', 'mixed', 'navigate', 'clarify']),
  detectedLanguage: z.enum(['en', 'hi', 'hinglish', 'gu', 'mixed']).default('en'),
  spokenReply: z.string().min(1).max(320),
  items: z.array(MultiItemSchema).max(8).default([]),
  answer: AskResponseSchema.nullable().optional(),
  navigateTo: z.string().max(80).nullable().optional(),
  clarifyQuestion: z.string().max(240).nullable().optional(),
});

const JARVIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    mode: {
      type: 'string',
      enum: ['actions', 'answer', 'mixed', 'navigate', 'clarify'],
      description: 'Best execution mode: actions (logging only), answer (Q&A only), mixed (both log & answer in one turn), navigate (open a screen), or clarify (genuinely ambiguous critical detail missing).',
    },
    detectedLanguage: { type: 'string', enum: ['en', 'hi', 'hinglish', 'gu', 'mixed'] },
    spokenReply: {
      type: 'string',
      description: 'Natural 1-2 short conversational sentences for voice TTS in the requested reply language. No markdown, bullets, or symbols.',
    },
    items: {
      ...MULTI_CAPTURE_JSON_SCHEMA.properties.items,
      description: '0 to 8 concrete LifeOS actions to save when mode is actions or mixed.',
    },
    answer: {
      type: ['object', 'null'],
      properties: ASK_JSON_SCHEMA.properties,
      required: ASK_JSON_SCHEMA.required,
    },
    navigateTo: { type: ['string', 'null'], description: 'Route from allowlist when mode is navigate.' },
    clarifyQuestion: { type: ['string', 'null'], description: 'Short clarifying question when mode is clarify.' },
  },
  required: ['mode', 'detectedLanguage', 'spokenReply', 'items'],
};

router.post('/jarvis', protect, aiLimiter, async (req, res) => {
  try {
    const poolStatus = await getPoolStatus(req.user.id);
    if (!poolStatus.configured) {
      return res.status(503).json({
        configured: false,
        message: 'No Gemini API keys configured yet. Add one in Settings → AI Keys.',
      });
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) return res.status(400).json({ message: 'Please speak or type a command.' });
    if (rawText.length > 2000) return res.status(400).json({ message: 'Input is too long (max 2000 characters).' });

    const todayStr = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.contextDate) ? req.body.contextDate : getLocalToday();
    const replyLang = ['en-IN', 'hi-IN', 'gu-IN'].includes(req.body?.language) ? req.body.language : 'en-IN';
    const langInstruction =
      replyLang === 'gu-IN'
        ? 'Write spokenReply in natural simple Gujarati (Gujarati script). Keep structured item titles concise in English (proper nouns intact).'
        : replyLang === 'hi-IN'
        ? 'Write spokenReply in natural simple Hindi (Devanagari script). Keep structured item titles concise in English (proper nouns intact).'
        : 'Write spokenReply in natural crisp English (with Indian rupees wording).';

    const rawHistory = Array.isArray(req.body?.conversationHistory) ? req.body.conversationHistory : [];
    const historyTurns = rawHistory
      .slice(-6)
      .map((t) => {
        const userTxt = String(t?.user || '').trim().slice(0, 260);
        const botTxt = String(t?.assistant || '').trim().slice(0, 260);
        if (!userTxt && !botTxt) return '';
        return `User: ${userTxt}\nJarvis: ${botTxt}`;
      })
      .filter(Boolean)
      .join('\n---\n');

    const [snapshot, user, habits, goals, parties, projects, routines, merchantHints] = await Promise.all([
      buildLifeOsAiContext(req.user.id, todayStr),
      User.findById(req.user.id).select('customCategories').lean(),
      Habit.find({ user: req.user.id }).select('_id title trackingType dailyTarget unit').lean(),
      Goal.find({ user: req.user.id, isCompleted: false }).select('_id title').lean(),
      KhataParty.find({ user: req.user.id }).select('_id name partyType').lean(),
      Project.find({ user: req.user.id, status: { $ne: 'completed' } }).select('_id name type').lean(),
      BusinessRoutine.find({ user: req.user.id, kind: 'daily' }).select('_id title category').lean(),
      getLearnedMerchantHints(req.user.id),
    ]);

    const bankAccounts = user?.customCategories?.bankAccounts || [];
    const expenseCategories = [...new Set([
      'Food', 'Shopping', 'Transport', 'Travel', 'Bills', 'Health',
      'Education', 'Grocery', 'Entertainment', 'Fuel', 'Other',
      ...(user?.customCategories?.expense || []),
    ])];
    const incomeCategories = [...new Set([
      'Salary', 'Business', 'Freelance', 'Investment', 'Gift', 'Rental', 'Other',
      ...(user?.customCategories?.income || []),
    ])];
    const routeList = Array.from(ALLOWED_ROUTES).join(', ');

    const systemInstruction = [
      `You are JARVIS, the unified voice & command assistant for ${snapshot.meta.userName}'s LifeOS (Indian personal & business OS).`,
      'Understand English, Hindi, Hinglish, Gujarati (script & Romanized), and mixed voice transcripts.',
      `Today's local date (IST) is ${todayStr}. Resolve relative dates ("today", "tomorrow", "kal", "aaj", "aavti kale") accurately.`,
      langInstruction,
      'Choose the exact best mode:',
      '- "actions": user wants to log/add 1-8 items (expense, income, khata, task, habit, health, routine, goal, note). Populate items[] and set answer=null.',
      '- "answer": user is asking a question about their real data (balances, Khata, spends, habits, tasks, flat, SIPs, IPOs, health, notes). Set items=[] and populate answer{}.',
      '- "mixed": user BOTH logs an action AND asks a question in the same sentence (e.g., "I paid 500 to Rahul, now how much is left?"). Populate BOTH items[] AND answer{}. Factor the new action into spokenReply/answer if helpful!',
      `- "navigate": user only wants to open a page. Pick navigateTo strictly from: ${routeList}. Set items=[] and answer=null.`,
      '- "clarify": ONLY if a critical detail is truly missing (e.g., "paid 500" with zero clue what/who it was for). Ask 1 short question in clarifyQuestion & spokenReply.',
      'MULTI-TURN PRONOUN RULE: Use recent conversation history to resolve pronouns ("he", "she", "him", "that", "same", "usko", "ene", "te"). E.g., if previous turn discussed Kishor and user says "he gave me 500 cash", resolve partyName="Kishor"!',
      'GROUNDING RULES:',
      '- NEVER fabricate numbers, balances, tasks, or names not present in the LIVE SNAPSHOT below.',
      '- Every item in items[] must populate ONLY its matching sub-object (set the other 7 to null).',
      '- UPI/GPay/PhonePe/Paytm/ICICI/JIO/Kotak/HDFC/SBI/bank/card => paymentMode="Bank". Cash/rokda/nagad => paymentMode="Cash".',
      '- Khata: "gave 2000 to X udhar" => entryType="receivable" (recordInFinance=false unless cash/bank clearly changed hands). "X paid me 5000" => "payment_in", recordInFinance=true. "paid vendor X 3000" => "payment_out", recordInFinance=true.',
      '- Health: 1 glass water = 250ml, 1L = 1000ml => waterAddMl. Gym/walk/run duration => workoutMin.',
      `User bank accounts: ${bankAccounts.length ? bankAccounts.join(', ') : '(none)'}.`,
      `Expense categories: ${expenseCategories.join(', ')}.`,
      `Income categories: ${incomeCategories.join(', ')}.`,
      merchantHints ? `Learned merchant patterns: ${merchantHints}.` : '',
      `Khata parties: ${parties.length ? parties.map((p) => `[id=${p._id}, name="${p.name}", type=${p.partyType}]`).join('; ') : '(none)'}.`,
      `Habits: ${habits.length ? habits.map((h) => `[id=${h._id}, title="${h.title}", type=${h.trackingType}]`).join('; ') : '(none)'}.`,
      `Active goals: ${goals.length ? goals.map((g) => `[id=${g._id}, title="${g.title}"]`).join('; ') : '(none)'}.`,
      `Active projects: ${projects.length ? projects.map((p) => `[id=${p._id}, name="${p.name}"]`).join('; ') : '(none)'}.`,
      `Daily routines: ${routines.length ? routines.map((r) => `[id=${r._id}, title="${r.title}"]`).join('; ') : '(none)'}.`,
      historyTurns ? `\nRECENT CONVERSATION:\n${historyTurns}` : '',
      `\nLIVE LIFEOS SNAPSHOT (exact verified numbers):\n${JSON.stringify(snapshot)}`,
    ].filter(Boolean).join('\n');

    const { result: interaction, model: usedModel } = await executeWithFailover(
      req.user.id,
      ({ ai, model }) =>
        ai.interactions.create({
          model,
          store: false,
          system_instruction: systemInstruction,
          input: rawText,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: JARVIS_JSON_SCHEMA,
          },
        }),
      { tier: 'smart' }
    );

    const outputText = interaction?.output_text;
    if (!outputText) return res.status(502).json({ message: 'Jarvis returned an empty response.' });

    let rawJson;
    try {
      rawJson = JSON.parse(outputText);
    } catch {
      return res.status(502).json({ message: 'Failed to decode Jarvis response JSON.' });
    }

    const validated = JarvisResponseSchema.safeParse(rawJson);
    if (!validated.success) {
      return res.status(502).json({
        message: 'Jarvis output did not match expected format.',
        issues: validated.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    const validHabitIds = new Set(habits.map((h) => String(h._id)));
    const validGoalIds = new Set(goals.map((g) => String(g._id)));
    const validPartyIds = new Set(parties.map((p) => String(p._id)));
    const validProjectIds = new Set(projects.map((p) => String(p._id)));
    const validRoutineIds = new Set(routines.map((r) => String(r._id)));

    const data = validated.data;
    const groundedItems = (data.items || []).map((item) => {
      if (item.habit?.habitId && !validHabitIds.has(item.habit.habitId)) item.habit.habitId = null;
      if (item.task?.linkedGoalId && !validGoalIds.has(item.task.linkedGoalId)) item.task.linkedGoalId = null;
      if (item.khata?.partyId && !validPartyIds.has(item.khata.partyId)) item.khata.partyId = null;
      if (item.transaction?.projectId && !validProjectIds.has(item.transaction.projectId)) item.transaction.projectId = null;
      if (item.routine?.routineId && !validRoutineIds.has(item.routine.routineId)) item.routine.routineId = null;
      if (item.transaction?.paymentMode === 'Bank' && !item.transaction.bankAccountName && bankAccounts.length > 0) {
        item.transaction.bankAccountName = bankAccounts[0];
      }
      if (item.khata?.paymentMode === 'Bank' && !item.khata.bankAccountName && bankAccounts.length > 0) {
        item.khata.bankAccountName = bankAccounts[0];
      }
      return item;
    });

    res.json({
      configured: true,
      model: usedModel || MODEL_ID,
      mode: data.mode,
      detectedLanguage: data.detectedLanguage,
      spokenReply: data.spokenReply,
      items: groundedItems,
      answer: data.answer
        ? {
            ...data.answer,
            links: (data.answer.links || []).map((l) => ({ label: l.label, path: sanitizeRoute(l.path) })),
          }
        : null,
      navigateTo: data.navigateTo ? sanitizeRoute(data.navigateTo) : null,
      clarifyQuestion: data.clarifyQuestion || null,
    });
  } catch (err) {
    console.error('AI jarvis error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'Jarvis failed.' });
  }
});

module.exports = router;
