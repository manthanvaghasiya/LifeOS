/**
 * Shared AI action executor & multilingual intent router for Jarvis Voice Mode
 * and QuickCaptureBar. Supports all 8 LifeOS entity types cleanly.
 */
import API from '../services/api';
import { formatCurrency } from './helpers';

export const JARVIS_HISTORY_KEY = 'lifeos_jarvis_history_v1';
export const JARVIS_HISTORY_EVENT = 'lifeos-jarvis-history-changed';
export const JARVIS_PREFS_KEY = 'lifeos_jarvis_prefs_v2';

export const loadJarvisPrefs = ({ isNative = false } = {}) => {
  const defaults = {
    voiceLang: 'en-IN',
    speakReplies: true,
    autoLoop: false, // Single-turn by default so user stays in full control
    autoLog: false, // Approve First by default — show exact preview before saving!
    reviewBeforeSend: true, // Dictate -> edit in chatbox -> Send!
  };
  try {
    const raw = localStorage.getItem(JARVIS_PREFS_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw);
    return {
      voiceLang: ['en-IN', 'hi-IN', 'gu-IN'].includes(saved.voiceLang) ? saved.voiceLang : defaults.voiceLang,
      speakReplies: typeof saved.speakReplies === 'boolean' ? saved.speakReplies : defaults.speakReplies,
      autoLoop: typeof saved.autoLoop === 'boolean' ? saved.autoLoop : (!isNative && defaults.autoLoop),
      autoLog: typeof saved.autoLog === 'boolean' ? saved.autoLog : defaults.autoLog,
      reviewBeforeSend: typeof saved.reviewBeforeSend === 'boolean' ? saved.reviewBeforeSend : defaults.reviewBeforeSend,
    };
  } catch {
    return defaults;
  }
};

