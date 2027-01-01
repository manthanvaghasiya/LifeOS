/**
 * Resilient HTTP client utilities for external dependencies:
 * - Explicit AbortController timeout (prevents hung workers / socket exhaustion)
 * - Bounded jittered exponential backoff retry (only on transient 429/502/503/504 or network abort/reset)
 * - Lightweight per-host circuit breaker (fails fast during sustained upstream outages)
 */

const DEFAULT_TIMEOUT_MS = 8000;
const CIRCUIT_FAILURE_THRESHOLD = 5;
const CIRCUIT_OPEN_MS = 30_000;

const circuits = new Map(); // host -> { failures, openedUntil }

const getCircuit = (host) => {
  const c = circuits.get(host);
  if (!c) return { failures: 0, openedUntil: 0 };
  if (c.openedUntil && Date.now() >= c.openedUntil) {
    // Half-open probe allowed
    circuits.set(host, { failures: 0, openedUntil: 0 });
    return { failures: 0, openedUntil: 0 };
  }
  return c;
};

const recordSuccess = (host) => {
  if (circuits.has(host)) circuits.delete(host);
};

const recordFailure = (host) => {
  const prev = circuits.get(host) || { failures: 0, openedUntil: 0 };
  const failures = prev.failures + 1;
  circuits.set(host, {
    failures,
    openedUntil: failures >= CIRCUIT_FAILURE_THRESHOLD ? Date.now() + CIRCUIT_OPEN_MS : 0,
  });
};

const isRetryableStatus = (status) =>
  status === 429 || status === 502 || status === 503 || status === 504;

/**
 * Drop-in replacement for global `fetch()` with timeout, optional retries, and circuit breaker.
 */
async function fetchWithTimeout(
  url,
  options = {},
  { timeoutMs = DEFAULT_TIMEOUT_MS, retries = 0, useCircuit = true } = {}
) {
  let host = 'unknown';
  try {
    host = new URL(url).host;
  } catch {
    // keep fallback
  }

  if (useCircuit) {
    const circuit = getCircuit(host);
    if (circuit.openedUntil > Date.now()) {
      const err = new Error(`Upstream ${host} circuit open — failing fast.`);
      err.status = 503;
      err.code = 'CIRCUIT_OPEN';
      throw err;
    }
  }

  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        ...options,
        signal: options.signal || controller.signal,
      });
      if (isRetryableStatus(res.status) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 150 * 2 ** attempt + Math.floor(Math.random() * 120)));
        continue;
      }
      if (useCircuit) {
        if (res.status >= 500) recordFailure(host);
        else recordSuccess(host);
      }
      return res;
    } catch (err) {
      lastErr = err;
      const isAbort = err?.name === 'AbortError';
      if (attempt < retries && (isAbort || /ECONNRESET|ETIMEDOUT|fetch failed/i.test(String(err?.message || '')))) {
        await new Promise((r) => setTimeout(r, 150 * 2 ** attempt + Math.floor(Math.random() * 120)));
        continue;
      }
      if (useCircuit) recordFailure(host);
      if (isAbort) {
        const tErr = new Error(`Upstream ${host} timed out after ${timeoutMs}ms`);
        tErr.status = 504;
        tErr.code = 'UPSTREAM_TIMEOUT';
        throw tErr;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

/**
 * Single-flight request coalescer (prevents thundering-herd duplicate upstream calls on cache miss).
 */
const inFlight = new Map();
async function singleFlight(key, fn) {
  if (inFlight.has(key)) return inFlight.get(key);
  const promise = Promise.resolve()
    .then(fn)
    .finally(() => {
      inFlight.delete(key);
    });
  inFlight.set(key, promise);
  return promise;
}

module.exports = {
  fetchWithTimeout,
  singleFlight,
  getCircuitStatus: () => Object.fromEntries(circuits.entries()),
};
