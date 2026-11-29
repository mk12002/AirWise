import { aqiBand, pm25ToAqi } from './aqi.js';
import { UpstreamError } from './errors.js';

/*
 * Normalisation of raw Open-Meteo air-quality and weather payloads into the
 * compact, validated conditions shape the model uses. Shared by the server's
 * own fetches and browser-supplied fallback data.
 */

/** Hours of forecast kept for charts and timing (next 24 h from now). */
export const FORECAST_HOURS = 24;

/** @param {number} value */
const round1 = (value) => (Number.isFinite(value) ? Math.round(value * 10) / 10 : null);

/**
 * Number or NaN; unlike `Number()`, missing values never become 0.
 * @param {unknown} value
 */
const num = (value) => (value === null || value === undefined || value === '' ? Number.NaN : Number(value));

/**
 * Hourly wind speed by timestamp (empty when the weather feed is missing).
 * @param {any} weather raw Open-Meteo forecast payload, or null
 * @returns {Map<string, unknown>}
 */
function windByTime(weather) {
  const times = weather?.hourly?.time ?? [];
  const speeds = weather?.hourly?.wind_speed_10m ?? [];
  return new Map(times.map((/** @type {string} */ t, /** @type {number} */ i) => [t, speeds[i]]));
}

/**
 * One forecast hour, or null when PM2.5 is missing for it.
 * @param {any} air raw Open-Meteo air-quality payload
 * @param {Map<string, unknown>} wind
 * @param {number} i
 * @returns {import('../types.js').HourlyPoint | null}
 */
function hourAt(air, wind, i) {
  const time = air.hourly.time[i];
  const pm25 = num(air.hourly.pm2_5?.[i]);
  if (!Number.isFinite(pm25)) return null;
  const reported = num(air.hourly.us_aqi?.[i]);
  return {
    time,
    hour: Number(time.slice(11, 13)),
    pm25: Math.round(pm25 * 10) / 10,
    aqi: Number.isFinite(reported) ? Math.round(reported) : pm25ToAqi(pm25),
    windKmh: round1(num(wind.get(time))),
  };
}

/**
 * Aligned hourly series starting at the current local hour.
 * @param {any} air
 * @param {any} weather
 * @returns {import('../types.js').HourlyPoint[]}
 */
function extractHourly(air, weather) {
  const nowHour = String(air.current.time ?? '').slice(0, 13);
  const times = air.hourly?.time ?? [];
  const wind = windByTime(weather);
  const start = Math.max(
    0,
    times.findIndex((/** @type {string} */ t) => t.slice(0, 13) >= nowHour),
  );
  const hourly = [];
  for (let i = start; i < times.length && hourly.length < FORECAST_HOURS; i += 1) {
    const point = hourAt(air, wind, i);
    if (point) hourly.push(point);
  }
  return hourly;
}

/**
 * Current pollutant and weather readings (null when the provider omits one).
 * @param {any} air
 * @param {any} weather
 */
function currentReadings(air, weather) {
  const c = air.current;
  const w = weather?.current ?? {};
  const reportedAqi = num(c.us_aqi);
  const aqi = Number.isFinite(reportedAqi) ? Math.round(reportedAqi) : pm25ToAqi(num(c.pm2_5));
  return {
    aqi,
    band: aqiBand(aqi).id,
    pm25: round1(num(c.pm2_5)),
    pm10: round1(num(c.pm10)),
    no2: round1(num(c.nitrogen_dioxide)),
    o3: round1(num(c.ozone)),
    co: round1(num(c.carbon_monoxide)),
    temperatureC: round1(num(w.temperature_2m)),
    humidity: round1(num(w.relative_humidity_2m)),
    windKmh: round1(num(w.wind_speed_10m)),
  };
}

/**
 * Converts the two raw Open-Meteo payloads into one compact, validated shape.
 * Forecast hours start at the current local hour.
 * @param {any} air
 * @param {any} [weather]
 * @returns {import('../types.js').Conditions}
 */
export function normaliseConditions(air, weather) {
  if (!Number.isFinite(num(air?.current?.pm2_5))) {
    throw new UpstreamError('Air quality data is unavailable for this location');
  }
  const hourly = extractHourly(air, weather);
  if (hourly.length === 0) throw new UpstreamError('Air quality forecast is unavailable for this location');

  return {
    source: 'open-meteo',
    timezone: String(air.timezone ?? 'UTC'),
    observedAt: String(air.current.time),
    current: currentReadings(air, weather),
    avgPm25: Math.round((hourly.reduce((sum, h) => sum + h.pm25, 0) / hourly.length) * 10) / 10,
    hourly,
  };
}
