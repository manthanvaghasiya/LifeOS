/**
 * Resilient Multi-Key Gemini AI Pool (upgraded beyond CRM's geminiHelper.js):
 * - AES-256-GCM encrypted keys at rest (never plaintext in MongoDB, never leaked in API)
 * - No 4-key cap: rotates across ALL healthy keys (user pool + env GEMINI_API_KEYS / GEMINI_API_KEY)
 * - Smart exponential cooldown: RPM 429 (60s -> 5m -> 15m -> 1h), daily quota (until next day),
 *   transient 503/500 (30s soft cooldown, never permanently kills a healthy key)
 * - Model fallback chain: gemini-3.1-flash-lite -> gemini-2.5-flash-lite -> gemini-2.5-flash
 * - Per-attempt timeout guard (12s) so a hung request immediately fails over to the next key
 */

const crypto = require('crypto');
const AiKeyPool = require('../models/AiKeyPool');
const { encryptString, decryptString } = require('./googleCalendarService');

const MODEL_CHAIN = [
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
];
const SMART_MODEL_CHAIN = [
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
];
const ATTEMPT_TIMEOUT_MS = 12000;
const SMART_TIMEOUT_MS = 20000;

let genAiModulePromise = null;
const getGoogleGenAI = async () => {
  if (!genAiModulePromise) {
    genAiModulePromise = import('@google/genai');
  }
  const mod = await genAiModulePromise;
  return mod.GoogleGenAI;
};

// In-memory runtime state for env keys (not tied to a DB subdocument)
const envKeyRuntime = new Map(); // fingerprint -> { isInvalid, exhaustedUntil, consecutive429s, lastUsedAt, successCount, errorCount, lastError }

const fingerprintKey = (rawKey) =>
  crypto.createHash('sha256').update(String(rawKey).trim()).digest('hex');

const getEnvKeys = () => {
  const combined = [process.env.GEMINI_API_KEYS || '', process.env.GEMINI_API_KEY || '']
    .filter(Boolean)
    .join(',');
  const set = new Set();
  combined.split(/[\n,]+/).forEach((k) => {
    const clean = k.trim();
    if (clean.length >= 16) set.add(clean);
  });
  return Array.from(set);
};

const classifyError = (err) => {
  const msg = String(err?.message || '').toLowerCase();
  const status = Number(err?.status || err?.statusCode || 0);

  if (
    msg.includes('api key not valid') ||
    msg.includes('invalid api key') ||
    msg.includes('api_key_invalid') ||
    msg.includes('permission_denied') ||
    msg.includes('revoked') ||
    status === 401
  ) {
    return 'invalid_key';
  }
  if (
    msg.includes('model not found') ||
    msg.includes('is not found for api version') ||
    (status === 404 && msg.includes('model'))
  ) {
    return 'model_unavailable';
  }
  if (
    status === 429 ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  ) {
    if (msg.includes('per day') || msg.includes('daily') || msg.includes('limit: 0')) {
      return 'daily_quota';
    }
    return 'rate_limit';
  }
  if (
    status === 503 ||
    status === 502 ||
    status === 500 ||
    status === 504 ||
    msg.includes('overloaded') ||
    msg.includes('unavailable') ||
    msg.includes('timeout') ||
    msg.includes('timed out')
  ) {
    return 'transient';
  }
  return 'other';
};

const computeBackoffMs = (kind, consecutive429s = 1) => {
  if (kind === 'daily_quota') {
    // Cool down until next UTC midnight + 5 minutes (min 15 min)
    const now = new Date();
    const nextUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 5, 0);
    return Math.max(15 * 60 * 1000, nextUtc - now.getTime());
  }
  if (kind === 'rate_limit') {
    const steps = [60 * 1000, 5 * 60 * 1000, 15 * 60 * 1000, 60 * 60 * 1000];
    return steps[Math.min(steps.length - 1, Math.max(0, consecutive429s - 1))];
  }
  if (kind === 'transient') {
    return 30 * 1000;
  }
  return 0;
};

const withTimeout = (promise, ms) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const e = new Error(`Gemini request timed out after ${ms}ms`);
      e.status = 504;
      reject(e);
    }, ms);
    promise.then(
      (val) => { clearTimeout(timer); resolve(val); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });

const formatMaskedKey = (entry) => {
  const now = Date.now();
  const exhaustedUntil = entry.exhaustedUntil ? new Date(entry.exhaustedUntil).getTime() : 0;
  const cooling = exhaustedUntil > now;
  let state = 'healthy';
  if (entry.isDisabled) state = 'disabled';
  else if (entry.isInvalid) state = 'invalid';
  else if (cooling) state = 'cooling';

  return {
    id: String(entry._id),
    label: entry.label || `Key ••••${entry.last4}`,
    last4: entry.last4,
    state,
    isDisabled: Boolean(entry.isDisabled),
    isInvalid: Boolean(entry.isInvalid),
    cooldownSecondsLeft: cooling ? Math.ceil((exhaustedUntil - now) / 1000) : 0,
    successCount: entry.successCount || 0,
    errorCount: entry.errorCount || 0,
    lastUsedAt: entry.lastUsedAt || null,
    lastError: entry.lastError || '',
  };
};

