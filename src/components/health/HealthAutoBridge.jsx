import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Droplets, X } from 'lucide-react';
import { LocalNotifications } from '@capacitor/local-notifications';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import {
  isNativePlatform,
  checkHealthConnectStatus,
  fetchHealthConnectToday,
  loadHealthAutoSettings,
  registerHealthActionTypes,
  scheduleSnoozeWaterReminder,
  markWaterPromptShown,
  getLastWaterPromptAt,
  showWebWaterNotification,
} from '../../utils/healthReminders';

export const HEALTH_UPDATED_EVENT = 'lifeos-health-updated';

const emitHealthUpdated = (doc) => {
  window.dispatchEvent(new CustomEvent(HEALTH_UPDATED_EVENT, { detail: doc || null }));
};

/**
 * HealthAutoBridge — Global hourly water reminder & interactive notification bridge.
 * Works on BOTH laptop browsers (in-app floating pill + Web Notification) and
 * Capacitor Android (action buttons directly inside OS notifications -> auto-fills MongoDB!).
 */
const HealthAutoBridge = () => {
  const toast = useToast();
  const [waterPrompt, setWaterPrompt] = useState(null); // { amountMl }
  const snoozeUntilRef = useRef(0);

  const quickAddWater = useCallback(async (amountMl = 250) => {
    setWaterPrompt(null);
    markWaterPromptShown();
    Haptics.success();
    try {
      const res = await API.post('/health/water/quick', { deltaMl: amountMl });
      const synced = res.data?.syncedHabits || [];
      emitHealthUpdated(res.data);
      toast.success(
        synced.length > 0
          ? `+${amountMl}ml logged! Habit synced: ${synced.join(', ')} ✓`
          : `+${amountMl}ml water logged automatically!`
      );
    } catch {
      toast.error('Could not log water.');
    }
  }, [toast]);

  const triggerSleepAction = useCallback(async (action) => {
    Haptics.success();
    try {
      const res = await API.post('/health/sleep/action', { action });
      emitHealthUpdated(res.data);
      if (action === 'sleep_start') {
        toast.success(`Good night! Sleep timer started (${res.data?.bedTime || 'now'}).`);
      } else if (action === 'wake_up') {
        const hrs = res.data?.sleepHours;
        toast.success(hrs ? `Good morning! Auto-logged ${hrs}h sleep.` : 'Good morning! Wake time saved.');
      }
    } catch {
      toast.error('Could not update sleep log.');
    }
  }, [toast]);

  const lastHcSyncRef = useRef(0);

  // Phase 2: Silent auto-sync when native Android Health Connect plugin is available & granted
  const tryHealthConnectSync = useCallback(async () => {
    if (Date.now() - lastHcSyncRef.current < 2 * 60 * 1000) return;
    try {
      const status = await checkHealthConnectStatus();
      if (!status?.available || !status?.granted) return;
      const summary = await fetchHealthConnectToday();
      if (!summary) return;
      lastHcSyncRef.current = Date.now();
      const res = await API.post('/health/sync', {
        date: summary.dateKey,
        totalSteps: summary.steps,
        distanceKm: summary.distanceKm,
        sleepHours: summary.sleepHours,
        workoutDuration: summary.workoutMinutes,
        weight: summary.weightKg,
        source: 'health_connect',
      });
      emitHealthUpdated(res.data);
    } catch {
      // Non-blocking background sync
    }
  }, []);

  // 1. Native Android Notification Action Listener
  useEffect(() => {
    if (!isNativePlatform()) return undefined;
    let handle = null;
    (async () => {
      await registerHealthActionTypes();
      handle = await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        const actionId = event?.actionId;
        if (actionId === 'WATER_ADD_250') quickAddWater(250);
        else if (actionId === 'WATER_ADD_500') quickAddWater(500);
        else if (actionId === 'WATER_SNOOZE_15') scheduleSnoozeWaterReminder(15, 250);
        else if (actionId === 'SLEEP_START') triggerSleepAction('sleep_start');
        else if (actionId === 'SLEEP_WAKE') triggerSleepAction('wake_up');
      });
    })();
    return () => {
      handle?.remove?.();
    };
  }, [quickAddWater, triggerSleepAction]);

  // 2. Laptop / Foreground Smart Hourly Water Checker (auto-skips if goal met or drank <45m ago)
  useEffect(() => {
    const checkHourly = async () => {
      const cfg = loadHealthAutoSettings();
      if (!cfg.waterEnabled) return;
      if (Date.now() < snoozeUntilRef.current) return;

      const hour = new Date().getHours();
      if (hour < (cfg.waterStartHour ?? 8) || hour > (cfg.waterEndHour ?? 22)) return;

      const intervalMs = Math.max(30, Number(cfg.waterIntervalMin) || 60) * 60 * 1000;
      if (Date.now() - getLastWaterPromptAt() < intervalMs) return;

      try {
        const res = await API.get('/health/today');
        const doc = res.data || {};
        const ml = Number(doc.waterMl) || 0;
        const goal = Number(doc.waterGoalMl) || 3000;
        if (cfg.smartSkipEnabled && ml >= goal) return;

        if (cfg.smartSkipEnabled && doc.lastWaterLoggedAt) {
          const elapsed = Date.now() - new Date(doc.lastWaterLoggedAt).getTime();
          if (elapsed < 45 * 60 * 1000) return;
        }

        const amountMl = Number(cfg.waterTapMl) || 250;
        markWaterPromptShown();
        setWaterPrompt({ amountMl });

        // Fire interactive laptop desktop notification (clicking auto-logs +250ml!)
        showWebWaterNotification(amountMl, (ml) => quickAddWater(ml));
      } catch {
        // Ignore offline/network error
      }
    };

    tryHealthConnectSync();
    const timer = setInterval(checkHourly, 60 * 1000);
    const onFocus = () => tryHealthConnectSync();
    const onWebQuickLog = (e) => quickAddWater(Number(e?.detail?.amountMl) || 250);
    window.addEventListener('focus', onFocus);
    window.addEventListener('lifeos-water-quick-log', onWebQuickLog);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('lifeos-water-quick-log', onWebQuickLog);
    };
  }, [tryHealthConnectSync, quickAddWater]);

  if (!waterPrompt) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed z-[9990] left-3 right-3 md:left-auto md:right-6 md:w-[360px] bottom-[calc(5.6rem+env(safe-area-inset-bottom,0px))] md:bottom-6 rounded-2xl bg-[#111827] text-white border border-white/10 shadow-2xl p-3.5 flex flex-col gap-2.5 animate-fade-in"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-sky-500/20 text-sky-300 inline-flex items-center justify-center shrink-0">
            <Droplets className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[13.5px] font-bold leading-tight">Time to drink water</div>
            <div className="text-[11.5px] text-white/65 mt-0.5">
              Tap below to auto-fill today&apos;s hydration
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setWaterPrompt(null)}
          aria-label="Dismiss reminder"
          className="w-7 h-7 rounded-full text-white/50 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => quickAddWater(waterPrompt.amountMl)}
          className="flex-1 h-9 rounded-full bg-sky-500 hover:bg-sky-400 text-white text-[12.5px] font-bold transition-colors tap-scale"
        >
          ✓ Drank +{waterPrompt.amountMl}ml
        </button>
        <button
          type="button"
          onClick={() => quickAddWater(500)}
          className="h-9 px-3 rounded-full bg-white/12 hover:bg-white/20 text-white text-[12px] font-semibold transition-colors tap-scale"
        >
          +500ml
        </button>
        <button
          type="button"
          onClick={() => {
            snoozeUntilRef.current = Date.now() + 15 * 60 * 1000;
            setWaterPrompt(null);
          }}
          className="h-9 px-3 rounded-full bg-white/8 hover:bg-white/15 text-white/75 text-[12px] font-medium transition-colors tap-scale"
        >
          15m
        </button>
      </div>
    </div>
  );
};

export default HealthAutoBridge;
