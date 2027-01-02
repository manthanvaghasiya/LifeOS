import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Droplets, Flame, Wallet, TrendingUp, CheckSquare, AlertTriangle,
  X, ArrowUpRight, Clock,
} from 'lucide-react';
import { LocalNotifications } from '@capacitor/local-notifications';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import { formatCurrency } from '../../utils/helpers';
import {
  CATEGORY_META,
  NOTIF_PREVIEW_EVENT,
  loadNotifConfig,
  isInQuietHours,
  getFiredKeyMap,
  markRuleFired,
  appendNotifHistory,
  fireOsNotification,
  isNativePlatform,
  ensureAndroidChannels,
  ensureNativeSchedulesSynced,
  NOTIF_CONFIG_EVENT,
} from '../../utils/notificationEngine';
import { playLifeOsChime } from '../../utils/notificationSound';
import {
  registerHealthActionTypes,
  scheduleSnoozeWaterReminder,
  checkHealthConnectStatus,
  fetchHealthConnectToday,
} from '../../utils/healthReminders';
import { HEALTH_UPDATED_EVENT } from '../health/HealthAutoBridge';

const MotionDiv = motion.div;

const CATEGORY_ICON = {
  water: Droplets,
  habit: Flame,
  finance: Wallet,
  invest: TrendingUp,
  focus: CheckSquare,
  alert: AlertTriangle,
};

const getLocalTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getCurrentHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const isWithinMinuteWindow = (targetHHMM, nowHHMM, windowMin = 3) => {
  if (!targetHHMM) return false;
  const [tH, tM] = targetHHMM.split(':').map((n) => Number(n) || 0);
  const [nH, nM] = nowHHMM.split(':').map((n) => Number(n) || 0);
  const diff = (nH * 60 + nM) - (tH * 60 + tM);
  return diff >= 0 && diff <= windowMin;
};

/**
 * NotificationBridge — Global LifeOS Smart Notification Center runtime.
 * Fires condition-aware branded notifications for Water, Habits, Finance, Khata,
 * Budgets, SIPs, IPOs, Tasks, Custom Rules & Test Previews — with signature Web Audio
 * chimes, OS notifications, Android native action buttons & silent Health Connect sync.
 */
