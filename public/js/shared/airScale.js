/*
 * Shared by the server and the browser (no DOM, no Node APIs), so the AQI
 * scale, band colours and the Open-Meteo requests have a single definition.
 */

/**
 * US EPA PM2.5 breakpoints (2024 NAAQS revision): [concLow, concHigh, aqiLow, aqiHigh, colour].
 * @type {ReadonlyArray<readonly [number, number, number, number, string]>}
 */
export const PM25_SCALE = Object.freeze([
  [0, 9.0, 0, 50, '#00a651'],
  [9.1, 35.4, 51, 100, '#d4a600'],
  [35.5, 55.4, 101, 150, '#e86f00'],
  [55.5, 125.4, 151, 200, '#d6231f'],
  [125.5, 225.4, 201, 300, '#8f3f97'],
  [225.5, 325.4, 301, 500, '#7e0023'],
]);

/** The scale's top band: everything beyond its last breakpoint. */
const TOP_BAND = PM25_SCALE[PM25_SCALE.length - 1];

/**
 * Converts a PM2.5 concentration (µg/m³) to the US AQI (0–500).
 * @param {number} pm25
 */
export function pm25ToAqi(pm25) {
  if (!Number.isFinite(pm25) || pm25 < 0) return 0;
  // EPA truncates concentrations to one decimal place before the lookup.
  const c = Math.floor(pm25 * 10) / 10;
  for (const [cLo, cHi, iLo, iHi] of PM25_SCALE) {
    if (c <= cHi) return Math.round(((iHi - iLo) / (cHi - cLo)) * (Math.max(c, cLo) - cLo) + iLo);
  }
  return TOP_BAND[3];
}

/**
 * AQI band colour for a PM2.5 concentration.
 * @param {number} pm25
 */
export const pm25Color = (pm25) => (PM25_SCALE.find(([, cHi]) => pm25 <= cHi) ?? TOP_BAND)[4];

const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

/** Hosts the browser may call directly (mirrored in the CSP `connect-src`). */
export const OPEN_METEO_ORIGINS = Object.freeze([new URL(AIR_QUALITY_URL).origin, new URL(FORECAST_URL).origin]);

/** @param {{lat: number, lon: number}} point */
const coords = ({ lat, lon }) => `latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&timezone=auto&forecast_days=2`;

/**
 * Open-Meteo request URLs (CAMS air quality and weather) for a coordinate,
 * asking only for the fields the model uses.
 * @param {{lat: number, lon: number}} point
 */
export function openMeteoUrls(point) {
  return {
    air: `${AIR_QUALITY_URL}?${coords(point)}&current=pm2_5,pm10,us_aqi,nitrogen_dioxide,ozone,carbon_monoxide&hourly=pm2_5,us_aqi`,
    weather: `${FORECAST_URL}?${coords(point)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&hourly=wind_speed_10m`,
  };
}
