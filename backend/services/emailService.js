/**
 * Zero-dependency Access Request email notifier via Resend REST API (https://resend.com).
 * Configure RESEND_API_KEY (free tier: 100 emails/day) + optional EMAIL_FROM in Vercel/backend env.
 * Fails gracefully (never breaks signup) when email key is not configured yet — requests always stay saved in MongoDB.
 */

const { fetchWithTimeout } = require('../utils/httpClient');
const { redactForLog } = require('../utils/security');

const sendAccessRequestEmail = async ({
  ownerEmail,
  requesterName,
  requesterEmail,
  requesterMobile,
  approveUrl,
  rejectUrl,
}) => {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || 'LifeOS Security <onboarding@resend.dev>').trim();

  if (!apiKey) {
    console.warn('[ACCESS-GATE] RESEND_API_KEY not configured; request saved in DB for in-app approval.');
    return { sent: false, reason: 'RESEND_API_KEY not configured' };
  }

  const submittedAt = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; background: #f5f6fa; padding: 24px; border-radius: 16px;">
      <div style="background: #1a2138; color: #ffffff; padding: 20px 24px; border-radius: 14px 14px 0 0;">
        <h2 style="margin: 0; font-size: 18px;">New LifeOS Access Request</h2>
        <p style="margin: 6px 0 0; font-size: 13px; color: #cbd5e1;">Someone tried to register on your personal LifeOS app.</p>
      </div>
      <div style="background: #ffffff; padding: 22px 24px; border-radius: 0 0 14px 14px; border: 1px solid #e2e8f0;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; color: #0f172a;">
          <tr><td style="padding: 8px 0; color: #64748b; width: 120px;">Name</td><td style="padding: 8px 0; font-weight: 700;">${escapeHtml(requesterName)}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b;">Email</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(requesterEmail)}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b;">Mobile No.</td><td style="padding: 8px 0; font-weight: 700;">${escapeHtml(requesterMobile || 'Not provided')}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b;">Requested At</td><td style="padding: 8px 0;">${escapeHtml(submittedAt)} IST</td></tr>
        </table>
        <div style="margin-top: 22px; display: flex; gap: 12px;">
          <a href="${approveUrl}" style="display:inline-block; background:#10b981; color:#ffffff; text-decoration:none; font-weight:700; padding:11px 20px; border-radius:10px; font-size:14px;">Approve Access</a>
          <a href="${rejectUrl}" style="display:inline-block; background:#ef4444; color:#ffffff; text-decoration:none; font-weight:700; padding:11px 20px; border-radius:10px; font-size:14px; margin-left:10px;">Decline</a>
        </div>
        <p style="margin-top: 16px; font-size: 12px; color: #94a3b8;">These links expire in 7 days. You can also approve/decline inside LifeOS → Settings → Security &amp; Lock.</p>
      </div>
    </div>
  `;

  try {
    const res = await fetchWithTimeout(
      'https://api.resend.com/emails',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [ownerEmail],
          subject: `LifeOS Access Request: ${requesterName} (${requesterMobile || requesterEmail})`,
          html,
        }),
      },
      { timeoutMs: 8000, retries: 1 }
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      console.warn('[ACCESS-GATE] Resend failed:', res.status, txt);
      return { sent: false, reason: `Email HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.warn('[ACCESS-GATE] Email send error:', redactForLog(err?.message || 'unknown'));
    return { sent: false, reason: 'Email delivery failed' };
  }
};

const escapeHtml = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

module.exports = { sendAccessRequestEmail };
