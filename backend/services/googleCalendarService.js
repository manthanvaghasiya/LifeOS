const crypto = require('crypto');

const { fetchWithTimeout } = require('../utils/httpClient');
const { isTrustedOrigin, getTrustedBaseUrl } = require('../utils/security');

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke';
const GOOGLE_USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v2/userinfo';
const GOOGLE_CALENDAR_BASE = 'https://www.googleapis.com/calendar/v3';

const OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/tasks',
  'openid',
  'email',
  'profile',
].join(' ');

const hasTasksScope = (connection) =>
  typeof connection?.scope === 'string' && connection.scope.includes('/auth/tasks');

// -----------------------------------------------------------------------------
// 1. Encryption helpers (AES-256-GCM) — tokens NEVER stored plaintext in DB
// -----------------------------------------------------------------------------
const getMasterKey = () => {
  const secret = process.env.TOKEN_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('Server secret missing: configure TOKEN_ENCRYPTION_KEY or JWT_SECRET.');
  }
  return crypto.createHash('sha256').update(String(secret)).digest();
};

const encryptString = (plaintext) => {
  if (!plaintext) return null;
  const iv = crypto.randomBytes(12);
  const key = getMasterKey();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
};

const decryptString = (payload) => {
  if (!payload || !payload.iv || !payload.tag || !payload.data) return '';
  const key = getMasterKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(payload.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(payload.tag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.data, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
};

// -----------------------------------------------------------------------------
// 2. OAuth Config & CSRF-signed state
// -----------------------------------------------------------------------------
const isOAuthConfigured = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

const getRedirectUri = (req) => {
  if (process.env.GOOGLE_REDIRECT_URI) {
    return process.env.GOOGLE_REDIRECT_URI.trim();
  }
  return `${getTrustedBaseUrl(req)}/api/calendar/callback`;
};

const getClientBaseUrl = (req) => {
  const configured = (process.env.CLIENT_URL || '').split(',')[0].trim();
  if (configured && /^https?:\/\//i.test(configured)) return configured.replace(/\/+$/, '');
  const origin = req.headers.origin;
  if (origin && isTrustedOrigin(origin, [])) return origin.replace(/\/+$/, '');
  return getTrustedBaseUrl(req);
};

const signState = (payloadObj) => {
  const secret = process.env.JWT_SECRET || process.env.TOKEN_ENCRYPTION_KEY;
  if (!secret) throw new Error('JWT_SECRET is required to sign OAuth state.');
  const body = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
};

const verifyState = (token) => {
  const secret = process.env.JWT_SECRET || process.env.TOKEN_ENCRYPTION_KEY;
  if (!secret || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
};

const buildAuthUrl = ({ redirectUri, state }) => {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: OAUTH_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `${GOOGLE_AUTH_ENDPOINT}?${params.toString()}`;
};

// -----------------------------------------------------------------------------
// 3. Token exchange, refresh, userinfo & revoke
// -----------------------------------------------------------------------------
const exchangeCodeForTokens = async ({ code, redirectUri }) => {
  const res = await fetchWithTimeout(
    GOOGLE_TOKEN_ENDPOINT,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    },
    { timeoutMs: 10000, retries: 1 }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'Failed to exchange authorization code');
  }
  return data;
};

const fetchGoogleUserInfo = async (accessToken) => {
  const res = await fetchWithTimeout(
    GOOGLE_USERINFO_ENDPOINT,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { timeoutMs: 6000, retries: 1 }
  );
  if (!res.ok) return {};
  return res.json();
};

const revokeGoogleToken = async (token) => {
  if (!token) return;
  try {
    await fetchWithTimeout(
      `${GOOGLE_REVOKE_ENDPOINT}?token=${encodeURIComponent(token)}`,
      { method: 'POST' },
      { timeoutMs: 5000, retries: 0 }
    );
  } catch {
    // Non-blocking on disconnect
  }
};

const getValidAccessToken = async (connection) => {
  const expiresAtMs = connection.tokenExpiresAt ? new Date(connection.tokenExpiresAt).getTime() : 0;
  const cachedToken = decryptString(connection.encryptedAccessToken);
  if (cachedToken && expiresAtMs - Date.now() > 60_000) {
    return cachedToken;
  }

  const refreshToken = decryptString(connection.encryptedRefreshToken);
  if (!refreshToken) {
    throw new Error('Google Calendar session expired. Please reconnect your Google account.');
  }

  const res = await fetchWithTimeout(
    GOOGLE_TOKEN_ENDPOINT,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    },
    { timeoutMs: 10000, retries: 1 }
  );
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    connection.lastSyncError = data.error_description || 'Token refresh failed. Please reconnect.';
    await connection.save();
    throw new Error(connection.lastSyncError);
  }

  connection.encryptedAccessToken = encryptString(data.access_token);
  if (data.refresh_token) {
    connection.encryptedRefreshToken = encryptString(data.refresh_token);
  }
  connection.tokenExpiresAt = new Date(Date.now() + (Number(data.expires_in) || 3600) * 1000);
  connection.lastSyncError = '';
  await connection.save();
  return data.access_token;
};

