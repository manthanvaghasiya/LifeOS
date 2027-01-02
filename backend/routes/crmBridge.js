/**
 * Server-to-Server CRM Bridge route in LifeOS.
 * Connects Webiox Tech CRM (https://leads.webiox.tech) <-> LifeOS <-> Google Calendar
 * using CRM_BRIDGE_SECRET stored exclusively on the backend.
 */

const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const { protect } = require('../middleware/authMiddleware');
const {
  getCrmConfig,
  upsertCrmMeeting,
  completeCrmMeeting,
  cancelCrmMeeting,
  pullCrmMeetingsIntoLifeOS,
} = require('../services/crmMeetingSync');
const { safeEqual, verifyHmacSignature } = require('../utils/security');

const CACHE_TTL_MS = 60 * 1000; // 60s cache keeps Dashboard snappy & avoids hammering CRM
let cachedSummary = null;
let cachedAt = 0;

// Constant-time server-to-server webhook auth + optional HMAC-SHA256 replay window check
const verifyBridgeSecret = (req, res, next) => {
  const { secret, configured } = getCrmConfig();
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
      rawBody: req.rawBody || JSON.stringify(req.body || {}),
      timestamp: ts,
      signature: String(sig || ''),
    });
    if (!check.valid) return res.status(401).json({ ok: false, message: check.reason });
  }
  next();
};

// 1. Outbound webhook from Webiox Tech CRM -> upsert / complete / cancel Task + Google Calendar Event
//    Accepts rich fields: crmEventId, crmLeadId, name, followupDate, followupTime, durationMinutes,
//    meetingMode ('call'|'meet'|'in_person'), phone, email, location, addMeet, sendInvite, reminders
router.post('/sync-meeting', verifyBridgeSecret, async (req, res) => {
  try {
    const body = req.body || {};
    if (body.action === 'cancel') {
      const result = await cancelCrmMeeting({ crmEventId: body.crmEventId, crmLeadId: body.crmLeadId });
      cachedAt = 0;
      return res.json(result);
    }
    if (body.action === 'complete') {
      const result = await completeCrmMeeting({ crmEventId: body.crmEventId, crmLeadId: body.crmLeadId });
      cachedAt = 0;
      return res.json(result);
    }
    if (!body.crmLeadId || !(body.followupDate || body.date)) {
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

// 2. 1-click (or forced) catch-up pull from CRM for ALL existing important Tech meetings
router.post('/sync-meetings', protect, async (req, res) => {
  const { configured } = getCrmConfig();
  if (!configured) {
    return res.status(503).json({ ok: false, message: 'CRM_BRIDGE_SECRET is not set yet.' });
  }

  try {
    const result = await pullCrmMeetingsIntoLifeOS({ userId: req.user.id, force: true });
    if (!result.ok) {
      return res.status(502).json({
        ok: false,
        message: result.error || (result.status ? `CRM returned HTTP ${result.status}.` : 'Meeting sync failed.'),
      });
    }
    cachedAt = 0;
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Meeting sync failed.' });
  }
});

// 3. Fast LifeOS DB read of upcoming CRM meetings (Today, Tomorrow & Next 7 Days)
router.get('/upcoming-meetings', protect, async (req, res) => {
  try {
    const days = Math.min(30, Math.max(1, Number(req.query.days) || 7));
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + days);
    end.setHours(23, 59, 59, 999);

    const rows = await Task.find({
      user: req.user.id,
      crmLeadId: { $ne: null },
      isCompleted: false,
      dueDate: { $gte: start, $lte: end },
    })
      .sort({ dueDate: 1 })
      .lean();

    const toKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const todayKey = toKey(new Date());
    const tmr = new Date();
    tmr.setDate(tmr.getDate() + 1);
    const tomorrowKey = toKey(tmr);

    const meetings = rows.map((t) => {
      const dt = new Date(t.dueDate);
      const dateKey = toKey(dt);
      return {
        id: String(t._id),
        crmLeadId: t.crmLeadId,
        crmEventId: t.crmEventId || null,
        title: t.title,
        dateKey,
        isToday: dateKey === todayKey,
        isTomorrow: dateKey === tomorrowKey,
        meetingTime: t.meetingTime || '',
        meetingMode: t.meetingMode || 'call',
        meetingDurationMin: t.meetingDurationMin || 30,
        meetingLocation: t.meetingLocation || '',
        crmPhone: t.crmPhone || '',
        crmEmail: t.crmEmail || '',
        crmUrl: t.crmUrl || `https://leads.webiox.tech/leads/${t.crmLeadId}`,
        googleEventId: t.googleEventId || null,
        calendarSynced: Boolean(t.googleEventId),
        notes: t.notes || '',
      };
    });

    res.json({
      ok: true,
      todayCount: meetings.filter((m) => m.isToday).length,
      tomorrowCount: meetings.filter((m) => m.isTomorrow).length,
      meetings,
    });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// 4. Schedule a CRM meeting directly from LifeOS -> saves Task + Google Calendar (+ best-effort CRM notify)
router.post('/schedule-meeting', protect, async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.name || !(body.followupDate || body.date)) {
      return res.status(400).json({ ok: false, message: 'Client name and meeting date are required.' });
    }
    const syntheticLeadId = String(body.crmLeadId || `lifeos-${Date.now()}`).trim();
    const syntheticEventId = String(body.crmEventId || `evt-${Date.now()}`).trim();

    const result = await upsertCrmMeeting({
      userId: req.user.id,
      payload: {
        ...body,
        crmLeadId: syntheticLeadId,
        crmEventId: syntheticEventId,
      },
    });

    // Optional best-effort webhook back to CRM when configured
    let crmNotified = false;
    const { baseUrl, secret, configured } = getCrmConfig();
    if (configured && body.crmLeadId && !String(body.crmLeadId).startsWith('lifeos-')) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const crmRes = await fetch(`${baseUrl}/api/bridge/upsert-meeting`, {
          method: 'POST',
          headers: {
            'X-LifeOS-Key': secret,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...body,
            crmLeadId: syntheticLeadId,
            crmEventId: syntheticEventId,
            googleEventId: result.googleEventId,
            meetLink: result.meetLink || null,
          }),
          signal: controller.signal,
        });
        crmNotified = crmRes.ok;
      } catch {
        // Non-blocking if CRM endpoint isn't added yet
      } finally {
        clearTimeout(timer);
      }
    }

    cachedAt = 0;
    return res.status(201).json({ ...result, crmNotified });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message });
  }
});

router.get('/status', protect, (req, res) => {
  const { baseUrl, configured } = getCrmConfig();
  res.json({
    configured,
    department: 'tech',
    crmBaseUrl: baseUrl,
  });
});

router.get('/summary', protect, async (req, res) => {
  const { baseUrl, secret, configured } = getCrmConfig();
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