const getOrCreatePool = async (userId) => {
  let pool = await AiKeyPool.findOne({ user: userId });
  if (!pool) {
    pool = await AiKeyPool.create({ user: userId, keys: [] });
  }
  return pool;
};

const getPoolCandidates = async (userId) => {
  const pool = await AiKeyPool.findOne({ user: userId });
  const now = Date.now();
  const seenFingerprints = new Set();
  const candidates = [];

  if (pool && Array.isArray(pool.keys)) {
    for (const entry of pool.keys) {
      seenFingerprints.add(entry.fingerprint);
      if (entry.isDisabled || entry.isInvalid) continue;
      const exhausted = entry.exhaustedUntil ? new Date(entry.exhaustedUntil).getTime() : 0;
      if (exhausted > now) continue;
      const key = decryptString(entry.encryptedKey);
      if (!key) continue;
      candidates.push({
        source: 'db',
        poolId: pool._id,
        entryId: entry._id,
        key,
        last4: entry.last4,
        lastUsedMs: entry.lastUsedAt ? new Date(entry.lastUsedAt).getTime() : 0,
        consecutive429s: entry.consecutive429s || 0,
      });
    }
  }

  for (const envKey of getEnvKeys()) {
    const fp = fingerprintKey(envKey);
    if (seenFingerprints.has(fp)) continue;
    const rt = envKeyRuntime.get(fp) || {
      isInvalid: false, exhaustedUntil: 0, consecutive429s: 0, lastUsedAt: 0,
    };
    if (rt.isInvalid) continue;
    if (rt.exhaustedUntil && rt.exhaustedUntil > now) continue;
    candidates.push({
      source: 'env',
      fingerprint: fp,
      key: envKey,
      last4: envKey.slice(-4),
      lastUsedMs: rt.lastUsedAt || 0,
      consecutive429s: rt.consecutive429s || 0,
    });
  }

  // Least-Recently-Used first for even quota spread
  candidates.sort((a, b) => a.lastUsedMs - b.lastUsedMs);
  return { pool, candidates };
};

const getPoolStatus = async (userId) => {
  const pool = await AiKeyPool.findOne({ user: userId }).lean();
  const now = Date.now();
  const dbKeys = pool?.keys || [];
  const dbFingerprints = new Set(dbKeys.map((k) => k.fingerprint));

  let healthyCount = 0;
  let coolingCount = 0;
  let invalidCount = 0;
  let disabledCount = 0;

  for (const k of dbKeys) {
    if (k.isDisabled) disabledCount += 1;
    else if (k.isInvalid) invalidCount += 1;
    else if (k.exhaustedUntil && new Date(k.exhaustedUntil).getTime() > now) coolingCount += 1;
    else healthyCount += 1;
  }

  let envCount = 0;
  for (const ek of getEnvKeys()) {
    const fp = fingerprintKey(ek);
    if (dbFingerprints.has(fp)) continue;
    envCount += 1;
    const rt = envKeyRuntime.get(fp);
    if (rt?.isInvalid) invalidCount += 1;
    else if (rt?.exhaustedUntil && rt.exhaustedUntil > now) coolingCount += 1;
    else healthyCount += 1;
  }

  const totalCount = dbKeys.length + envCount;
  return {
    configured: totalCount > 0,
    totalCount,
    dbKeyCount: dbKeys.length,
    envKeyCount: envCount,
    healthyCount,
    coolingCount,
    invalidCount,
    disabledCount,
    model: MODEL_CHAIN[0],
    fallbackModels: MODEL_CHAIN.slice(1),
  };
};

