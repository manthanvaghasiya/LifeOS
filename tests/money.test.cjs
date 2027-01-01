const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { toPaise, fromPaise, paiseValidator, round2, round4 } = require('../backend/utils/money');

describe('money helpers (exact integer minor units)', () => {
  it('eliminates IEEE-754 floating-point drift on 0.1 + 0.2', () => {
    assert.equal(toPaise(0.1) + toPaise(0.2), toPaise(0.3));
    assert.equal(fromPaise(toPaise(0.1) + toPaise(0.2)), 0.3);
  });

  it('handles zero, negative, and typical INR values accurately', () => {
    assert.equal(toPaise(0), 0);
    assert.equal(toPaise(1484.5), 148450);
    assert.equal(fromPaise(148450), 1484.5);
    assert.equal(toPaise(-99.95), -9995);
    assert.equal(fromPaise(-9995), -99.95);
  });

  it('rounds helper utilities deterministically', () => {
    assert.equal(round2(10.005), 10.01);
    assert.equal(round4(1.23456), 1.2346);
  });

  it('rejects non-finite and non-integer inputs', () => {
    assert.throws(() => toPaise(NaN), TypeError);
    assert.throws(() => toPaise(Infinity), TypeError);
    assert.throws(() => fromPaise(12.34), TypeError);
    assert.equal(paiseValidator.validator(100), true);
    assert.equal(paiseValidator.validator(null), true);
    assert.equal(paiseValidator.validator(12.5), false);
  });
});
