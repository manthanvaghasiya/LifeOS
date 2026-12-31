const CalendarConnection = require('../models/CalendarConnection');
const Task = require('../models/Task');
const gcal = require('./googleCalendarService');
const gtasks = require('./googleTasksService');

const toDateKey = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getActiveConnection = async (userId) => {
  const conn = await CalendarConnection.findOne({ user: userId }).select(
    '+encryptedAccessToken +encryptedRefreshToken'
  );
  if (!conn || conn.mode !== 'oauth') return null;
  return conn;
};

const formatTaskDescription = (task) =>
  [
    task.notes ? task.notes : null,
    `Priority: ${task.priority || 'Medium'}${task.isUrgent ? ' (Urgent)' : ''}`,
    task.linkedGoal?.title ? `Goal: ${task.linkedGoal.title}` : null,
    'Synced with LifeOS',
  ]
    .filter(Boolean)
    .join('\n');

/**
 * Automatically pushes a LifeOS Task to Google (prefers native Google Tasks when
 * the user granted the `/auth/tasks` scope, otherwise seamlessly falls back to a
 * linked Google Calendar event so tasks ALWAYS appear on Google Calendar!).
 * Never throws in `safe: true` mode so local LifeOS saves always succeed.
 */
const syncTaskToGoogle = async (userId, taskDoc, { force = false, safe = true } = {}) => {
  try {
    const conn = await getActiveConnection(userId);
    if (!conn) return { synced: false, reason: 'not_connected' };
    if (!force && conn.syncPreferences?.autoSyncTasks === false) {
      return { synced: false, reason: 'auto_sync_disabled' };
    }

    const task = taskDoc.populate ? await taskDoc.populate('linkedGoal', 'title') : taskDoc;
    const dueDate = task.dueDate || new Date();
    const startKey = toDateKey(dueDate);
    const description = formatTaskDescription(task);
    const titleWithStatus = task.isCompleted ? `✓ ${task.title}` : task.title;
    const useTasksApi = gcal.hasTasksScope(conn);

    // 1. If already linked to a Google Task -> update it in place
    if (task.googleTaskId && useTasksApi) {
      const updated = await gtasks.updateGoogleTask(conn, {
        taskListId: task.googleTaskListId || '@default',
        taskId: task.googleTaskId,
        title: task.title,
        notes: task.notes || description,
        due: dueDate,
        status: task.isCompleted ? 'completed' : 'needsAction',
      });
      return { synced: true, kind: 'google_task', googleTask: updated };
    }

    // 2. If already linked to a Google Calendar Event -> update it in place
    if (task.googleEventId) {
      const calendarId = task.googleCalendarId || conn.defaultCalendarId || 'primary';
      try {
        const ev = await gcal.updateEvent(conn, {
          calendarId,
          eventId: task.googleEventId,
          title: titleWithStatus,
          description,
          start: startKey,
          allDay: true,
        });
        return { synced: true, kind: 'google_event', event: ev };
      } catch (err) {
        // If user deleted the event directly in Google Calendar (404/410), clear stale link & recreate
        if (err.status === 404 || err.status === 410) {
          task.googleEventId = null;
          task.googleCalendarId = null;
        } else {
          throw err;
        }
      }
    }

    // 3. New push: prefer Google Tasks API when scope granted (so it shows as a real Task in Google Calendar!)
    if (useTasksApi) {
      try {
        const created = await gtasks.createGoogleTask(conn, {
          taskListId: '@default',
          title: task.title,
          notes: description,
          due: dueDate,
          status: task.isCompleted ? 'completed' : 'needsAction',
        });
        if (created?.id) {
          await Task.findByIdAndUpdate(task._id, {
            googleTaskId: created.id,
            googleTaskListId: '@default',
          });
          task.googleTaskId = created.id;
          task.googleTaskListId = '@default';
          return { synced: true, kind: 'google_task', googleTask: created };
        }
      } catch (err) {
        // If Tasks API isn't enabled in Cloud Console yet, gracefully fall back to Calendar Event
        if (!err.isScopeError && err.status !== 403) {
          throw err;
        }
      }
    }

    // 4. Fallback: linked Google Calendar All-Day Event (never duplicated because calendar.js merges by googleEventId!)
    const calendarId = conn.defaultCalendarId || 'primary';
    const createdEvent = await gcal.createEvent(conn, {
      calendarId,
      title: titleWithStatus,
      description,
      start: startKey,
      allDay: true,
    });
    if (createdEvent?.id) {
      await Task.findByIdAndUpdate(task._id, {
        googleEventId: createdEvent.id,
        googleCalendarId: calendarId,
      });
      task.googleEventId = createdEvent.id;
      task.googleCalendarId = calendarId;
    }
    return { synced: true, kind: 'google_event', event: createdEvent };
  } catch (err) {
    console.warn('syncTaskToGoogle failed:', err.message);
    if (!safe) throw err;
    return { synced: false, error: err.message };
  }
};

