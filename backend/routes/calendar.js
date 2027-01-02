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
const {
  syncTaskToGoogle,
  pullGoogleTasksIntoLifeOS,
  runFullTaskSync,
} = require('../services/taskCalendarSync');
const { pullCrmMeetingsIntoLifeOS } = require('../services/crmMeetingSync');

const buildTaskOverlay = (t, liveGoogleEvent = null) => {
  const isCrm = Boolean(t.crmLeadId);
  const key = toDateKey(t.dueDate);
  if (!key && !liveGoogleEvent?.start) return null;

  const hasTime = Boolean(t.meetingTime && /^\d{1,2}:\d{2}$/.test(t.meetingTime));
  let start = liveGoogleEvent ? (liveGoogleEvent.allDay ? String(liveGoogleEvent.start).slice(0, 10) : liveGoogleEvent.start) : key;
  let end = liveGoogleEvent ? liveGoogleEvent.end : addDaysKey(key, 1);
  let allDay = liveGoogleEvent ? Boolean(liveGoogleEvent.allDay) : true;

  if (!liveGoogleEvent && isCrm && hasTime && key) {
    const [hh, mm] = t.meetingTime.split(':').map((n) => String(Number(n) || 0).padStart(2, '0'));
    const startObj = new Date(`${key}T${hh}:${mm}:00+05:30`);
    const durMin = Math.min(480, Math.max(10, Number(t.meetingDurationMin) || 30));
    const endObj = new Date(startObj.getTime() + durMin * 60 * 1000);
    start = startObj.toISOString();
    end = endObj.toISOString();
    allDay = false;
  }

  return {
    id: `${isCrm ? 'crm' : 'task'}-${t._id}`,
    source: isCrm ? 'crm' : 'task',
    sourceId: String(t._id),
    title: t.title,
    priority: t.priority,
    isUrgent: Boolean(t.isUrgent),
    isCompleted: Boolean(t.isCompleted),
    googleEventId: liveGoogleEvent?.id || t.googleEventId || null,
    googleCalendarId: liveGoogleEvent?.calendarId || t.googleCalendarId || null,
    googleTaskId: t.googleTaskId || null,
    htmlLink: liveGoogleEvent?.htmlLink || '',
    meetLink: liveGoogleEvent?.meetLink || (/^https?:\/\/meet\.google\.com/i.test(t.meetingLocation || '') ? t.meetingLocation : ''),
    location: isCrm ? (t.meetingLocation || liveGoogleEvent?.location || '') : '',
    synced: Boolean(liveGoogleEvent || t.googleEventId || t.googleTaskId),
    syncSource: t.syncSource || 'lifeos',
    crmLeadId: t.crmLeadId || null,
    crmEventId: t.crmEventId || null,
    crmUrl: t.crmUrl || (t.crmLeadId ? `https://leads.webiox.tech/leads/${t.crmLeadId}` : ''),
    crmPhone: t.crmPhone || '',
    crmEmail: t.crmEmail || '',
    meetingMode: t.meetingMode || (isCrm ? 'call' : ''),
    meetingDurationMin: t.meetingDurationMin || 30,
    color: t.isCompleted
      ? '#94A3B8'
      : isCrm
      ? '#7C3AED'
      : t.isUrgent || t.priority === 'High'
      ? '#E11D48'
      : '#2563EB',
    description: t.notes || `${t.priority || 'Medium'} priority${t.linkedGoal?.title ? ` · Goal: ${t.linkedGoal.title}` : ''}`,
    start,
    end,
    allDay,
    readOnly: true,
    linkTo: isCrm ? '/routine?tab=tasks' : '/routine?tab=tasks',
  };
};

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
    const item = buildTaskOverlay(t);
    if (item) overlays.push(item);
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
      selectedCalendarIds: ['primary'],
      defaultCalendarId: 'primary',
      timeZone: 'Asia/Kolkata',
      syncPreferences: {
        showGoogleEvents: true,
        showTasks: true,
        autoSyncTasks: true,
        showSips: true,
        showBills: true,
        showIpos: true,
        showGoals: true,
      },
      hasTasksScope: false,
      lastSyncedAt: null,
      lastSyncError: '',
    };
  }
  return {
    connected: conn.mode === 'oauth',
    mode: conn.mode,
    oauthConfigured,
    hasTasksScope: gcal.hasTasksScope(conn),
    redirectUri,
    googleEmail: conn.googleEmail || '',
    googleName: conn.googleName || '',
    googlePicture: conn.googlePicture || '',
    selectedCalendarIds: conn.selectedCalendarIds?.length ? conn.selectedCalendarIds : ['primary'],
    defaultCalendarId: conn.defaultCalendarId || 'primary',
    timeZone: conn.timeZone || 'Asia/Kolkata',
    syncPreferences: {
      showGoogleEvents: conn.syncPreferences?.showGoogleEvents !== false,
      showTasks: conn.syncPreferences?.showTasks !== false,
      autoSyncTasks: conn.syncPreferences?.autoSyncTasks !== false,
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

    // Pre-fetch calendars & auto-enable primary + Birthdays + Holidays by default
    try {
      const calendars = await gcal.listCalendars(conn);
      const primary = calendars.find((c) => c.primary) || calendars[0];
      if (primary) {
        conn.defaultCalendarId = primary.id;
        if (primary.timeZone) conn.timeZone = primary.timeZone;
      }
      const autoSelected = calendars
        .filter(
          (c) =>
            c.primary ||
            c.selected ||
            /birthday|holiday|contacts/i.test(`${c.id} ${c.summary}`)
        )
        .map((c) => c.id);
      if (autoSelected.length > 0) {
        conn.selectedCalendarIds = Array.from(new Set(autoSelected));
      } else if (primary) {
        conn.selectedCalendarIds = [primary.id];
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
        autoSyncTasks: syncPreferences.autoSyncTasks !== false,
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
    if (!conn || conn.mode !== 'oauth') {
      return res.json([]);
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
      '+encryptedAccessToken +encryptedRefreshToken'
    );

    const prefs = conn?.syncPreferences || {
      showGoogleEvents: true,
      showTasks: true,
      autoSyncTasks: true,
      showSips: true,
      showBills: true,
      showIpos: true,
      showGoals: true,
    };

    let googleEvents = [];
    let calendars = [];
    let syncError = '';
    let tasksSyncInfo = { needsTasksReconnect: false };

    if (conn && conn.mode === 'oauth') {
      // 1. Auto catch-up pull from Google Tasks + Webiox Tech CRM (throttled, non-blocking on errors)
      const [tasksInfo] = await Promise.all([
        pullGoogleTasksIntoLifeOS(req.user.id, {
          throttleMs: 30_000,
          existingConn: conn,
        }),
        pullCrmMeetingsIntoLifeOS({
          userId: req.user.id,
          throttleMs: 120_000,
        }).catch(() => {}),
      ]);
      tasksSyncInfo = tasksInfo;

      // 2. Fetch live Google Calendar Events across selected calendars
      if (prefs.showGoogleEvents !== false) {
        try {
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
          conn.lastSyncedAt = new Date();
          conn.lastSyncError = syncError;
          await conn.save();
        } catch (err) {
          syncError = err.message || 'Could not reach Google Calendar.';
          conn.lastSyncError = syncError;
          await conn.save();
        }
      }
    }

    // 3. Build LifeOS overlays AFTER pulling Google Tasks so newly pulled tasks appear immediately
    const rawOverlays = await buildLifeOsOverlays(req.user.id, minDate, maxDate, prefs);

    // 4. STRICT DEDUPLICATION: merge any Google Calendar event that matches a LifeOS Task.googleEventId
    //    into ONE single unified Task card (never show the same task twice!)
    const linkedTasks = await Task.find({
      user: req.user.id,
      googleEventId: { $ne: null },
    })
      .populate('linkedGoal', 'title')
      .lean();
    const taskByEventId = new Map(linkedTasks.map((t) => [t.googleEventId, t]));
    const mergedTaskIds = new Set();

    const dedupedGoogleEvents = [];
    for (const ev of googleEvents) {
      const linkedTask = taskByEventId.get(ev.id);
      if (linkedTask) {
        mergedTaskIds.add(String(linkedTask._id));
        if (prefs.showTasks !== false || linkedTask.crmLeadId) {
          // Emit ONCE as a unified synced CRM meeting or task carrying Google's live htmlLink/meetLink
          const unified = buildTaskOverlay(linkedTask, ev);
          if (unified) dedupedGoogleEvents.push(unified);
        }
      } else {
        dedupedGoogleEvents.push(ev);
      }
    }

    const dedupedOverlays = rawOverlays.filter(
      (item) => !((item.source === 'task' || item.source === 'crm') && mergedTaskIds.has(String(item.sourceId)))
    );

    res.json({
      connection: serializeConnection(conn, req),
      calendars,
      googleEvents: dedupedGoogleEvents,
      lifeosOverlays: dedupedOverlays,
      syncError,
      needsTasksReconnect: Boolean(tasksSyncInfo.needsTasksReconnect),
      tasksMessage: tasksSyncInfo.tasksMessage || '',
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

// Full 2-way reconciliation: pushes unsynced LifeOS Tasks -> Google and pulls Google Tasks -> LifeOS
router.post('/sync-now', protect, async (req, res) => {
  try {
    const result = await runFullTaskSync(req.user.id);
    if (!result.ok) {
      return res.status(400).json({ message: result.message || 'Calendar is not connected.' });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message || 'Sync failed.' });
  }
});

// 1-Click Push / Sync any LifeOS Task straight onto Google (Task or Event via shared engine)
router.post('/sync-task/:taskId', protect, async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.taskId, user: req.user.id }).populate('linkedGoal', 'title');
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    const result = await syncTaskToGoogle(req.user.id, task, { force: true, safe: false });
    const updatedTask = await Task.findById(task._id).populate('linkedGoal', 'title');
    res.json({ task: updatedTask, ...result });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Failed to sync task.' });
  }
});

module.exports = router;
