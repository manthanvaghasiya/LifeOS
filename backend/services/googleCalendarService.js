const crypto = require('crypto');

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke';
const GOOGLE_USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v2/userinfo';
const GOOGLE_CALENDAR_BASE = 'https://www.googleapis.com/calendar/v3';

const OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'openid',
  'email',
  'profile',
].join(' ');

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
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.get('host') || 'localhost:5000').split(',')[0].trim();
  return `${proto}://${host}/api/calendar/callback`;
};

const getClientBaseUrl = (req) => {
  const configured = (process.env.CLIENT_URL || '').split(',')[0].trim();
  if (configured) return configured.replace(/\/+$/, '');
  const origin = req.headers.origin;
  if (origin && /^https?:\/\//i.test(origin)) return origin.replace(/\/+$/, '');
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.get('host') || 'localhost:5173').split(',')[0].trim();
  return `${proto}://${host}`;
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
  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'Failed to exchange authorization code');
  }
  return data;
};

const fetchGoogleUserInfo = async (accessToken) => {
  const res = await fetch(GOOGLE_USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return {};
  return res.json();
};

const revokeGoogleToken = async (token) => {
  if (!token) return;
  try {
    await fetch(`${GOOGLE_REVOKE_ENDPOINT}?token=${encodeURIComponent(token)}`, { method: 'POST' });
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

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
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
  const res = await fetch(`${GOOGLE_CALENDAR_BASE}${pathAndQuery}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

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
  timeZone = 'Asia/Kolkata',
}) => {
  const body = {
    summary: (title || '').trim() || 'Untitled Event',
  };
  if (description !== undefined) body.description = String(description || '');
  if (location !== undefined) body.location = String(location || '');
  if (colorId) body.colorId = String(colorId);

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

// -----------------------------------------------------------------------------
// 5. SSRF-Safe Read-Only Secret `.ics` Feed Parser (Zero-OAuth Fallback)
// -----------------------------------------------------------------------------
const validateIcsUrl = (rawUrl) => {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Please enter a valid HTTPS calendar (.ics) URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS .ics calendar URLs are allowed for security.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(host)
  ) {
    throw new Error('Private or local network URLs are not permitted.');
  }
  return parsed.toString();
};

const unescapeIcsText = (str = '') =>
  String(str)
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');

const parseIcsDate = (rawVal = '', paramStr = '') => {
  const val = rawVal.trim();
  const isDateOnly = /VALUE=DATE/i.test(paramStr) || /^\d{8}$/.test(val);
  if (isDateOnly) {
    const y = val.slice(0, 4);
    const m = val.slice(4, 6);
    const d = val.slice(6, 8);
    return { value: `${y}-${m}-${d}`, allDay: true };
  }
  const match = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!match) return { value: val, allDay: false };
  const [, y, mo, da, h, mi, s, z] = match;
  if (z === 'Z') {
    return { value: `${y}-${mo}-${da}T${h}:${mi}:${s}Z`, allDay: false };
  }
  // Treat floating/TZID times gracefully as local ISO (client renders in local/IST)
  return { value: `${y}-${mo}-${da}T${h}:${mi}:${s}`, allDay: false };
};

const fetchAndParseIcsEvents = async (icsUrl, { timeMin, timeMax, q } = {}) => {
  const safeUrl = validateIcsUrl(icsUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  let text = '';
  try {
    const res = await fetch(safeUrl, {
      signal: controller.signal,
      headers: { Accept: 'text/calendar, text/plain, */*' },
    });
    if (!res.ok) {
      throw new Error(`Calendar feed returned HTTP ${res.status}. Make sure the secret iCal URL is valid.`);
    }
    text = await res.text();
  } finally {
    clearTimeout(timer);
  }

  // RFC 5545 line unfolding
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const events = [];
  let cur = null;

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      cur = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      if (cur && cur.start) {
        events.push({
          id: cur.uid || `ics-${events.length}-${cur.start}`,
          source: 'google',
          calendarId: 'ics',
          calendarName: 'Google Calendar (iCal)',
          color: '#2563EB',
          title: cur.title || '(Untitled Event)',
          description: cur.description || '',
          location: cur.location || '',
          start: cur.start,
          end: cur.end || cur.start,
          allDay: Boolean(cur.allDay),
          htmlLink: cur.url || '',
          meetLink: '',
          status: 'confirmed',
          attendees: [],
          readOnly: true,
        });
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const left = line.slice(0, colonIdx);
    const val = line.slice(colonIdx + 1);
    const semiIdx = left.indexOf(';');
    const name = (semiIdx === -1 ? left : left.slice(0, semiIdx)).toUpperCase();
    const params = semiIdx === -1 ? '' : left.slice(semiIdx + 1);

    if (name === 'UID') cur.uid = val.trim();
    else if (name === 'SUMMARY') cur.title = unescapeIcsText(val);
    else if (name === 'DESCRIPTION') cur.description = unescapeIcsText(val);
    else if (name === 'LOCATION') cur.location = unescapeIcsText(val);
    else if (name === 'URL') cur.url = val.trim();
    else if (name === 'DTSTART') {
      const parsed = parseIcsDate(val, params);
      cur.start = parsed.value;
      cur.allDay = parsed.allDay;
    } else if (name === 'DTEND') {
      cur.end = parseIcsDate(val, params).value;
    }
  }

  const minMs = timeMin ? new Date(timeMin).getTime() : -Infinity;
  const maxMs = timeMax ? new Date(timeMax).getTime() : Infinity;
  const query = (q || '').trim().toLowerCase();

  return events
    .filter((ev) => {
      const startMs = new Date(ev.start).getTime();
      if (Number.isNaN(startMs)) return false;
      if (startMs < minMs || startMs > maxMs) return false;
      if (query) {
        const hay = `${ev.title} ${ev.description} ${ev.location}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(a.start) - new Date(b.start));
};

module.exports = {
  encryptString,
  decryptString,
  isOAuthConfigured,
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
  validateIcsUrl,
  fetchAndParseIcsEvents,
};
