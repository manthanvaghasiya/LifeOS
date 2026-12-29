import React, { useState } from 'react';
import { Bell, Send, Save, Smartphone, Server, CheckCircle2 } from 'lucide-react';
import MaterialSwitch from '../ui/MaterialSwitch';
import { Card, Badge, Button, Input } from '../ui/ds';
import {
  loadReminderSettings,
  syncScheduledReminders,
  sendTestReminder,
  isNativeNotifications,
} from '../../utils/reminders';
import { getConfiguredApiBase, setCustomApiBase } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const RemindersSettings = () => {
  const toast = useToast();
  const [reminders, setReminders] = useState(() => loadReminderSettings());
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [apiBaseInput, setApiBaseInput] = useState(() => getConfiguredApiBase());
  const isNative = isNativeNotifications();

  const toggleReminder = (id, enabled) => {
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, enabled } : r)));
  };

  const updateTime = (id, time) => {
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, time } : r)));
  };

  const handleSaveReminders = async () => {
    setSaving(true);
    try {
      const result = await syncScheduledReminders(reminders);
      if (result.mode === 'native') {
        toast.success(`Scheduled ${result.scheduled} native daily reminders!`);
      } else {
        toast.success(`Saved ${result.scheduled} reminder preferences (native alarms active in Android app).`);
      }
    } catch (err) {
      toast.error(err.message || 'Could not schedule reminders.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      await sendTestReminder();
      toast.success(isNative ? 'Test notification scheduled (2s)!' : 'Test notification sent!');
    } catch (err) {
      toast.error(err.message || 'Could not send test notification.');
    } finally {
      setTesting(false);
    }
  };

  const handleSaveApiBase = () => {
    setCustomApiBase(apiBaseInput);
    toast.success('API server URL updated.');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Platform Status Banner */}
      <Card
        padding="md"
        className="bg-accent-soft/50 border-accent/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent text-white flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[14px] font-semibold text-ink">
                {isNative ? 'Native Capacitor Mode' : 'Web Browser Preview'}
              </h3>
              <Badge tone={isNative ? 'success' : 'accent'}>
                {isNative && <CheckCircle2 className="w-3 h-3" />}
                {isNative ? 'Active' : 'Saved locally'}
              </Badge>
            </div>
            <p className="text-[12px] text-ink-secondary mt-0.5">
              {isNative
                ? 'Local notifications repeat daily natively even when the app is closed.'
                : 'Schedules are saved here and automatically activate as real alarms inside the Android APK.'}
            </p>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          loading={testing}
          leftIcon={Send}
          onClick={handleTest}
          className="w-full sm:w-auto min-h-[42px] sm:min-h-0 shrink-0"
        >
          Test Alert
        </Button>
      </Card>

      {/* Daily Reminder Horizontal Preference Rows */}
      <Card className="overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-line flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-ink inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-accent" />
              Daily Reminders
            </h2>
            <p className="text-[12px] text-ink-muted mt-0.5">
              Stay consistent with business routine, water, IPO check &amp; evening Khata.
            </p>
          </div>
        </div>

        <div className="divide-y divide-line">
          {reminders.map((item) => (
            <div
              key={item.id}
              className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[13.5px] text-ink">{item.title}</div>
                <div className="text-[12px] text-ink-muted mt-0.5">{item.body}</div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                <input
                  type="time"
                  value={item.time}
                  onChange={(e) => updateTime(item.id, e.target.value)}
                  disabled={!item.enabled}
                  aria-label={`${item.title} time`}
                  className="num h-9 px-3 rounded-[9px] bg-subtle border border-line text-[12.5px] font-medium text-ink outline-none focus:border-accent disabled:opacity-40"
                />
                <MaterialSwitch
                  checked={item.enabled}
                  onChange={(val) => toggleReminder(item.id, val)}
                  activeColor="bg-accent"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 sm:px-6 py-3.5 bg-subtle/40 border-t border-line flex justify-end">
          <Button size="sm" loading={saving} leftIcon={Save} onClick={handleSaveReminders} className="w-full sm:w-auto min-h-[44px] sm:min-h-0">
            Save &amp; Schedule Reminders
          </Button>
        </div>
      </Card>

      {/* Native Server Endpoint Configuration */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-ink-muted" />
          <h3 className="text-[14px] font-semibold text-ink">Backend API URL (Mobile App)</h3>
        </div>
        <p className="text-[12px] text-ink-secondary">
          When running inside the Android APK, point this to your deployed Vercel backend URL (e.g.{' '}
          <code className="text-[11px] bg-subtle px-1.5 py-0.5 rounded border border-line">
            https://your-app.vercel.app/api
          </code>
          ).
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={apiBaseInput}
            onChange={(e) => setApiBaseInput(e.target.value)}
            placeholder="https://your-app.vercel.app/api"
            className="flex-1"
            inputClassName="font-mono text-[12.5px]"
          />
          <Button variant="secondary" onClick={handleSaveApiBase} className="w-full sm:w-auto min-h-[44px] sm:min-h-0 shrink-0">
            Apply URL
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default RemindersSettings;
