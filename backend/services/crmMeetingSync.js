/**
 * Idempotent CRM Important Meeting -> LifeOS Task + Google Calendar Sync Service.
 * Ensures a single meeting created/updated in Webiox Tech CRM appears cleanly across:
 *   1. Webiox CRM Follow-Ups
 *   2. LifeOS Tasks (linked via crmLeadId)
 *   3. LifeOS Calendar & Google Calendar (linked via googleEventId — zero duplicates!)
 */

const Task = require('../models/Task');
const User = require('../models/User');
const CalendarConnection = require('../models/CalendarConnection');
const gcal = require('./googleCalendarService');

const resolveOwnerUserId = async () => {
  const ownerEmail = (process.env.LIFEOS_OWNER_EMAIL || 'manthanvaghasiya07@gmail.com').trim().toLowerCase();
  let user = await User.findOne({ email: ownerEmail }).select('_id').lean();
  if (!user) {
    user = await User.findOne().sort({ createdAt: 1 }).select('_id').lean();
  }
  return user?._id || null;
};

const buildIstStartEnd = (dateKey, timeStr) => {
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
    };
  }

  const hh = String(Math.min(23, Number(timeMatch[1]))).padStart(2, '0');
  const mm = String(Math.min(59, Number(timeMatch[2]))).padStart(2, '0');
  const start = new Date(`${cleanDate}T${hh}:${mm}:00+05:30`);
  const end = new Date(start.getTime() + 30 * 60 * 1000); // 30-min default meeting slot
  return {
    allDay: false,
    startKey: cleanDate,
    dueDate: start,
    endDate: end,
  };
};

const getOAuthConnection = async (userId) => {
  const conn = await CalendarConnection.findOne({ user: userId }).select(
    '+encryptedAccessToken +encryptedRefreshToken'
  );
  if (!conn || conn.mode !== 'oauth') return null;
  return conn;
};

const upsertCrmMeeting = async ({ userId, payload }) => {
  const resolvedUserId = userId || (await resolveOwnerUserId());
  if (!resolvedUserId) {
    throw new Error('LifeOS owner user not found.');
  }

  const crmLeadId = String(payload?.crmLeadId || '').trim();
  if (!crmLeadId) {
    throw new Error('crmLeadId is required.');
  }

  const name = String(payload.name || 'Client Meeting').trim();
  const label = String(payload.followupLabel || '').trim();
  const time = String(payload.followupTime || '').trim();
  const city = String(payload.city || '').trim();
  const biz = String(payload.businessType || '').trim();
  const crmUrl = String(payload.crmUrl || `https://leads.webiox.tech/leads/${crmLeadId}`).trim();

  const { allDay, startKey, dueDate, endDate } = buildIstStartEnd(payload.followupDate, time);

  const taskTitle = label
    ? `CRM: ${name} — ${label}${time ? ` (${time})` : ''}`
    : `CRM Meeting: ${name}${time ? ` (${time})` : ''}`;

  const notes = [
    'Important Webiox Tech CRM Meeting',
    biz || city ? `Client: ${[biz, city].filter(Boolean).join(' · ')}` : null,
    payload.type ? `Pipeline: ${payload.type} (${payload.status || 'Pending'})` : null,
    label ? `Agenda: ${label}` : null,
    `Open in CRM: ${crmUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  let task = await Task.findOne({ user: resolvedUserId, crmLeadId });
  if (task) {
    task.title = taskTitle.slice(0, 200);
    task.dueDate = dueDate;
    task.meetingTime = time;
    task.crmUrl = crmUrl;
    task.notes = notes.slice(0, 1000);
    task.priority = 'High';
    task.isUrgent = true;
    task.isCompleted = false;
    await task.save();
  } else {
    task = await Task.create({
      user: resolvedUserId,
      title: taskTitle.slice(0, 200),
      dueDate,
      meetingTime: time,
      crmLeadId,
      crmUrl,
      notes: notes.slice(0, 1000),
      priority: 'High',
      isUrgent: true,
      isCompleted: false,
      syncSource: 'lifeos',
    });
  }

  // Push directly to Google Calendar as a real event (timed if followupTime set, else all-day)
  let calendarSynced = false;
  let calendarError = '';
  try {
    const conn = await getOAuthConnection(resolvedUserId);
    if (conn) {
      const calendarId = task.googleCalendarId || conn.defaultCalendarId || 'primary';
      const eventPayload = {
        calendarId,
        title: `★ ${taskTitle}`.slice(0, 200),
        description: notes,
        location: crmUrl,
        start: allDay ? startKey : dueDate,
        end: allDay ? null : endDate,
        allDay,
      };

      if (task.googleEventId) {
        try {
          await gcal.updateEvent(conn, { ...eventPayload, eventId: task.googleEventId });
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
    googleEventId: task.googleEventId || null,
    calendarSynced,
    calendarError: calendarError || undefined,
  };
};

const cancelCrmMeeting = async ({ userId, crmLeadId }) => {
  const resolvedUserId = userId || (await resolveOwnerUserId());
  if (!resolvedUserId || !crmLeadId) return { ok: true, action: 'noop' };

  const task = await Task.findOne({ user: resolvedUserId, crmLeadId: String(crmLeadId).trim() });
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

module.exports = {
  resolveOwnerUserId,
  upsertCrmMeeting,
  cancelCrmMeeting,
};
