import { UpstreamError } from './errors.js';

/**
 * Minimal JSON-over-HTTPS client for upstream providers: per-request timeout,
 * one optional retry, and failures mapped to `UpstreamError` (whose message
 * names only the host and status, never request data).
 *
 * @param {{fetchImpl: typeof fetch, timeoutMs: number, retryDelayMs: number,
 *          sleep: (ms: number) => Promise<void>}} options
 */
export function createHttpClient({ fetchImpl, timeoutMs, retryDelayMs, sleep }) {
  /**
   * @param {string} url
   * @param {Record<string, string>} [headers]
   * @returns {Promise<unknown>} parsed JSON, to be validated by the caller
   */
  async function getJson(url, headers = {}) {
    let response;
    try {
      response = await fetchImpl(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept: 'application/json', ...headers },
      });
    } catch {
      throw new UpstreamError(`${new URL(url).host} is unreachable`);
    }
    if (!response.ok) throw new UpstreamError(`${new URL(url).host} returned ${response.status}`);
    return response.json();
  }

  /**
   * One retry after a short pause smooths over brief upstream blips (resets, 5xx).
   * @param {string} url
   */
  async function getJsonWithRetry(url) {
    try {
      return await getJson(url);
    } catch {
      await sleep(retryDelayMs);
      return getJson(url);
    }
  }

  return { getJson, getJsonWithRetry };
}
