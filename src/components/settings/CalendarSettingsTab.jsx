import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar, CheckCircle2, RefreshCw, Unlink, Loader2, ShieldCheck
} from 'lucide-react';
import { Card, Button, Badge } from '../ui/ds';
import MaterialSwitch from '../ui/MaterialSwitch';
import { useToast } from '../../context/ToastContext';
import calendarApi from '../../services/calendarApi';
import CalendarConnectCard from '../calendar/CalendarConnectCard';

const OVERLAY_OPTIONS = [
  { key: 'showGoogleEvents', title: 'Google Calendar Events', desc: 'Display synced Google Calendar events on the calendar.' },
  { key: 'autoSyncTasks', title: 'Auto-Sync Tasks (2-Way)', desc: 'Automatically push LifeOS tasks to Google Calendar & pull Google Tasks back.' },
  { key: 'showTasks', title: 'Tasks', desc: 'Show pending & completed LifeOS tasks by due date.' },
  { key: 'showSips', title: 'SIP Due Dates', desc: 'Project active monthly SIP schedules onto the grid.' },
  { key: 'showBills', title: 'Recurring Bills', desc: 'Show monthly bills & subscriptions.' },
  { key: 'showIpos', title: 'IPO Milestones', desc: 'Open, close, allotment, and listing dates for IPOs.' },
  { key: 'showGoals', title: 'Goal Deadlines', desc: 'Show active short- and long-term goal deadlines.' },
];

const CalendarSettingsTab = () => {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [calendars, setCalendars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const st = await calendarApi.getStatus();
      setStatus(st);
      if (st?.connected) {
        const cals = await calendarApi.listCalendars().catch(() => []);
        setCalendars(Array.isArray(cals) ? cals : []);
      } else {
        setCalendars([]);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load calendar settings.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const updatePrefs = async (patch) => {
    setSaving(true);
    try {
      const updated = await calendarApi.updatePreferences(patch);
      setStatus(updated);
      toast.success('Calendar preferences saved.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update preferences.');
    } finally {
      setSaving(false);
    }
  };

  const toggleCalendarId = (calId) => {
    const current = status?.selectedCalendarIds || [];
    const exists = current.includes(calId);
    const next = exists ? current.filter((id) => id !== calId) : [...current, calId];
    if (next.length === 0) {
      toast.error('Keep at least one calendar selected.');
      return;
    }
    updatePrefs({ selectedCalendarIds: next });
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Disconnect Google Calendar from LifeOS? Stored tokens will be revoked and deleted.')) {
      return;
    }
    setDisconnecting(true);
    try {
      const next = await calendarApi.disconnect();
      setStatus(next);
      setCalendars([]);
      toast.success('Calendar disconnected.');
    } catch {
      toast.error('Failed to disconnect calendar.');
    } finally {
      setDisconnecting(false);
    }
  };

  if (loading) {
    return (
      <Card padding="lg" className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {!status?.connected ? (
        <CalendarConnectCard
          status={status}
          returnTo="settings"
          onConnected={() => load()}
        />
      ) : (
        <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-positive-soft text-positive flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[14.5px] font-bold text-ink truncate">
                  {status.googleEmail || 'Google Calendar Connected'}
                </h3>
                <Badge tone="success">2-Way OAuth</Badge>
              </div>
              <p className="text-[12px] text-ink-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
                <ShieldCheck className="w-3.5 h-3.5 text-positive shrink-0" />
                <span>Encrypted at rest · TZ {status.timeZone || 'Asia/Kolkata'}</span>
                {status.lastSyncedAt && (
                  <span>· Synced {new Date(status.lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                )}
              </p>
              {status.lastSyncError && (
                <p className="text-[11.5px] text-negative mt-1">{status.lastSyncError}</p>
              )}
              {!status.hasTasksScope && (
                <p className="text-[11.5px] text-warning font-medium mt-1">
                  Google Tasks permission not granted yet — click Reconnect once to sync recurring tasks added on Google Calendar.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {!status.hasTasksScope && (
              <Button
                size="sm"
                onClick={async () => {
                  try {
                    const { url } = await calendarApi.getAuthUrl('settings');
                    if (url) window.location.href = url;
                  } catch {
                    toast.error('Could not start Google reconnect.');
                  }
                }}
              >
                Reconnect Google
              </Button>
            )}
            <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={load} disabled={saving}>
              Refresh
            </Button>
            <Button
              variant="danger"
              size="sm"
              leftIcon={Unlink}
              loading={disconnecting}
              onClick={handleDisconnect}
            >
              Disconnect
            </Button>
          </div>
        </Card>
      )}

      {/* Multi-Calendar Picker (OAuth mode) */}
      {status?.mode === 'oauth' && calendars.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-line/70 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-semibold text-ink">Visible Google Calendars</h3>
              <p className="text-[12px] text-ink-muted">Choose which calendars sync into LifeOS.</p>
            </div>
            <Calendar className="w-4 h-4 text-accent" />
          </div>
          <div className="divide-y divide-line/60">
            {calendars.map((cal) => {
              const checked = (status.selectedCalendarIds || []).includes(cal.id);
              return (
                <div
                  key={cal.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: cal.backgroundColor || '#2563EB' }}
                    />
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-ink truncate">
                        {cal.summary}
                        {cal.primary && (
                          <span className="ml-1.5 text-[10px] font-semibold text-accent uppercase">Primary</span>
                        )}
                      </div>
                      <div className="text-[11px] text-ink-muted capitalize">
                        {cal.accessRole} · {cal.timeZone}
                      </div>
                    </div>
                  </div>
                  <MaterialSwitch
                    checked={checked}
                    onChange={() => toggleCalendarId(cal.id)}
                    ariaLabel={`Toggle ${cal.summary}`}
                  />
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* LifeOS Overlay Layers */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line/70">
          <h3 className="text-[14px] font-semibold text-ink">Unified LifeOS Layers</h3>
          <p className="text-[12px] text-ink-muted">Choose which LifeOS dates appear inside your Calendar view.</p>
        </div>
        <div className="divide-y divide-line/60">
          {OVERLAY_OPTIONS.map((opt) => (
            <div key={opt.key} className="px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-ink">{opt.title}</div>
                <div className="text-[11.5px] text-ink-muted">{opt.desc}</div>
              </div>
              <MaterialSwitch
                checked={status?.syncPreferences?.[opt.key] !== false}
                onChange={(val) =>
                  updatePrefs({
                    syncPreferences: {
                      ...(status?.syncPreferences || {}),
                      [opt.key]: val,
                    },
                  })
                }
                ariaLabel={`Toggle ${opt.title}`}
              />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default CalendarSettingsTab;
