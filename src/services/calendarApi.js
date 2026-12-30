import API from './api';

export const calendarApi = {
  getStatus: () => API.get('/calendar/status').then((r) => r.data),
  getAuthUrl: (returnTo = 'calendar') =>
    API.get(`/calendar/auth-url?returnTo=${encodeURIComponent(returnTo)}`).then((r) => r.data),
  connectIcs: (url, label) => API.post('/calendar/ics', { url, label }).then((r) => r.data),
  disconnect: () => API.post('/calendar/disconnect').then((r) => r.data),
  updatePreferences: (payload) => API.put('/calendar/preferences', payload).then((r) => r.data),
  listCalendars: () => API.get('/calendar/calendars').then((r) => r.data),
  listEvents: ({ timeMin, timeMax, q = '' } = {}) =>
    API.get('/calendar/events', {
      params: {
        timeMin: timeMin instanceof Date ? timeMin.toISOString() : timeMin,
        timeMax: timeMax instanceof Date ? timeMax.toISOString() : timeMax,
        ...(q ? { q } : {}),
      },
    }).then((r) => r.data),
  createEvent: (payload) => API.post('/calendar/events', payload).then((r) => r.data),
  updateEvent: (eventId, payload) =>
    API.put(`/calendar/events/${encodeURIComponent(eventId)}`, payload).then((r) => r.data),
  deleteEvent: (eventId, calendarId, sendUpdates = 'none') =>
    API.delete(`/calendar/events/${encodeURIComponent(eventId)}`, {
      params: { calendarId, sendUpdates },
    }).then((r) => r.data),
  checkFreeBusy: (payload) => API.post('/calendar/freebusy', payload).then((r) => r.data),
  syncTask: (taskId) => API.post(`/calendar/sync-task/${encodeURIComponent(taskId)}`).then((r) => r.data),
};

export default calendarApi;
