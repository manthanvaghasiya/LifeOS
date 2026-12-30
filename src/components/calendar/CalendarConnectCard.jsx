import React, { useState } from 'react';
import {
  Calendar, ShieldCheck, CheckCircle2, Copy, ExternalLink, Sparkles
} from 'lucide-react';
import { Card, Button, Badge } from '../ui/ds';
import { useToast } from '../../context/ToastContext';
import calendarApi from '../../services/calendarApi';

const CalendarConnectCard = ({ status, returnTo = 'calendar' }) => {
  const toast = useToast();
  const [connectingOAuth, setConnectingOAuth] = useState(false);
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
    <Card padding="lg" className="relative overflow-hidden max-w-2xl mx-auto flex flex-col gap-5">
      <span
        aria-hidden="true"
        className="hidden lg:block pointer-events-none absolute -top-14 -right-14 w-52 h-52 rounded-full bg-gradient-to-br from-blue-500/[0.16] via-transparent to-transparent"
      />
      <div className="relative z-10 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_12px_26px_rgba(37,99,235,0.32)] shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <Badge tone={oauthConfigured ? 'success' : 'accent'}>
            {oauthConfigured ? 'Ready · Full 2-Way Sync' : 'Setup Needed · 2-Way Sync'}
          </Badge>
        </div>

        <div>
          <h3 className="text-[19px] font-bold text-ink tracking-tight">
            Connect Google Calendar
          </h3>
          <p className="text-[13px] text-ink-secondary mt-1 leading-relaxed">
            Sign in with Google to view all your calendars, create/edit/delete events, attach Google Meet links, invite guests, and push LifeOS Tasks straight onto Google Calendar.
          </p>
        </div>

        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px] text-ink-secondary">
          {[
            'AES-256-GCM encrypted token storage',
            'Multi-calendar picker & auto refresh',
            'Google Meet & guest invites support',
            '1-click Task → Google Calendar sync',
          ].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-positive shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {!oauthConfigured && (
          <div className="p-4 rounded-2xl glass-well space-y-2 text-[12px] text-ink-secondary">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <ShieldCheck className="w-4 h-4 text-accent" />
              <span>One-time Google Cloud Setup</span>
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
        className="w-full relative z-10"
        disabled={!oauthConfigured || connectingOAuth}
        loading={connectingOAuth}
        leftIcon={Sparkles}
        onClick={handleConnectOAuth}
      >
        {oauthConfigured ? 'Sign in with Google Calendar' : 'Add Google OAuth Keys to Enable'}
      </Button>
    </Card>
  );
};

export default CalendarConnectCard;
