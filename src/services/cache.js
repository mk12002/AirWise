/**
 * Minimal in-memory LRU cache with TTL. Identical requests (common while
 * demoing or when a user double-submits) skip another network or LLM call.
 */
export class TtlCache {
  /** @param {{maxEntries?: number, ttlMs?: number, now?: () => number}} [options] */
  constructor({ maxEntries = 100, ttlMs = 600_000, now = Date.now } = {}) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
    this.now = now;
    this.store = new Map();
  }

  /**
   * @param {string} key
   * @returns {unknown} the cached value, or undefined when missing or expired
   */
  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.store.delete(key);
      return undefined;
    }
    // Re-insert to mark as most recently used.
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  /**
   * @param {string} key
   * @param {unknown} value
   */
  set(key, value) {
    this.store.delete(key);
    this.store.set(key, { value, expiresAt: this.now() + this.ttlMs });
    while (this.store.size > this.maxEntries) {
      this.store.delete(this.store.keys().next().value);
    }
  }

  get size() {
    return this.store.size;
  }
}
