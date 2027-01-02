import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell, Send, Save, Smartphone, Server, CheckCircle2, Volume2, Moon,
  Plus, Trash2, Sparkles, Droplets, Flame, Wallet, TrendingUp,
  CheckSquare, AlertTriangle, History, AlarmClock, RefreshCw, ShieldAlert,
} from 'lucide-react';
import MaterialSwitch from '../ui/MaterialSwitch';
import { Card, Badge, Button, Input } from '../ui/ds';
import {
  CATEGORY_META,
  loadNotifConfig,
  saveNotifConfig,
  syncNativeNotificationSchedules,
  getNotificationPermission,
  requestNotificationPermission,
  getNativeNotificationDiagnostics,
  openExactAlarmSettings,
  sendNativeTestNotification,
  triggerLivePreviewNotification,
  loadNotifHistory,
  clearNotifHistory,
  isNativePlatform,
} from '../../utils/notificationEngine';
import { SOUND_PROFILES, playLifeOsChime } from '../../utils/notificationSound';
import { getConfiguredApiBase, setCustomApiBase } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';

const CAT_ICONS = {
  water: Droplets,
  habit: Flame,
  finance: Wallet,
  invest: TrendingUp,
  focus: CheckSquare,
  alert: AlertTriangle,
};

const WEEKDAY_NAMES = {
  1: 'Sun', 2: 'Mon', 3: 'Tue', 4: 'Wed', 5: 'Thu', 6: 'Fri', 7: 'Sat',
};

const GROUP_ORDER = ['water', 'habit', 'finance', 'invest', 'focus', 'alert'];

