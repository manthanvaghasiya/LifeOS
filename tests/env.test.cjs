const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { validateEnv } = require('../backend/config/env');

describe('startup environment validation (Zod)', () => {
  it('passes with valid minimal configuration', () => {
    const res = validateEnv({
      NODE_ENV: 'production',
      PORT: '5000',
      MONGO_URI: 'mongodb+srv://cluster.example.net/lifeos',
      JWT_SECRET: 'a_very_strong_secret_key_1234',
    });
    assert.equal(res.ok, true);
    assert.equal(res.data.PORT, 5000);
    assert.equal(res.data.MONGO_MAX_POOL_SIZE, 10);
  });

  it('fails fast when required secrets are missing or too short', () => {
    const res = validateEnv({
      NODE_ENV: 'production',
      MONGO_URI: '',
      JWT_SECRET: 'short',
    });
    assert.equal(res.ok, false);
    assert.ok(res.issues.length >= 2);
  });
});
