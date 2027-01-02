/**
 * Idempotent CRM Meeting <-> LifeOS Task + Google Calendar Sync Service.
 * Ensures every meeting created/updated in Webiox Tech CRM (call, Google Meet,
 * demo, or in-person visit) appears cleanly with ZERO duplicates across:
 *   1. Webiox CRM Follow-Ups / Meetings
 *   2. LifeOS Tasks (linked via crmEventId || crmLeadId)
 *   3. LifeOS Calendar (timed block w/ Call, WhatsApp, Meet, Open CRM actions)
 *   4. Google Calendar (timed event, brand color, Meet link, 30m+10m popup reminders)
 */

const Task = require('../models/Task');
const User = require('../models/User');
const CalendarConnection = require('../models/CalendarConnection');
const gcal = require('./googleCalendarService');

const VALID_MODES = new Set(['call', 'meet', 'in_person', 'other']);
const lastPullByUser = new Map(); // lightweight per-process throttle for auto catch-up pull

const getCrmConfig = () => {
  const baseUrl = (process.env.CRM_BASE_URL || 'https://leads.webiox.tech').replace(/\/+$/, '');
  const secret = (process.env.CRM_BRIDGE_SECRET || '').trim();
  return { baseUrl, secret, configured: secret.length >= 16 };
};

const resolveOwnerUserId = async () => {
  const ownerEmail = (process.env.LIFEOS_OWNER_EMAIL || 'manthanvaghasiya07@gmail.com').trim().toLowerCase();
  let user = await User.findOne({ email: ownerEmail }).select('_id').lean();
  if (!user) {
    user = await User.findOne().sort({ createdAt: 1 }).select('_id').lean();
  }
  return user?._id || null;
};

const clampDuration = (raw) => {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 30;
  return Math.min(480, Math.max(10, Math.round(n)));
};

const normalizeMode = (raw, { addMeet = false, location = '' } = {}) => {
  const val = String(raw || '').trim().toLowerCase();
  if (VALID_MODES.has(val)) return val;
  if (addMeet || /meet|zoom|video|online/i.test(val)) return 'meet';
  if (/call|phone/i.test(val)) return 'call';
  if (/visit|office|person|site/i.test(val) || (location && !/^https?:\/\//i.test(location))) return 'in_person';
  return 'call';
};

const normalizeReminders = (raw) => {
  if (Array.isArray(raw) && raw.length > 0) {
    const clean = raw
      .map((m) => Number(m))
      .filter((m) => Number.isFinite(m) && m >= 0 && m <= 1440)
      .slice(0, 5);
    if (clean.length > 0) return clean;
  }
  return [30, 10]; // 30m prep alert + 10m join alert before client meetings
};

const buildIstStartEnd = (dateKey, timeStr, durationMin = 30) => {
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))
    ? String(dateKey)
    : new Date(dateKey).toISOString().slice(0, 10);

  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || '').trim());
  if (!timeMatch) {
    return {
      allDay: true,
      startKey: cleanDate,
      dueDate: new Date(`${cleanDate}T09:00:00+05:30`),
      endDate: null,
      hhmm: '',
    };
  }

  const hh = String(Math.min(23, Number(timeMatch[1]))).padStart(2, '0');
  const mm = String(Math.min(59, Number(timeMatch[2]))).padStart(2, '0');
  const start = new Date(`${cleanDate}T${hh}:${mm}:00+05:30`);
  const end = new Date(start.getTime() + clampDuration(durationMin) * 60 * 1000);
  return {
    allDay: false,
    startKey: cleanDate,
    dueDate: start,
    endDate: end,
    hhmm: `${hh}:${mm}`,
  };
};

const getOAuthConnection = async (userId) => {
  const conn = await CalendarConnection.findOne({ user: userId }).select(
    '+encryptedAccessToken +encryptedRefreshToken'
  );
  if (!conn || conn.mode !== 'oauth') return null;
  return conn;
};

