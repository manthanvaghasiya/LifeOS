/**
 * Zero-dependency NoSQL operator & prototype-pollution sanitizer middleware.
 * Recursively strips keys starting with '$' or containing '.', plus '__proto__',
 * 'constructor', and 'prototype' from req.body, req.query, and req.params.
 */
const { logger } = require('../utils/logger');

const FORBIDDEN_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const isDangerousKey = (key) =>
  FORBIDDEN_PROTO_KEYS.has(key) || key.startsWith('$') || key.includes('.');

const stripDangerousKeys = (value, stripped, depth = 0) => {
  if (depth > 12 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, stripped, depth + 1));
  }
  const clean = {};
  for (const [k, v] of Object.entries(value)) {
    if (isDangerousKey(k)) {
      stripped.push(k);
      continue;
    }
    clean[k] = stripDangerousKeys(v, stripped, depth + 1);
  }
  return clean;
};

const sanitizeInput = (req, _res, next) => {
  const stripped = [];
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousKeys(req.body, stripped);
  }
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = stripDangerousKeys(req.query, stripped);
    // Express 5 req.query is a getter; mutate keys in place safely
    for (const k of Object.keys(req.query)) {
      if (isDangerousKey(k)) delete req.query[k];
      else if (typeof req.query[k] === 'object' && req.query[k] !== null) {
        req.query[k] = cleanQuery[k];
      }
    }
  }
  if (req.params && typeof req.params === 'object') {
    for (const k of Object.keys(req.params)) {
      if (isDangerousKey(k)) {
        stripped.push(k);
        delete req.params[k];
      }
    }
  }
  if (stripped.length > 0) {
    logger.warn('Blocked potential NoSQL/prototype injection keys', {
      requestId: req.requestId,
      path: req.originalUrl,
      keys: stripped.slice(0, 10),
    });
  }
  next();
};

module.exports = { sanitizeInput, stripDangerousKeys };