const googleFetch = async (connection, pathAndQuery, options = {}) => {
  const accessToken = await getValidAccessToken(connection);
  const res = await fetchWithTimeout(
    `${GOOGLE_CALENDAR_BASE}${pathAndQuery}`,
    {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    },
    { timeoutMs: 9000, retries: options.method && options.method !== 'GET' ? 0 : 1 }
  );

  if (res.status === 204) return null;
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message = data?.error?.message || `Google Calendar API error (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return data;
};

// -----------------------------------------------------------------------------
// 4. Google Calendar REST v3 operations
// -----------------------------------------------------------------------------
const normalizeGoogleEvent = (ev, calendarId = 'primary', calendarColor = '#2563EB', calendarName = '') => {
  const isAllDay = Boolean(ev.start?.date && !ev.start?.dateTime);
  const meetEntry = ev.conferenceData?.entryPoints?.find((p) => p.entryPointType === 'video');
  return {
    id: ev.id,
    source: 'google',
    calendarId,
    calendarName,
    color: calendarColor,
    colorId: ev.colorId || null,
    title: ev.summary || '(Untitled Event)',
    description: ev.description || '',
    location: ev.location || '',
    start: ev.start?.dateTime || ev.start?.date || '',
    end: ev.end?.dateTime || ev.end?.date || '',
    allDay: isAllDay,
    htmlLink: ev.htmlLink || '',
    meetLink: ev.hangoutLink || meetEntry?.uri || '',
    status: ev.status || 'confirmed',
    attendees: Array.isArray(ev.attendees)
      ? ev.attendees.map((a) => ({
          email: a.email,
          displayName: a.displayName || '',
          responseStatus: a.responseStatus || 'needsAction',
          self: Boolean(a.self),
        }))
      : [],
    organizer: ev.organizer?.email || '',
    recurringEventId: ev.recurringEventId || null,
    readOnly: false,
  };
};

const listCalendars = async (connection) => {
  const data = await googleFetch(connection, '/users/me/calendarList?maxResults=100');
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.map((c) => ({
    id: c.id,
    summary: c.summaryOverride || c.summary || c.id,
    description: c.description || '',
    backgroundColor: c.backgroundColor || '#2563EB',
    foregroundColor: c.foregroundColor || '#FFFFFF',
    primary: Boolean(c.primary),
    accessRole: c.accessRole || 'reader',
    timeZone: c.timeZone || 'Asia/Kolkata',
    selected: Boolean(c.selected),
  }));
};

const listEvents = async (connection, { calendarId = 'primary', timeMin, timeMax, q, maxResults = 250, calendarMeta = {} }) => {
  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: String(Math.min(maxResults, 500)),
  });
  if (timeMin) params.set('timeMin', new Date(timeMin).toISOString());
  if (timeMax) params.set('timeMax', new Date(timeMax).toISOString());
  if (q && q.trim()) params.set('q', q.trim());

  const data = await googleFetch(
    connection,
    `/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`
  );
  const items = Array.isArray(data?.items) ? data.items : [];
  return items
    .filter((ev) => ev.status !== 'cancelled')
    .map((ev) =>
      normalizeGoogleEvent(
        ev,
        calendarId,
        calendarMeta.backgroundColor || '#2563EB',
        calendarMeta.summary || calendarId
      )
    );
};

const buildGoogleEventPayload = ({
  title,
  description,
  location,
  start,
  end,
  allDay = false,
  attendees = [],
  addMeet = false,
  colorId,
  reminders = null,
  extendedPrivate = null,
  timeZone = 'Asia/Kolkata',
}) => {
  const body = {
    summary: (title || '').trim() || 'Untitled Event',
  };
  if (description !== undefined) body.description = String(description || '');
  if (location !== undefined) body.location = String(location || '');
  if (colorId) body.colorId = String(colorId);

  if (Array.isArray(reminders) && reminders.length > 0) {
    const cleanOverrides = reminders
      .map((m) => Number(m))
      .filter((m) => Number.isFinite(m) && m >= 0 && m <= 40320)
      .slice(0, 5)
      .map((minutes) => ({ method: 'popup', minutes }));
    if (cleanOverrides.length > 0) {
      body.reminders = { useDefault: false, overrides: cleanOverrides };
    }
  }

  if (extendedPrivate && typeof extendedPrivate === 'object') {
    const cleanMeta = {};
    Object.entries(extendedPrivate).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        cleanMeta[String(k).slice(0, 44)] = String(v).slice(0, 128);
      }
    });
    if (Object.keys(cleanMeta).length > 0) {
      body.extendedProperties = { private: cleanMeta };
    }
  }

  if (allDay) {
    const startDate = String(start).slice(0, 10);
    let endDate = end ? String(end).slice(0, 10) : '';
    if (!endDate || endDate <= startDate) {
      const next = new Date(`${startDate}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      endDate = next.toISOString().slice(0, 10);
    }
    body.start = { date: startDate };
    body.end = { date: endDate };
  } else {
    const startIso = new Date(start).toISOString();
    const endDateObj = end ? new Date(end) : new Date(new Date(start).getTime() + 60 * 60 * 1000);
    body.start = { dateTime: startIso, timeZone };
    body.end = { dateTime: endDateObj.toISOString(), timeZone };
  }

  if (Array.isArray(attendees) && attendees.length > 0) {
    const clean = attendees
      .map((a) => (typeof a === 'string' ? a.trim() : a?.email?.trim()))
      .filter((email) => email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    if (clean.length > 0) {
      body.attendees = clean.map((email) => ({ email }));
    }
  }

  if (addMeet) {
    body.conferenceData = {
      createRequest: {
        requestId: crypto.randomUUID(),
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
  }

  return body;
};

const createEvent = async (connection, { calendarId = 'primary', ...eventInput }) => {
  const payload = buildGoogleEventPayload(eventInput);
  const query = eventInput.addMeet ? '?conferenceDataVersion=1' : '';
  const sendUpdates = eventInput.sendUpdates === 'all' ? 'all' : 'none';
  const sep = query ? '&' : '?';
  const ev = await googleFetch(
    connection,
    `/calendars/${encodeURIComponent(calendarId)}/events${query}${sep}sendUpdates=${sendUpdates}`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  return normalizeGoogleEvent(ev, calendarId);
};

const updateEvent = async (connection, { calendarId = 'primary', eventId, ...eventInput }) => {
  const payload = buildGoogleEventPayload(eventInput);
  const query = eventInput.addMeet ? '?conferenceDataVersion=1' : '';
  const sendUpdates = eventInput.sendUpdates === 'all' ? 'all' : 'none';
  const sep = query ? '&' : '?';
  const ev = await googleFetch(
    connection,
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}${query}${sep}sendUpdates=${sendUpdates}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
  return normalizeGoogleEvent(ev, calendarId);
};

const deleteEvent = async (connection, { calendarId = 'primary', eventId, sendUpdates = 'none' }) => {
  await googleFetch(
    connection,
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=${sendUpdates}`,
    { method: 'DELETE' }
  );
};

const checkFreeBusy = async (connection, { calendarIds = ['primary'], timeMin, timeMax, timeZone = 'Asia/Kolkata' }) => {
  const data = await googleFetch(connection, '/freeBusy', {
    method: 'POST',
    body: JSON.stringify({
      timeMin: new Date(timeMin).toISOString(),
      timeMax: new Date(timeMax).toISOString(),
      timeZone,
      items: calendarIds.map((id) => ({ id })),
    }),
  });
  return data?.calendars || {};
};

module.exports = {
  encryptString,
  decryptString,
  isOAuthConfigured,
  hasTasksScope,
  getValidAccessToken,
  getRedirectUri,
  getClientBaseUrl,
  signState,
  verifyState,
  buildAuthUrl,
  exchangeCodeForTokens,
  fetchGoogleUserInfo,
  revokeGoogleToken,
  listCalendars,
  listEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  checkFreeBusy,
};