export const saveJarvisPrefs = (prefs) => {
  try {
    localStorage.setItem(JARVIS_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
};

// Zero-latency local command router — handles Undo, Navigation, Theme, Privacy & Time in <5ms
export const detectInstantCommand = (rawText = '') => {
  const q = String(rawText || '').trim().toLowerCase().replace(/[.,!?]+$/g, '');
  if (!q) return null;

  // 1. Voice Undo Last
  if (/^(undo|undo last|undo that|delete last|remove last|cancel last|revert last|revert|pachhu|bhulthi|galti se|radd karo|પાછું|ભૂલથી|રદ કરો|અનડૂ)$/.test(q)) {
    return { type: 'undo_last' };
  }

  // 2. Theme Toggle
  if (/\b(dark mode|night mode|enable dark|switch to dark|ડાર્ક મોડ)\b/.test(q)) {
    return { type: 'theme', mode: 'dark', reply: 'Switched to dark mode.' };
  }
  if (/\b(light mode|day mode|enable light|switch to light|લાઈટ મોડ)\b/.test(q)) {
    return { type: 'theme', mode: 'light', reply: 'Switched to light mode.' };
  }

  // 3. Privacy Blur Toggle
  if (/\b(hide amounts|hide balance|blur amounts|privacy on|privacy mode on|રકમ છુપાવો)\b/.test(q)) {
    return { type: 'privacy', blur: true, reply: 'Privacy blur turned on.' };
  }
  if (/\b(show amounts|show balance|unblur|privacy off|privacy mode off|રકમ બતાવો)\b/.test(q)) {
    return { type: 'privacy', blur: false, reply: 'Amounts are now visible.' };
  }

  // 4. Local Time / Date
  if (/^(what time|time is it|current time|time please|ketla vagya|samay|time|કેટલા વાગ્યા)$/.test(q)) {
    const t = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    return { type: 'info', headline: `It's ${t}`, reply: `It is ${t} right now.` };
  }
  if (/^(today's date|what is the date|date today|aaj ni tarikh|aaj ki date|tarikh|આજની તારીખ)$/.test(q)) {
    const d = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return { type: 'info', headline: d, reply: `Today is ${d}.` };
  }

  // 5. Instant Page Navigation (only short direct nav phrases so action sentences go to AI)
  const navMatch = q.match(/^(?:open|go to|show|take me to|kholo|khol|ખોલો)\s+(.+)$/i);
  if (navMatch) {
    const target = navMatch[1].trim();
    const routes = [
      [/^(home|dashboard|main)$/, '/', 'Dashboard'],
      [/^(jarvis|jarvis history|jarvis log|undo page|history|audit)$/, '/jarvis', 'Jarvis History'],
      [/^(khata|udhar|parties|ખાતું)$/, '/transactions?tab=khata', 'Khata'],
      [/^(budget|budgets)$/, '/transactions?tab=budgets', 'Budgets'],
      [/^(bill|bills|recurring)$/, '/transactions?tab=bills', 'Recurring Bills'],
      [/^(finance|money|ledger|transactions|expense|expenses|hisab)$/, '/transactions', 'Finance'],
      [/^(sip|sips|mutual fund|mutual funds)$/, '/assets?tab=sips', 'SIPs'],
      [/^(ipo|ipos)$/, '/assets?tab=ipos', 'IPOs'],
      [/^(metal|metals|gold|silver)$/, '/assets?tab=metals', 'Metals'],
      [/^(portfolio|assets|investments|stocks|invest)$/, '/assets', 'Portfolio'],
      [/^(flat|my flat|project|projects|house)$/, '/projects', 'My Flat'],
      [/^(task|tasks|todo|to do)$/, '/routine?tab=tasks', 'Tasks'],
      [/^(goal|goals)$/, '/routine?tab=goals', 'Goals'],
      [/^(routine|schedule|day plan)$/, '/routine', 'Routine'],
      [/^(habit|habits|streak|streaks)$/, '/habits', 'Habits'],
      [/^(health|water|sleep|workout|fitness)$/, '/health', 'Health'],
      [/^(note|notes|memo|memos)$/, '/notes', 'Notes'],
      [/^(calendar|events)$/, '/calendar', 'Calendar'],
      [/^(review|wrapped|analytics|stats)$/, '/review', 'Review'],
      [/^(setting|settings|profile|reminders|notifications)$/, '/settings', 'Settings'],
    ];
    for (const [rx, path, label] of routes) {
      if (rx.test(target)) {
        return { type: 'navigate', path, label, reply: `Opening ${label}.` };
      }
    }
  }

  return null;
};

export const loadJarvisHistory = () => {
  try {
    const raw = localStorage.getItem(JARVIS_HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const saveJarvisHistoryList = (list) => {
  try {
    localStorage.setItem(JARVIS_HISTORY_KEY, JSON.stringify(list.slice(0, 150)));
    window.dispatchEvent(new Event(JARVIS_HISTORY_EVENT));
  } catch {
    // ignore storage quota errors
  }
};

export const appendJarvisHistory = (entry) => {
  const list = loadJarvisHistory();
  const row = {
    historyId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    undone: false,
    ...entry,
  };
  saveJarvisHistoryList([row, ...list]);
  return row;
};

export const markJarvisHistoryUndone = (historyIdOrEntityId) => {
  if (!historyIdOrEntityId) return;
  const list = loadJarvisHistory();
  const next = list.map((item) =>
    item.historyId === historyIdOrEntityId || item.id === historyIdOrEntityId
      ? { ...item, undone: true, undoneAt: new Date().toISOString() }
      : item
  );
  saveJarvisHistoryList(next);
};

export const clearJarvisHistory = ({ onlyUndone = false } = {}) => {
  if (!onlyUndone) {
    saveJarvisHistoryList([]);
    return [];
  }
  const kept = loadJarvisHistory().filter((item) => !item.undone);
  saveJarvisHistoryList(kept);
  return kept;
};

export const getLocalToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Detects whether a spoken sentence is asking a question vs logging an action
export const detectVoiceIntent = (text = '') => {
  const q = String(text || '').trim().toLowerCase();
  if (!q) return 'capture';

  if (q.endsWith('?')) return 'ask';

  // Strong English / Hinglish / Hindi / Gujarati question patterns
  const askRegex =
    /^(what|who|how|when|where|which|why|show|tell|check|give me|summary|status|compare|total|kitna|kitne|kitni|kiska|kiski|kya|kaise|ketla|ketlu|kone|kyaare|shu|aaj ka|this month|last month|my balance|net worth|spent on)/i;
  const askMidRegex =
    /\b(owes me|balance\b|total spend|total spent|kitna hua|kitna kharch|ketlu thayu|ketla baki|how much did|how many|who owes|remaining budget|portfolio value|pnl|p&l|my flat total|7[- ]day average|which habits|pending sips)\b/i;

  if (askRegex.test(q) || askMidRegex.test(q)) {
    // Unless the user clearly included an action verb + logging phrase
    const strongLogVerb = /^(log|add|save|paid|pay|spent|spend|bought|buy|drank|drink|slept|walked|remind me|call |email |create |gave |got \d)/i;
    if (!strongLogVerb.test(q)) return 'ask';
  }

  return 'capture';
};

export const saveAiItem = async (item, fallbackText = '') => {
  const type = item.entityType;

  if (type === 'transaction' && item.transaction) {
    const tx = item.transaction;
    const res = await API.post('/transactions', {
      title: tx.title,
      amount: Number(tx.amount),
      type: tx.type,
      scope: tx.scope,
      category: tx.category,
      paymentMode: tx.paymentMode,
      bankAccountName: tx.paymentMode === 'Bank' ? (tx.bankAccountName || null) : null,
      projectId: tx.projectId || null,
      date: tx.date || getLocalToday(),
    });
    return {
      entityType: 'transaction',
      id: res.data?._id,
      data: res.data,
      label: `${tx.title} (${formatCurrency(tx.amount)})`,
      spokenLabel: `${tx.type === 'income' ? 'income' : 'expense'} ${tx.title}, ${Math.round(tx.amount)} rupees`,
      route: '/transactions',
      undoable: true,
    };
  }

  if (type === 'khata' && item.khata) {
    const kh = item.khata;
    let partyId = kh.partyId;
    if (!partyId) {
      const createdParty = await API.post('/khata', { name: kh.partyName, partyType: 'client' });
      partyId = createdParty.data?._id;
    }
    if (!partyId) throw new Error('Could not resolve Khata party.');
    const res = await API.post(`/khata/${partyId}/entries`, {
      entryType: kh.entryType,
      amount: Number(kh.amount),
      date: kh.date || getLocalToday(),
      note: kh.note || '',
      recordInFinance: Boolean(kh.recordInFinance),
      paymentMode: kh.paymentMode || 'Bank',
      bankAccountName: kh.paymentMode === 'Bank' ? (kh.bankAccountName || null) : null,
    });
    const entries = res.data?.party?.entries || [];
    const latestEntry = entries[entries.length - 1];
    return {
      entityType: 'khata',
      id: latestEntry?._id || res.data?.transaction?._id || partyId,
      partyId,
      entryId: latestEntry?._id || null,
      linkedTransactionId: res.data?.transaction?._id || null,
      data: res.data,
      label: `Khata: ${kh.partyName} (${formatCurrency(kh.amount)})`,
      spokenLabel: `Khata entry for ${kh.partyName}, ${Math.round(kh.amount)} rupees`,
      route: '/transactions?tab=khata',
      undoable: Boolean(latestEntry?._id),
    };
  }

  if (type === 'task' && item.task) {
    const tk = item.task;
    const res = await API.post('/tasks', {
      title: tk.title,
      priority: tk.priority,
      isUrgent: Boolean(tk.isUrgent),
      dueDate: tk.dueDate || getLocalToday(),
      linkedGoal: tk.linkedGoalId || null,
    });
    return {
      entityType: 'task',
      id: res.data?._id,
      data: res.data,
      label: `Task: ${tk.title}`,
      spokenLabel: `task ${tk.title}`,
      route: '/routine?tab=tasks',
      undoable: true,
    };
  }

  if (type === 'habit' && item.habit) {
    const hb = item.habit;
    if (!hb.habitId) {
      const res = await API.post('/notes', {
        title: `Habit log: ${hb.habitTitle}`,
        content: `${hb.text || fallbackText}${hb.value != null ? ` (${hb.value})` : ''}`,
        tags: ['habit'],
      });
      return {
        entityType: 'note',
        id: res.data?._id,
        data: res.data,
        label: `Note: ${hb.habitTitle}`,
        spokenLabel: `note for ${hb.habitTitle}`,
        route: '/notes',
        undoable: true,
      };
    }
    const logDate = hb.date || getLocalToday();
    let prevHabit = null;
    try {
      const habitsRes = await API.get('/habits');
      const found = (Array.isArray(habitsRes.data) ? habitsRes.data : []).find((h) => h._id === hb.habitId);
      if (found) {
        const prevEntry = found.logs?.[logDate] || null;
        prevHabit = {
          value: prevEntry?.value ?? null,
          text: prevEntry?.text ?? '',
          completed: Boolean(found.completedDates?.includes(logDate)),
        };
      }
    } catch {
      // non-blocking
    }
    const res = await API.put(`/habits/${hb.habitId}/log`, {
      date: logDate,
      value: hb.value ?? null,
      text: hb.text || '',
      completed: hb.completed,
    });
    return {
      entityType: 'habit',
      id: hb.habitId,
      date: logDate,
      prevHabit,
      data: res.data,
      label: `Habit: ${hb.habitTitle}`,
      spokenLabel: `habit ${hb.habitTitle}`,
      route: '/habits',
      undoable: true,
    };
  }

  if (type === 'health' && item.health) {
    const hl = item.health;
    const dateKey = hl.date || getLocalToday();
    const currentRes = await API.get(`/health/today?date=${encodeURIComponent(dateKey)}`).catch(() => ({ data: {} }));
    const cur = currentRes.data || {};
    const payload = { date: dateKey };
    const parts = [];
    const addedWaterMl = hl.waterAddMl && hl.waterAddMl > 0 ? Number(hl.waterAddMl) : 0;
    if (addedWaterMl > 0) {
      payload.waterMl = (Number(cur.waterMl) || 0) + addedWaterMl;
      parts.push(`${addedWaterMl}ml water`);
    }
    if (hl.sleepHours != null && hl.sleepHours > 0) {
      payload.sleepHours = Number(hl.sleepHours);
      parts.push(`${hl.sleepHours} hours sleep`);
    }
    if (hl.steps != null && hl.steps > 0) {
      payload.totalSteps = Number(hl.steps);
      parts.push(`${hl.steps} steps`);
    }
    if (hl.weight != null && hl.weight > 0) {
      payload.weight = Number(hl.weight);
      parts.push(`weight ${hl.weight} kg`);
    }
    if (hl.workoutMin && hl.workoutMin > 0) {
      const existingWorkouts = Array.isArray(cur.workouts) ? cur.workouts : [];
      payload.workouts = [
        ...existingWorkouts,
        {
          type: hl.workoutType || 'Gym',
          title: hl.note || `${hl.workoutType || 'Workout'} Session`,
          durationMin: Number(hl.workoutMin),
          intensity: 'Moderate',
        },
      ];
      parts.push(`${hl.workoutMin} min workout`);
    }
    const res = await API.post('/health/today', payload);
    const label = parts.join(', ') || item.summary || 'Health log';
    return {
      entityType: 'health',
      id: res.data?._id,
      date: dateKey,
      prevHealth: {
        waterMl: cur.waterMl ?? 0,
        sleepHours: cur.sleepHours ?? 0,
        totalSteps: cur.totalSteps ?? 0,
        weight: cur.weight ?? null,
        workouts: Array.isArray(cur.workouts) ? cur.workouts : [],
      },
      data: res.data,
      label: `Health: ${label}`,
      spokenLabel: label,
      route: '/health',
      undoable: true,
    };
  }

  if (type === 'routine' && item.routine) {
    const rt = item.routine;
    if (!rt.routineId) {
      const res = await API.post('/tasks', {
        title: rt.routineTitle,
        priority: 'Medium',
        dueDate: rt.date || getLocalToday(),
      });
      return {
        entityType: 'task',
        id: res.data?._id,
        data: res.data,
        label: `Task: ${rt.routineTitle}`,
        spokenLabel: `task ${rt.routineTitle}`,
        route: '/routine?tab=tasks',
        undoable: true,
      };
    }
    const rtDate = rt.date || getLocalToday();
    const res = await API.put(`/routines/${rt.routineId}/toggle`, { date: rtDate });
    return {
      entityType: 'routine',
      id: rt.routineId,
      date: rtDate,
      data: res.data,
      label: `Routine: ${rt.routineTitle}`,
      spokenLabel: `routine ${rt.routineTitle}`,
      route: '/routine',
      undoable: true,
    };
  }

  if (type === 'goal' && item.goal) {
    const gl = item.goal;
    const res = await API.post('/goals', {
      title: gl.title,
      type: gl.type || 'Short Term',
      lifeArea: gl.lifeArea || 'General',
      deadline: gl.type === 'Life Development' ? null : (gl.deadline || getLocalToday()),
      notes: gl.notes || '',
    });
    return {
      entityType: 'goal',
      id: res.data?._id,
      data: res.data,
      label: `Goal: ${gl.title}`,
      spokenLabel: `goal ${gl.title}`,
      route: '/routine?tab=goals',
      undoable: true,
    };
  }

  if (type === 'note' && item.note) {
    const nt = item.note;
    const res = await API.post('/notes', {
      title: nt.title,
      content: nt.content,
      tags: nt.tags || [],
    });
    return {
      entityType: 'note',
      id: res.data?._id,
      data: res.data,
      label: `Note: ${nt.title}`,
      spokenLabel: `note ${nt.title}`,
      route: '/notes',
      undoable: true,
    };
  }

  throw new Error('Parsed item payload is incomplete.');
};

export const undoAiSavedItem = async (saved) => {
  if (!saved?.undoable) return false;
  try {
    if (saved.entityType === 'transaction' && saved.id) {
      await API.delete(`/transactions/${saved.id}`);
    } else if (saved.entityType === 'task' && saved.id) {
      await API.delete(`/tasks/${saved.id}`);
    } else if (saved.entityType === 'note' && saved.id) {
      await API.delete(`/notes/${saved.id}`);
    } else if (saved.entityType === 'goal' && saved.id) {
      await API.delete(`/goals/${saved.id}`);
    } else if (saved.entityType === 'khata' && saved.partyId && saved.entryId) {
      await API.delete(`/khata/${saved.partyId}/entries/${saved.entryId}`);
      if (saved.linkedTransactionId) {
        await API.delete(`/transactions/${saved.linkedTransactionId}`).catch(() => {});
      }
    } else if (saved.entityType === 'habit' && saved.id) {
      const restore = saved.prevHabit || { value: null, text: '', completed: false };
      await API.put(`/habits/${saved.id}/log`, {
        date: saved.date || getLocalToday(),
        value: restore.value,
        text: restore.text,
        completed: restore.completed,
      });
    } else if (saved.entityType === 'routine' && saved.id) {
      await API.put(`/routines/${saved.id}/toggle`, {
        date: saved.date || getLocalToday(),
      });
    } else if (saved.entityType === 'health' && saved.prevHealth) {
      await API.post('/health/today', {
        date: saved.date || getLocalToday(),
        ...saved.prevHealth,
      });
    } else {
      return false;
    }
    if (saved.historyId || saved.id) markJarvisHistoryUndone(saved.historyId || saved.id);
    return true;
  } catch {
    return false;
  }
};
