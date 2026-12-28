import React, { useState } from 'react';
import { Bell, Send, Save, Smartphone, Server, CheckCircle2, Loader2 } from 'lucide-react';
import MaterialSwitch from '../ui/MaterialSwitch';
import {
  loadReminderSettings,
  syncScheduledReminders,
  sendTestReminder,
  isNativeNotifications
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
        toast.success(`Saved ${result.scheduled} reminder preferences (full background alarms active in Android app).`);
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
    <div className="space-y-6 animate-fade-in">
      {/* Status Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-600 text-white shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              {isNative ? 'Native Capacitor Mode Active' : 'Web Browser Preview'}
              {isNative && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isNative
                ? 'Local notifications repeat daily natively even when the app is closed.'
                : 'Settings are saved here and automatically activate as real native alarms inside the Android APK.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleTest}
          disabled={testing}
          className="px-4 py-2 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 shrink-0 transition active:scale-95 disabled:opacity-60"
        >
          {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>Test Alert</span>
        </button>
      </div>

      {/* Daily Reminder Switches */}
      <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-indigo-500" />
              Daily Reminders
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Stay consistent with business routine, water, IPO check &amp; evening Khata.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {reminders.map((item) => (
            <div key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-slate-900 dark:text-white">{item.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.body}</div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                <input
                  type="time"
                  value={item.time}
                  onChange={(e) => updateTime(item.id, e.target.value)}
                  disabled={!item.enabled}
                  className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none disabled:opacity-40"
                />
                <MaterialSwitch
                  checked={item.enabled}
                  onChange={(val) => toggleReminder(item.id, val)}
                  activeColor="bg-indigo-600"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={handleSaveReminders}
            disabled={saving}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-2 transition active:scale-95 disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save &amp; Schedule Reminders</span>
          </button>
        </div>
      </div>

      {/* Native Server Endpoint Configuration */}
      <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-slate-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Backend API URL (Mobile App)</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          When running inside the Android APK, point this to your deployed Vercel backend URL (e.g. <code className="text-[11px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">https://your-app.vercel.app/api</code>).
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={apiBaseInput}
            onChange={(e) => setApiBaseInput(e.target.value)}
            placeholder="https://your-app.vercel.app/api"
            className="flex-1 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-semibold text-slate-800 dark:text-slate-100 outline-none"
          />
          <button
            type="button"
            onClick={handleSaveApiBase}
            className="px-5 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold hover:opacity-90 transition active:scale-95"
          >
            Apply URL
          </button>
        </div>
      </div>
    </div>
  );
};

export default RemindersSettings;