const MODE_LABELS = {
  call: 'Call',
  meet: 'Google Meet',
  in_person: 'In-Person',
  other: 'Meeting',
};

const upsertCrmMeeting = async ({ userId, payload }) => {
  const resolvedUserId = userId || (await resolveOwnerUserId());
  if (!resolvedUserId) {
    throw new Error('LifeOS owner user not found.');
  }

  const crmLeadId = String(payload?.crmLeadId || '').trim();
  const crmEventId = String(payload?.crmEventId || '').trim() || null;
  if (!crmLeadId) {
    throw new Error('crmLeadId is required.');
  }

  const name = String(payload.name || 'Client Meeting').trim();
  const label = String(payload.followupLabel || payload.agenda || '').trim();
  const time = String(payload.followupTime || payload.time || '').trim();
  const city = String(payload.city || '').trim();
  const biz = String(payload.businessType || '').trim();
  const phone = String(payload.phone || payload.crmPhone || '').trim().slice(0, 40);
  const email = String(payload.email || payload.attendeeEmail || payload.crmEmail || '').trim().slice(0, 160);
  const location = String(payload.location || payload.meetingLocation || '').trim().slice(0, 300);
  const durationMin = clampDuration(payload.durationMinutes || payload.meetingDurationMin || 30);
  const requestedMeet = Boolean(payload.addMeet) || String(payload.meetingMode || '').toLowerCase() === 'meet';
  const meetingMode = normalizeMode(payload.meetingMode, { addMeet: requestedMeet, location });
  const sendInvite = Boolean(payload.sendInvite);
  const reminders = normalizeReminders(payload.reminders);
  const crmUrl = String(payload.crmUrl || `https://leads.webiox.tech/leads/${crmLeadId}`).trim();

  const { allDay, startKey, dueDate, endDate, hhmm } = buildIstStartEnd(
    payload.followupDate || payload.date,
    time,
    durationMin
  );

  const modeTag = MODE_LABELS[meetingMode] || 'Meeting';
  const taskTitle = label
    ? `${name} — ${label}`
    : `${modeTag}: ${name}`;

  const notes = [
    `Webiox Tech CRM · ${modeTag}${durationMin ? ` (${durationMin} min)` : ''}`,
    biz || city ? `Client: ${[biz, city].filter(Boolean).join(' · ')}` : null,
    phone ? `Phone: ${phone}` : null,
    email ? `Email: ${email}` : null,
    location ? `Location: ${location}` : null,
    payload.type ? `Pipeline: ${payload.type} (${payload.status || 'Pending'})` : null,
    label ? `Agenda: ${label}` : null,
    `Open in CRM: ${crmUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  // Match by unique crmEventId when provided (allows multiple meetings per client!),
  // else fall back to legacy crmLeadId lookup for 100% backward compatibility.
  let task = null;
  if (crmEventId) {
    task = await Task.findOne({ user: resolvedUserId, crmEventId });
  }
  if (!task && !crmEventId) {
    task = await Task.findOne({ user: resolvedUserId, crmLeadId, crmEventId: null });
  }
  if (!task && crmEventId) {
    // Also adopt a legacy single-meeting record on the same day if one already existed
    const dayStart = new Date(`${startKey}T00:00:00+05:30`);
    const dayEnd = new Date(`${startKey}T23:59:59+05:30`);
    task = await Task.findOne({
      user: resolvedUserId,
      crmLeadId,
      crmEventId: null,
      dueDate: { $gte: dayStart, $lte: dayEnd },
    });
  }

  const fields = {
    title: taskTitle.slice(0, 200),
    dueDate,
    meetingTime: hhmm,
    scheduledTime: hhmm,
    meetingMode,
    meetingDurationMin: durationMin,
    meetingLocation: location,
    crmLeadId,
    crmEventId,
    crmUrl,
    crmPhone: phone,
    crmEmail: email,
    notes: notes.slice(0, 1000),
    priority: 'High',
    isUrgent: true,
    isCompleted: Boolean(payload.isCompleted),
  };

  if (task) {
    Object.assign(task, fields);
    await task.save();
  } else {
    task = await Task.create({
      user: resolvedUserId,
      syncSource: 'lifeos',
      ...fields,
    });
  }

  // Push directly to Google Calendar as a real event with reminders, brand color & optional Meet link
  let calendarSynced = false;
  let calendarError = '';
  let meetLink = '';
  let htmlLink = '';
  try {
    const conn = await getOAuthConnection(resolvedUserId);
    if (conn) {
      const calendarId = task.googleCalendarId || conn.defaultCalendarId || 'primary';
      const eventPayload = {
        calendarId,
        title: `${task.isCompleted ? '✓ ' : '★ '}[Webiox] ${taskTitle}`.slice(0, 200),
        description: notes,
        location: location || crmUrl,
        start: allDay ? startKey : dueDate,
        end: allDay ? null : endDate,
        allDay,
        attendees: email ? [email] : [],
        addMeet: !allDay && requestedMeet,
        sendUpdates: sendInvite && email ? 'all' : 'none',
        colorId: '3', // Grape/Violet — visually distinct for Webiox CRM client meetings
        reminders: allDay ? null : reminders,
        extendedPrivate: {
          lifeosSource: 'crm_meeting',
          lifeosCrmLeadId: crmLeadId,
          lifeosCrmEventId: crmEventId || '',
        },
        timeZone: conn.timeZone || 'Asia/Kolkata',
      };

      if (task.googleEventId) {
        try {
          const updatedEv = await gcal.updateEvent(conn, { ...eventPayload, eventId: task.googleEventId });
          meetLink = updatedEv?.meetLink || '';
          htmlLink = updatedEv?.htmlLink || '';
          calendarSynced = true;
        } catch (err) {
          if (err.status === 404 || err.status === 410) {
            task.googleEventId = null;
          } else {
            throw err;
          }
        }
      }

      if (!calendarSynced) {
        const createdEv = await gcal.createEvent(conn, eventPayload);
        if (createdEv?.id) {
          task.googleEventId = createdEv.id;
          task.googleCalendarId = calendarId;
          meetLink = createdEv.meetLink || '';
          htmlLink = createdEv.htmlLink || '';
          if (meetLink && !task.meetingLocation) {
            task.meetingLocation = meetLink;
          }
          await task.save();
          calendarSynced = true;
        }
      }
    }
  } catch (err) {
    calendarError = err.message || 'Google Calendar sync failed.';
    console.warn('[CRM-MEETING-SYNC] Google Calendar warning:', calendarError);
  }

  return {
    ok: true,
    action: 'upserted',
    taskId: String(task._id),
    crmLeadId,
    crmEventId,
    googleEventId: task.googleEventId || null,
    meetLink: meetLink || undefined,
    htmlLink: htmlLink || undefined,
    calendarSynced,
    calendarError: calendarError || undefined,
  };
};

const completeCrmMeeting = async ({ userId, crmEventId, crmLeadId }) => {
  const resolvedUserId = userId || (await resolveOwnerUserId());
  if (!resolvedUserId) return { ok: true, action: 'noop' };

  const query = crmEventId
    ? { user: resolvedUserId, crmEventId: String(crmEventId).trim() }
    : crmLeadId
    ? { user: resolvedUserId, crmLeadId: String(crmLeadId).trim() }
    : null;
  if (!query) return { ok: true, action: 'noop' };

  const task = await Task.findOne(query);
  if (!task) return { ok: true, action: 'not_found' };

  task.isCompleted = true;
  task.lastCompletedDate = new Date().toISOString().slice(0, 10);
  await task.save();

  if (task.googleEventId) {
    try {
      const conn = await getOAuthConnection(resolvedUserId);
      if (conn) {
        await gcal.updateEvent(conn, {
          calendarId: task.googleCalendarId || conn.defaultCalendarId || 'primary',
          eventId: task.googleEventId,
          title: `✓ [Webiox] ${task.title.replace(/^[✓★]\s*(\[Webiox\]\s*)?/i, '')}`.slice(0, 200),
          start: task.meetingTime ? task.dueDate : task.dueDate.toISOString().slice(0, 10),
          end: task.meetingTime
            ? new Date(task.dueDate.getTime() + clampDuration(task.meetingDurationMin) * 60 * 1000)
            : null,
          allDay: !task.meetingTime,
        });
      }
    } catch (err) {
      if (err.status !== 404 && err.status !== 410) {
        console.warn('[CRM-MEETING-SYNC] complete Calendar warning:', err.message);
      }
    }
  }

  return { ok: true, action: 'completed', taskId: String(task._id) };
};

const cancelCrmMeeting = async ({ userId, crmEventId, crmLeadId }) => {
  const resolvedUserId = userId || (await resolveOwnerUserId());
  if (!resolvedUserId) return { ok: true, action: 'noop' };

  const query = crmEventId
    ? { user: resolvedUserId, crmEventId: String(crmEventId).trim() }
    : crmLeadId
    ? { user: resolvedUserId, crmLeadId: String(crmLeadId).trim() }
    : null;
  if (!query) return { ok: true, action: 'noop' };

  const task = await Task.findOne(query);
  if (!task) return { ok: true, action: 'not_found' };

  if (task.googleEventId) {
    try {
      const conn = await getOAuthConnection(resolvedUserId);
      if (conn) {
        await gcal.deleteEvent(conn, {
          calendarId: task.googleCalendarId || conn.defaultCalendarId || 'primary',
          eventId: task.googleEventId,
        });
      }
    } catch (err) {
      if (err.status !== 404 && err.status !== 410) {
        console.warn('[CRM-MEETING-SYNC] Google Calendar delete warning:', err.message);
      }
    }
  }

  if (task.isCompleted) {
    task.googleEventId = null;
    await task.save();
  } else {
    await task.deleteOne();
  }

  return { ok: true, action: 'cancelled' };
};

/**
 * Throttled auto catch-up pull from Webiox CRM -> LifeOS Tasks + Google Calendar.
 * Safe to invoke silently when opening /calendar or /tasks so missed webhooks
 * self-heal automatically with zero manual button clicks.
 */
const pullCrmMeetingsIntoLifeOS = async ({ userId, throttleMs = 120_000, force = false } = {}) => {
  const { baseUrl, secret, configured } = getCrmConfig();
  if (!configured) return { ok: false, skipped: true, reason: 'not_configured', syncedCount: 0, calendarCount: 0 };

  const resolvedUserId = userId || (await resolveOwnerUserId());
  if (!resolvedUserId) return { ok: false, skipped: true, syncedCount: 0, calendarCount: 0 };

  const key = String(resolvedUserId);
  const lastAt = lastPullByUser.get(key) || 0;
  if (!force && throttleMs > 0 && Date.now() - lastAt < throttleMs) {
    return { ok: true, throttled: true, syncedCount: 0, calendarCount: 0 };
  }
  lastPullByUser.set(key, Date.now());

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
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
      return { ok: false, status: response.status, syncedCount: 0, calendarCount: 0 };
    }

    const data = await response.json();
    const meetings = Array.isArray(data?.meetings) ? data.meetings : [];
    let syncedCount = 0;
    let calendarCount = 0;

    for (const m of meetings) {
      const out = await upsertCrmMeeting({ userId: resolvedUserId, payload: m });
      if (out?.ok) syncedCount += 1;
      if (out?.calendarSynced) calendarCount += 1;
    }

    return { ok: true, total: meetings.length, syncedCount, calendarCount };
  } catch (err) {
    // Allow quick retry on transient failure
    lastPullByUser.delete(key);
    return { ok: false, error: err.message, syncedCount: 0, calendarCount: 0 };
  } finally {
    clearTimeout(timer);
  }
};

module.exports = {
  getCrmConfig,
  resolveOwnerUserId,
  upsertCrmMeeting,
  completeCrmMeeting,
  cancelCrmMeeting,
  pullCrmMeetingsIntoLifeOS,
};
