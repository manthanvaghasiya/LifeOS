/**
 * LifeOS Advanced Notification Engine (v2)
 * Unified config, branded Android channels, smart rule triggers, Quiet Hours,
 * custom reminders, and notification history across Water, Habits, Finance,
 * Khata, Budgets, SIPs, IPOs, Tasks & Focus.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const CONFIG_KEY = 'lifeos_notif_center_v2';
const FIRED_KEY = 'lifeos_notif_fired_v2';
const HISTORY_KEY = 'lifeos_notif_history_v2';
export const NOTIF_CONFIG_EVENT = 'lifeos-notif-config-changed';
export const NOTIF_PREVIEW_EVENT = 'lifeos-notif-preview';

export const CATEGORY_META = {
  water: {
    id: 'water',
    label: 'Water & Health',
    eyebrow: 'LIFEOS · HYDRATION',
    channelId: 'lifeos_hydration_v2',
    legacyChannelId: 'lifeos_hydration',
    channelName: 'LifeOS Hydration & Sleep',
    emoji: '💧',
    color: '#0EA5E9',
    bgWell: 'bg-sky-50 text-sky-600 dark:bg-sky-500/18 dark:text-sky-300',
    accentBorder: 'border-sky-500/35',
    glow: 'from-sky-500/20 to-cyan-500/10',
    actionLabel: '+250ml Done',
    route: '/health',
  },
  habit: {
    id: 'habit',
    label: 'Habits',
    eyebrow: 'LIFEOS · HABITS',
    channelId: 'lifeos_habits_v2',
    legacyChannelId: 'lifeos_habits',
    channelName: 'LifeOS Habits & Streaks',
    emoji: '🔥',
    color: '#8B5CF6',
    bgWell: 'bg-violet-50 text-violet-600 dark:bg-violet-500/18 dark:text-violet-300',
    accentBorder: 'border-violet-500/35',
    glow: 'from-violet-500/20 to-indigo-500/10',
    actionLabel: 'Open Habits',
    route: '/habits',
  },
  finance: {
    id: 'finance',
    label: 'Finance & Khata',
    eyebrow: 'LIFEOS · FINANCE',
    channelId: 'lifeos_finance_v2',
    legacyChannelId: 'lifeos_finance',
    channelName: 'LifeOS Finance, Khata & Budgets',
    emoji: '💰',
    color: '#10B981',
    bgWell: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/18 dark:text-emerald-300',
    accentBorder: 'border-emerald-500/35',
    glow: 'from-emerald-500/20 to-teal-500/10',
    actionLabel: 'Open Finance',
    route: '/transactions',
  },
  invest: {
    id: 'invest',
    label: 'SIPs & IPOs',
    eyebrow: 'LIFEOS · INVEST',
    channelId: 'lifeos_invest_v2',
    legacyChannelId: 'lifeos_invest',
    channelName: 'LifeOS SIPs, Stocks & IPOs',
    emoji: '📈',
    color: '#5B67F1',
    bgWell: 'bg-indigo-50 text-[#5B67F1] dark:bg-[#5B67F1]/20 dark:text-[#98A0FB]',
    accentBorder: 'border-[#5B67F1]/35',
    glow: 'from-[#5B67F1]/22 to-blue-500/10',
    actionLabel: 'Open Assets',
    route: '/assets',
  },
  focus: {
    id: 'focus',
    label: 'Tasks & Routine',
    eyebrow: 'LIFEOS · FOCUS',
    channelId: 'lifeos_focus_v2',
    legacyChannelId: 'lifeos_focus',
    channelName: 'LifeOS Tasks & Daily Routine',
    emoji: '✅',
    color: '#2563EB',
    bgWell: 'bg-blue-50 text-blue-600 dark:bg-blue-500/18 dark:text-blue-300',
    accentBorder: 'border-blue-500/35',
    glow: 'from-blue-500/20 to-indigo-500/10',
    actionLabel: 'Open Tasks',
    route: '/routine?tab=tasks',
  },
  alert: {
    id: 'alert',
    label: 'Smart Alerts',
    eyebrow: 'LIFEOS · ALERT',
    channelId: 'lifeos_alerts_v2',
    legacyChannelId: 'lifeos_alerts',
    channelName: 'LifeOS Urgent & Budget Alerts',
    emoji: '⚡',
    color: '#F43F5E',
    bgWell: 'bg-rose-50 text-rose-500 dark:bg-rose-500/18 dark:text-rose-300',
    accentBorder: 'border-rose-500/35',
    glow: 'from-rose-500/22 to-amber-500/10',
    actionLabel: 'Review Now',
    route: '/',
  },
};

export const DEFAULT_RULES = [
  // Health & Water
  { id: 201, key: 'water_hourly', category: 'water', title: 'Hourly Water Check', body: 'Auto-skips if your daily water goal is met or you drank in the last 45m.', time: '09:00', kind: 'hourly', startHour: 8, endHour: 22, enabled: true, smartSkip: true, route: '/health' },
  { id: 202, key: 'sleep_bed', category: 'water', title: 'Wind Down & Bedtime', body: 'Tap "Going to Sleep" to track tonight’s sleep automatically.', time: '23:00', enabled: true, smartSkip: false, route: '/health' },
  { id: 203, key: 'sleep_wake', category: 'water', title: 'Morning Wake-Up Check', body: 'Tap "I’m Awake" to auto-log sleep hours in LifeOS.', time: '07:00', enabled: true, smartSkip: false, route: '/health' },

  // Habits (Time-of-day aware!)
  { id: 211, key: 'habit_morning', category: 'habit', title: 'Morning Habits Check', body: 'Exercise, gratitude & mantra — lock in your morning momentum.', time: '08:30', enabled: true, smartSkip: true, route: '/habits' },
  { id: 212, key: 'habit_anytime', category: 'habit', title: 'Midday Skill & Read Check', body: 'Quick check on articulation & daily reading habits.', time: '14:30', enabled: true, smartSkip: true, route: '/habits' },
  { id: 213, key: 'habit_night', category: 'habit', title: 'Night Habit Lock-In', body: 'Protect your streaks before midnight (Instagram limit, water, day-sleep).', time: '21:15', enabled: true, smartSkip: true, route: '/habits' },

  // Finance & Khata
  { id: 221, key: 'finance_daily', category: 'finance', title: 'Daily Expense Wrap', body: 'Check if any cash/UPI spend today still needs to be logged.', time: '20:30', enabled: true, smartSkip: false, route: '/transactions' },
  { id: 222, key: 'khata_followup', category: 'finance', title: 'Khata Pending Follow-Up', body: 'Reminds you when friends/clients still have pending balance to settle.', time: '10:30', enabled: true, smartSkip: true, route: '/transactions?tab=khata' },
  { id: 223, key: 'budget_watch', category: 'alert', title: 'Budget Limit Watch (80%+)', body: 'Instant alert whenever any category hits 80% or 100% of its monthly limit.', time: '18:00', enabled: true, smartSkip: true, route: '/transactions?tab=budgets' },

  // Investments, SIPs & IPOs
  { id: 231, key: 'sip_due_alert', category: 'invest', title: 'Monthly SIP Due Check', body: 'Reminds you on SIP debit dates until logged this month.', time: '09:15', enabled: true, smartSkip: true, route: '/assets?tab=sips' },
  { id: 232, key: 'ipo_pulse', category: 'invest', title: 'IPO & Portfolio Check', body: 'Check open/allotted IPO status and daily portfolio value.', time: '14:00', enabled: true, smartSkip: false, route: '/assets?tab=ipos' },

  // Tasks & Focus
  { id: 241, key: 'focus_morning', category: 'focus', title: 'Morning Brief & Top Tasks', body: 'Start your day with your AI Morning Brief & top priorities.', time: '09:00', enabled: true, smartSkip: false, route: '/' },
  { id: 242, key: 'tasks_evening', category: 'focus', title: 'Pending Tasks Check', body: 'Gentle 5 PM nudge only if today/overdue tasks are still open.', time: '17:00', enabled: true, smartSkip: true, route: '/routine?tab=tasks' },
  { id: 243, key: 'tuesday_gud_dan', category: 'focus', title: 'Gud Dan (Tuesday)', body: 'Weekly Tuesday morning task — mark done in LifeOS!', time: '08:00', weekday: 3, enabled: true, smartSkip: false, route: '/routine?tab=tasks' },
  { id: 244, key: 'thursday_dal_dan', category: 'focus', title: 'Dal Dan (Thursday)', body: 'Weekly Thursday morning task — mark done in LifeOS!', time: '08:00', weekday: 5, enabled: true, smartSkip: false, route: '/routine?tab=tasks' },
];

export const DEFAULT_NOTIF_CONFIG = {
  masterEnabled: true,
  soundProfile: 'signature', // 'signature' | 'gentle' | 'silent'
  osNotifications: true,
  inAppBanner: true,
  quietHoursEnabled: true,
  quietStart: '23:15',
  quietEnd: '06:45',
  rules: DEFAULT_RULES,
};

export const isNativePlatform = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const loadNotifConfig = () => {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_NOTIF_CONFIG;
    const saved = JSON.parse(raw);
    const savedRules = Array.isArray(saved.rules) ? saved.rules : [];
    const savedMap = new Map(savedRules.map((r) => [r.id, r]));

    // Preserve all default rules with user overrides + append user custom rules
    const mergedDefaults = DEFAULT_RULES.map((def) => {
      const hit = savedMap.get(def.id);
      return hit
        ? {
            ...def,
            time: hit.time || def.time,
            enabled: Boolean(hit.enabled),
            smartSkip: hit.smartSkip !== undefined ? Boolean(hit.smartSkip) : def.smartSkip,
            startHour: hit.startHour ?? def.startHour,
            endHour: hit.endHour ?? def.endHour,
          }
        : def;
    });
    const customRules = savedRules.filter((r) => r.isCustom);

    return {
      ...DEFAULT_NOTIF_CONFIG,
      ...saved,
      rules: [...mergedDefaults, ...customRules],
    };
  } catch {
    return DEFAULT_NOTIF_CONFIG;
  }
};

export const saveNotifConfig = (config) => {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    window.dispatchEvent(new Event(NOTIF_CONFIG_EVENT));
  } catch {
    // ignore quota issues
  }
};

export const isInQuietHours = (config, date = new Date()) => {
  if (!config?.quietHoursEnabled) return false;
  const nowMin = date.getHours() * 60 + date.getMinutes();
  const [sH, sM] = String(config.quietStart || '23:15').split(':').map((n) => Number(n) || 0);
  const [eH, eM] = String(config.quietEnd || '06:45').split(':').map((n) => Number(n) || 0);
  const startMin = sH * 60 + sM;
  const endMin = eH * 60 + eM;
  if (startMin === endMin) return false;
  if (startMin > endMin) return nowMin >= startMin || nowMin < endMin;
  return nowMin >= startMin && nowMin < endMin;
};

export const getFiredKeyMap = () => {
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const markRuleFired = (ruleKey, stamp) => {
  try {
    const map = getFiredKeyMap();
    map[ruleKey] = stamp;
    // Keep map tiny
    const keys = Object.keys(map);
    if (keys.length > 80) {
      keys.slice(0, keys.length - 80).forEach((k) => delete map[k]);
    }
    localStorage.setItem(FIRED_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
};

export const loadNotifHistory = () => {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const appendNotifHistory = (entry) => {
  try {
    const list = loadNotifHistory();
    const next = [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry,
      },
      ...list,
    ].slice(0, 25);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
};

export const clearNotifHistory = () => {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
};

export const getNotificationPermission = () => {
  if (isNativePlatform()) return 'native';
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
};

export const requestNotificationPermission = async () => {
  if (isNativePlatform()) {
    const res = await LocalNotifications.requestPermissions();
    return res.display === 'granted';
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') return true;
    const perm = await Notification.requestPermission();
    return perm === 'granted';
  }
  return false;
};

export const checkExactAlarmStatus = async () => {
  if (!isNativePlatform()) return 'web';
  try {
    const res = await LocalNotifications.checkExactNotificationSetting?.();
    return res?.exact_alarm || 'unknown';
  } catch {
    return 'unknown';
  }
};

export const openExactAlarmSettings = async () => {
  if (!isNativePlatform()) return 'web';
  try {
    const res = await LocalNotifications.changeExactNotificationSetting?.();
    return res?.exact_alarm || 'unknown';
  } catch {
    return 'unknown';
  }
};

export const getNativeNotificationDiagnostics = async () => {
  if (!isNativePlatform()) {
    return {
      native: false,
      display: getNotificationPermission(),
      exactAlarm: 'web',
      pendingCount: 0,
      channelsCount: 0,
    };
  }
  try {
    const [perm, exact, pending, channels] = await Promise.all([
      LocalNotifications.checkPermissions().catch(() => ({ display: 'unknown' })),
      LocalNotifications.checkExactNotificationSetting?.().catch(() => ({ exact_alarm: 'unknown' })) || { exact_alarm: 'unknown' },
      LocalNotifications.getPending().catch(() => ({ notifications: [] })),
      LocalNotifications.listChannels().catch(() => ({ channels: [] })),
    ]);
    return {
      native: true,
      display: perm?.display || 'unknown',
      exactAlarm: exact?.exact_alarm || 'unknown',
      pendingCount: Array.isArray(pending?.notifications) ? pending.notifications.length : 0,
      channelsCount: Array.isArray(channels?.channels) ? channels.channels.length : 0,
    };
  } catch {
    return {
      native: true,
      display: 'unknown',
      exactAlarm: 'unknown',
      pendingCount: 0,
      channelsCount: 0,
    };
  }
};

// Register fresh v2 high-importance Android notification channels (deleting old v1 channels
// because Android 8+ permanently locks a channel's importance once created!).
export const ensureAndroidChannels = async () => {
  if (!isNativePlatform()) return;
  try {
    const defs = Object.values(CATEGORY_META);
    for (const c of defs) {
      if (c.legacyChannelId) {
        await LocalNotifications.deleteChannel({ id: c.legacyChannelId }).catch(() => {});
      }
      await LocalNotifications.createChannel({
        id: c.channelId,
        name: c.channelName,
        description: `Smart ${c.label} reminders from LifeOS`,
        importance: 4, // HIGH — Heads-Up banner + sound + vibration on lock screen
        visibility: 1, // PUBLIC — visible on lock screen
        vibration: true,
        lights: true,
        lightColor: c.color,
      }).catch(() => {});
    }
  } catch {
    // ignore
  }
};

export const ensureNativeSchedulesSynced = async () => {
  if (!isNativePlatform()) return { mode: 'web', scheduled: 0 };
  const cfg = loadNotifConfig();
  if (!cfg.masterEnabled) return { mode: 'native', scheduled: 0 };
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm?.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req?.display !== 'granted') return { mode: 'native', scheduled: 0, denied: true };
    }
    return await syncNativeNotificationSchedules(cfg, { persist: false });
  } catch (err) {
    return { mode: 'native', scheduled: 0, error: true, message: err?.message };
  }
};

export const syncNativeNotificationSchedules = async (config, { persist = true } = {}) => {
  if (persist) saveNotifConfig(config);
  if (!isNativePlatform()) {
    if (config.masterEnabled && config.osNotifications && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    const enabledCount = config.masterEnabled ? config.rules.filter((r) => r.enabled).length : 0;
    return { mode: 'web', scheduled: enabledCount };
  }

  const granted = await requestNotificationPermission();
  if (!granted) {
    throw new Error('Notification permission denied. Please enable LifeOS notifications in Android settings.');
  }

  await ensureAndroidChannels();

  // Check exact alarm permission first — NEVER let Capacitor silently redirect to Settings
  // on boot when exact alarms aren't enabled yet; fall back cleanly to inexact alarms so
  // every reminder STILL registers inside Android AlarmManager!
  const exactStatus = await checkExactAlarmStatus();
  const useExact = exactStatus === 'granted';

  // Clear old v1 & v2 scheduled IDs cleanly before rescheduling
  const cancelIds = [
    ...Array.from({ length: 12 }, (_, i) => ({ id: 101 + i })),
    ...Array.from({ length: 60 }, (_, i) => ({ id: 200 + i })),
    ...Array.from({ length: 24 }, (_, i) => ({ id: 500 + i })),
    { id: 550 }, { id: 551 }, { id: 552 }, { id: 599 },
    ...config.rules.filter((r) => r.isCustom).map((r) => ({ id: r.id })),
  ];
  await LocalNotifications.cancel({ notifications: cancelIds }).catch(() => {});

  if (!config.masterEnabled) return { mode: 'native', scheduled: 0, exact: useExact };

  const notifications = [];
  for (const r of config.rules) {
    if (!r.enabled) continue;
    const meta = CATEGORY_META[r.category] || CATEGORY_META.focus;
    const brandedTitle = `${meta.emoji} LifeOS · ${r.title}`;

    if (r.kind === 'hourly' && r.key === 'water_hourly') {
      const startH = Math.min(23, Math.max(0, Number(r.startHour) || 8));
      const endH = Math.min(23, Math.max(startH, Number(r.endHour) || 22));
      for (let h = startH; h <= endH; h += 1) {
        notifications.push({
          id: 500 + h,
          title: brandedTitle,
          body: 'Tap +250ml below to auto-fill today’s hydration.',
          channelId: meta.channelId,
          actionTypeId: 'HEALTH_WATER',
          foreground: true,
          autoCancel: true,
          isExactNotification: useExact,
          schedule: { on: { hour: h, minute: 0, second: 0 }, allowWhileIdle: true, repeats: true },
          extra: { kind: 'water', amountMl: 250, route: '/health', category: 'water' },
        });
      }
      continue;
    }

    const [hourStr, minStr] = String(r.time || '09:00').split(':');
    const hour = Math.min(23, Math.max(0, Number(hourStr) || 9));
    const minute = Math.min(59, Math.max(0, Number(minStr) || 0));
    const onSchedule = r.weekday ? { weekday: r.weekday, hour, minute, second: 0 } : { hour, minute, second: 0 };

    const actionTypeId = r.key === 'sleep_bed' ? 'HEALTH_BED' : r.key === 'sleep_wake' ? 'HEALTH_WAKE' : undefined;

    notifications.push({
      id: r.id,
      title: brandedTitle,
      body: r.body,
      channelId: meta.channelId,
      foreground: true,
      autoCancel: true,
      isExactNotification: useExact,
      ...(actionTypeId ? { actionTypeId } : {}),
      schedule: { on: onSchedule, allowWhileIdle: true, repeats: true },
      extra: { key: r.key, route: r.route || meta.route, category: r.category },
    });
  }

  if (notifications.length > 0) {
    await LocalNotifications.schedule({ notifications });
  }
  return { mode: 'native', scheduled: notifications.length, exact: useExact };
};

export const fireOsNotification = ({ title, body, category = 'focus', route = '/' }) => {
  const meta = CATEGORY_META[category] || CATEGORY_META.focus;

  // On native Android/iOS, post directly via notificationManager.notify() (omit `schedule`
  // AND set `isExactNotification: false`) so it pops up immediately as a real Heads-Up
  // banner with zero AlarmManager delay and zero Exact Alarm settings redirect!
  if (isNativePlatform()) {
    (async () => {
      try {
        const perm = await LocalNotifications.checkPermissions();
        if (perm?.display !== 'granted') {
          const req = await LocalNotifications.requestPermissions();
          if (req?.display !== 'granted') return;
        }
        await ensureAndroidChannels();
        const instantId = 80000 + Math.floor(Math.random() * 19000);
        const actionTypeId = category === 'water' ? 'HEALTH_WATER' : undefined;
        await LocalNotifications.schedule({
          notifications: [
            {
              id: instantId,
              title: `${meta.emoji} LifeOS · ${title}`,
              body,
              channelId: meta.channelId,
              foreground: true,
              autoCancel: true,
              isExactNotification: false,
              ...(actionTypeId ? { actionTypeId } : {}),
              extra: { route, category, instant: true },
            },
          ],
        });
      } catch (err) {
        console.warn('Native notification failed:', err?.message || err);
      }
    })();
    return null;
  }

  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return null;
  }
  try {
    const n = new Notification(`${meta.emoji} LifeOS · ${title}`, {
      body,
      icon: '/logo.png',
      tag: `lifeos-${category}-${title}`,
    });
    n.onclick = () => {
      try {
        window.focus?.();
        if (category === 'water') {
          window.dispatchEvent(new CustomEvent('lifeos-water-quick-log', { detail: { amountMl: 250 } }));
        } else if (route) {
          window.dispatchEvent(new CustomEvent('lifeos-navigate', { detail: { route } }));
        }
      } finally {
        n.close();
      }
    };
    return n;
  } catch {
    return null;
  }
};

export const sendNativeTestNotification = async ({ delaySeconds = 0, category = 'habit' } = {}) => {
  const granted = await requestNotificationPermission();
  if (!granted) {
    throw new Error('Notifications are blocked. Enable LifeOS notifications in Android App Info.');
  }
  const meta = CATEGORY_META[category] || CATEGORY_META.habit;

  if (!isNativePlatform()) {
    fireOsNotification({
      title: 'Live Notification Active!',
      body: 'Desktop alerts are working cleanly.',
      category,
      route: meta.route,
    });
    return { mode: 'web', delayed: false };
  }

  await ensureAndroidChannels();
  const exactStatus = await checkExactAlarmStatus();
  const useExact = delaySeconds > 0 && exactStatus === 'granted';
  const testId = delaySeconds > 0 ? 79002 : 79001;
  const payload = {
    id: testId,
    title: `${meta.emoji} LifeOS · ${delaySeconds > 0 ? 'Background Alarm Works!' : 'Live Notification Active!'}`,
    body: delaySeconds > 0
      ? `Delivered after ${delaySeconds}s — alarms work even when the app is closed!`
      : 'Heads-up banner, icon & channel are working on your phone.',
    channelId: meta.channelId,
    foreground: true,
    autoCancel: true,
    isExactNotification: useExact,
    extra: { route: meta.route, category, instant: true },
  };
  if (delaySeconds > 0) {
    payload.schedule = { at: new Date(Date.now() + delaySeconds * 1000), allowWhileIdle: true };
  }
  await LocalNotifications.schedule({ notifications: [payload] });
  return { mode: 'native', delayed: delaySeconds > 0, exact: useExact };
};

export const triggerLivePreviewNotification = (category = 'habit') => {
  const samples = {
    water: { title: 'Hourly Hydration Check', body: 'Stay sharp! Tap +250ml to auto-fill today’s water goal.', route: '/health' },
    habit: { title: 'Evening Habit Lock-In', body: '3 habits left today — protect your active streak before midnight!', route: '/habits' },
    finance: { title: 'Khata Pending Follow-Up', body: 'You have ₹6,040 pending to collect across 3 friends.', route: '/transactions?tab=khata' },
    invest: { title: 'SIP Due Reminder', body: 'Monthly SIP scheduled soon — log it in 1 tap once debited.', route: '/assets?tab=sips' },
    focus: { title: 'Pending Tasks Check', body: 'Wrap up today’s priority tasks before calling it a day.', route: '/routine?tab=tasks' },
    alert: { title: 'Budget Watch Alert', body: 'Food spending crossed 80% of this month’s budget limit.', route: '/transactions?tab=budgets' },
  };
  const sample = samples[category] || samples.focus;
  window.dispatchEvent(
    new CustomEvent(NOTIF_PREVIEW_EVENT, {
      detail: { category, ...sample, isTest: true },
    })
  );
};
