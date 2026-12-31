import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const STORAGE_KEY = 'lifeos_reminder_settings_v1';

export const DEFAULT_REMINDERS = [
  {
    id: 101,
    key: 'morning_routine',
    title: 'Morning Business Routine',
    body: 'Update LifeOS, check Gmail, Upwork, LinkedIn & start cold calls.',
    time: '09:30',
    enabled: true
  },
  {
    id: 102,
    key: 'water_midday',
    title: 'Hydration Check (Midday)',
    body: 'Drink water and log your progress in LifeOS.',
    time: '12:00',
    enabled: true
  },
  {
    id: 103,
    key: 'ipo_check',
    title: 'IPO & Investment Check',
    body: 'Check open IPOs, allotment updates, and your portfolio.',
    time: '14:00',
    enabled: true
  },
  {
    id: 104,
    key: 'water_afternoon',
    title: 'Hydration Check (Afternoon)',
    body: 'Refill your bottle and update your water target.',
    time: '15:30',
    enabled: true
  },
  {
    id: 105,
    key: 'evening_khata',
    title: 'Evening Khata & Follow-Ups',
    body: 'Log business transactions in Khata, note lead chats & check Instagram limit.',
    time: '19:30',
    enabled: true
  },
  {
    id: 106,
    key: 'water_evening',
    title: 'Final Water & Daily Wrap-Up',
    body: 'Finish today’s water goal and complete your habit checklist.',
    time: '21:00',
    enabled: false
  },
  {
    id: 107,
    key: 'tuesday_gud_dan_8am',
    title: 'Gud Dan (Tuesday 8 AM)',
    body: 'Weekly Tuesday morning task — Gud Dan. Mark done in LifeOS!',
    time: '08:00',
    weekday: 3, // Capacitor LocalNotifications: 1=Sun, 2=Mon, 3=Tue
    enabled: true
  },
  {
    id: 108,
    key: 'tuesday_gud_dan_5pm',
    title: 'Reminder: Gud Dan pending?',
    body: 'If you missed Gud Dan at 8 AM, complete it before end of day.',
    time: '17:00',
    weekday: 3, // Tuesday 5:00 PM fallback reminder
    enabled: true
  },
  {
    id: 109,
    key: 'thursday_dal_dan',
    title: 'Dal Dan (Thursday 8 AM)',
    body: 'Weekly Thursday morning task — Dal Dan. Mark done in LifeOS!',
    time: '08:00',
    weekday: 5, // Thursday
    enabled: true
  },
  {
    id: 110,
    key: 'thursday_dal_dan_5pm',
    title: 'Reminder: Dal Dan pending?',
    body: 'If you missed Dal Dan at 8 AM, complete it before end of day.',
    time: '17:00',
    weekday: 5, // Thursday 5:00 PM fallback reminder
    enabled: true
  }
];

export const isNativeNotifications = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const loadReminderSettings = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_REMINDERS;
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved) || saved.length === 0) return DEFAULT_REMINDERS;
    const savedMap = new Map(saved.map((r) => [r.id, r]));
    return DEFAULT_REMINDERS.map((def) => {
      const match = savedMap.get(def.id);
      return match ? { ...def, time: match.time || def.time, enabled: Boolean(match.enabled) } : def;
    });
  } catch {
    return DEFAULT_REMINDERS;
  }
};

export const saveReminderSettings = (reminders) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
  } catch {
    // Ignore storage quota issues
  }
};

export const requestReminderPermission = async () => {
  if (isNativeNotifications()) {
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

export const syncScheduledReminders = async (reminders) => {
  saveReminderSettings(reminders);
  const enabledList = reminders.filter((r) => r.enabled);

  if (isNativeNotifications()) {
    const granted = await requestReminderPermission();
    if (!granted) {
      throw new Error('Notification permission denied. Please enable notifications in phone settings.');
    }

    // Cancel previous LifeOS scheduled IDs cleanly before rescheduling
    await LocalNotifications.cancel({
      notifications: DEFAULT_REMINDERS.map((r) => ({ id: r.id }))
    });

    if (enabledList.length === 0) return { scheduled: 0, mode: 'native' };

    const notifications = enabledList.map((r) => {
      const [hourStr, minuteStr] = (r.time || '09:00').split(':');
      const hour = Math.min(23, Math.max(0, Number(hourStr) || 9));
      const minute = Math.min(59, Math.max(0, Number(minuteStr) || 0));

      const onSchedule = r.weekday ? { weekday: r.weekday, hour, minute } : { hour, minute };

      return {
        id: r.id,
        title: r.title,
        body: r.body,
        schedule: {
          on: onSchedule,
          allowWhileIdle: true,
          repeats: true
        },
        sound: null,
        extra: { key: r.key }
      };
    });

    await LocalNotifications.schedule({ notifications });
    return { scheduled: notifications.length, mode: 'native' };
  }

  // Web browser fallback: confirm preferences saved (browser cannot persist OS daily alarms reliably while closed)
  if (enabledList.length > 0 && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
    await Notification.requestPermission().catch(() => {});
  }
  return { scheduled: enabledList.length, mode: 'web' };
};

export const sendTestReminder = async () => {
  const granted = await requestReminderPermission();
  if (!granted) {
    throw new Error('Notification permission is blocked.');
  }

  if (isNativeNotifications()) {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title: 'LifeOS Reminders Active!',
          body: 'Your daily business, water & Khata reminders are working smoothly.',
          schedule: { at: new Date(Date.now() + 2000) }
        }
      ]
    });
    return 'native';
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    new Notification('LifeOS Reminders Active!', {
      body: 'Install the Capacitor Android app for reliable background daily alarms.',
      icon: '/logo.png'
    });
    return 'web';
  }

  throw new Error('Notifications are not supported on this device.');
};
