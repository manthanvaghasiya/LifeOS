const getLocalDateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const getISODate = (d) => d.toISOString().split('T')[0];

const calculateHabitStreak = (completedDates) => {
  if (!completedDates || completedDates.length === 0) return 0;

  const uniqueDates = [...new Set(completedDates)].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);

  const todayStr = getLocalDateKey(today);
  const yestStr = getLocalDateKey(yesterday);

  if (uniqueDates[0] !== todayStr && uniqueDates[0] !== yestStr) return 0;

  const dateSet = new Set(uniqueDates);
  let streak = 0;
  const cursor = new Date(`${uniqueDates[0]}T00:00:00.000Z`);

  while (dateSet.has(getISODate(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
};

const formatHabit = (habit) => {
  const obj = typeof habit?.toObject === 'function' ? habit.toObject({ flattenMaps: true }) : { ...habit };
  const rawLogs = obj.logs instanceof Map ? Object.fromEntries(obj.logs) : (obj.logs || {});
  return {
    ...obj,
    trackingType: obj.trackingType || 'boolean',
    dailyTarget: obj.dailyTarget ?? null,
    unit: obj.unit || '',
    timeOfDay: obj.timeOfDay || 'anytime',
    logs: rawLogs,
    completedDates: [...new Set(obj.completedDates || [])],
    streak: calculateHabitStreak(obj.completedDates),
  };
};

const getPreviousNumericValue = (logsMap, targetDate) => {
  if (!logsMap) return null;
  const keys = Array.from(logsMap.keys())
    .filter((d) => d < targetDate)
    .sort((a, b) => (a < b ? 1 : -1));

  for (const key of keys) {
    const entry = logsMap.get(key);
    if (entry && entry.value !== null && entry.value !== undefined && !Number.isNaN(Number(entry.value))) {
      return Number(entry.value);
    }
  }
  return null;
};

const evaluateCompletion = (habit, date, { value, text, completed }) => {
  const trackingType = habit.trackingType || 'boolean';
  const hasValue = value !== null && value !== undefined && value !== '' && !Number.isNaN(Number(value));
  const numValue = hasValue ? Number(value) : null;
  const cleanText = typeof text === 'string' ? text.trim() : '';

  if (trackingType === 'boolean') {
    const isDone = typeof completed === 'boolean' ? completed : true;
    return {
      shouldRemove: !isDone && !cleanText,
      numValue: null,
      cleanText,
      isCompleted: isDone,
    };
  }

  if (!hasValue && !cleanText) {
    return {
      shouldRemove: true,
      numValue: null,
      cleanText: '',
      isCompleted: false,
    };
  }

  let isCompleted = false;
  if (trackingType === 'target') {
    if (hasValue) {
      isCompleted = habit.dailyTarget != null && habit.dailyTarget > 0
        ? numValue >= habit.dailyTarget
        : numValue > 0;
    } else {
      isCompleted = cleanText.length > 0;
    }
  } else if (trackingType === 'limit') {
    if (hasValue) {
      if (habit.dailyTarget != null && habit.dailyTarget >= 0) {
        isCompleted = numValue <= habit.dailyTarget;
      } else {
        const prevVal = getPreviousNumericValue(habit.logs, date);
        isCompleted = prevVal === null ? true : numValue <= prevVal;
      }
    } else {
      isCompleted = cleanText.length > 0;
    }
  } else if (trackingType === 'text') {
    isCompleted = cleanText.length > 0 || hasValue;
  }

  return { shouldRemove: false, numValue, cleanText, isCompleted };
};

const normalizeHabitConfig = (data, fallback = {}) => {
  const trackingType = data.trackingType || fallback.trackingType || 'boolean';
  const needsDailyTarget = trackingType === 'target' || trackingType === 'limit';
  const rawDaily = data.dailyTarget !== undefined ? data.dailyTarget : fallback.dailyTarget;
  const dailyTarget =
    needsDailyTarget && rawDaily !== null && rawDaily !== undefined && rawDaily !== '' && Number(rawDaily) >= 0
      ? Number(rawDaily)
      : null;

  const rawUnit = data.unit !== undefined ? data.unit : (fallback.unit || '');
  const unit = needsDailyTarget && typeof rawUnit === 'string' ? rawUnit.trim().slice(0, 30) : '';

  const validTimes = ['morning', 'anytime', 'night'];
  const rawTime = data.timeOfDay !== undefined ? data.timeOfDay : fallback.timeOfDay;
  const timeOfDay = validTimes.includes(rawTime) ? rawTime : 'anytime';

  const parsedMonthly = Number(data.target ?? fallback.target ?? 21);
  const target = !Number.isNaN(parsedMonthly) && parsedMonthly > 0 ? Math.min(31, parsedMonthly) : 21;

  return { trackingType, dailyTarget, unit, timeOfDay, target };
};

const reevaluateHabitLogs = (habit) => {
  if (!habit.logs || habit.logs.size === 0) return;
  const completedSet = new Set(habit.completedDates || []);
  const dates = Array.from(habit.logs.keys()).sort();

  for (const date of dates) {
    const entry = habit.logs.get(date);
    if (!entry) continue;
    const result = evaluateCompletion(habit, date, entry);
    if (result.shouldRemove) {
      habit.logs.delete(date);
      completedSet.delete(date);
    } else {
      entry.completed = result.isCompleted;
      habit.logs.set(date, entry);
      if (result.isCompleted) completedSet.add(date);
      else completedSet.delete(date);
    }
  }
  habit.completedDates = Array.from(completedSet);
  habit.markModified('logs');
};

module.exports = {
  calculateHabitStreak,
  formatHabit,
  evaluateCompletion,
  normalizeHabitConfig,
  reevaluateHabitLogs,
};
