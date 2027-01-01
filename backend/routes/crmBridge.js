/**
 * Server-to-Server CRM Bridge route in LifeOS.
 * Pulls read-only Tech Department summary from Webiox Lead Panel (https://leads.webiox.tech)
 * using CRM_BRIDGE_SECRET stored exclusively on the backend.
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { upsertCrmMeeting, cancelCrmMeeting } = require('../services/crmMeetingSync');
const { safeEqual, verifyHmacSignature } = require('../utils/security');

const CACHE_TTL_MS = 60 * 1000; // 60s cache keeps Dashboard snappy & avoids hammering CRM
let cachedSummary = null;
let cachedAt = 0;

const getConfig = () => {
  const baseUrl = (process.env.CRM_BASE_URL || 'https://leads.webiox.tech').replace(/\/+$/, '');
  const secret = (process.env.CRM_BRIDGE_SECRET || '').trim();
  return { baseUrl, secret, configured: secret.length >= 16 };
};

// Constant-time server-to-server webhook auth + optional HMAC-SHA256 replay window check
const verifyBridgeSecret = (req, res, next) => {
  const { secret, configured } = getConfig();
  if (!configured) {
    return res.status(503).json({ ok: false, message: 'CRM_BRIDGE_SECRET is not configured.' });
  }
  const provided = String(req.headers['x-lifeos-key'] || '').trim();
  if (!provided) return res.status(401).json({ ok: false, message: 'Missing bridge key.' });
  if (!safeEqual(provided, secret)) {
    return res.status(403).json({ ok: false, message: 'Invalid bridge key.' });
  }
  // If caller sends HMAC signature + timestamp headers, enforce strict 5-min replay window
  const sig = req.headers['x-lifeos-signature'];
  const ts = req.headers['x-lifeos-timestamp'];
  if (sig || ts) {
    const check = verifyHmacSignature({
      secret,
      rawBody: JSON.stringify(req.body || {}),
      timestamp: ts,
      signature: String(sig || ''),
    });
    if (!check.valid) return res.status(401).json({ ok: false, message: check.reason });
  }
  next();
};

// 1. Outbound webhook from Webiox Tech CRM -> upsert/cancel Task + Google Calendar Event
router.post('/sync-meeting', verifyBridgeSecret, async (req, res) => {
  try {
    const body = req.body || {};
    if (body.action === 'cancel') {
      const result = await cancelCrmMeeting({ crmLeadId: body.crmLeadId });
      cachedAt = 0;
      return res.json(result);
    }
    if (!body.crmLeadId || !body.followupDate) {
      return res.status(400).json({ ok: false, message: 'crmLeadId and followupDate are required.' });
    }
    const result = await upsertCrmMeeting({ payload: body });
    cachedAt = 0;
    return res.json(result);
  } catch (err) {
    console.error('[CRM-BRIDGE] sync-meeting error:', err.message);
    return res.status(500).json({ ok: false, message: err.message });
  }
});

// 2. 1-click catch-up pull from CRM for ALL existing important Tech meetings
router.post('/sync-meetings', protect, async (req, res) => {
  const { baseUrl, secret, configured } = getConfig();
  if (!configured) {
    return res.status(503).json({ ok: false, message: 'CRM_BRIDGE_SECRET is not set yet.' });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${baseUrl}/api/bridge/important-meetings`, {
      method: 'GET',
      headers: {
        'X-LifeOS-Key': secret,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      return res.status(502).json({
        ok: false,
        message: errBody?.message || `CRM returned HTTP ${response.status}.`,
      });
    }

    const data = await response.json();
    const meetings = Array.isArray(data?.meetings) ? data.meetings : [];
    let syncedCount = 0;
    let calendarCount = 0;

    for (const m of meetings) {
      const out = await upsertCrmMeeting({ userId: req.user.id, payload: m });
      if (out?.ok) syncedCount += 1;
      if (out?.calendarSynced) calendarCount += 1;
    }

    cachedAt = 0;
    return res.json({
      ok: true,
      total: meetings.length,
      syncedCount,
      calendarCount,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Meeting sync failed.' });
  } finally {
    clearTimeout(timer);
  }
});

router.get('/status', protect, (req, res) => {
  const { baseUrl, configured } = getConfig();
  res.json({
    configured,
    department: 'tech',
    crmBaseUrl: baseUrl,
  });
});

router.get('/summary', protect, async (req, res) => {
  const { baseUrl, secret, configured } = getConfig();
  if (!configured) {
    return res.json({
      connected: false,
      configured: false,
      department: 'tech',
      crmBaseUrl: baseUrl,
      reason: 'CRM_BRIDGE_SECRET is not set yet in LifeOS backend environment variables.',
    });
  }

  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  if (!forceRefresh && cachedSummary && Date.now() - cachedAt < CACHE_TTL_MS) {
    return res.json({
      connected: true,
      configured: true,
      cached: true,
      ...cachedSummary,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${baseUrl}/api/bridge/summary`, {
      method: 'GET',
      headers: {
        'X-LifeOS-Key': secret,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      return res.json({
        connected: false,
        configured: true,
        department: 'tech',
        crmBaseUrl: baseUrl,
        reason: errBody?.message || `CRM bridge returned HTTP ${response.status}.`,
      });
    }

    const data = await response.json();
    cachedSummary = data;
    cachedAt = Date.now();

    return res.json({
      connected: true,
      configured: true,
      cached: false,
      ...data,
    });
  } catch (err) {
    return res.json({
      connected: false,
      configured: true,
      department: 'tech',
      crmBaseUrl: baseUrl,
      reason: err.name === 'AbortError' ? 'CRM bridge request timed out.' : (err.message || 'Could not reach CRM bridge.'),
    });
  } finally {
    clearTimeout(timer);
  }
});

module.exports = router;