const NotificationBridge = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const [activeCard, setActiveCard] = useState(null); // { id, category, title, body, route, isWater, amountMl }
  const autoHideRef = useRef(null);
  const snoozeMapRef = useRef(new Map());
  const lastHcSyncRef = useRef(0);

  const dismissCard = useCallback(() => {
    clearTimeout(autoHideRef.current);
    setActiveCard(null);
  }, []);

  const presentNotification = useCallback((payload) => {
    const cfg = loadNotifConfig();
    const cat = payload.category || 'focus';
    const meta = CATEGORY_META[cat] || CATEGORY_META.focus;

    // Play signature LifeOS chime
    playLifeOsChime(cat, cfg.soundProfile || 'signature');
    Haptics.medium();

    // Save to history log
    appendNotifHistory({
      category: cat,
      title: payload.title,
      body: payload.body,
      route: payload.route || meta.route,
      isTest: Boolean(payload.isTest),
    });

    // Fire native OS / browser desktop notification if enabled & permitted
    if (cfg.osNotifications || payload.isTest) {
      fireOsNotification({
        title: payload.title,
        body: payload.body,
        category: cat,
        route: payload.route || meta.route,
      });
    }

    // Show sleek floating LifeOS Glass Card
    if (cfg.inAppBanner || payload.isTest) {
      clearTimeout(autoHideRef.current);
      setActiveCard({
        id: `${Date.now()}`,
        category: cat,
        title: payload.title,
        body: payload.body,
        route: payload.route || meta.route,
        amountMl: payload.amountMl || 250,
        isTest: Boolean(payload.isTest),
        timeLabel: new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }),
      });
      autoHideRef.current = setTimeout(() => setActiveCard(null), cat === 'water' ? 20000 : 11000);
    }
  }, []);

  const quickAddWater = useCallback(async (amountMl = 250) => {
    dismissCard();
    Haptics.success();
    try {
      const res = await API.post('/health/water/quick', { deltaMl: amountMl });
      const synced = res.data?.syncedHabits || [];
      window.dispatchEvent(new CustomEvent(HEALTH_UPDATED_EVENT, { detail: res.data || null }));
      toast.success(
        synced.length > 0
          ? `+${amountMl}ml logged! Habit synced: ${synced.join(', ')} ✓`
          : `+${amountMl}ml water logged automatically!`
      );
    } catch {
      toast.error('Could not log water.');
    }
  }, [dismissCard, toast]);

  const triggerSleepAction = useCallback(async (action) => {
    Haptics.success();
    try {
      const res = await API.post('/health/sleep/action', { action });
      window.dispatchEvent(new CustomEvent(HEALTH_UPDATED_EVENT, { detail: res.data || null }));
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
      window.dispatchEvent(new CustomEvent(HEALTH_UPDATED_EVENT, { detail: res.data || null }));
    } catch {
      // non-blocking
    }
  }, []);

  // Listen for manual previews, OS notification navigation & quick water logs
  useEffect(() => {
    const onPreview = (e) => {
      if (e?.detail) presentNotification(e.detail);
    };
    const onNav = (e) => {
      if (e?.detail?.route) navigate(e.detail.route);
    };
    const onWebWater = (e) => quickAddWater(Number(e?.detail?.amountMl) || 250);

    window.addEventListener(NOTIF_PREVIEW_EVENT, onPreview);
    window.addEventListener('lifeos-navigate', onNav);
    window.addEventListener('lifeos-water-quick-log', onWebWater);
    return () => {
      window.removeEventListener(NOTIF_PREVIEW_EVENT, onPreview);
      window.removeEventListener('lifeos-navigate', onNav);
      window.removeEventListener('lifeos-water-quick-log', onWebWater);
    };
  }, [presentNotification, navigate, quickAddWater]);

  // Native Android notification channels + automatic AlarmManager sync (so alerts fire
  // even when LifeOS is completely closed, swiped away, or screen is locked!)
  useEffect(() => {
    if (!isNativePlatform()) return undefined;
    let actionHandle = null;
    let receivedHandle = null;
    let resyncTimer = null;

    const bootstrapNative = async () => {
      await ensureAndroidChannels();
      await registerHealthActionTypes();
      await ensureNativeSchedulesSynced();
    };

    bootstrapNative();

    // Keep native schedules synced whenever user saves reminders or returns from Android Settings
    let lastSyncAt = Date.now();
    const onConfigChanged = () => {
      clearTimeout(resyncTimer);
      resyncTimer = setTimeout(() => {
        lastSyncAt = Date.now();
        ensureNativeSchedulesSynced();
      }, 400);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncAt > 60 * 1000) {
        clearTimeout(resyncTimer);
        resyncTimer = setTimeout(() => {
          lastSyncAt = Date.now();
          ensureNativeSchedulesSynced();
        }, 600);
      }
    };
    window.addEventListener(NOTIF_CONFIG_EVENT, onConfigChanged);
    document.addEventListener('visibilitychange', onVisibility);

    (async () => {
      actionHandle = await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        const actionId = event?.actionId;
        const route = event?.notification?.extra?.route;
        if (actionId === 'WATER_ADD_250') quickAddWater(250);
        else if (actionId === 'WATER_ADD_500') quickAddWater(500);
        else if (actionId === 'WATER_SNOOZE_15') scheduleSnoozeWaterReminder(15, 250);
        else if (actionId === 'SLEEP_START') triggerSleepAction('sleep_start');
        else if (actionId === 'SLEEP_WAKE') triggerSleepAction('wake_up');
        else if (route) navigate(route);
      });

      // Mirror incoming scheduled native notifications into in-app history
      receivedHandle = await LocalNotifications.addListener('localNotificationReceived', (notification) => {
        if (!notification || notification?.extra?.instant) return;
        const cat = notification?.extra?.category || (notification?.extra?.kind === 'water' ? 'water' : 'focus');
        appendNotifHistory({
          category: cat,
          title: String(notification.title || 'LifeOS Reminder').replace(/^.*?LifeOS ·\s*/, ''),
          body: String(notification.body || ''),
          route: notification?.extra?.route || CATEGORY_META[cat]?.route || '/',
        });
      });
    })();

    return () => {
      clearTimeout(resyncTimer);
      window.removeEventListener(NOTIF_CONFIG_EVENT, onConfigChanged);
      document.removeEventListener('visibilitychange', onVisibility);
      actionHandle?.remove?.();
      receivedHandle?.remove?.();
    };
  }, [quickAddWater, triggerSleepAction, navigate]);

  // Main Smart Condition-Aware Rule Evaluator (every 60s — web/desktop only for scheduled rules;
  // on native Android, AlarmManager delivers all scheduled alerts reliably in the background)
  useEffect(() => {
    const evaluateRules = async () => {
      if (isNativePlatform()) return;
      const cfg = loadNotifConfig();
      if (!cfg.masterEnabled) return;
      if (isInQuietHours(cfg)) return;

      const now = new Date();
      const todayKey = getLocalTodayKey();
      const nowHHMM = getCurrentHHMM();
      const nowHour = now.getHours();
      const capWeekday = now.getDay() + 1; // 1=Sun..7=Sat (matches Capacitor LocalNotifications)
      const firedMap = getFiredKeyMap();

      const dueRules = cfg.rules.filter((r) => {
        if (!r.enabled) return false;
        const snoozeUntil = snoozeMapRef.current.get(r.key) || 0;
        if (Date.now() < snoozeUntil) return false;
        if (r.weekday && Number(r.weekday) !== capWeekday) return false;

        if (r.kind === 'hourly') {
          const startH = r.startHour ?? 8;
          const endH = r.endHour ?? 22;
          if (nowHour < startH || nowHour > endH) return false;
          const stamp = `${todayKey}H${nowHour}`;
          return firedMap[r.key] !== stamp;
        }

        if (!isWithinMinuteWindow(r.time, nowHHMM, 2)) return false;
        return firedMap[r.key] !== todayKey;
      });

      if (dueRules.length === 0) return;

      // Evaluate at most 1 notification per tick so alerts never pile up aggressively
      const rule = dueRules[0];
      const stamp = rule.kind === 'hourly' ? `${todayKey}H${nowHour}` : todayKey;

      try {
        // Smart Water Check
        if (rule.key === 'water_hourly') {
          const res = await API.get('/health/today');
          const doc = res.data || {};
          const ml = Number(doc.waterMl) || 0;
          const goal = Number(doc.waterGoalMl) || 3000;
          if (rule.smartSkip && ml >= goal) {
            markRuleFired(rule.key, stamp);
            return;
          }
          if (rule.smartSkip && doc.lastWaterLoggedAt) {
            if (Date.now() - new Date(doc.lastWaterLoggedAt).getTime() < 45 * 60 * 1000) return;
          }
          markRuleFired(rule.key, stamp);
          presentNotification({
            category: 'water',
            title: 'Time to Drink Water',
            body: `${Math.round((ml / 1000) * 10) / 10}L of ${Math.round((goal / 1000) * 10) / 10}L today — tap +250ml to auto-log!`,
            route: '/health',
            amountMl: 250,
          });
          return;
        }

        // Smart Habits Checks (Morning / Anytime / Night)
        if (rule.key === 'habit_morning' || rule.key === 'habit_anytime' || rule.key === 'habit_night') {
          const slot = rule.key.replace('habit_', '');
          const res = await API.get('/habits');
          const list = Array.isArray(res.data) ? res.data : [];
          const scoped = list.filter((h) => (h.timeOfDay || 'anytime') === slot);
          const pending = scoped.filter((h) => !(h.completedDates || []).includes(todayKey));
          markRuleFired(rule.key, stamp);
          if (rule.smartSkip && pending.length === 0) return;
          const sample = pending.slice(0, 2).map((h) => h.title).join(', ');
          presentNotification({
            category: 'habit',
            title: rule.title,
            body: pending.length > 0
              ? `${pending.length} pending${sample ? ` (${sample})` : ''} — keep your streak alive!`
              : 'All habits in this slot are checked off!',
            route: '/habits',
          });
          return;
        }

        // Smart Khata Check
        if (rule.key === 'khata_followup') {
          const res = await API.get('/khata');
          const parties = Array.isArray(res.data) ? res.data : [];
          let toGet = 0;
          let count = 0;
          for (const p of parties) {
            const bal = Number(p.balance) || 0;
            if (bal > 0) { toGet += bal; count += 1; }
          }
          markRuleFired(rule.key, stamp);
          if (rule.smartSkip && toGet <= 0) return;
          presentNotification({
            category: 'finance',
            title: 'Khata Pending Follow-Up',
            body: `${formatCurrency(toGet)} pending to collect across ${count} ${count === 1 ? 'person' : 'people'}.`,
            route: '/transactions?tab=khata',
          });
          return;
        }

        // Smart Budget Limit Watch (80%+)
        if (rule.key === 'budget_watch') {
          const [bRes, tRes] = await Promise.all([API.get('/budgets'), API.get('/transactions')]);
          const budgets = Array.isArray(bRes.data) ? bRes.data : [];
          const txns = Array.isArray(tRes.data) ? tRes.data : [];
          const mk = todayKey.slice(0, 7);
          const hits = [];
          for (const b of budgets) {
            const spent = txns
              .filter((t) => t.type === 'expense' && t.category === b.category && String(t.date || '').startsWith(mk))
              .reduce((s, t) => s + (Number(t.amount) || 0), 0);
            const limit = Number(b.monthlyLimit) || 0;
            if (limit > 0 && spent >= limit * 0.8) {
              hits.push({ category: b.category, pct: Math.round((spent / limit) * 100) });
            }
          }
          markRuleFired(rule.key, stamp);
          if (rule.smartSkip && hits.length === 0) return;
          hits.sort((a, b) => b.pct - a.pct);
          const top = hits[0];
          presentNotification({
            category: 'alert',
            title: `Budget Alert: ${top.category} (${top.pct}%)`,
            body: hits.length > 1
              ? `${top.category} hit ${top.pct}% and ${hits.length - 1} more ${hits.length - 1 === 1 ? 'category is' : 'categories are'} near limit.`
              : `You've used ${top.pct}% of your monthly ${top.category} budget.`,
            route: '/transactions?tab=budgets',
          });
          return;
        }

        // Smart SIP Due Alert
        if (rule.key === 'sip_due_alert') {
          const res = await API.get('/recurring');
          const list = Array.isArray(res.data) ? res.data : [];
          const mk = todayKey.slice(0, 7);
          const dueSips = list.filter((s) => s.kind === 'sip' && s.isActive !== false && s.lastLoggedMonth !== mk && Number(s.dayOfMonth) <= now.getDate());
          markRuleFired(rule.key, stamp);
          if (rule.smartSkip && dueSips.length === 0) return;
          presentNotification({
            category: 'invest',
            title: `${dueSips.length} SIP${dueSips.length === 1 ? '' : 's'} Due`,
            body: `${dueSips[0].title} (${formatCurrency(dueSips[0].amount)}) is due — log once debited.`,
            route: '/assets?tab=sips',
          });
          return;
        }

        // Smart Pending Tasks Check
        if (rule.key === 'tasks_evening') {
          const res = await API.get('/tasks');
          const list = Array.isArray(res.data) ? res.data : [];
          const open = list.filter((t) => !t.isCompleted && (!t.dueDate || String(t.dueDate).slice(0, 10) <= todayKey));
          markRuleFired(rule.key, stamp);
          if (rule.smartSkip && open.length === 0) return;
          presentNotification({
            category: 'focus',
            title: `${open.length} Open Task${open.length === 1 ? '' : 's'} Today`,
            body: open.slice(0, 2).map((t) => t.title).join(' · '),
            route: '/routine?tab=tasks',
          });
          return;
        }

        // Default / Custom / Daily Brief / Sleep / IPO / Routine rules
        markRuleFired(rule.key, stamp);
        presentNotification({
          category: rule.category || 'focus',
          title: rule.title,
          body: rule.body,
          route: rule.route || CATEGORY_META[rule.category]?.route || '/',
        });
      } catch {
        // Non-blocking background check
      }
    };

    tryHealthConnectSync();
    const timer = setInterval(evaluateRules, 60 * 1000);
    const onFocus = () => tryHealthConnectSync();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      clearTimeout(autoHideRef.current);
    };
  }, [tryHealthConnectSync, presentNotification]);

  const meta = activeCard ? (CATEGORY_META[activeCard.category] || CATEGORY_META.focus) : null;
  const IconComp = activeCard ? (CATEGORY_ICON[activeCard.category] || CheckSquare) : CheckSquare;

  return (
    <AnimatePresence>
      {activeCard && meta && (
        <MotionDiv
          key={activeCard.id}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          className={`fixed z-[9995] left-3 right-3 md:left-auto md:right-5 md:w-[376px] top-[calc(env(safe-area-inset-top,0px)+10px)] md:top-[76px] overflow-hidden rounded-[22px] bg-[#0F1524]/95 text-white backdrop-blur-2xl border ${meta.accentBorder} shadow-[0_24px_54px_-14px_rgba(0,0,0,0.65)]`}
        >
          {/* Branded Top Accent Glow Strip */}
          <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${meta.glow} opacity-90`} />

          <div className="relative z-10 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className="w-10 h-10 rounded-[14px] inline-flex items-center justify-center shrink-0 border border-white/15 shadow-sm"
                  style={{ backgroundColor: `${meta.color}28`, color: '#fff' }}
                >
                  <IconComp className="w-[18px] h-[18px]" style={{ color: meta.color }} strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9.5px] font-extrabold uppercase tracking-[0.11em]" style={{ color: meta.color }}>
                      {meta.eyebrow}
                    </span>
                    <span className="text-[9.5px] text-white/45 num">· {activeCard.timeLabel}</span>
                    {activeCard.isTest && (
                      <span className="px-1.5 py-[1px] rounded bg-white/12 text-[9px] font-bold text-white/80">TEST</span>
                    )}
                  </div>
                  <div className="text-[14px] font-bold leading-snug text-white mt-0.5 truncate">
                    {activeCard.title}
                  </div>
                  <p className="text-[12px] text-white/75 leading-snug mt-0.5 line-clamp-2">
                    {activeCard.body}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={dismissCard}
                aria-label="Dismiss notification"
                className="w-7 h-7 rounded-full text-white/50 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 1-Tap Context Action Row */}
            <div className="flex items-center gap-2 pt-0.5">
              {activeCard.category === 'water' ? (
                <>
                  <button
                    type="button"
                    onClick={() => quickAddWater(activeCard.amountMl || 250)}
                    className="flex-1 h-8 rounded-full bg-sky-500 hover:bg-sky-400 text-white text-[12px] font-bold transition-colors tap-scale"
                  >
                    ✓ Drank +{activeCard.amountMl || 250}ml
                  </button>
                  <button
                    type="button"
                    onClick={() => quickAddWater(500)}
                    className="h-8 px-3 rounded-full bg-white/12 hover:bg-white/20 text-white text-[12px] font-semibold transition-colors tap-scale"
                  >
                    +500ml
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    Haptics.light();
                    dismissCard();
                    navigate(activeCard.route || meta.route);
                  }}
                  className="flex-1 h-8 px-3.5 rounded-full text-white text-[12px] font-bold inline-flex items-center justify-center gap-1 transition-opacity hover:opacity-95 tap-scale"
                  style={{ backgroundColor: meta.color }}
                >
                  <span>{meta.actionLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  snoozeMapRef.current.set(activeCard.category, Date.now() + 15 * 60 * 1000);
                  dismissCard();
                  toast.info('Snoozed for 15 minutes.');
                }}
                className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/16 text-white/80 text-[11.5px] font-medium inline-flex items-center gap-1 tap-scale shrink-0"
              >
                <Clock className="w-3 h-3" />
                <span>15m</span>
              </button>
            </div>
          </div>
        </MotionDiv>
      )}
    </AnimatePresence>
  );
};

export default NotificationBridge;