const RemindersSettings = () => {
  const toast = useToast();
  const isNative = isNativePlatform();

  const [config, setConfig] = useState(() => loadNotifConfig());
  const [permState, setPermState] = useState(() => getNotificationPermission());
  const [history, setHistory] = useState(() => loadNotifHistory());
  const [saving, setSaving] = useState(false);
  const [testingNow, setTestingNow] = useState(false);
  const [testingAlarm, setTestingAlarm] = useState(false);
  const [diag, setDiag] = useState(null);
  const [apiBaseInput, setApiBaseInput] = useState(() => getConfiguredApiBase());
  const [previewCat, setPreviewCat] = useState('habit');

  const refreshDiagnostics = useCallback(async () => {
    if (!isNative) return;
    const d = await getNativeNotificationDiagnostics();
    setDiag(d);
  }, [isNative]);

  useEffect(() => {
    refreshDiagnostics();
  }, [refreshDiagnostics]);

  // Custom Reminder inline creator
  const [addingCustom, setAddingCustom] = useState(false);
  const [customDraft, setCustomDraft] = useState({
    title: '',
    body: '',
    category: 'focus',
    time: '11:00',
    weekday: '',
  });

  const updateConfig = (patch) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveNotifConfig(next);
      return next;
    });
  };

  const updateRule = (id, patch) => {
    setConfig((prev) => {
      const next = {
        ...prev,
        rules: prev.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      };
      saveNotifConfig(next);
      return next;
    });
  };

  const removeCustomRule = (id) => {
    Haptics.light();
    setConfig((prev) => {
      const next = { ...prev, rules: prev.rules.filter((r) => r.id !== id) };
      saveNotifConfig(next);
      return next;
    });
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!customDraft.title.trim()) {
      toast.error('Enter a reminder title.');
      return;
    }
    const meta = CATEGORY_META[customDraft.category] || CATEGORY_META.focus;
    const newRule = {
      id: Date.now() % 1000000 + 800,
      key: `custom_${Date.now()}`,
      category: customDraft.category,
      title: customDraft.title.trim(),
      body: customDraft.body.trim() || `LifeOS ${meta.label} reminder.`,
      time: customDraft.time || '11:00',
      ...(customDraft.weekday ? { weekday: Number(customDraft.weekday) } : {}),
      enabled: true,
      smartSkip: false,
      route: meta.route,
      isCustom: true,
    };
    setConfig((prev) => {
      const next = { ...prev, rules: [...prev.rules, newRule] };
      saveNotifConfig(next);
      return next;
    });
    setCustomDraft({ title: '', body: '', category: 'focus', time: '11:00', weekday: '' });
    setAddingCustom(false);
    Haptics.success();
    toast.success('Custom notification added!');
  };

  const handleEnablePermission = async () => {
    const ok = await requestNotificationPermission();
    setPermState(getNotificationPermission());
    if (ok) {
      toast.success('Notifications enabled for LifeOS!');
      playLifeOsChime('habit', config.soundProfile);
      await syncNativeNotificationSchedules(config, { persist: false }).catch(() => {});
      refreshDiagnostics();
    } else {
      toast.error('Permission blocked. Allow notifications in browser/phone settings.');
    }
  };

  const handleEnableExactAlarms = async () => {
    try {
      const status = await openExactAlarmSettings();
      if (status === 'granted') {
        const res = await syncNativeNotificationSchedules(config, { persist: false });
        toast.success(`Exact Alarms ON! Rescheduled ${res.scheduled} on-time alarms.`);
      } else {
        toast.info('Turn ON "Alarms & reminders" for exact on-time alerts.');
      }
      refreshDiagnostics();
    } catch (err) {
      toast.error(err?.message || 'Could not open Alarms & reminders settings.');
    }
  };

  const handleTestNativeBanner = async (delaySeconds = 0) => {
    const setter = delaySeconds > 0 ? setTestingAlarm : setTestingNow;
    setter(true);
    try {
      const res = await sendNativeTestNotification({ delaySeconds, category: previewCat });
      if (delaySeconds > 0) {
        toast.success(
          res.exact
            ? `Lock your screen! Exact alarm fires in ${delaySeconds}s.`
            : `Test alarm set for ${delaySeconds}s (enable Exact Alarms for zero delay).`
        );
      } else {
        toast.success('Live notification sent to your phone tray!');
      }
      refreshDiagnostics();
    } catch (err) {
      toast.error(err?.message || 'Could not deliver test notification.');
    } finally {
      setter(false);
    }
  };

  const handleSaveAndSync = async () => {
    setSaving(true);
    try {
      const res = await syncNativeNotificationSchedules(config);
      setPermState(getNotificationPermission());
      refreshDiagnostics();
      toast.success(
        res.mode === 'native'
          ? `Scheduled ${res.scheduled} alarms${res.exact ? ' (exact timing)' : ' (fallback — turn on Exact Alarms for exact minute)'}!`
          : `Saved ${res.scheduled} live notification rules!`
      );
    } catch (err) {
      toast.error(err.message || 'Could not sync notifications.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = (cat = previewCat) => {
    setPreviewCat(cat);
    triggerLivePreviewNotification(cat);
    setTimeout(() => setHistory(loadNotifHistory()), 250);
  };

  const enabledCount = config.rules.filter((r) => r.enabled).length;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 1. Master LifeOS Notification Control Hero */}
      <Card
        padding="md"
        className="bg-gradient-to-br from-[#0F1526] via-[#151D35] to-[#1E2A4A] text-white border border-white/10 shadow-[0_18px_40px_-20px_rgba(11,15,25,0.55)] space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#5B67F1]/25 border border-[#5B67F1]/40 text-[#A5B4FC] flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[15.5px] font-bold text-white">LifeOS Live Notifications</h3>
                <Badge tone={config.masterEnabled ? 'success' : 'neutral'}>
                  {config.masterEnabled ? `${enabledCount} Active` : 'Paused'}
                </Badge>
              </div>
              <p className="text-[12px] text-white/65 mt-0.5">
                {isNative
                  ? 'Branded Android channels + 1-tap notification buttons + signature chimes.'
                  : 'Live floating cards + OS desktop alerts + unique harmonic LifeOS chimes.'}
              </p>
            </div>
          </div>

          <MaterialSwitch
            checked={config.masterEnabled}
            onChange={(val) => updateConfig({ masterEnabled: val })}
            activeColor="bg-[#5B67F1]"
            ariaLabel="Toggle all LifeOS notifications"
          />
        </div>

        {/* Permission & Quick Test Row */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
          {permState !== 'granted' && permState !== 'native' && permState !== 'unsupported' ? (
            <button
              type="button"
              onClick={handleEnablePermission}
              className="h-9 px-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-[#0B0F19] text-[12px] font-bold inline-flex items-center gap-1.5 tap-scale"
            >
              <Bell className="w-3.5 h-3.5" /> Enable OS Notifications
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-300 px-2.5 py-1 rounded-full bg-emerald-500/15">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isNative ? 'Android Native Ready' : permState === 'granted' ? 'Desktop Alerts Allowed' : 'In-App Ready'}
            </span>
          )}

          <div className="flex items-center gap-1.5 ml-auto flex-wrap">
            {['water', 'habit', 'finance', 'invest', 'alert'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handlePreview(cat)}
                title={`Test ${CATEGORY_META[cat].label} alert & chime`}
                className="h-8 px-2.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/10 text-[11px] font-semibold text-white/90 inline-flex items-center gap-1 tap-scale"
              >
                <span>{CATEGORY_META[cat].emoji}</span>
                <span className="hidden sm:inline">Test</span>
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* 1b. Android Native Live Notification Health Diagnostics */}
      {isNative && (
        <Card padding="md" className="space-y-3 border border-accent/25">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-ink">
              <Smartphone className="w-4 h-4 text-accent" /> Android Live Delivery Status
            </div>
            <button
              type="button"
              onClick={refreshDiagnostics}
              aria-label="Refresh status"
              className="w-8 h-8 rounded-full hover:bg-subtle inline-flex items-center justify-center text-ink-muted hover:text-ink"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-subtle border border-line px-2 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">Permission</div>
              <div className={`text-[12px] font-bold mt-0.5 ${diag?.display === 'granted' ? 'text-positive' : 'text-negative'}`}>
                {diag?.display === 'granted' ? 'Allowed' : diag?.display || '...'}
              </div>
            </div>
            <div className="rounded-xl bg-subtle border border-line px-2 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">Exact Alarms</div>
              <div className={`text-[12px] font-bold mt-0.5 ${diag?.exactAlarm === 'granted' ? 'text-positive' : 'text-warning'}`}>
                {diag?.exactAlarm === 'granted' ? 'On-Time' : diag?.exactAlarm === 'denied' ? 'Off' : diag?.exactAlarm || '...'}
              </div>
            </div>
            <div className="rounded-xl bg-subtle border border-line px-2 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">Scheduled</div>
              <div className="num text-[12px] font-bold text-ink mt-0.5">
                {diag ? `${diag.pendingCount} active` : '...'}
              </div>
            </div>
          </div>

          {diag && diag.display !== 'granted' && (
            <button
              type="button"
              onClick={handleEnablePermission}
              className="w-full h-10 rounded-xl bg-negative text-white text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 tap-scale"
            >
              <ShieldAlert className="w-4 h-4" /> Allow Android Notifications
            </button>
          )}

          {diag && diag.exactAlarm !== 'granted' && (
            <button
              type="button"
              onClick={handleEnableExactAlarms}
              className="w-full h-10 rounded-xl bg-amber-500 text-[#0B0F19] text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 tap-scale"
            >
              <AlarmClock className="w-4 h-4" /> Turn ON Exact Alarms (Alarms &amp; reminders)
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={testingNow}
              leftIcon={Send}
              onClick={() => handleTestNativeBanner(0)}
            >
              Test Banner Now
            </Button>
            <Button
              size="sm"
              variant="primary"
              loading={testingAlarm}
              leftIcon={AlarmClock}
              onClick={() => handleTestNativeBanner(5)}
            >
              Test Alarm (5s)
            </Button>
          </div>

          <p className="text-[11px] text-ink-muted leading-snug">
            Tip: On Vivo / Oppo / Realme / Xiaomi / Samsung / OnePlus, open <strong>App Info → Battery → Unrestricted</strong> so Android never kills LifeOS alarms overnight.
          </p>
        </Card>
      )}

      {/* 2. Signature Sound Chime + Quiet Hours */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card padding="md" className="space-y-3">
          <div className="flex items-center gap-2 text-[13.5px] font-bold text-ink">
            <Volume2 className="w-4 h-4 text-[#5B67F1]" /> Signature LifeOS Sound
          </div>
          <div className="space-y-1.5">
            {SOUND_PROFILES.map((sp) => {
              const active = config.soundProfile === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    updateConfig({ soundProfile: sp.id });
                    if (sp.id !== 'silent') playLifeOsChime(previewCat, sp.id);
                  }}
                  className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                    active ? 'bg-accent-soft border-accent/40' : 'bg-canvas border-line hover:bg-subtle'
                  }`}
                >
                  <div>
                    <div className="text-[12.5px] font-semibold text-ink">{sp.label}</div>
                    <div className="text-[11px] text-ink-muted">{sp.desc}</div>
                  </div>
                  {active && <Badge tone="accent">Active</Badge>}
                </button>
              );
            })}
          </div>
        </Card>

        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-ink">
              <Moon className="w-4 h-4 text-violet-500" /> Quiet Hours (DND)
            </div>
            <MaterialSwitch
              checked={config.quietHoursEnabled}
              onChange={(val) => updateConfig({ quietHoursEnabled: val })}
              activeColor="bg-violet-500"
            />
          </div>
          <p className="text-[11.5px] text-ink-muted leading-snug">
            Silences all live alerts automatically while you sleep.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Start</label>
              <input
                type="time"
                disabled={!config.quietHoursEnabled}
                value={config.quietStart}
                onChange={(e) => updateConfig({ quietStart: e.target.value })}
                className="ds-input num disabled:opacity-45"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted mb-1">End</label>
              <input
                type="time"
                disabled={!config.quietHoursEnabled}
                value={config.quietEnd}
                onChange={(e) => updateConfig({ quietEnd: e.target.value })}
                className="ds-input num disabled:opacity-45"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-line flex items-center justify-between text-[12px]">
            <span className="font-medium text-ink-secondary">Floating In-App Banner</span>
            <MaterialSwitch
              checked={config.inAppBanner}
              onChange={(val) => updateConfig({ inAppBanner: val })}
              activeColor="bg-accent"
            />
          </div>
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-ink-secondary">OS / Browser Alerts</span>
            <MaterialSwitch
              checked={config.osNotifications}
              onChange={(val) => updateConfig({ osNotifications: val })}
              activeColor="bg-accent"
            />
          </div>
        </Card>
      </div>

      {/* 3. Smart Rules Grouped by Module */}
      <Card className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-line flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15.5px] font-bold text-ink inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#5B67F1]" /> Smart Notification Rules
            </h2>
            <p className="text-[12px] text-ink-muted mt-0.5">
              Smart-skip automatically stays quiet if you already finished the habit, water goal, task, or SIP.
            </p>
          </div>
          <Button size="sm" variant="secondary" leftIcon={Plus} onClick={() => setAddingCustom((v) => !v)}>
            Custom Alert
          </Button>
        </div>

        {/* Inline Custom Reminder Creator */}
        {addingCustom && (
          <form onSubmit={handleAddCustom} className="p-4 sm:p-5 bg-accent-soft/35 border-b border-line space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Title"
                placeholder="e.g. Take Vitamin D / Call Dad"
                value={customDraft.title}
                onChange={(e) => setCustomDraft((p) => ({ ...p, title: e.target.value }))}
              />
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Category</label>
                <select
                  value={customDraft.category}
                  onChange={(e) => setCustomDraft((p) => ({ ...p, category: e.target.value }))}
                  className="ds-input"
                >
                  {GROUP_ORDER.map((c) => (
                    <option key={c} value={c}>{CATEGORY_META[c].emoji} {CATEGORY_META[c].label}</option>
                  ))}
                </select>
              </div>
              <Input
                label="Message"
                placeholder="Short motivating note..."
                value={customDraft.body}
                onChange={(e) => setCustomDraft((p) => ({ ...p, body: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Time</label>
                  <input
                    type="time"
                    value={customDraft.time}
                    onChange={(e) => setCustomDraft((p) => ({ ...p, time: e.target.value }))}
                    className="ds-input num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Repeat</label>
                  <select
                    value={customDraft.weekday}
                    onChange={(e) => setCustomDraft((p) => ({ ...p, weekday: e.target.value }))}
                    className="ds-input"
                  >
                    <option value="">Every Day</option>
                    {Object.entries(WEEKDAY_NAMES).map(([num, label]) => (
                      <option key={num} value={num}>Every {label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setAddingCustom(false)}>Cancel</Button>
              <Button type="submit" size="sm" leftIcon={Plus}>Add Reminder</Button>
            </div>
          </form>
        )}

        <div className="divide-y divide-line">
          {GROUP_ORDER.map((catId) => {
            const groupRules = config.rules.filter((r) => r.category === catId);
            if (groupRules.length === 0) return null;
            const meta = CATEGORY_META[catId];
            const CatIcon = CAT_ICONS[catId] || Bell;

            return (
              <div key={catId}>
                <div className="px-4 sm:px-5 py-2 bg-subtle/55 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.07em] text-ink-secondary">
                    <CatIcon className="w-3.5 h-3.5" style={{ color: meta.color }} />
                    {meta.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePreview(catId)}
                    className="text-[11px] font-semibold text-accent hover:underline inline-flex items-center gap-1"
                  >
                    <Send className="w-3 h-3" /> Preview
                  </button>
                </div>

                <div className="divide-y divide-line/70">
                  {groupRules.map((item) => (
                    <div
                      key={item.id}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[13.5px] text-ink">{item.title}</span>
                          {item.weekday && (
                            <Badge tone="neutral">{WEEKDAY_NAMES[item.weekday]}</Badge>
                          )}
                          {item.kind === 'hourly' && (
                            <Badge tone="accent">{item.startHour ?? 8}:00–{item.endHour ?? 22}:00</Badge>
                          )}
                          {item.smartSkip && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-bold uppercase">
                              Smart Skip
                            </span>
                          )}
                        </div>
                        <div className="text-[11.5px] text-ink-muted mt-0.5 leading-snug">{item.body}</div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                        {item.kind === 'hourly' ? (
                          <div className="flex items-center gap-1 text-[11.5px] num">
                            <input
                              type="number"
                              min={0}
                              max={22}
                              value={item.startHour ?? 8}
                              onChange={(e) => updateRule(item.id, { startHour: Number(e.target.value) })}
                              className="w-12 h-8 px-2 rounded-lg bg-subtle border border-line text-center font-medium text-ink"
                              aria-label="Start hour"
                            />
                            <span className="text-ink-muted">–</span>
                            <input
                              type="number"
                              min={1}
                              max={23}
                              value={item.endHour ?? 22}
                              onChange={(e) => updateRule(item.id, { endHour: Number(e.target.value) })}
                              className="w-12 h-8 px-2 rounded-lg bg-subtle border border-line text-center font-medium text-ink"
                              aria-label="End hour"
                            />
                          </div>
                        ) : (
                          <input
                            type="time"
                            value={item.time}
                            onChange={(e) => updateRule(item.id, { time: e.target.value })}
                            disabled={!item.enabled}
                            aria-label={`${item.title} time`}
                            className="num h-8 px-2.5 rounded-lg bg-subtle border border-line text-[12px] font-medium text-ink outline-none focus:border-accent disabled:opacity-40"
                          />
                        )}
                        {item.isCustom && (
                          <button
                            type="button"
                            onClick={() => removeCustomRule(item.id)}
                            aria-label="Delete custom reminder"
                            className="w-8 h-8 rounded-lg hover:bg-rose-500/12 text-ink-muted hover:text-rose-500 inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <MaterialSwitch
                          checked={item.enabled}
                          onChange={(val) => updateRule(item.id, { enabled: val })}
                          activeColor="bg-accent"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 sm:px-5 py-3.5 bg-subtle/40 border-t border-line flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11.5px] text-ink-muted">
            {isNative ? 'Tap Save to sync native Android alarms.' : 'Changes apply immediately on web; tap Save to sync native APK.'}
          </span>
          <Button size="sm" loading={saving} leftIcon={Save} onClick={handleSaveAndSync}>
            Save &amp; Sync Alarms
          </Button>
        </div>
      </Card>

      {/* 4. Recent Live Alerts History */}
      {history.length > 0 && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-ink">
              <History className="w-4 h-4 text-ink-muted" /> Recent Alerts ({history.length})
            </div>
            <button
              type="button"
              onClick={() => {
                clearNotifHistory();
                setHistory([]);
              }}
              className="text-[11.5px] font-semibold text-ink-muted hover:text-ink"
            >
              Clear
            </button>
          </div>
          <div className="divide-y divide-line max-h-56 overflow-y-auto">
            {history.slice(0, 10).map((h) => {
              const meta = CATEGORY_META[h.category] || CATEGORY_META.focus;
              return (
                <div key={h.id} className="py-2 flex items-start justify-between gap-3 text-[12px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink truncate">
                      {meta.emoji} {h.title}
                      {h.isTest && <span className="ml-1.5 text-[9.5px] text-ink-muted uppercase">(Test)</span>}
                    </div>
                    <div className="text-[11px] text-ink-muted truncate">{h.body}</div>
                  </div>
                  <span className="num text-[10.5px] text-ink-muted shrink-0">
                    {new Date(h.timestamp).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* 5. Native Server Endpoint Configuration */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-ink-muted" />
          <h3 className="text-[13.5px] font-semibold text-ink">Backend API URL (Mobile App)</h3>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={apiBaseInput}
            onChange={(e) => setApiBaseInput(e.target.value)}
            placeholder="https://lifeos-backend.vercel.app/api"
            className="flex-1"
          />
          <Button
            variant="secondary"
            size="sm"
            leftIcon={Smartphone}
            onClick={() => {
              setCustomApiBase(apiBaseInput);
              toast.success('API server URL updated.');
            }}
          >
            Save URL
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default RemindersSettings;
