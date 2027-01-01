/**
 * Non-blocking, PII-redacted, hash-chained security audit logger.
 * Never lets an audit write failure crash a primary user action.
 */
const crypto = require('crypto');
const AuditLog = require('../models/AuditLog');
const { redactForLog } = require('./security');
const { logger } = require('./logger');

const GENESIS_HASH = '0'.repeat(64);

const computeEntryHash = (prevHash, payload) =>
  crypto
    .createHash('sha256')
    .update(`${prevHash}|${JSON.stringify(payload)}`)
    .digest('hex');

const recordAuditEvent = async ({
  req = null,
  userId = null,
  action,
  outcome = 'success',
  metadata = {},
}) => {
  try {
    const cleanMeta = redactForLog(metadata);
    const ip = req ? String(req.ip || req.headers?.['x-forwarded-for'] || '').split(',')[0].trim().slice(0, 80) : '';
    const userAgent = req ? String(req.headers?.['user-agent'] || '').slice(0, 240) : '';
    const requestId = req?.requestId || '';

    const last = await AuditLog.findOne({})
      .sort({ createdAt: -1 })
      .select('entryHash')
      .lean();
    const prevHash = last?.entryHash || GENESIS_HASH;
    const ts = new Date().toISOString();

    const hashPayload = {
      user: userId ? String(userId) : null,
      action,
      outcome,
      ip,
      requestId,
      metadata: cleanMeta,
      ts,
    };
    const entryHash = computeEntryHash(prevHash, hashPayload);

    await AuditLog.create({
      user: userId || null,
      action,
      outcome,
      ip,
      userAgent,
      requestId,
      metadata: cleanMeta,
      prevHash,
      entryHash,
    });
  } catch (err) {
    logger.warn('AuditLog write failed (non-fatal)', {
      action,
      outcome,
      err: err?.message,
    });
  }
};

module.exports = { recordAuditEvent, computeEntryHash, GENESIS_HASH };
