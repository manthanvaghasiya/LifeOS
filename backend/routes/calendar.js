const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const CalendarConnection = require('../models/CalendarConnection');
const Task = require('../models/Task');
const RecurringItem = require('../models/RecurringItem');
const Ipo = require('../models/Ipo');
const Goal = require('../models/Goal');
const { protect } = require('../middleware/authMiddleware');
const gcal = require('../services/googleCalendarService');

const toDateKey = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const addDaysKey = (key, days = 1) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// Project monthly RecurringItem dayOfMonth into any [timeMin, timeMax] window
const projectRecurringIntoRange = (items, minDate, maxDate) => {
  const overlays = [];
  const startMonth = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  const endMonth = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);

  for (let cur = new Date(startMonth); cur <= endMonth; cur.setMonth(cur.getMonth() + 1)) {
    const year = cur.getFullYear();
    const month = cur.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;

    items.forEach((item) => {
      if (item.isActive === false) return;
      const day = Math.min(Math.max(1, Number(item.dayOfMonth) || 1), daysInMonth);
      const dt = new Date(year, month, day);
      if (dt < minDate || dt > maxDate) return;
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isSip = item.kind === 'sip';
      const logged = item.lastLoggedMonth === monthStr;

      overlays.push({
        id: `rec-${item._id}-${monthStr}`,
        source: isSip ? 'sip' : 'bill',
        sourceId: String(item._id),
        title: `${isSip ? 'SIP' : 'Bill'}: ${item.title}`,
        amount: item.amount,
        status: logged ? 'logged' : 'due',
        color: isSip ? '#0D9488' : '#D97706',
        description: `${item.bankAccountName || item.paymentMode || 'Bank'} · ₹${Number(item.amount || 0).toLocaleString('en-IN')}${logged ? ' · Logged this month' : ' · Due'}`,
        start: dateKey,
        end: addDaysKey(dateKey, 1),
        allDay: true,
        readOnly: true,
        linkTo: isSip ? '/assets?tab=sips' : '/transactions?tab=bills',
      });
    });
  }
  return overlays;
};

