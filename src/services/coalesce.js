/**
 * Cache-or-load with request coalescing: concurrent lookups for the same key
 * share one in-flight upstream call, and only successful results are cached.
 *
 * @param {{get: (key: string) => unknown, set: (key: string, value: unknown) => void}} [cache]
 */
export function createCoalescingLoader(cache) {
  /** @type {Map<string, Promise<unknown>>} */
  const inflight = new Map();

  /**
   * @template T
   * @param {string} key
   * @param {() => Promise<T>} load
   * @returns {Promise<T>}
   */
  function cached(key, load) {
    const hit = cache?.get(key);
    if (hit) return Promise.resolve(/** @type {T} */ (hit));
    let promise = inflight.get(key);
    if (!promise) {
      promise = load()
        .then((value) => {
          cache?.set(key, value);
          return value;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, promise);
    }
    return /** @type {Promise<T>} */ (promise);
  }

  /**
   * True when `key` is cached or already being fetched (no new upstream call needed).
   * @param {string} key
   */
  const isShared = (key) => Boolean(cache?.get(key)) || inflight.has(key);

  return { cached, isShared };
}
