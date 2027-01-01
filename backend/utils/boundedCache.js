/**
 * Bounded in-memory LRU cache with TTL jitter (prevents unbounded RAM growth & cache stampedes).
 * For multi-instance horizontal scaling, swap backend with Redis using the same get/set/del interface.
 */
class BoundedTtlCache {
  constructor({ maxSize = 400, defaultTtlMs = 60_000, jitterRatio = 0.1 } = {}) {
    this.maxSize = maxSize;
    this.defaultTtlMs = defaultTtlMs;
    this.jitterRatio = jitterRatio;
    this.store = new Map();
    this.stats = { hits: 0, misses: 0, evictions: 0 };
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      this.stats.misses += 1;
      return null;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.stats.misses += 1;
      return null;
    }
    // Refresh LRU recency in O(1)
    this.store.delete(key);
    this.store.set(key, entry);
    this.stats.hits += 1;
    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxSize) {
      const lruKey = this.store.keys().next().value;
      if (lruKey !== undefined) {
        this.store.delete(lruKey);
        this.stats.evictions += 1;
      }
    }
    // Add +/- jitter so keys don't expire simultaneously (anti-stampede)
    const jitter = 1 + (Math.random() * 2 - 1) * this.jitterRatio;
    const expiresAt = Date.now() + Math.max(1000, Math.round(ttlMs * jitter));
    this.store.set(key, { value, expiresAt });
    return value;
  }

  del(key) {
    this.store.delete(key);
  }

  clearPrefix(prefix) {
    for (const k of this.store.keys()) {
      if (String(k).startsWith(prefix)) this.store.delete(k);
    }
  }

  getStats() {
    return { ...this.stats, size: this.store.size, maxSize: this.maxSize };
  }
}

module.exports = { BoundedTtlCache };
