const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { z } = require('zod');
const { stripDangerousKeys } = require('../backend/middleware/sanitize');
const { validateBody } = require('../backend/middleware/validate');
const { computeEntryHash, GENESIS_HASH } = require('../backend/utils/auditLogger');

describe('deep AppSec defenses (NoSQL sanitizer, strict Zod, tamper-evident audit chain)', () => {
  it('strips MongoDB $ operators and prototype-pollution keys recursively', () => {
    const stripped = [];
    const dirty = JSON.parse('{"email":{"$ne":""},"nested":{"__proto__":{"polluted":true},"a.b":"x","safe":"ok"},"arr":[{"$gt":0,"name":"good"}]}');
    const clean = stripDangerousKeys(dirty, stripped);

    assert.deepEqual(clean.email, {});
    assert.equal(clean.nested.safe, 'ok');
    assert.equal('a.b' in clean.nested, false);
    assert.equal(Object.prototype.hasOwnProperty.call(clean.nested, '__proto__'), false);
    assert.equal(clean.arr[0].name, 'good');
    assert.equal('$gt' in clean.arr[0], false);
    assert.ok(stripped.includes('$ne'));
    assert.ok(stripped.includes('a.b'));
    assert.ok(stripped.includes('$gt'));
  });

  it('rejects unexpected mass-assignment fields via strict Zod middleware', () => {
    const schema = z.object({ title: z.string().min(1) }).strict();
    const mw = validateBody(schema);
    let statusCode = 200;
    let body = null;
    let nextCalled = false;

    const req = { body: { title: 'Hello', role: 'admin', user: 'other_id' } };
    const res = {
      status(code) { statusCode = code; return this; },
      json(payload) { body = payload; return this; },
    };
    mw(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(statusCode, 400);
    assert.equal(body.code, 'VALIDATION_ERROR');
  });

  it('produces tamper-evident SHA-256 hash chain for AuditLog entries', () => {
    const p1 = { user: 'u1', action: 'auth.login.success', outcome: 'success', ts: '2027-01-01T00:00:00.000Z' };
    const h1 = computeEntryHash(GENESIS_HASH, p1);
    const p2 = { user: 'u1', action: 'user.backup.exported', outcome: 'success', ts: '2027-01-01T00:01:00.000Z' };
    const h2 = computeEntryHash(h1, p2);

    // Tampering with entry 1 breaks entry 2's expected hash
    const tamperedH1 = computeEntryHash(GENESIS_HASH, { ...p1, action: 'auth.login.failed' });
    assert.notEqual(h1, tamperedH1);
    assert.notEqual(h2, computeEntryHash(tamperedH1, p2));
    assert.equal(h1.length, 64);
    assert.equal(h2.length, 64);
  });
});
