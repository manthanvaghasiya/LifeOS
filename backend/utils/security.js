/**
 * Zero-Trust security utilities:
 * - Strict HTML entity escaping (blocks stored/reflected XSS in server-rendered pages/emails)
 * - PII & secret redaction for safe structured logging
 * - Strict URL / origin allow-list validation (blocks CORS bypass & Host-Header poisoning)
 * - Safe HMAC-SHA256 + timestamp replay verification helper
 */
const crypto = require('crypto');

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const REDACT_KEYS = /password|pass|pin|secret|token|apikey|api_key|authorization|cookie|pan|aadhaar|ssn|mobile|phone|email/i;

const redactForLog = (obj, depth = 0) => {
  if (depth > 4 || obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') {
    return obj
      .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[PAN_REDACTED]')
      .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[KEY_REDACTED]')
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL_REDACTED]');
  }
  if (Array.isArray(obj)) return obj.slice(0, 20).map((v) => redactForLog(v, depth + 1));
  if (typeof obj !== 'object') return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = REDACT_KEYS.test(k) ? '[REDACTED]' : redactForLog(v, depth + 1);
  }
  return out;
};

/**
 * Validates CORS origins strictly against explicit allow-list, Capacitor origins,
 * and optional pinned Vercel preview regex (never generic `.endsWith('vercel.app')`).
 */
const isTrustedOrigin = (origin, allowedOrigins = []) => {
  if (!origin) return true; // Non-browser clients (curl, native HTTP, server-to-server)
  const capacitorOrigins = ['https://localhost', 'capacitor://localhost', 'http://localhost'];
  if (allowedOrigins.includes(origin) || capacitorOrigins.includes(origin)) return true;

  try {
    const u = new URL(origin);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    // Allow ONLY LifeOS's own Vercel production & preview deployments (lifeos-by-manthan*.vercel.app)
    if (
      u.protocol === 'https:' &&
      /^lifeos-by-manthan(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(u.hostname)
    ) {
      return true;
    }
    // Allow local dev ports strictly on loopback
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') {
      return true;
    }
  } catch {
    return false;
  }
  return false;
};

/**
 * Resolves a trusted public base URL for signed email action links.
 * Never trusts arbitrary X-Forwarded-Host / Host headers.
 */
const getTrustedBaseUrl = (req) => {
  const configured = (process.env.PUBLIC_BACKEND_URL || process.env.API_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) return configured;

  const allowedFirst = (process.env.CLIENT_URL || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .find((o) => /^https?:\/\//i.test(o));
  if (allowedFirst) return allowedFirst;

  const host = String(req.get('host') || '');
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) return `http://${host}`;
  if (/^lifeos-by-manthan(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(host)) return `https://${host}`;
  return 'https://lifeos-by-manthan.vercel.app';
};

/**
 * Constant-time string comparison (prevents timing side-channel leaks).
 */
const safeEqual = (a, b) => {
  const ba = Buffer.from(String(a ?? ''), 'utf8');
  const bb = Buffer.from(String(b ?? ''), 'utf8');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
};

/**
 * Optional HMAC-SHA256 + timestamp replay window verifier (5-minute tolerance).
 */
const verifyHmacSignature = ({ secret, rawBody, timestamp, signature, maxAgeSec = 300 }) => {
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Math.floor(Date.now() / 1000) - ts) > maxAgeSec) {
    return { valid: false, reason: 'Webhook timestamp outside replay window.' };
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${ts}.${rawBody}`)
    .digest('hex');
  return safeEqual(expected, signature)
    ? { valid: true }
    : { valid: false, reason: 'Invalid webhook HMAC signature.' };
};

module.exports = {
  escapeHtml,
  redactForLog,
  isTrustedOrigin,
  getTrustedBaseUrl,
  safeEqual,
  verifyHmacSignature,
};
