const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const User = require('../models/User');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const KhataParty = require('../models/KhataParty');
const Project = require('../models/Project');
const { protect } = require('../middleware/authMiddleware');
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
    const [user, habits, goals] = await Promise.all([
      User.findById(req.user.id).select('customCategories').lean(),
      Habit.find({ user: req.user.id }).select('_id title trackingType dailyTarget unit').lean(),
      Goal.find({ user: req.user.id, isCompleted: false }).select('_id title type').lean(),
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

// Multi-item Quick-Capture Zod schema (parses 1 sentence into 1–8 actions across LifeOS)
const MultiItemSchema = z.object({
  entityType: z.enum(['transaction', 'khata', 'task', 'habit', 'note']),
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
          entityType: { type: 'string', enum: ['transaction', 'khata', 'task', 'habit', 'note'] },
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
    if (rawText.length > 1000) {
      return res.status(400).json({ message: 'Input is too long (max 1000 characters).' });
    }

    const todayStr = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.contextDate) ? req.body.contextDate : getLocalToday();
    const preferredMode = ['transaction', 'task', 'any'].includes(req.body?.preferredMode)
      ? req.body.preferredMode
      : 'any';

    const [user, habits, goals, parties, projects] = await Promise.all([
      User.findById(req.user.id).select('customCategories').lean(),
      Habit.find({ user: req.user.id }).select('_id title trackingType dailyTarget unit').lean(),
      Goal.find({ user: req.user.id, isCompleted: false }).select('_id title').lean(),
      KhataParty.find({ user: req.user.id }).select('_id name partyType').lean(),
      Project.find({ user: req.user.id, status: { $ne: 'completed' } }).select('_id name type').lean(),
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
      'Split the input into 1 to 8 separate actionable items inside `items[]`. Each item must have exactly ONE matching sub-object populated (set the other 4 to null).',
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

    const items = validated.data.items.map((item) => {
      if (item.habit?.habitId && !validHabitIds.has(item.habit.habitId)) item.habit.habitId = null;
      if (item.task?.linkedGoalId && !validGoalIds.has(item.task.linkedGoalId)) item.task.linkedGoalId = null;
      if (item.khata?.partyId && !validPartyIds.has(item.khata.partyId)) item.khata.partyId = null;
      if (item.transaction?.projectId && !validProjectIds.has(item.transaction.projectId)) item.transaction.projectId = null;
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

module.exports = router;
