const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const toLocalDateKey = (dateInput) => {
  if (!dateInput) return null;
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const getTodayKey = () => toLocalDateKey(new Date());

export const addDaysKey = (baseKey, days = 1) => {
  const [y, m, d] = baseKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return toLocalDateKey(dt);
};

export const getMonthPrefix = (baseKey) => (baseKey ? baseKey.slice(0, 7) : '');

export const formatRecurrenceLabel = (days) => {
  if (!Array.isArray(days) || days.length === 0) return '';
  if (days.length === 7) return 'Daily';
  if (days.length === 1) return `Every ${WEEKDAY_SHORT[days[0]] || ''}`.trim();
  return days
    .slice()
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_SHORT[d])
    .filter(Boolean)
    .join(', ');
};

export const getGroupLabel = (key, todayKey) => {
  if (!key) return 'No Date';
  if (key < todayKey) return 'Overdue';
  if (key === todayKey) {
    const [y, m, d] = key.split('-').map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    return `Today · ${label}`;
  }
  const tomorrowKey = addDaysKey(todayKey, 1);
  if (key === tomorrowKey) {
    const [y, m, d] = key.split('-').map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    return `Tomorrow · ${label}`;
  }
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

export const buildRescheduleDate = (targetKey, existingDate = null) => {
  const [y, m, d] = targetKey.split('-').map(Number);
  if (existingDate) {
    const old = new Date(existingDate);
    if (!Number.isNaN(old.getTime())) {
      return new Date(y, m - 1, d, old.getHours(), old.getMinutes(), 0, 0).toISOString();
    }
  }
  return new Date(y, m - 1, d, 9, 0, 0, 0).toISOString();
};