const buildLifeOsOverlays = async (userId, minDate, maxDate, prefs) => {
  const overlays = [];
  const tasksPromise = prefs.showTasks !== false
    ? Task.find({ user: userId, dueDate: { $gte: minDate, $lte: maxDate } }).populate('linkedGoal', 'title').lean()
    : Promise.resolve([]);
  const recPromise = (prefs.showSips !== false || prefs.showBills !== false)
    ? RecurringItem.find({ user: userId, isActive: { $ne: false } }).lean()
    : Promise.resolve([]);
  const iposPromise = prefs.showIpos !== false
    ? Ipo.find({ user: userId }).lean()
    : Promise.resolve([]);
  const goalsPromise = prefs.showGoals !== false
    ? Goal.find({ user: userId, isCompleted: false, deadline: { $gte: minDate, $lte: maxDate } }).lean()
    : Promise.resolve([]);

  const [tasks, recurring, ipos, goals] = await Promise.all([
    tasksPromise,
    recPromise,
    iposPromise,
    goalsPromise,
  ]);

  tasks.forEach((t) => {
    const key = toDateKey(t.dueDate);
    if (!key) return;
    overlays.push({
      id: `task-${t._id}`,
      source: 'task',
      sourceId: String(t._id),
      title: t.title,
      priority: t.priority,
      isUrgent: Boolean(t.isUrgent),
      isCompleted: Boolean(t.isCompleted),
      googleEventId: t.googleEventId || null,
      color: t.isCompleted ? '#94A3B8' : (t.isUrgent || t.priority === 'High' ? '#E11D48' : '#2563EB'),
      description: `${t.priority || 'Medium'} priority${t.linkedGoal?.title ? ` · Goal: ${t.linkedGoal.title}` : ''}`,
      start: key,
      end: addDaysKey(key, 1),
      allDay: true,
      readOnly: true,
      linkTo: '/routine?tab=tasks',
    });
  });

  const filteredRec = recurring.filter((r) => {
    if (r.kind === 'sip') return prefs.showSips !== false;
    return prefs.showBills !== false;
  });
  overlays.push(...projectRecurringIntoRange(filteredRec, minDate, maxDate));

  ipos.forEach((ipo) => {
    const milestones = [
      { field: 'openDate', label: 'Opens' },
      { field: 'closeDate', label: 'Closes' },
      { field: 'allotmentDate', label: 'Allotment' },
      { field: 'listingDate', label: 'Listing' },
    ];
    milestones.forEach(({ field, label }) => {
      if (!ipo[field]) return;
      const dt = new Date(ipo[field]);
      if (dt < minDate || dt > maxDate) return;
      const key = toDateKey(dt);
      if (!key) return;
      overlays.push({
        id: `ipo-${ipo._id}-${field}`,
        source: 'ipo',
        sourceId: String(ipo._id),
        title: `IPO ${label}: ${ipo.companyName}`,
        color: '#7C3AED',
        description: `${ipo.issueType || 'Mainboard'} · ${ipo.status}${ipo.amountBlocked ? ` · ₹${Number(ipo.amountBlocked).toLocaleString('en-IN')}` : ''}`,
        start: key,
        end: addDaysKey(key, 1),
        allDay: true,
        readOnly: true,
        linkTo: '/assets?tab=ipos',
      });
    });
  });

  goals.forEach((g) => {
    const key = toDateKey(g.deadline);
    if (!key) return;
    overlays.push({
      id: `goal-${g._id}`,
      source: 'goal',
      sourceId: String(g._id),
      title: `Goal Due: ${g.title}`,
      color: '#4F46E5',
      description: `${g.type || 'Goal'} deadline`,
      start: key,
      end: addDaysKey(key, 1),
      allDay: true,
      readOnly: true,
      linkTo: '/routine?tab=goals',
    });
  });

  return overlays;
};

const serializeConnection = (conn, req) => {
  const oauthConfigured = gcal.isOAuthConfigured();
  const redirectUri = req ? gcal.getRedirectUri(req) : '';
  if (!conn || conn.mode === 'none') {
    return {
      connected: false,
      mode: 'none',
      oauthConfigured,
      redirectUri,
      googleEmail: '',
      googleName: '',
      googlePicture: '',
      icsLabel: '',
      selectedCalendarIds: ['primary'],
      defaultCalendarId: 'primary',
      timeZone: 'Asia/Kolkata',
      syncPreferences: {
        showGoogleEvents: true,
        showTasks: true,
        showSips: true,
        showBills: true,
        showIpos: true,
        showGoals: true,
      },
      lastSyncedAt: null,
      lastSyncError: '',
    };
  }
  return {
    connected: conn.mode === 'oauth' || conn.mode === 'ics',
    mode: conn.mode,
    oauthConfigured,
    redirectUri,
    googleEmail: conn.googleEmail || '',
    googleName: conn.googleName || '',
    googlePicture: conn.googlePicture || '',
    icsLabel: conn.icsLabel || 'Google Calendar (iCal)',
    selectedCalendarIds: conn.selectedCalendarIds?.length ? conn.selectedCalendarIds : ['primary'],
    defaultCalendarId: conn.defaultCalendarId || 'primary',
    timeZone: conn.timeZone || 'Asia/Kolkata',
    syncPreferences: {
      showGoogleEvents: conn.syncPreferences?.showGoogleEvents !== false,
      showTasks: conn.syncPreferences?.showTasks !== false,
      showSips: conn.syncPreferences?.showSips !== false,
      showBills: conn.syncPreferences?.showBills !== false,
      showIpos: conn.syncPreferences?.showIpos !== false,
      showGoals: conn.syncPreferences?.showGoals !== false,
    },
    lastSyncedAt: conn.lastSyncedAt || null,
    lastSyncError: conn.lastSyncError || '',
  };
};

