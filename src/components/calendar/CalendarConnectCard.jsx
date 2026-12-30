import React, { useState } from 'react';
import {
  Calendar, ShieldCheck, Link2, CheckCircle2, Copy, ExternalLink, Sparkles, Loader2
} from 'lucide-react';
import { Card, Button, Input, Badge } from '../ui/ds';
import { useToast } from '../../context/ToastContext';
import calendarApi from '../../services/calendarApi';

const CalendarConnectCard = ({ status, onConnected, returnTo = 'calendar' }) => {
  const toast = useToast();
  const [connectingOAuth, setConnectingOAuth] = useState(false);
  const [icsUrl, setIcsUrl] = useState('');
  const [icsLabel, setIcsLabel] = useState('Google Calendar');
  const [savingIcs, setSavingIcs] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);

  const oauthConfigured = Boolean(status?.oauthConfigured);
  const redirectUri = status?.redirectUri || `${window.location.origin}/api/calendar/callback`;

  const handleConnectOAuth = async () => {
    setConnectingOAuth(true);
    try {
      const { url } = await calendarApi.getAuthUrl(returnTo);
      if (url) window.location.href = url;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start Google sign-in.');
      setConnectingOAuth(false);
    }
  };

  const handleConnectIcs = async (e) => {
    e.preventDefault();
    if (!icsUrl.trim() || savingIcs) return;
    setSavingIcs(true);
    try {
      const res = await calendarApi.connectIcs(icsUrl.trim(), icsLabel.trim());
      toast.success(`Connected! Found ${res.importedCount ?? 0} events in feed.`);
      setIcsUrl('');
      onConnected?.(res);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid calendar .ics URL.');
    } finally {
      setSavingIcs(false);
    }
  };

  const copyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopiedUri(true);
      toast.success('Redirect URI copied.');
      setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      toast.error('Could not copy URI.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
      {/* Option 1: Full 2-Way Google Calendar OAuth */}
      <Card padding="lg" className="relative overflow-hidden flex flex-col justify-between gap-5">
        <span
          aria-hidden="true"
          className="hidden lg:block pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-gradient-to-br from-blue-500/[0.14] via-transparent to-transparent"
        />
        <div className="relative z-10 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_10px_22px_rgba(37,99,235,0.3)] shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <Badge tone={oauthConfigured ? 'success' : 'accent'}>
              {oauthConfigured ? 'Ready · 2-Way' : 'Recommended · 2-Way'}
            </Badge>
          </div>

          <div>
            <h3 className="text-[17px] font-bold text-ink tracking-tight">
              Connect Google Account (Full 2-Way Sync)
            </h3>
            <p className="text-[12.5px] text-ink-secondary mt-1 leading-relaxed">
              Sign in with Google to read all calendars, create/edit/delete events, add Google Meet links, check Free/Busy, and push LifeOS Tasks straight onto Google Calendar.
            </p>
          </div>

          <ul className="space-y-1.5 text-[12px] text-ink-secondary">
            {[
              'AES-256-GCM encrypted token storage in MongoDB',
              'Multi-calendar selector + automatic token refresh',
              '1-click Task → Google Calendar push sync',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-positive shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {!oauthConfigured && (
            <div className="p-3.5 rounded-2xl glass-well space-y-2 text-[11.5px] text-ink-secondary">
              <div className="flex items-center gap-1.5 font-semibold text-ink">
                <ShieldCheck className="w-3.5 h-3.5 text-accent" />
                <span>One-time Google Cloud Setup (2 min)</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 leading-snug">
                <li>
                  Open{' '}
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent font-semibold inline-flex items-center gap-0.5 hover:underline"
                  >
                    Google Cloud Console <ExternalLink className="w-3 h-3" />
                  </a>{' '}
                  and enable <strong>Google Calendar API</strong>.
                </li>
                <li>Create an <strong>OAuth 2.0 Client ID (Web application)</strong>.</li>
                <li>Add this exact Authorized Redirect URI:</li>
              </ol>
              <div className="flex items-center gap-1.5 bg-surface border border-line rounded-xl px-2.5 py-1.5">
                <code className="flex-1 text-[11px] font-mono text-ink truncate">{redirectUri}</code>
                <button
                  type="button"
                  onClick={copyRedirectUri}
                  className="px-2 py-1 rounded-lg bg-subtle hover:bg-accent-soft hover:text-accent text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors shrink-0"
                >
                  <Copy className="w-3 h-3" />
                  {copiedUri ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-[11px] text-ink-muted">
                Set <code className="font-mono">GOOGLE_CLIENT_ID</code> &amp;{' '}
                <code className="font-mono">GOOGLE_CLIENT_SECRET</code> in Vercel / <code className="font-mono">backend/.env</code>, then redeploy.
              </p>
            </div>
          )}
        </div>

        <Button
          className="w-full"
          disabled={!oauthConfigured || connectingOAuth}
          loading={connectingOAuth}
          leftIcon={Sparkles}
          onClick={handleConnectOAuth}
        >
          {oauthConfigured ? 'Sign in with Google Calendar' : 'Add Google OAuth Keys to Enable'}
        </Button>
      </Card>

      {/* Option 2: Instant Secret .ics Feed (Works Immediately With Zero Env Vars!) */}
      <Card padding="lg" className="relative overflow-hidden flex flex-col justify-between gap-5">
        <span
          aria-hidden="true"
          className="hidden lg:block pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-gradient-to-br from-teal-400/[0.13] via-transparent to-transparent"
        />
        <div className="relative z-10 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-2xl bg-positive-soft text-positive flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5" />
            </div>
            <Badge tone="neutral">Works Right Now · Read-Only</Badge>
          </div>

          <div>
            <h3 className="text-[17px] font-bold text-ink tracking-tight">
              Instant Secret iCal (`.ics`) Link
            </h3>
            <p className="text-[12.5px] text-ink-secondary mt-1 leading-relaxed">
              Want live events on screen immediately with zero Google Cloud setup? Paste your private Google Calendar secret iCal address (encrypted at rest).
            </p>
          </div>

          <form id="lifeos-ics-connect-form" onSubmit={handleConnectIcs} className="space-y-3 pt-1">
            <Input
              label="Calendar Label"
              placeholder="e.g. Personal Google Calendar"
              value={icsLabel}
              onChange={(e) => setIcsLabel(e.target.value)}
            />
            <Input
              label="Secret Address in iCal Format (.ics)"
              type="url"
              required
              placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
              value={icsUrl}
              onChange={(e) => setIcsUrl(e.target.value)}
            />
            <p className="text-[11px] text-ink-muted leading-snug">
              Google Calendar → <strong>Settings</strong> → select your calendar → <strong>Integrate calendar</strong> → copy <strong>Secret address in iCal format</strong>.
            </p>
          </form>
        </div>

        <Button
          type="submit"
          form="lifeos-ics-connect-form"
          variant="secondary"
          className="w-full"
          disabled={!icsUrl.trim() || savingIcs}
          leftIcon={savingIcs ? Loader2 : Link2}
          loading={savingIcs}
        >
          Connect Secret `.ics` Feed
        </Button>
      </Card>
    </div>
  );
};

export default CalendarConnectCard;
