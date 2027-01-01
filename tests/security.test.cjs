const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  escapeHtml,
  redactForLog,
  isTrustedOrigin,
  getTrustedBaseUrl,
  safeEqual,
  verifyHmacSignature,
} = require('../backend/utils/security');

describe('security helpers (zero-trust defenses)', () => {
  it('escapes HTML entities to block XSS payloads', () => {
    const out = escapeHtml(`<script>alert("xss")</script>'&`);
    assert.equal(out, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;&#39;&amp;');
  });

  it('blocks CORS wildcard/suffix bypasses while allowing LifeOS origins', () => {
    assert.equal(isTrustedOrigin('https://evil-lifeos.vercel.app', []), false);
    assert.equal(isTrustedOrigin('https://evilvercel.app', []), false);
    assert.equal(isTrustedOrigin('javascript:alert(1)', []), false);
    assert.equal(isTrustedOrigin('https://lifeos-by-manthan.vercel.app', []), true);
    assert.equal(isTrustedOrigin('https://lifeos-by-manthan-git-feature.vercel.app', []), true);
    assert.equal(isTrustedOrigin('http://localhost:5173', []), true);
    assert.equal(isTrustedOrigin('capacitor://localhost', []), true);
  });

  it('scrubs passwords, API keys, emails, and PANs from logs', () => {
    const clean = redactForLog({
      password: 'my-secret-password',
      apiKey: 'AIzaSyFakeSecret1234567890',
      note: 'User test@example.com PAN ABCDE1234F',
      nested: { token: 'jwt-value' },
    });
    assert.equal(clean.password, '[REDACTED]');
    assert.equal(clean.apiKey, '[REDACTED]');
    assert.equal(clean.nested.token, '[REDACTED]');
    assert.equal(clean.note.includes('ABCDE1234F'), false);
    assert.equal(clean.note.includes('test@example.com'), false);
  });

  it('verifies HMAC-SHA256 signatures and rejects stale replay windows', () => {
    const secret = 'super-secret-webhook-key';
    const rawBody = JSON.stringify({ event: 'sync', id: 'lead_1' });
    const now = Math.floor(Date.now() / 1000);
    const sig = crypto.createHmac('sha256', secret).update(`${now}.${rawBody}`).digest('hex');

    assert.equal(verifyHmacSignature({ secret, rawBody, timestamp: now, signature: sig }).valid, true);
    assert.equal(verifyHmacSignature({ secret, rawBody, timestamp: now, signature: 'bad' }).valid, false);

    const stale = now - 600;
    const staleSig = crypto.createHmac('sha256', secret).update(`${stale}.${rawBody}`).digest('hex');
    assert.equal(verifyHmacSignature({ secret, rawBody, timestamp: stale, signature: staleSig }).valid, false);
  });

  it('never trusts arbitrary forwarded Host headers', () => {
    const fakeReq = { get: (h) => (h === 'host' ? 'attacker.example.com' : '') };
    const url = getTrustedBaseUrl(fakeReq);
    assert.equal(url.includes('attacker.example.com'), false);
  });

  it('performs constant-time equality safely', () => {
    assert.equal(safeEqual('abc123', 'abc123'), true);
    assert.equal(safeEqual('abc123', 'abc124'), false);
    assert.equal(safeEqual('short', 'longer'), false);
    assert.equal(safeEqual('', ''), false);
  });
});
