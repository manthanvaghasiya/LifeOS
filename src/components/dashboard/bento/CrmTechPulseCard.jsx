import React, { useState, useEffect, useCallback } from 'react';
import { PhoneCall, ExternalLink, RefreshCw, Flame, AlertCircle, CheckCircle2, Briefcase, CalendarPlus, Star, Phone, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import API from '../../../services/api';
import { Card, Badge, Button } from '../../ui/ds';

const CrmTechPulseCard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingMeetings, setSyncingMeetings] = useState(false);

  const loadSummary = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const res = await API.get(`/crm-bridge/summary${force ? '?refresh=1' : ''}`);
      setData(res.data || null);
    } catch {
      setData({ connected: false, configured: false, reason: 'Could not reach CRM bridge route.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleSyncMeetings = async () => {
    setSyncingMeetings(true);
    try {
      const res = await API.post('/crm-bridge/sync-meetings');
      const { syncedCount = 0, calendarCount = 0 } = res.data || {};
      toast.success(
        syncedCount === 0
          ? 'No important meetings pending in Tech CRM.'
          : `Synced ${syncedCount} meeting(s) to Tasks (${calendarCount} on Google Calendar).`
      );
      window.dispatchEvent(new CustomEvent('lifeos-data-updated'));
      loadSummary(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not sync CRM meetings.');
    } finally {
      setSyncingMeetings(false);
    }
  };

  useEffect(() => {
    loadSummary(false);
  }, [loadSummary]);

  if (loading) return null;

  const crmBase = data?.crmBaseUrl || 'https://leads.webiox.tech';

  if (!data?.connected) {
    return (
      <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0">
            <Briefcase className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[13.5px] font-bold text-ink">Webiox Tech CRM Bridge</div>
            <p className="text-[12px] text-ink-muted leading-snug sm:truncate">
              {data?.reason || 'Set CRM_BRIDGE_SECRET in both Vercel projects to see live tech follow-ups here.'}
            </p>
          </div>
        </div>
        <a
          href={crmBase}
          target="_blank"
          rel="noreferrer"
          className="h-10 sm:h-8 px-3.5 rounded-xl sm:rounded-lg bg-subtle border border-line text-[12px] font-semibold text-ink-secondary hover:text-accent inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          Open CRM <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </Card>
    );
  }

  const c = data.counts || {};
  const calls = data.calls || {};
  const followUps = Array.isArray(data.followUps) ? data.followUps.slice(0, 5) : [];

  return (
    <Card padding="md" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0">
            <PhoneCall className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[15px] font-bold text-ink">Webiox Tech CRM</h3>
              <Badge tone="accent">Tech Only</Badge>
            </div>
            <p className="num text-[11.5px] text-ink-muted truncate">
              {calls.today || 0} calls today · {calls.last7d || 0} last 7d · {c.activePipeline || 0} active
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Button
            size="sm"
            variant="secondary"
            leftIcon={CalendarPlus}
            loading={syncingMeetings}
            onClick={handleSyncMeetings}
            title="Pull all important Tech CRM meetings into LifeOS Tasks & Google Calendar"
          >
            Sync Meetings
          </Button>
          <button
            type="button"
            onClick={() => loadSummary(true)}
            disabled={refreshing}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-subtle sm:bg-transparent border border-line sm:border-transparent hover:bg-subtle text-ink-muted hover:text-accent inline-flex items-center justify-center transition-colors"
            aria-label="Refresh Webiox CRM pulse"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <a
            href={crmBase}
            target="_blank"
            rel="noreferrer"
            className="h-9 sm:h-8 px-3 rounded-lg bg-accent-soft text-accent text-[12px] font-semibold inline-flex items-center gap-1 hover:bg-accent hover:text-white transition-colors"
          >
            Open CRM <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* KPI Strip (3-col on mobile, 5-col on sm+) */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        <div className="p-2.5 rounded-xl bg-subtle/60 border border-line">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-negative inline-flex items-center gap-1">
            <AlertCircle className="w-3 h-3" /> Overdue
          </div>
          <div className="num text-[20px] font-bold text-ink leading-tight mt-0.5">{c.overdue || 0}</div>
        </div>
        <div className="p-2.5 rounded-xl bg-subtle/60 border border-line">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-warning">Today</div>
          <div className="num text-[20px] font-bold text-ink leading-tight mt-0.5">{c.dueToday || 0}</div>
        </div>
        <div className="p-2.5 rounded-xl bg-subtle/60 border border-line">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-negative inline-flex items-center gap-1">
            <Flame className="w-3 h-3" /> Hot
          </div>
          <div className="num text-[20px] font-bold text-ink leading-tight mt-0.5">{c.hot || 0}</div>
        </div>
        <div className="p-2.5 rounded-xl bg-subtle/60 border border-line">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-accent">Warm</div>
          <div className="num text-[20px] font-bold text-ink leading-tight mt-0.5">{c.warm || 0}</div>
        </div>
        <div className="p-2.5 rounded-xl bg-subtle/60 border border-line">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-positive inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Won
          </div>
          <div className="num text-[20px] font-bold text-positive leading-tight mt-0.5">{c.won || 0}</div>
        </div>
      </div>

      {/* Top Priority Follow-ups */}
      {followUps.length > 0 ? (
        <div className="divide-y divide-line/60 border border-line/70 rounded-xl overflow-hidden bg-surface/60">
          {followUps.map((f) => {
            const cleanPhone = (f.phone || '').replace(/[^\d]/g, '');
            return (
              <div
                key={f.id}
                className="px-3.5 py-3 min-h-[56px] flex items-center justify-between gap-2.5 hover:bg-accent/[0.04] dark:hover:bg-white/[0.03] transition-colors"
              >
                <a
                  href={f.crmUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1"
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[13px] font-semibold text-ink truncate max-w-[170px] sm:max-w-none">{f.name}</span>
                    {f.followupImportant && (
                      <Badge tone="warning">
                        <span className="inline-flex items-center gap-0.5">
                          <Star className="w-2.5 h-2.5 fill-current" /> Meeting
                        </span>
                      </Badge>
                    )}
                    <Badge tone={f.isOverdue ? 'danger' : f.isDueToday ? 'warning' : 'neutral'}>
                      {f.isOverdue ? 'Overdue' : f.isDueToday ? 'Today' : f.followupDate}
                    </Badge>
                    {f.type === 'Hot' && <Badge tone="danger">Hot</Badge>}
                  </div>
                  <div className="text-[11px] text-ink-muted truncate mt-0.5">
                    {[f.businessType, f.city, f.followupTime, f.followupLabel].filter(Boolean).join(' · ')}
                  </div>
                </a>
                <div className="flex items-center gap-1.5 shrink-0">
                  {cleanPhone && (
                    <>
                      <a
                        href={`tel:${f.phone}`}
                        aria-label={`Call ${f.name}`}
                        title={`Call ${f.name}`}
                        className="w-8 h-8 rounded-lg bg-accent-soft text-accent inline-flex items-center justify-center hover:bg-accent hover:text-white transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={`https://wa.me/${cleanPhone}`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`WhatsApp ${f.name}`}
                        title={`WhatsApp ${f.name}`}
                        className="w-8 h-8 rounded-lg bg-positive-soft text-positive inline-flex items-center justify-center hover:opacity-85 transition-opacity"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>
                    </>
                  )}
                  <a
                    href={f.crmUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 px-2.5 rounded-lg bg-subtle border border-line text-[11.5px] font-semibold text-ink-secondary hover:text-accent inline-flex items-center gap-1"
                  >
                    Open <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-[12px] text-ink-muted py-1">
          No overdue or upcoming tech follow-ups in the next 7 days.
        </div>
      )}
    </Card>
  );
};

export default CrmTechPulseCard;
