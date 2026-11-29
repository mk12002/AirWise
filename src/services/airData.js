import { createCoalescingLoader } from './coalesce.js';
import { normaliseConditions } from './conditions.js';
import { UpstreamError } from './errors.js';
import { createHttpClient } from './http.js';
import { placeFromAddress, placesFromSearch } from './places.js';

export { FORECAST_HOURS, normaliseConditions } from './conditions.js';
export { UpstreamError } from './errors.js';

const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
/** OpenStreetMap Nominatim, used only to name a device location (Open-Meteo has no reverse geocoding). */
const REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
/** Nominatim's usage policy allows at most one request per second. */
const REVERSE_MIN_INTERVAL_MS = 1000;
/** Lookups that would have to queue this long or longer give up (the UI then shows coordinates). */
const REVERSE_MAX_WAIT_MS = 3000;
const REVERSE_USER_AGENT = 'clean-air-assistant/1.0 (open-source demo)';

/** ~1 km grid cell key: nearby requests share cache entries, and finer location never leaves the server. */
/** @param {{lat: number, lon: number}} point */
const cell = ({ lat, lon }) => `${lat.toFixed(2)},${lon.toFixed(2)}`;
/** @param {number} ms */
const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Client for Open-Meteo's free, key-less air quality, weather and geocoding
 * APIs (CAMS model data), plus Nominatim for naming a device location.
 * `fetchImpl`, `now` and `sleep` are injectable so tests never hit the network
 * or wait in real time.
 *
 * @param {{fetchImpl?: typeof fetch, timeoutMs?: number,
 *          cache?: {get: (k: string) => any, set: (k: string, v: any) => void}, now?: () => number,
 *          retryDelayMs?: number, sleep?: (ms: number) => Promise<void>}} [options]
 */
export function createAirDataClient({
  fetchImpl = fetch,
  timeoutMs = 8000,
  cache,
  now = Date.now,
  retryDelayMs = 400,
  sleep = defaultSleep,
} = {}) {
  const http = createHttpClient({ fetchImpl, timeoutMs, retryDelayMs, sleep });
  const loader = createCoalescingLoader(cache);

  return {
    /**
     * Current conditions plus a 24-hour hourly forecast for a coordinate.
     * @param {{lat: number, lon: number}} point
     */
    getConditions(point) {
      return loader.cached(`air:${cell(point)}`, async () => {
        const coords = `latitude=${point.lat.toFixed(4)}&longitude=${point.lon.toFixed(4)}&timezone=auto&forecast_days=2`;
        // Air quality is essential; weather only adds wind and temperature, so its outage is tolerated.
        const [air, weather] = await Promise.all([
          http.getJsonWithRetry(
            `${AIR_URL}?${coords}&current=pm2_5,pm10,us_aqi,nitrogen_dioxide,ozone,carbon_monoxide&hourly=pm2_5,us_aqi`,
          ),
          http
            .getJsonWithRetry(
              `${WEATHER_URL}?${coords}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&hourly=wind_speed_10m`,
            )
            .catch(() => null),
        ]);
        return normaliseConditions(air, weather);
      });
    },

    /**
     * City search. Returns at most five matches with coordinates.
     * @param {string} query
     */
    searchPlaces(query) {
      return loader.cached(`geo:${query.toLowerCase()}`, async () =>
        placesFromSearch(
          await http.getJsonWithRetry(
            `${GEOCODE_URL}?name=${encodeURIComponent(query)}&count=5&language=en&format=json`,
          ),
        ),
      );
    },

    reversePlace: createReverseGeocoder({ http, loader, now, sleep }),
  };
}

/**
 * Names a coordinate at city level ("Gurugram, Haryana, India"). Lookups are
 * queued to Nominatim's one-per-second policy and give up rather than queue
 * too long. The returned function never throws: null means "show coordinates".
 *
 * @param {{http: ReturnType<typeof createHttpClient>, loader: ReturnType<typeof createCoalescingLoader>,
 *          now: () => number, sleep: (ms: number) => Promise<void>}} deps
 * @returns {(point: {lat: number, lon: number}) => Promise<ReturnType<typeof placeFromAddress>>}
 */
function createReverseGeocoder({ http, loader, now, sleep }) {
  /** Next time slot a reverse lookup may use. */
  let nextReverseAt = -Infinity;

  return async (point) => {
    const key = `rev:${cell(point)}`;
    const wait = loader.isShared(key) ? 0 : Math.max(0, nextReverseAt - now());
    if (wait >= REVERSE_MAX_WAIT_MS) return null;
    try {
      return await loader.cached(key, async () => {
        nextReverseAt = now() + wait + REVERSE_MIN_INTERVAL_MS;
        if (wait > 0) await sleep(wait);
        const [lat, lon] = cell(point).split(',');
        const data = await http.getJson(
          `${REVERSE_URL}?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10&accept-language=en`,
          { 'user-agent': REVERSE_USER_AGENT },
        );
        const place = placeFromAddress(/** @type {any} */ (data)?.address);
        if (!place) throw new UpstreamError('Location could not be named');
        return place;
      });
    } catch {
      return null;
    }
  };
}