const recordCandidateOutcome = (candidate, outcome) => {
  const now = new Date();
  if (candidate.source === 'db') {
    const update = { $set: { 'keys.$.lastUsedAt': now } };
    if (outcome.ok) {
      update.$set['keys.$.consecutive429s'] = 0;
      update.$set['keys.$.exhaustedUntil'] = null;
      update.$set['keys.$.lastError'] = '';
      update.$inc = { 'keys.$.successCount': 1 };
    } else {
      update.$inc = { 'keys.$.errorCount': 1 };
      update.$set['keys.$.lastError'] = String(outcome.message || '').slice(0, 180);
      if (outcome.kind === 'invalid_key') {
        update.$set['keys.$.isInvalid'] = true;
      } else if (outcome.kind === 'rate_limit' || outcome.kind === 'daily_quota' || outcome.kind === 'transient') {
        const next429 = outcome.kind === 'transient' ? candidate.consecutive429s : (candidate.consecutive429s + 1);
        update.$set['keys.$.consecutive429s'] = next429;
        update.$set['keys.$.exhaustedUntil'] = new Date(Date.now() + computeBackoffMs(outcome.kind, next429));
      }
    }
    AiKeyPool.updateOne(
      { _id: candidate.poolId, 'keys._id': candidate.entryId },
      update
    ).catch((e) => console.warn('[AI-POOL] non-fatal metric save failed:', e.message));
  } else {
    const prev = envKeyRuntime.get(candidate.fingerprint) || {
      isInvalid: false, exhaustedUntil: 0, consecutive429s: 0, successCount: 0, errorCount: 0, lastError: '',
    };
    prev.lastUsedAt = Date.now();
    if (outcome.ok) {
      prev.consecutive429s = 0;
      prev.exhaustedUntil = 0;
      prev.lastError = '';
      prev.successCount += 1;
    } else {
      prev.errorCount += 1;
      prev.lastError = String(outcome.message || '').slice(0, 180);
      if (outcome.kind === 'invalid_key') prev.isInvalid = true;
      else if (outcome.kind === 'rate_limit' || outcome.kind === 'daily_quota' || outcome.kind === 'transient') {
        const next429 = outcome.kind === 'transient' ? prev.consecutive429s : prev.consecutive429s + 1;
        prev.consecutive429s = next429;
        prev.exhaustedUntil = Date.now() + computeBackoffMs(outcome.kind, next429);
      }
    }
    envKeyRuntime.set(candidate.fingerprint, prev);
  }
};

/**
 * Execute a Gemini call with automatic key rotation across ALL healthy keys
 * AND automatic model fallback if a model is temporarily unavailable/overloaded.
 * actionFn receives ({ ai, model, keyLast4 })
 */
const executeWithFailover = async (userId, actionFn, options = {}) => {
  const isSmart = options?.tier === 'smart';
  const chain = isSmart ? SMART_MODEL_CHAIN : MODEL_CHAIN;
  const timeoutMs = Number(options?.timeoutMs) > 0
    ? Number(options.timeoutMs)
    : (isSmart ? SMART_TIMEOUT_MS : ATTEMPT_TIMEOUT_MS);
  const { candidates } = await getPoolCandidates(userId);
  if (candidates.length === 0) {
    const status = await getPoolStatus(userId);
    const err = new Error(
      status.totalCount === 0
        ? 'No Gemini API keys configured yet. Add keys in Settings → AI Keys.'
        : 'All Gemini API keys are currently cooling down or invalid. Check Settings → AI Keys.'
    );
    err.status = status.totalCount === 0 ? 503 : 429;
    err.configured = status.configured;
    throw err;
  }

  const GoogleGenAI = await getGoogleGenAI();
  let lastError = null;
  let activeModelIdx = 0;

  for (const candidate of candidates) {
    const ai = new GoogleGenAI({ apiKey: candidate.key });

    while (activeModelIdx < chain.length) {
      const model = chain[activeModelIdx];
      try {
        const result = await withTimeout(
          actionFn({ ai, model, keyLast4: candidate.last4 }),
          timeoutMs
        );
        recordCandidateOutcome(candidate, { ok: true });
        return { result, model, keyLast4: candidate.last4 };
      } catch (err) {
        const kind = classifyError(err);
        lastError = err;

        if (kind === 'model_unavailable' && activeModelIdx < chain.length - 1) {
          activeModelIdx += 1;
          continue; // Try next fallback model on same healthy key
        }

        recordCandidateOutcome(candidate, { ok: false, kind, message: err.message });

        // For bad input (non-key, non-quota, non-transient), don't burn through every key
        if (kind === 'other') {
          throw err;
        }
        break; // Rotate immediately to next healthy key
      }
    }
  }

  const finalErr = new Error(
    `All ${candidates.length} healthy Gemini key(s) failed. Last error: ${lastError?.message || 'Unknown'}`
  );
  finalErr.status = lastError?.status || 502;
  throw finalErr;
};

const testSingleKey = async (rawKey) => {
  const GoogleGenAI = await getGoogleGenAI();
  const ai = new GoogleGenAI({ apiKey: rawKey });
  for (const model of MODEL_CHAIN) {
    try {
      const res = await withTimeout(
        ai.interactions.create({
          model,
          store: false,
          input: 'Reply with OK only.',
        }),
        ATTEMPT_TIMEOUT_MS
      );
      if (res?.output_text) {
        return { ok: true, model };
      }
    } catch (err) {
      const kind = classifyError(err);
      if (kind === 'model_unavailable') continue;
      return { ok: false, kind, error: err.message };
    }
  }
  return { ok: false, kind: 'model_unavailable', error: 'No Gemini model responded.' };
};

module.exports = {
  MODEL_CHAIN,
  SMART_MODEL_CHAIN,
  fingerprintKey,
  encryptString,
  decryptString,
  formatMaskedKey,
  getOrCreatePool,
  getPoolStatus,
  executeWithFailover,
  testSingleKey,
};