/**
 * Deletes the linked Google Task / Google Calendar Event when deleted in LifeOS.
 */
const deleteTaskFromGoogle = async (userId, task) => {
  try {
    const conn = await getActiveConnection(userId);
    if (!conn) return;

    if (task.googleTaskId && gcal.hasTasksScope(conn)) {
      await gtasks
        .deleteGoogleTask(conn, {
          taskListId: task.googleTaskListId || '@default',
          taskId: task.googleTaskId,
        })
        .catch(() => {});
    }

    if (task.googleEventId) {
      await gcal
        .deleteEvent(conn, {
          calendarId: task.googleCalendarId || conn.defaultCalendarId || 'primary',
          eventId: task.googleEventId,
        })
        .catch(() => {});
    }
  } catch (err) {
    console.warn('deleteTaskFromGoogle failed:', err.message);
  }
};

/**
 * Pulls all Google Tasks (including recurring ones created directly inside Google
 * Calendar like "every Thursday dal dan" or "every Tuesday gourd dan") into LifeOS
 * MongoDB, updating existing linked tasks cleanly with ZERO duplicates.
 */
const pullGoogleTasksIntoLifeOS = async (userId, { throttleMs = 0, existingConn = null } = {}) => {
  try {
    const conn = existingConn || (await getActiveConnection(userId));
    if (!conn) return { pulled: 0, updated: 0, created: 0, needsTasksReconnect: false };

    if (!gcal.hasTasksScope(conn)) {
      return {
        pulled: 0,
        updated: 0,
        created: 0,
        needsTasksReconnect: true,
        tasksMessage: 'Reconnect Google Calendar to enable 2-way Google Tasks sync (so tasks added in Google Calendar appear in LifeOS automatically).',
      };
    }

    if (throttleMs > 0 && conn.lastTasksPulledAt) {
      const elapsed = Date.now() - new Date(conn.lastTasksPulledAt).getTime();
      if (elapsed < throttleMs) {
        return { pulled: 0, updated: 0, created: 0, needsTasksReconnect: false, throttled: true };
      }
    }

    const lists = await gtasks.listTaskLists(conn);
    const targetLists = lists.length > 0 ? lists : [{ id: '@default', title: 'My Tasks' }];

    const fetched = [];
    for (const list of targetLists) {
      const items = await gtasks.listGoogleTasks(conn, {
        taskListId: list.id,
        showCompleted: true,
        showHidden: true,
      });
      items.forEach((item) => fetched.push({ item, listId: list.id }));
    }

    const existingTasks = await Task.find({
      user: userId,
      googleTaskId: { $ne: null },
    });
    const byGoogleTaskId = new Map(existingTasks.map((t) => [t.googleTaskId, t]));

    let created = 0;
    let updated = 0;

    for (const { item, listId } of fetched) {
      const title = (item.title || '').trim();
      if (!title) continue;
      const isCompleted = item.status === 'completed';
      const dueDate = item.due ? new Date(item.due) : null;
      const notes = (item.notes || '').replace(/\n?Synced with LifeOS$/i, '').trim();

      const existing = byGoogleTaskId.get(item.id);
      if (existing) {
        let changed = false;
        if (existing.title !== title) {
          existing.title = title;
          changed = true;
        }
        if (existing.isCompleted !== isCompleted) {
          existing.isCompleted = isCompleted;
          changed = true;
        }
        if (dueDate && !Number.isNaN(dueDate.getTime())) {
          const oldKey = existing.dueDate ? toDateKey(existing.dueDate) : '';
          const newKey = toDateKey(dueDate);
          if (oldKey !== newKey) {
            existing.dueDate = dueDate;
            changed = true;
          }
        }
        if (notes && existing.notes !== notes) {
          existing.notes = notes;
          changed = true;
        }
        if (changed) {
          await existing.save();
          updated += 1;
        }
      } else {
        await Task.create({
          user: userId,
          title,
          notes,
          priority: 'Medium',
          isUrgent: false,
          isCompleted,
          dueDate: dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : new Date(),
          googleTaskId: item.id,
          googleTaskListId: listId,
          syncSource: 'google_task',
        });
        created += 1;
      }
    }

    conn.lastTasksPulledAt = new Date();
    conn.lastSyncedAt = new Date();
    await conn.save();

    return {
      pulled: fetched.length,
      created,
      updated,
      needsTasksReconnect: false,
    };
  } catch (err) {
    if (err.isScopeError) {
      return {
        pulled: 0,
        updated: 0,
        created: 0,
        needsTasksReconnect: true,
        tasksMessage: 'Enable Google Tasks API in Google Cloud Console and reconnect Google Calendar once to sync Google Tasks.',
      };
    }
    console.warn('pullGoogleTasksIntoLifeOS failed:', err.message);
    return {
      pulled: 0,
      updated: 0,
      created: 0,
      needsTasksReconnect: false,
      tasksError: err.message,
    };
  }
};