// -----------------------------------------------------------------------------
// 1. Connection status & OAuth handshake
// -----------------------------------------------------------------------------
router.get('/status', protect, async (req, res) => {
  try {
    const conn = await CalendarConnection.findOne({ user: req.user.id });
    res.json(serializeConnection(conn, req));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/auth-url', protect, async (req, res) => {
  try {
    if (!gcal.isOAuthConfigured()) {
      return res.status(400).json({
        message: 'Google OAuth credentials (GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET) are not configured on the server yet.',
        oauthConfigured: false,
        redirectUri: gcal.getRedirectUri(req),
      });
    }

    const redirectUri = gcal.getRedirectUri(req);
    const clientBase = gcal.getClientBaseUrl(req);
    const returnPath = req.query.returnTo === 'settings' ? '/settings?tab=calendar' : '/calendar';

    const state = gcal.signState({
      userId: String(req.user.id),
      nonce: crypto.randomBytes(12).toString('hex'),
      redirectUri,
      clientBase,
      returnPath,
      exp: Date.now() + 10 * 60 * 1000,
    });

    res.json({ url: gcal.buildAuthUrl({ redirectUri, state }), redirectUri });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Public OAuth callback — protected by HMAC-signed state with 10m expiration
router.get('/callback', async (req, res) => {
  const { code, state, error } = req.query;
  const parsed = gcal.verifyState(String(state || ''));
  const fallbackBase = gcal.getClientBaseUrl(req);
  const clientBase = parsed?.clientBase || fallbackBase;
  const returnPath = parsed?.returnPath || '/calendar';
  const sep = returnPath.includes('?') ? '&' : '?';

  if (error) {
    return res.redirect(`${clientBase}${returnPath}${sep}cal_error=${encodeURIComponent(String(error))}`);
  }
  if (!parsed || !code) {
    return res.redirect(`${clientBase}${returnPath}${sep}cal_error=invalid_oauth_state`);
  }

  try {
    const tokens = await gcal.exchangeCodeForTokens({
      code: String(code),
      redirectUri: parsed.redirectUri,
    });
    const profile = await gcal.fetchGoogleUserInfo(tokens.access_token);

    let conn = await CalendarConnection.findOne({ user: parsed.userId }).select(
      '+encryptedAccessToken +encryptedRefreshToken'
    );
    if (!conn) {
      conn = new CalendarConnection({ user: parsed.userId });
    }

    conn.mode = 'oauth';
    conn.googleEmail = profile.email || conn.googleEmail || '';
    conn.googleName = profile.name || conn.googleName || '';
    conn.googlePicture = profile.picture || conn.googlePicture || '';
    conn.encryptedAccessToken = gcal.encryptString(tokens.access_token);
    if (tokens.refresh_token) {
      conn.encryptedRefreshToken = gcal.encryptString(tokens.refresh_token);
    }
    conn.tokenExpiresAt = new Date(Date.now() + (Number(tokens.expires_in) || 3600) * 1000);
    conn.scope = tokens.scope || '';
    conn.lastSyncedAt = new Date();
    conn.lastSyncError = '';

    // Pre-fetch primary timezone
    try {
      const calendars = await gcal.listCalendars(conn);
      const primary = calendars.find((c) => c.primary) || calendars[0];
      if (primary) {
        conn.defaultCalendarId = primary.id;
        conn.selectedCalendarIds = [primary.id];
        if (primary.timeZone) conn.timeZone = primary.timeZone;
      }
    } catch {
      // Keep default 'primary' & 'Asia/Kolkata'
    }

    await conn.save();
    return res.redirect(`${clientBase}${returnPath}${sep}connected=1`);
  } catch (err) {
    console.error('Google Calendar OAuth callback error:', err.message);
    return res.redirect(`${clientBase}${returnPath}${sep}cal_error=${encodeURIComponent(err.message)}`);
  }
});

// Zero-OAuth secret .ics feed connection (validated immediately with SSRF guard)
router.post('/ics', protect, async (req, res) => {
  try {
    const { url, label } = req.body || {};
    const safeUrl = gcal.validateIcsUrl(url);
    const previewEvents = await gcal.fetchAndParseIcsEvents(safeUrl);

    let conn = await CalendarConnection.findOne({ user: req.user.id }).select('+encryptedIcsUrl');
    if (!conn) conn = new CalendarConnection({ user: req.user.id });

    conn.mode = 'ics';
    conn.encryptedIcsUrl = gcal.encryptString(safeUrl);
    conn.icsLabel = (label || 'Google Calendar (iCal)').trim().slice(0, 80);
    conn.lastSyncedAt = new Date();
    conn.lastSyncError = '';
    await conn.save();

    res.json({
      ...serializeConnection(conn, req),
      importedCount: previewEvents.length,
    });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Could not validate calendar feed URL.' });
  }
});

router.post('/disconnect', protect, async (req, res) => {
  try {
    const conn = await CalendarConnection.findOne({ user: req.user.id }).select(
      '+encryptedAccessToken +encryptedRefreshToken'
    );
    if (conn) {
      if (conn.mode === 'oauth') {
        const refreshToken = gcal.decryptString(conn.encryptedRefreshToken);
        const accessToken = gcal.decryptString(conn.encryptedAccessToken);
        await gcal.revokeGoogleToken(refreshToken || accessToken);
      }
      await conn.deleteOne();
    }
    res.json(serializeConnection(null, req));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/preferences', protect, async (req, res) => {
  try {
    let conn = await CalendarConnection.findOne({ user: req.user.id });
    if (!conn) conn = new CalendarConnection({ user: req.user.id, mode: 'none' });

    const { selectedCalendarIds, defaultCalendarId, timeZone, syncPreferences } = req.body || {};
    if (Array.isArray(selectedCalendarIds) && selectedCalendarIds.length > 0) {
      conn.selectedCalendarIds = selectedCalendarIds.slice(0, 20).map(String);
    }
    if (typeof defaultCalendarId === 'string' && defaultCalendarId.trim()) {
      conn.defaultCalendarId = defaultCalendarId.trim();
    }
    if (typeof timeZone === 'string' && timeZone.trim()) {
      conn.timeZone = timeZone.trim();
    }
    if (syncPreferences && typeof syncPreferences === 'object') {
      conn.syncPreferences = {
        showGoogleEvents: syncPreferences.showGoogleEvents !== false,
        showTasks: syncPreferences.showTasks !== false,
        showSips: syncPreferences.showSips !== false,
        showBills: syncPreferences.showBills !== false,
        showIpos: syncPreferences.showIpos !== false,
        showGoals: syncPreferences.showGoals !== false,
      };
    }

    await conn.save();
    res.json(serializeConnection(conn, req));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// -----------------------------------------------------------------------------
// 2. Calendars, Unified Event Feed & CRUD
// -----------------------------------------------------------------------------
router.get('/calendars', protect, async (req, res) => {
  try {
    const conn = await CalendarConnection.findOne({ user: req.user.id }).select(
      '+encryptedAccessToken +encryptedRefreshToken'
    );
    if (!conn || conn.mode === 'none') {
      return res.json([]);
    }
    if (conn.mode === 'ics') {
      return res.json([
        {
          id: 'ics',
          summary: conn.icsLabel || 'Google Calendar (iCal)',
          backgroundColor: '#2563EB',
          foregroundColor: '#FFFFFF',
          primary: true,
          accessRole: 'reader',
          timeZone: conn.timeZone || 'Asia/Kolkata',
        },
      ]);
    }
    const calendars = await gcal.listCalendars(conn);
    res.json(calendars);
  } catch (err) {
    res.status(502).json({ message: err.message || 'Failed to fetch calendars.' });
  }
});

router.get('/events', protect, async (req, res) => {
  try {
    const now = new Date();
    const defaultMin = new Date(now.getFullYear(), now.getMonth(), 1);
    const defaultMax = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const minDate = req.query.timeMin ? new Date(String(req.query.timeMin)) : defaultMin;
    const maxDate = req.query.timeMax ? new Date(String(req.query.timeMax)) : defaultMax;
    const q = String(req.query.q || '');

    const conn = await CalendarConnection.findOne({ user: req.user.id }).select(
      '+encryptedAccessToken +encryptedRefreshToken +encryptedIcsUrl'
    );

    const prefs = conn?.syncPreferences || {
      showGoogleEvents: true,
      showTasks: true,
      showSips: true,
      showBills: true,
      showIpos: true,
      showGoals: true,
    };

    const overlays = await buildLifeOsOverlays(req.user.id, minDate, maxDate, prefs);
    let googleEvents = [];
    let calendars = [];
    let syncError = '';

    if (conn && prefs.showGoogleEvents !== false && (conn.mode === 'oauth' || conn.mode === 'ics')) {
      try {
        if (conn.mode === 'oauth') {
          calendars = await gcal.listCalendars(conn);
          const calMap = new Map(calendars.map((c) => [c.id, c]));
          const targetIds = conn.selectedCalendarIds?.length ? conn.selectedCalendarIds : ['primary'];
          const results = await Promise.allSettled(
            targetIds.map((calId) =>
              gcal.listEvents(conn, {
                calendarId: calId,
                timeMin: minDate,
                timeMax: maxDate,
                q,
                calendarMeta: calMap.get(calId) || {},
              })
            )
          );
          results.forEach((r) => {
            if (r.status === 'fulfilled') googleEvents.push(...r.value);
            else syncError = r.reason?.message || 'Some calendars failed to load.';
          });
          googleEvents.sort((a, b) => new Date(a.start) - new Date(b.start));
        } else if (conn.mode === 'ics') {
          const icsUrl = gcal.decryptString(conn.encryptedIcsUrl);
          if (icsUrl) {
            googleEvents = await gcal.fetchAndParseIcsEvents(icsUrl, {
              timeMin: minDate,
              timeMax: maxDate,
              q,
            });
            calendars = [
              {
                id: 'ics',
                summary: conn.icsLabel || 'Google Calendar (iCal)',
                backgroundColor: '#2563EB',
                primary: true,
                accessRole: 'reader',
              },
            ];
          }
        }
        conn.lastSyncedAt = new Date();
        conn.lastSyncError = syncError;
        await conn.save();
      } catch (err) {
        syncError = err.message || 'Could not reach Google Calendar.';
        conn.lastSyncError = syncError;
        await conn.save();
      }
    }

    res.json({
      connection: serializeConnection(conn, req),
      calendars,
      googleEvents,
      lifeosOverlays: overlays,
      syncError,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/events', protect, async (req, res) => {
  try {
    const conn = await CalendarConnection.findOne({ user: req.user.id }).select(
      '+encryptedAccessToken +encryptedRefreshToken'
    );
    if (!conn || conn.mode !== 'oauth') {
      return res.status(400).json({
        message: 'Connect Google Calendar via OAuth to create events directly from LifeOS.',
      });
    }
    const calendarId = req.body.calendarId || conn.defaultCalendarId || 'primary';
    const created = await gcal.createEvent(conn, {
      calendarId,
      ...req.body,
      timeZone: req.body.timeZone || conn.timeZone || 'Asia/Kolkata',
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Failed to create event.' });
  }
});

router.put('/events/:eventId', protect, async (req, res) => {
  try {
    const conn = await CalendarConnection.findOne({ user: req.user.id }).select(
      '+encryptedAccessToken +encryptedRefreshToken'
    );
    if (!conn || conn.mode !== 'oauth') {
      return res.status(400).json({
        message: 'Connect Google Calendar via OAuth to edit events.',
      });
    }
    const calendarId = req.body.calendarId || req.query.calendarId || conn.defaultCalendarId || 'primary';
    const updated = await gcal.updateEvent(conn, {
      calendarId,
      eventId: req.params.eventId,
      ...req.body,
      timeZone: req.body.timeZone || conn.timeZone || 'Asia/Kolkata',
    });
    res.json(updated);
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Failed to update event.' });
  }
});

router.delete('/events/:eventId', protect, async (req, res) => {
  try {
    const conn = await CalendarConnection.findOne({ user: req.user.id }).select(
      '+encryptedAccessToken +encryptedRefreshToken'
    );
    if (!conn || conn.mode !== 'oauth') {
      return res.status(400).json({
        message: 'Connect Google Calendar via OAuth to delete events.',
      });
    }
    const calendarId = req.query.calendarId || conn.defaultCalendarId || 'primary';
    await gcal.deleteEvent(conn, {
      calendarId,
      eventId: req.params.eventId,
      sendUpdates: req.query.sendUpdates === 'all' ? 'all' : 'none',
    });

    await Task.updateMany(
      { user: req.user.id, googleEventId: req.params.eventId },
      { $set: { googleEventId: null, googleCalendarId: null } }
    );

    res.json({ ok: true });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Failed to delete event.' });
  }
});

router.post('/freebusy', protect, async (req, res) => {
  try {
    const conn = await CalendarConnection.findOne({ user: req.user.id }).select(
      '+encryptedAccessToken +encryptedRefreshToken'
    );
    if (!conn || conn.mode !== 'oauth') {
      return res.status(400).json({ message: 'OAuth connection required to check Free/Busy.' });
    }
    const { timeMin, timeMax, calendarIds } = req.body || {};
    const busy = await gcal.checkFreeBusy(conn, {
      calendarIds: Array.isArray(calendarIds) && calendarIds.length ? calendarIds : conn.selectedCalendarIds,
      timeMin,
      timeMax,
      timeZone: conn.timeZone || 'Asia/Kolkata',
    });
    res.json(busy);
  } catch (err) {
    res.status(502).json({ message: err.message });
  }
});

// 1-Click Push / Sync any LifeOS Task straight onto Google Calendar
router.post('/sync-task/:taskId', protect, async (req, res) => {
  try {
    const conn = await CalendarConnection.findOne({ user: req.user.id }).select(
      '+encryptedAccessToken +encryptedRefreshToken'
    );
    if (!conn || conn.mode !== 'oauth') {
      return res.status(400).json({
        message: 'Connect Google Calendar via OAuth to push tasks to Google Calendar.',
      });
    }
    const task = await Task.findOne({ _id: req.params.taskId, user: req.user.id }).populate('linkedGoal', 'title');
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    const calendarId = task.googleCalendarId || conn.defaultCalendarId || 'primary';
    const startKey = toDateKey(task.dueDate || new Date());
    const description = [
      `Priority: ${task.priority || 'Medium'}${task.isUrgent ? ' (Urgent)' : ''}`,
      task.linkedGoal?.title ? `Goal: ${task.linkedGoal.title}` : null,
      'Synced from LifeOS',
    ].filter(Boolean).join('\n');

    let ev;
    if (task.googleEventId) {
      ev = await gcal.updateEvent(conn, {
        calendarId,
        eventId: task.googleEventId,
        title: task.isCompleted ? `✓ ${task.title}` : task.title,
        description,
        start: startKey,
        allDay: true,
      });
    } else {
      ev = await gcal.createEvent(conn, {
        calendarId,
        title: task.isCompleted ? `✓ ${task.title}` : task.title,
        description,
        start: startKey,
        allDay: true,
      });
      task.googleEventId = ev.id;
      task.googleCalendarId = calendarId;
      await task.save();
    }

    res.json({ task, event: ev });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Failed to sync task.' });
  }
});

module.exports = router;
