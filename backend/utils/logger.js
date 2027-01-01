/**
 * Structured JSON logger with automatic PII & secret redaction.
 * Compatible with Vercel Logs, Render, Datadog, Loki, and CloudWatch.
 */
const { redactForLog } = require('./security');

const SERVICE_NAME = 'lifeos-api';
const LEVEL_WEIGHT = { debug: 10, info: 20, warn: 30, error: 40 };
const MIN_LEVEL = LEVEL_WEIGHT[String(process.env.LOG_LEVEL || 'info').toLowerCase()] || 20;

const emit = (level, msg, meta = {}) => {
  if ((LEVEL_WEIGHT[level] || 20) < MIN_LEVEL) return;
  const entry = {
    ts: new Date().toISOString(),
    level,
    service: SERVICE_NAME,
    msg: typeof msg === 'string' ? redactForLog(msg) : String(msg),
    ...redactForLog(meta),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
};

const logger = {
  debug: (msg, meta) => emit('debug', msg, meta),
  info: (msg, meta) => emit('info', msg, meta),
  warn: (msg, meta) => emit('warn', msg, meta),
  error: (msg, meta) => emit('error', msg, meta),
  child: (baseMeta = {}) => ({
    debug: (msg, meta) => emit('debug', msg, { ...baseMeta, ...meta }),
    info: (msg, meta) => emit('info', msg, { ...baseMeta, ...meta }),
    warn: (msg, meta) => emit('warn', msg, { ...baseMeta, ...meta }),
    error: (msg, meta) => emit('error', msg, { ...baseMeta, ...meta }),
  }),
};

module.exports = { logger };
