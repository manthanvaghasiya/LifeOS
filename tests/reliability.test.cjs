const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { BoundedTtlCache } = require('../backend/utils/boundedCache');
const { singleFlight, fetchWithTimeout } = require('../backend/utils/httpClient');
const { formatHabit } = require('../backend/services/habitService');
const { formatRoutine, calculateRoutineStreak } = require('../backend/services/routineService');

describe('reliability & performance primitives', () => {
  it('BoundedTtlCache evicts least-recently-used entry when over capacity', () => {
    const cache = new BoundedTtlCache({ maxSize: 2, defaultTtlMs: 5000, jitterRatio: 0 });
    cache.set('k1', 'v1');
    cache.set('k2', 'v2');
    assert.equal(cache.get('k1'), 'v1'); // promote k1
    cache.set('k3', 'v3'); // should evict k2
    assert.equal(cache.get('k2'), null);
    assert.equal(cache.get('k1'), 'v1');
    assert.equal(cache.get('k3'), 'v3');
    assert.equal(cache.getStats().evictions, 1);
  });

  it('singleFlight coalesces 10 concurrent cache misses into 1 call', async () => {
    let executions = 0;
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        singleFlight('hot-key', async () => {
          executions += 1;
          await new Promise((r) => setTimeout(r, 20));
          return 42;
        })
      )
    );
    assert.equal(executions, 1);
    assert.deepEqual(results, Array(10).fill(42));
  });

  it('formatHabit and formatRoutine accept plain .lean() objects cleanly', () => {
    const habit = formatHabit({
      _id: 'h1',
      title: 'Water',
      completedDates: ['2026-12-31', '2027-01-01'],
      logs: { '2027-01-01': { value: 3, completed: true } },
    });
    assert.equal(habit.logs['2027-01-01'].value, 3);
    assert.equal(habit.completedDates.length, 2);

    const routine = formatRoutine(
      { _id: 'r1', kind: 'daily', completedDates: ['2026-12-30', '2026-12-31', '2027-01-01'], dailyNotes: {} },
      '2027-01-01'
    );
    assert.equal(routine.streak, 3);
  });

  it('calculates streaks across leap-year and year boundaries accurately', () => {
    assert.equal(calculateRoutineStreak(['2024-02-28', '2024-02-29', '2024-03-01'], '2024-03-01'), 3);
    assert.equal(calculateRoutineStreak(['2026-12-31', '2027-01-01'], '2027-01-01'), 2);
    assert.equal(calculateRoutineStreak([], '2027-01-01'), 0);
  });

  it('fetchWithTimeout rejects unreachable requests promptly with timeout code', async () => {
    const originalFetch = global.fetch;
    global.fetch = (_url, opts) =>
      new Promise((_resolve, reject) => {
        opts?.signal?.addEventListener('abort', () => {
          const e = new Error('aborted');
          e.name = 'AbortError';
          reject(e);
        });
      });
    try {
      await assert.rejects(
        () => fetchWithTimeout('https://timeout-test.invalid/data', {}, { timeoutMs: 40, retries: 0, useCircuit: false }),
        (err) => err.code === 'UPSTREAM_TIMEOUT' && err.status === 504
      );
    } finally {
      global.fetch = originalFetch;
    }
  });
});