/**
 * Pulls upcoming Google Calendar Events / Meetings (next 14 days, excluding
 * public holidays) into LifeOS Tasks so ANY meeting or event added in Google
 * Calendar automatically appears in LifeOS Home & Tasks with zero duplicates.
 */
const pullGoogleEventsIntoLifeOS = async (userId, { daysAhead = 14, existingConn = null } = {}) => {
  try {
    const conn = existingConn || (await getActiveConnection(userId));
    if (!conn || conn.syncPreferences?.showGoogleEvents === false) {
      return { eventsPulled: 0, eventsCreated: 0, eventsUpdated: 0 };
    }

    const now = new Date();
    const timeMin = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const timeMax = new Date(timeMin);
    timeMax.setDate(timeMax.getDate() + daysAhead);

    const targetIds = (conn.selectedCalendarIds?.length ? conn.selectedCalendarIds : ['primary'])
      .filter((id) => !/holiday@group\.v\.calendar\.google\.com/i.test(id));

    const results = await Promise.allSettled(
      targetIds.map((calId) =>
        gcal.listEvents(conn, { calendarId: calId, timeMin, timeMax })
      )
    );

    const events = [];
    results.forEach((r) => {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        events.push(...r.value);
      }
    });

    if (events.length === 0) {
      return { eventsPulled: 0, eventsCreated: 0, eventsUpdated: 0 };
    }

    const existing = await Task.find({
      user: userId,
      googleEventId: { $ne: null },
    });
    const byEventId = new Map(existing.map((t) => [t.googleEventId, t]));

    let eventsCreated = 0;
    let eventsUpdated = 0;

    for (const ev of events) {
      if (!ev?.id || !ev?.title) continue;
      const cleanTitle = String(ev.title).replace(/^✓\s*/, '').trim();
      if (!cleanTitle) continue;
      // Skip obvious birthday/anniversary auto-entries from Contacts calendar
      if (/birthday/i.test(ev.calendarName || '') && /holiday|contact/i.test(ev.calendarId || '')) {
        continue;
      }

      const startDate = ev.start ? new Date(ev.start) : null;
      if (!startDate || Number.isNaN(startDate.getTime())) continue;

      const timeStr = !ev.allDay
        ? `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`
        : '';

      const notesParts = [
        ev.meetLink ? `Meet: ${ev.meetLink}` : null,
        ev.location ? `Location: ${ev.location}` : null,
        ev.description ? String(ev.description).replace(/\n?Synced with LifeOS$/i, '').slice(0, 400) : null,
      ].filter(Boolean);
      const nextNotes = notesParts.join(' · ').slice(0, 950);

      const found = byEventId.get(ev.id);
      if (found) {
        let changed = false;
        // Never overwrite LifeOS-owned title when we pushed it out (keep CRM/task titles crisp)
        if (found.syncSource === 'google_event' && found.title !== cleanTitle) {
          found.title = cleanTitle;
          changed = true;
        }
        if (found.syncSource === 'google_event') {
          if (toDateKey(found.dueDate) !== toDateKey(startDate)) {
            found.dueDate = startDate;
            changed = true;
          }
          if (timeStr && found.meetingTime !== timeStr) {
            found.meetingTime = timeStr;
            changed = true;
          }
          if (nextNotes && found.notes !== nextNotes) {
            found.notes = nextNotes;
            changed = true;
          }
        }
        if (changed) {
          await found.save();
          eventsUpdated += 1;
        }
      } else {
        // Also avoid duplicating a recurring task that already matches title + same day
        const sameDayDuplicate = await Task.findOne({
          user: userId,
          title: new RegExp(`^${cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
          dueDate: {
            $gte: new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), 0, 0, 0, 0),
            $lte: new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), 23, 59, 59, 999),
          },
        });
        if (sameDayDuplicate) {
          sameDayDuplicate.googleEventId = ev.id;
          sameDayDuplicate.googleCalendarId = ev.calendarId || conn.defaultCalendarId || 'primary';
          if (timeStr && !sameDayDuplicate.meetingTime) sameDayDuplicate.meetingTime = timeStr;
          await sameDayDuplicate.save();
          byEventId.set(ev.id, sameDayDuplicate);
          eventsUpdated += 1;
          continue;
        }

        const created = await Task.create({
          user: userId,
          title: cleanTitle,
          notes: nextNotes,
          priority: 'Medium',
          isUrgent: false,
          isCompleted: false,
          dueDate: startDate,
          meetingTime: timeStr,
          scheduledTime: timeStr,
          googleEventId: ev.id,
          googleCalendarId: ev.calendarId || conn.defaultCalendarId || 'primary',
          syncSource: 'google_event',
        });
        byEventId.set(ev.id, created);
        eventsCreated += 1;
      }
    }

    return {
      eventsPulled: events.length,
      eventsCreated,
      eventsUpdated,
    };
  } catch (err) {
    console.warn('pullGoogleEventsIntoLifeOS failed:', err.message);
    return { eventsPulled: 0, eventsCreated: 0, eventsUpdated: 0, eventsError: err.message };
  }
};

/**
 * Full 2-way reconciliation: pushes any unsynced LifeOS Tasks to Google, then pulls
 * all Google Tasks & upcoming Google Calendar Meetings/Events into LifeOS. Zero duplicates.
 */
const runFullTaskSync = async (userId) => {
  const conn = await getActiveConnection(userId);
  if (!conn) {
    return { ok: false, message: 'Google Calendar is not connected.' };
  }

  // Push unsynced pending LifeOS tasks that don't yet have a Google Task or Event link
  const unsynced = await Task.find({
    user: userId,
    isCompleted: false,
    googleTaskId: null,
    googleEventId: null,
  }).populate('linkedGoal', 'title');

  let pushed = 0;
  for (const t of unsynced) {
    const res = await syncTaskToGoogle(userId, t, { force: true, safe: true });
    if (res?.synced) pushed += 1;
  }

  const [pullRes, eventsRes] = await Promise.all([
    pullGoogleTasksIntoLifeOS(userId, { throttleMs: 0, existingConn: conn }),
    pullGoogleEventsIntoLifeOS(userId, { daysAhead: 14, existingConn: conn }),
  ]);

  return {
    ok: true,
    pushed,
    ...pullRes,
    ...eventsRes,
  };
};

module.exports = {
  syncTaskToGoogle,
  deleteTaskFromGoogle,
  pullGoogleTasksIntoLifeOS,
  pullGoogleEventsIntoLifeOS,
  runFullTaskSync,
};
