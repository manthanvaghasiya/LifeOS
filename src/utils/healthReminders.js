import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const SETTINGS_KEY = 'lifeos_health_auto_v1';
const LAST_PROMPT_KEY = 'lifeos_health_last_water_prompt';

export const DEFAULT_HEALTH_AUTO = {
  waterEnabled: true,
  waterStartHour: 8,
  waterEndHour: 22,
  waterIntervalMin: 60,
  waterTapMl: 250,
  smartSkipEnabled: true,
  sleepAlarmEnabled: true,
  bedReminderTime: '23:30',
  wakeAlarmTime: '07:00',
};

const WATER_NOTIF_IDS = Array.from({ length: 24 }, (_, i) => 500 + i);
const BED_NOTIF_ID = 550;
const WAKE_NOTIF_ID = 551;
const SNOOZE_NOTIF_ID = 552;

export const isNativePlatform = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const isHealthConnectAvailable = () => {
  try {
    return Boolean(
      isNativePlatform() &&
      Capacitor.isPluginAvailable?.('HealthConnect')
    );
  } catch {
    return false;
  }
};

export const getHealthConnectPlugin = () => {
  if (!isHealthConnectAvailable()) return null;
  return Capacitor.Plugins?.HealthConnect || null;
};

export const checkHealthConnectStatus = async () => {
  const plugin = getHealthConnectPlugin();
  if (!plugin?.checkAvailability) {
    return { available: false, status: 'needs_apk', granted: false, allGranted: false };
  }
  try {
    return await plugin.checkAvailability();
  } catch {
    return { available: false, status: 'unavailable', granted: false, allGranted: false };
  }
};

export const requestHealthConnectPermissions = async () => {
  const plugin = getHealthConnectPlugin();
  if (!plugin?.requestPermissions) {
    throw new Error('Install the updated LifeOS Android APK to connect Google Fit & Google Health.');
  }
  return plugin.requestPermissions();
};

export const fetchHealthConnectToday = async () => {
  const plugin = getHealthConnectPlugin();
  if (!plugin?.getTodaySummary) return null;
  return plugin.getTodaySummary();
};

export const openHealthConnectSettings = async () => {
  const plugin = getHealthConnectPlugin();
  if (!plugin?.openSettings) return false;
  await plugin.openSettings();
  return true;
};

export const loadHealthAutoSettings = () => {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_HEALTH_AUTO;
    return { ...DEFAULT_HEALTH_AUTO, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_HEALTH_AUTO;
  }
};

export const saveHealthAutoSettings = (settings) => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage error
  }
};

export const markWaterPromptShown = () => {
  try {
    localStorage.setItem(LAST_PROMPT_KEY, String(Date.now()));
  } catch {
    // Ignore
  }
};

export const getLastWaterPromptAt = () => {
  try {
    return Number(localStorage.getItem(LAST_PROMPT_KEY)) || 0;
  } catch {
    return 0;
  }
};

export const requestHealthNotificationPermission = async () => {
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

// Register interactive Android notification buttons (Drank +250ml, +500ml, Snooze, Going to Sleep, I'm Awake)
export const registerHealthActionTypes = async () => {
  if (!isNativePlatform()) return;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: 'HEALTH_WATER',
          actions: [
            { id: 'WATER_ADD_250', title: '✓ +250ml' },
            { id: 'WATER_ADD_500', title: '+500ml' },
            { id: 'WATER_SNOOZE_15', title: 'Snooze 15m' },
          ],
        },
        {
          id: 'HEALTH_BED',
          actions: [
            { id: 'SLEEP_START', title: 'Going to Sleep' },
          ],
        },
        {
          id: 'HEALTH_WAKE',
          actions: [
            { id: 'SLEEP_WAKE', title: "I'm Awake — Log Sleep" },
          ],
        },
      ],
    });
  } catch (err) {
    console.warn('Could not register notification action types:', err?.message);
  }
};

export const scheduleSnoozeWaterReminder = async (minutes = 15, amountMl = 250) => {
  if (!isNativePlatform()) return;
  try {
    const exact = await LocalNotifications.checkExactNotificationSetting?.().catch(() => ({ exact_alarm: 'denied' }));
    await LocalNotifications.schedule({
      notifications: [
        {
          id: SNOOZE_NOTIF_ID,
          title: '💧 LifeOS · Water Reminder (Snoozed)',
          body: `Time for ${amountMl}ml of water — tap to auto-fill LifeOS!`,
          channelId: 'lifeos_hydration_v2',
          foreground: true,
          autoCancel: true,
          isExactNotification: exact?.exact_alarm === 'granted',
          actionTypeId: 'HEALTH_WATER',
          schedule: { at: new Date(Date.now() + minutes * 60 * 1000), allowWhileIdle: true },
          extra: { kind: 'water', amountMl, category: 'water', route: '/health' },
        },
      ],
    });
  } catch {
    // Ignore
  }
};

