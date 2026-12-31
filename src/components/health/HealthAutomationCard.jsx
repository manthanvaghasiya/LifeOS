import React, { useState } from 'react';
import {
  Droplets, Moon, Sun, Bell, Smartphone, RefreshCw, CheckCircle2,
} from 'lucide-react';
import { Card, SectionHeader, Button, Badge } from '../ui/ds';
import MaterialSwitch from '../ui/MaterialSwitch';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import {
  loadHealthAutoSettings,
  syncHealthSchedules,
  sendTestWaterAlert,
  isHealthConnectAvailable,
} from '../../utils/healthReminders';
import { Capacitor } from '@capacitor/core';

const HealthAutomationCard = ({ todayData = {}, onRefresh, compact = false }) => {
  const toast = useToast();
  const [settings, setSettings] = useState(() => loadHealthAutoSettings());
  const [savingSched, setSavingSched] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sleepBusy, setSleepBusy] = useState(false);
  const [syncingHc, setSyncingHc] = useState(false);

  const hcAvailable = isHealthConnectAvailable();
  const isSleeping = Boolean(todayData?.sleepAutoStartAt);

  const updateAndSave = async (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    setSavingSched(true);
    try {
      const res = await syncHealthSchedules(next);
      toast.success(
        res.mode === 'native'
          ? `Scheduled ${res.scheduled} smart Android health reminders!`
          : 'Laptop hourly reminder settings saved!'
      );
    } catch (err) {
      toast.error(err.message || 'Could not schedule reminders.');
    } finally {
      setSavingSched(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      await sendTestWaterAlert(settings.waterTapMl || 250);
      toast.success('Test water notification sent!');
    } catch (err) {
      toast.error(err.message || 'Notifications are blocked.');
    } finally {
      setTesting(false);
    }
  };

  const handleSleepAction = async (action) => {
    setSleepBusy(true);
    Haptics.success();
    try {
      const res = await API.post('/health/sleep/action', { action });
      if (action === 'sleep_start') {
        toast.success(`Sleep timer started (${res.data?.bedTime || 'now'}). Sleep well!`);
      } else if (action === 'wake_up') {
        toast.success(
          res.data?.sleepHours
            ? `Good morning! Logged ${res.data.sleepHours}h sleep automatically.`
            : 'Wake time saved!'
        );
      }
      onRefresh?.();
    } catch {
      toast.error('Could not update sleep timer.');
    } finally {
      setSleepBusy(false);
    }
  };

  const handleHealthConnectSync = async () => {
    if (!hcAvailable) {
      toast.info('Rebuild Android APK once to activate live Google Fit & Google Health sync.');
      return;
    }
    setSyncingHc(true);
    try {
      const plugin = Capacitor.Plugins?.HealthConnect;
      const summary = await plugin.getTodaySummary();
      await API.post('/health/sync', {
        totalSteps: summary.steps,
        distanceKm: summary.distanceKm,
        sleepHours: summary.sleepHours,
        workoutDuration: summary.workoutMinutes,
        source: 'health_connect',
      });
      toast.success('Synced steps, distance & sleep from Health Connect!');
      onRefresh?.();
    } catch {
      toast.error('Health Connect sync failed. Check permissions.');
    } finally {
      setSyncingHc(false);
    }
  };

  const sleepStartLabel = todayData?.sleepAutoStartAt
    ? new Date(todayData.sleepAutoStartAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
    : '';

  const Wrapper = compact ? 'div' : Card;
  const wrapCls = compact
    ? 'bg-white dark:bg-[#141926] rounded-[24px] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] p-4 shadow-[0_1px_2px_rgba(11,15,25,0.03),0_12px_28px_-12px_rgba(11,15,25,0.08)] space-y-4'
    : 'p-5 space-y-4';

  return (
    <Wrapper className={wrapCls}>
      <SectionHeader
        title="Auto-Health & Smart Reminders"
        subtitle="1-hour water auto-fill, alarm sleep tracking & Google Fit/Health sync"
        action={
          <Button size="sm" variant="secondary" leftIcon={Bell} loading={testing} onClick={handleTest}>
            Test Water Alert
          </Button>
        }
      />

      <div className={`grid grid-cols-1 ${compact ? 'gap-3' : 'lg:grid-cols-3 gap-4'}`}>
        {/* 1. Hourly Water Reminder */}
        <div className="p-4 rounded-2xl bg-subtle/60 border border-line space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-[13px] font-bold text-ink">
              <span className="w-7 h-7 rounded-lg bg-accent-soft text-accent inline-flex items-center justify-center">
                <Droplets className="w-3.5 h-3.5" />
              </span>
              Hourly Water
            </div>
            <MaterialSwitch
              checked={settings.waterEnabled}
              onChange={(val) => updateAndSave({ waterEnabled: val })}
              activeColor="bg-accent"
            />
          </div>
          <p className="text-[11.5px] text-ink-muted leading-snug">
            Notifies every hour with <strong>+250ml / +500ml / Snooze</strong> auto-fill buttons. Auto-skips if already drunk.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={settings.waterStartHour}
              onChange={(e) => updateAndSave({ waterStartHour: Number(e.target.value) })}
              disabled={savingSched}
              className="num h-8 px-2 rounded-lg bg-surface border border-line text-[11.5px] font-semibold text-ink outline-none"
            >
              {[6, 7, 8, 9, 10].map((h) => <option key={h} value={h}>From {h}:00 AM</option>)}
            </select>
            <select
              value={settings.waterEndHour}
              onChange={(e) => updateAndSave({ waterEndHour: Number(e.target.value) })}
              disabled={savingSched}
              className="num h-8 px-2 rounded-lg bg-surface border border-line text-[11.5px] font-semibold text-ink outline-none"
            >
              {[20, 21, 22, 23].map((h) => <option key={h} value={h}>Till {h - 12}:00 PM</option>)}
            </select>
          </div>
        </div>

        {/* 2. Sleep & Wake-Up Alarm Auto-Logger */}
        <div className="p-4 rounded-2xl bg-subtle/60 border border-line space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-[13px] font-bold text-ink">
              <span className="w-7 h-7 rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-300 inline-flex items-center justify-center">
                <Moon className="w-3.5 h-3.5" />
              </span>
              Sleep Alarm
            </div>
            <MaterialSwitch
              checked={settings.sleepAlarmEnabled}
              onChange={(val) => updateAndSave({ sleepAlarmEnabled: val })}
              activeColor="bg-accent"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              value={settings.bedReminderTime}
              onChange={(e) => updateAndSave({ bedReminderTime: e.target.value })}
              aria-label="Bedtime reminder"
              className="num h-8 px-2 rounded-lg bg-surface border border-line text-[11.5px] font-semibold text-ink outline-none"
            />
            <input
              type="time"
              value={settings.wakeAlarmTime}
              onChange={(e) => updateAndSave({ wakeAlarmTime: e.target.value })}
              aria-label="Wake-up alarm"
              className="num h-8 px-2 rounded-lg bg-surface border border-line text-[11.5px] font-semibold text-ink outline-none"
            />
          </div>

          {isSleeping ? (
            <button
              type="button"
              onClick={() => handleSleepAction('wake_up')}
              disabled={sleepBusy}
              className="w-full h-9 rounded-full bg-positive text-white text-[12px] font-bold inline-flex items-center justify-center gap-1.5 tap-scale"
            >
              <Sun className="w-3.5 h-3.5" />
              I&apos;m Awake (since {sleepStartLabel})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSleepAction('sleep_start')}
              disabled={sleepBusy}
              className="w-full h-9 rounded-full bg-ink text-surface text-[12px] font-bold inline-flex items-center justify-center gap-1.5 tap-scale"
            >
              <Moon className="w-3.5 h-3.5" />
              Going to Sleep Now
            </button>
          )}
        </div>

        {/* 3. Google Fit & Google Health (Health Connect Hub) */}
        <div className="p-4 rounded-2xl bg-subtle/60 border border-line flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-[13px] font-bold text-ink">
              <span className="w-7 h-7 rounded-lg bg-positive-soft text-positive inline-flex items-center justify-center">
                <Smartphone className="w-3.5 h-3.5" />
              </span>
              Google Fit &amp; Health
            </div>
            <Badge tone={hcAvailable ? 'success' : 'accent'}>
              {hcAvailable ? 'Ready' : 'Phase B APK'}
            </Badge>
          </div>
          <p className="text-[11.5px] text-ink-muted leading-snug">
            Unified via <strong>Android Health Connect</strong> — auto-imports deduplicated steps, distance (km), sleep &amp; workouts from both Google Fit and Google Health.
          </p>
          <div className="flex items-center justify-between gap-2">
            {todayData?.lastHealthSyncAt ? (
              <span className="num text-[11px] font-medium text-positive inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {new Date(todayData.lastHealthSyncAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
              </span>
            ) : (
              <span className="text-[11px] text-ink-muted">API ready</span>
            )}
            <Button
              size="sm"
              variant="secondary"
              leftIcon={RefreshCw}
              loading={syncingHc}
              onClick={handleHealthConnectSync}
            >
              Sync Now
            </Button>
          </div>
        </div>
      </div>
    </Wrapper>
  );
};

export default HealthAutomationCard;
