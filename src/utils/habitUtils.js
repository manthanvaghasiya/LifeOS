// Shared utilities for evaluating, formatting, and summarizing habits across tracking modes

export const TRACKING_TYPES = [
  {
    id: 'boolean',
    label: 'Check-in',
    hint: 'Done / Not Done',
    placeholder: 'e.g. Read 10 pages',
  },
  {
    id: 'target',
    label: 'Target ↑',
    hint: 'e.g. Drink Water',
    placeholder: 'e.g. Drink Water',
  },
  {
    id: 'limit',
    label: 'Reduce ↓',
    hint: 'e.g. Less Instagram',
    placeholder: 'e.g. Decrease Instagram Time',
  },
  {
    id: 'text',
    label: 'Text Log',
    hint: 'Track in text',
    placeholder: 'e.g. Daily Water / Screen Log',
  },
];

export const UNIT_SUGGESTIONS = {
  target: ['glasses', 'L', 'ml', 'mins', 'pages', 'steps'],
  limit: ['mins', 'hrs', 'times', 'kcal'],
};

// Formats a Date object as local "YYYY-MM-DD" to avoid UTC midnight shift (e.g. IST 00:00–05:30)
export const formatLocalDate = (dateObj = new Date()) => {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getTodayStr = () => formatLocalDate(new Date());

export const getHabitTrackingType = (habit) => habit?.trackingType || 'boolean';

export const getHabitLog = (habit, dateStr) => {
  if (!habit?.logs || !dateStr) return null;
  return habit.logs[dateStr] || null;
};

export const isHabitCompletedOnDate = (habit, dateStr) => {
  if (!habit || !dateStr) return false;
  if (Array.isArray(habit.completedDates) && habit.completedDates.includes(dateStr)) {
    return true;
  }
  const log = getHabitLog(habit, dateStr);
  return Boolean(log?.completed);
};

export const roundHabitNumber = (num) => Math.round(Number(num) * 100) / 100;

export const getShortUnit = (unit = '') => {
  const clean = unit.trim().toLowerCase();
  if (!clean) return '';
  if (['min', 'mins', 'minute', 'minutes'].includes(clean)) return 'm';
  if (['hr', 'hrs', 'hour', 'hours'].includes(clean)) return 'h';
  if (['liter', 'liters', 'litre', 'litres', 'l'].includes(clean)) return 'L';
  if (['milliliter', 'milliliters', 'ml'].includes(clean)) return 'ml';
  if (['glass', 'glasses'].includes(clean)) return 'g';
  if (['page', 'pages'].includes(clean)) return 'p';
  return unit.trim().length <= 3 ? unit.trim() : '';
};

export const formatHabitValue = (habit, value) => {
  if (value === null || value === undefined || value === '') return '';
  const unit = habit?.unit?.trim();
  const formatted = roundHabitNumber(value);
  return unit ? `${formatted} ${unit}` : `${formatted}`;
};

export const formatCompactValue = (habit, value) => {
  if (value === null || value === undefined || value === '') return '';
  const shortUnit = getShortUnit(habit?.unit || '');
  const formatted = roundHabitNumber(value);
  return `${formatted}${shortUnit}`;
};

export const getHabitStep = (habit) => {
  const unit = (habit?.unit || '').trim().toLowerCase();
  const dailyTarget = habit?.dailyTarget;
  const trackingType = getHabitTrackingType(habit);

  if (['ml', 'milliliter', 'milliliters'].includes(unit)) return 250;
  if (['step', 'steps'].includes(unit)) return 500;
  if (['l', 'liter', 'liters', 'litre', 'litres', 'hr', 'hrs', 'hour', 'hours', 'km', 'kg'].includes(unit)) {
    return 0.5;
  }
  if (['min', 'mins', 'minute', 'minutes'].includes(unit)) {
    return dailyTarget && dailyTarget >= 15 ? 5 : 1;
  }
  if (dailyTarget !== null && dailyTarget !== undefined) {
    if (dailyTarget > 0 && dailyTarget <= 5) return 0.5;
    if (dailyTarget >= 100) return Math.max(10, Math.round(dailyTarget / 10));
    if (trackingType === 'limit' && dailyTarget >= 15) return 5;
  }
  return 1;
};

export const getPreviousLog = (habit, beforeDateStr) => {
  if (!habit?.logs) return null;
  const keys = Object.keys(habit.logs)
    .filter((d) => d < beforeDateStr)
    .sort((a, b) => (a < b ? 1 : -1));

  for (const date of keys) {
    const entry = habit.logs[date];
    if (!entry) continue;
    const hasVal = entry.value !== null && entry.value !== undefined && entry.value !== '';
    const hasText = Boolean(entry.text && entry.text.trim());
    if (hasVal || hasText) {
      return { date, ...entry };
    }
  }
  return null;
};

export const getRecentTextSuggestions = (habit, excludeDate = null, limit = 4) => {
  if (!habit?.logs) return [];
  const dates = Object.keys(habit.logs).sort((a, b) => (a < b ? 1 : -1));
  const seen = new Set();
  const suggestions = [];

  for (const d of dates) {
    if (excludeDate && d === excludeDate) continue;
    const text = habit.logs[d]?.text?.trim();
    if (text && !seen.has(text.toLowerCase())) {
      seen.add(text.toLowerCase());
      suggestions.push(text);
      if (suggestions.length >= limit) break;
    }
  }
  return suggestions;
};

export const getHabitBadgeLabel = (habit) => {
  const type = getHabitTrackingType(habit);
  const unit = habit?.unit?.trim() || '';
  const dailyTarget = habit?.dailyTarget;

  if (type === 'target') {
    if (dailyTarget !== null && dailyTarget !== undefined && dailyTarget > 0) {
      return `Goal: ${dailyTarget}${unit ? ' ' + unit : ''}`;
    }
    return `Target${unit ? ` (${unit})` : ''}`;
  }
  if (type === 'limit') {
    if (dailyTarget !== null && dailyTarget !== undefined) {
      return `Limit: ≤ ${dailyTarget}${unit ? ' ' + unit : ''}`;
    }
    return `Reduce${unit ? ` (${unit})` : ''}`;
  }
  if (type === 'text') {
    return 'Text Log';
  }
  return null;
};

export const getHabitDailySummary = (habit, dateStr) => {
  const type = getHabitTrackingType(habit);
  const log = getHabitLog(habit, dateStr);
  const isCompletedFlag = isHabitCompletedOnDate(habit, dateStr);

  if (type === 'boolean') {
    const text = log?.text?.trim() || '';
    return {
      status: isCompletedFlag ? 'completed' : 'empty',
      value: null,
      text,
      shortLabel: '',
      tooltip: text || (isCompletedFlag ? 'Completed' : 'Not completed'),
      progressPercent: isCompletedFlag ? 100 : 0,
    };
  }

  const hasVal = log && log.value !== null && log.value !== undefined && log.value !== '' && !Number.isNaN(Number(log.value));
  const numVal = hasVal ? Number(log.value) : null;
  const text = log?.text?.trim() || '';

  if (!hasVal && !text) {
    return {
      status: 'empty',
      value: null,
      text: '',
      shortLabel: '',
      tooltip: 'Tap to log',
      progressPercent: 0,
    };
  }

  if (type === 'target') {
    const dailyTarget = habit.dailyTarget;
    let status = 'completed';
    let progressPercent = 100;

    if (hasVal) {
      if (dailyTarget !== null && dailyTarget !== undefined && dailyTarget > 0) {
        status = numVal >= dailyTarget ? 'completed' : 'partial';
        progressPercent = Math.min(Math.round((numVal / dailyTarget) * 100), 100);
      } else {
        status = numVal > 0 ? 'completed' : 'empty';
        progressPercent = numVal > 0 ? 100 : 0;
      }
    }

    const valStr = hasVal ? formatHabitValue(habit, numVal) : '';
    const shortLabel = hasVal ? formatCompactValue(habit, numVal) : (text.slice(0, 6) + (text.length > 6 ? '…' : ''));
    const tooltip = [valStr && (dailyTarget ? `${valStr} / ${dailyTarget}${habit.unit ? ' ' + habit.unit : ''}` : valStr), text]
      .filter(Boolean)
      .join(' — ');

    return {
      status,
      value: numVal,
      text,
      shortLabel,
      tooltip,
      progressPercent,
    };
  }

  if (type === 'limit') {
    const dailyTarget = habit.dailyTarget;
    let status = 'completed';

    if (hasVal) {
      if (dailyTarget !== null && dailyTarget !== undefined) {
        status = numVal <= dailyTarget ? 'completed' : 'over';
      } else {
        const prev = getPreviousLog(habit, dateStr);
        if (prev && prev.value !== null && prev.value !== undefined) {
          status = numVal <= Number(prev.value) ? 'completed' : 'over';
        }
      }
    }

    const valStr = hasVal ? formatHabitValue(habit, numVal) : '';
    const shortLabel = hasVal ? formatCompactValue(habit, numVal) : (text.slice(0, 6) + (text.length > 6 ? '…' : ''));
    const tooltip = [
      valStr && (dailyTarget !== null && dailyTarget !== undefined ? `${valStr} (Limit ≤ ${dailyTarget}${habit.unit ? ' ' + habit.unit : ''})` : valStr),
      text,
    ]
      .filter(Boolean)
      .join(' — ');

    return {
      status,
      value: numVal,
      text,
      shortLabel,
      tooltip,
      progressPercent: status === 'completed' ? 100 : 0,
    };
  }

  // 'text' mode
  const display = text || (hasVal ? formatHabitValue(habit, numVal) : '');
  const shortLabel = display.length > 7 ? `${display.slice(0, 6)}…` : display;
  return {
    status: display ? 'completed' : 'empty',
    value: numVal,
    text,
    shortLabel,
    tooltip: display,
    progressPercent: display ? 100 : 0,
  };
};

// Compute recent weekly average for numeric habits (used in HabitGrid info cell)
export const getWeeklyHabitAverage = (habit, weekDays = []) => {
  const type = getHabitTrackingType(habit);
  if (type !== 'target' && type !== 'limit') return null;

  const values = weekDays
    .map((d) => getHabitLog(habit, d)?.value)
    .filter((v) => v !== null && v !== undefined && !Number.isNaN(Number(v)))
    .map(Number);

  if (values.length === 0) return null;
  const avg = roundHabitNumber(values.reduce((sum, v) => sum + v, 0) / values.length);
  return {
    avg,
    count: values.length,
    formatted: formatHabitValue(habit, avg),
  };
};