export const syncHealthSchedules = async (settings) => {
  saveHealthAutoSettings(settings);

  if (!isNativePlatform()) {
    if ((settings.waterEnabled || settings.sleepAlarmEnabled) && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    return { mode: 'web', scheduled: settings.waterEnabled ? Math.max(0, settings.waterEndHour - settings.waterStartHour + 1) : 0 };
  }

  const granted = await requestHealthNotificationPermission();
  if (!granted) {
    throw new Error('Notification permission denied. Please enable notifications in Android settings.');
  }

  await registerHealthActionTypes();
  const exactRes = await LocalNotifications.checkExactNotificationSetting?.().catch(() => ({ exact_alarm: 'denied' }));
  const useExact = exactRes?.exact_alarm === 'granted';

  // Clear old health reminder IDs before rescheduling
  await LocalNotifications.cancel({
    notifications: [...WATER_NOTIF_IDS, BED_NOTIF_ID, WAKE_NOTIF_ID, SNOOZE_NOTIF_ID].map((id) => ({ id })),
  }).catch(() => {});

  const notifications = [];

  if (settings.waterEnabled) {
    const startH = Math.min(23, Math.max(0, Number(settings.waterStartHour) || 8));
    const endH = Math.min(23, Math.max(startH, Number(settings.waterEndHour) || 22));
    for (let h = startH; h <= endH; h += 1) {
      notifications.push({
        id: 500 + h,
        title: '💧 LifeOS · Drink Water',
        body: `Hourly hydration check — tap +${settings.waterTapMl || 250}ml to auto-fill LifeOS.`,
        channelId: 'lifeos_hydration_v2',
        foreground: true,
        autoCancel: true,
        isExactNotification: useExact,
        actionTypeId: 'HEALTH_WATER',
        schedule: {
          on: { hour: h, minute: 0, second: 0 },
          allowWhileIdle: true,
          repeats: true,
        },
        extra: { kind: 'water', amountMl: settings.waterTapMl || 250, category: 'water', route: '/health' },
      });
    }
  }

  if (settings.sleepAlarmEnabled) {
    const [bH, bM] = String(settings.bedReminderTime || '23:30').split(':').map((n) => Number(n) || 0);
    const [wH, wM] = String(settings.wakeAlarmTime || '07:00').split(':').map((n) => Number(n) || 0);

    notifications.push({
      id: BED_NOTIF_ID,
      title: '💧 LifeOS · Wind Down & Bedtime',
      body: 'Tap "Going to Sleep" to start automatic sleep tracking until morning.',
      channelId: 'lifeos_hydration_v2',
      foreground: true,
      autoCancel: true,
      isExactNotification: useExact,
      actionTypeId: 'HEALTH_BED',
      schedule: {
        on: { hour: bH, minute: bM, second: 0 },
        allowWhileIdle: true,
        repeats: true,
      },
      extra: { kind: 'sleep_bed', category: 'water', route: '/health' },
    });

    notifications.push({
      id: WAKE_NOTIF_ID,
      title: '💧 LifeOS · Good Morning! Wake-Up Check',
      body: "Tap \"I'm Awake\" to auto-log your sleep hours into LifeOS.",
      channelId: 'lifeos_hydration_v2',
      foreground: true,
      autoCancel: true,
      isExactNotification: useExact,
      actionTypeId: 'HEALTH_WAKE',
      schedule: {
        on: { hour: wH, minute: wM, second: 0 },
        allowWhileIdle: true,
        repeats: true,
      },
      extra: { kind: 'sleep_wake', category: 'water', route: '/health' },
    });
  }

  if (notifications.length > 0) {
    await LocalNotifications.schedule({ notifications });
  }

  return { mode: 'native', scheduled: notifications.length };
};

export const showWebWaterNotification = (amountMl = 250, onDrink) => {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return null;
  }
  const n = new Notification('Drink Water — LifeOS', {
    body: `Click this notification to auto-log +${amountMl}ml right now.`,
    icon: '/logo.png',
    tag: 'lifeos-water-reminder',
    requireInteraction: true,
  });
  n.onclick = () => {
    try {
      window.focus?.();
      if (typeof onDrink === 'function') onDrink(amountMl);
    } finally {
      n.close();
    }
  };
  return n;
};

export const sendTestWaterAlert = async (amountMl = 250) => {
  const granted = await requestHealthNotificationPermission();
  if (!granted) throw new Error('Notifications are blocked on this device.');

  if (isNativePlatform()) {
    await registerHealthActionTypes();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 599,
          title: '💧 LifeOS · Drink Water (Test)',
          body: `Tap +${amountMl}ml below to auto-fill LifeOS!`,
          channelId: 'lifeos_hydration_v2',
          foreground: true,
          autoCancel: true,
          isExactNotification: false,
          actionTypeId: 'HEALTH_WATER',
          extra: { kind: 'water', amountMl, category: 'water', route: '/health', instant: true },
        },
      ],
    });
    return 'native';
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    showWebWaterNotification(amountMl, () => {
      window.dispatchEvent(new CustomEvent('lifeos-water-quick-log', { detail: { amountMl } }));
    });
    return 'web';
  }
  throw new Error('Notifications not supported on this browser.');
};
