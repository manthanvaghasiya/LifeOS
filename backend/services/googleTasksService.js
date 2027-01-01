const gcal = require('./googleCalendarService');
const { fetchWithTimeout } = require('../utils/httpClient');

const GOOGLE_TASKS_BASE = 'https://tasks.googleapis.com/tasks/v1';

const googleTasksFetch = async (connection, pathAndQuery, options = {}) => {
  const accessToken = await gcal.getValidAccessToken(connection);
  const res = await fetchWithTimeout(
    `${GOOGLE_TASKS_BASE}${pathAndQuery}`,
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
    const message = data?.error?.message || `Google Tasks API error (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.isScopeError =
      res.status === 403 &&
      /insufficient|scope|not been used|disabled/i.test(message);
    throw err;
  }
  return data;
};

const listTaskLists = async (connection) => {
  const data = await googleTasksFetch(connection, '/users/@me/lists?maxResults=50');
  return Array.isArray(data?.items) ? data.items : [];
};

const listGoogleTasks = async (
  connection,
  { taskListId = '@default', showCompleted = true, showHidden = true, maxResults = 100 } = {}
) => {
  const params = new URLSearchParams({
    showCompleted: String(Boolean(showCompleted)),
    showHidden: String(Boolean(showHidden)),
    maxResults: String(Math.min(maxResults, 100)),
  });
  const data = await googleTasksFetch(
    connection,
    `/lists/${encodeURIComponent(taskListId)}/tasks?${params.toString()}`
  );
  return Array.isArray(data?.items)
    ? data.items.filter((t) => !t.deleted && (t.title || '').trim())
    : [];
};

const toRfc3339Due = (dueDate) => {
  if (!dueDate) return undefined;
  const d = new Date(dueDate);
  if (Number.isNaN(d.getTime())) return undefined;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}T00:00:00.000Z`;
};

const createGoogleTask = async (connection, { taskListId = '@default', title, notes, due, status = 'needsAction' }) => {
  const body = {
    title: String(title || '').trim(),
    status,
  };
  if (notes) body.notes = String(notes);
  const dueIso = toRfc3339Due(due);
  if (dueIso) body.due = dueIso;

  return googleTasksFetch(connection, `/lists/${encodeURIComponent(taskListId)}/tasks`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
};

const updateGoogleTask = async (
  connection,
  { taskListId = '@default', taskId, title, notes, due, status }
) => {
  const body = {};
  if (title !== undefined) body.title = String(title || '').trim();
  if (notes !== undefined) body.notes = String(notes || '');
  if (status !== undefined) body.status = status;
  if (due !== undefined) {
    const dueIso = toRfc3339Due(due);
    body.due = dueIso || null;
  }

  return googleTasksFetch(
    connection,
    `/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    }
  );
};

const deleteGoogleTask = async (connection, { taskListId = '@default', taskId }) => {
  return googleTasksFetch(
    connection,
    `/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    { method: 'DELETE' }
  );
};

module.exports = {
  listTaskLists,
  listGoogleTasks,
  createGoogleTask,
  updateGoogleTask,
  deleteGoogleTask,
};
