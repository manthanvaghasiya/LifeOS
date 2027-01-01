/**
 * Shared AI action executor & multilingual intent router for Jarvis Voice Mode
 * and QuickCaptureBar. Supports all 8 LifeOS entity types cleanly.
 */
import API from '../services/api';
import { formatCurrency } from './helpers';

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
    return {
      entityType: 'khata',
      id: res.data?._id,
      data: res.data,
      label: `Khata: ${kh.partyName} (${formatCurrency(kh.amount)})`,
      spokenLabel: `Khata entry for ${kh.partyName}, ${Math.round(kh.amount)} rupees`,
      undoable: false,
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
        undoable: true,
      };
    }
    const res = await API.put(`/habits/${hb.habitId}/log`, {
      date: hb.date || getLocalToday(),
      value: hb.value ?? null,
      text: hb.text || '',
      completed: hb.completed,
    });
    return {
      entityType: 'habit',
      id: hb.habitId,
      data: res.data,
      label: `Habit: ${hb.habitTitle}`,
      spokenLabel: `habit ${hb.habitTitle}`,
      undoable: false,
    };
  }

  if (type === 'health' && item.health) {
    const hl = item.health;
    const dateKey = hl.date || getLocalToday();
    const currentRes = await API.get(`/health/today?date=${encodeURIComponent(dateKey)}`).catch(() => ({ data: {} }));
    const cur = currentRes.data || {};
    const payload = { date: dateKey };
    const parts = [];
    if (hl.waterAddMl && hl.waterAddMl > 0) {
      payload.waterMl = (Number(cur.waterMl) || 0) + Number(hl.waterAddMl);
      parts.push(`${hl.waterAddMl}ml water`);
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
      data: res.data,
      label: `Health: ${label}`,
      spokenLabel: label,
      undoable: false,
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
        undoable: true,
      };
    }
    const res = await API.put(`/routines/${rt.routineId}/toggle`, { date: rt.date || getLocalToday() });
    return {
      entityType: 'routine',
      id: rt.routineId,
      data: res.data,
      label: `Routine: ${rt.routineTitle}`,
      spokenLabel: `routine ${rt.routineTitle}`,
      undoable: false,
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
      undoable: true,
    };
  }

  throw new Error('Parsed item payload is incomplete.');
};

export const undoAiSavedItem = async (saved) => {
  if (!saved?.undoable || !saved?.id) return false;
  try {
    if (saved.entityType === 'transaction') await API.delete(`/transactions/${saved.id}`);
    else if (saved.entityType === 'task') await API.delete(`/tasks/${saved.id}`);
    else if (saved.entityType === 'note') await API.delete(`/notes/${saved.id}`);
    else if (saved.entityType === 'goal') await API.delete(`/goals/${saved.id}`);
    else return false;
    return true;
  } catch {
    return false;
  }
};
