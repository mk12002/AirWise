/*
 * Mapping of geocoding responses to the compact place shape the app uses.
 * Every field is length-limited and validated, because it is shown in the UI
 * and echoed back in profiles.
 */

const COUNTRY_CODE = /^[A-Z]{2}$/;

/**
 * A field of a JSON object, or undefined for anything that is not an object.
 * @param {unknown} value
 * @param {string} key
 */
const fieldOf = (value, key) =>
  value && typeof value === 'object' ? /** @type {Record<string, unknown>} */ (value)[key] : undefined;

/**
 * ISO 3166 alpha-2 code, upper-cased, or undefined when malformed.
 * @param {unknown} value
 */
const countryCode = (value) => {
  const code = String(value ?? '').toUpperCase();
  return COUNTRY_CODE.test(code) ? code : undefined;
};

/**
 * Open-Meteo search results → places with finite coordinates.
 * @param {unknown} data raw `/v1/search` response
 * @returns {Array<{name: string, region: string, countryCode?: string, lat: number, lon: number}>}
 */
export function placesFromSearch(data) {
  const results = /** @type {Array<Record<string, unknown>>} */ (
    Array.isArray(fieldOf(data, 'results')) ? fieldOf(data, 'results') : []
  );
  return results
    .map((place) => ({
      name: String(place.name ?? '').slice(0, 80),
      region: [place.admin1, place.country].filter(Boolean).join(', ').slice(0, 120),
      countryCode: countryCode(place.country_code),
      lat: Number(place.latitude),
      lon: Number(place.longitude),
    }))
    .filter(
      (/** @type {{name: string, lat: number, lon: number}} */ p) =>
        p.name && Number.isFinite(p.lat) && Number.isFinite(p.lon),
    );
}

/**
 * City-level name and region from a Nominatim address, or null.
 * @param {unknown} address
 * @returns {{name: string, region: string, countryCode?: string} | null}
 */
export function placeFromAddress(address) {
  if (!address || typeof address !== 'object') return null;
  const a = /** @type {Record<string, unknown>} */ (address);
  const name = [a.city, a.town, a.village, a.suburb, a.county, a.state_district].find(
    (part) => typeof part === 'string' && part.trim(),
  );
  if (typeof name !== 'string') return null;
  return {
    name: name.trim().slice(0, 80),
    region: [a.state, a.country]
      .filter((part) => typeof part === 'string' && part && part !== name)
      .join(', ')
      .slice(0, 120),
    countryCode: countryCode(a.country_code),
  };
}

/**
 * City-level place from a Nominatim reverse-geocoding response, or null.
 * @param {unknown} data
 */
export const placeFromReverse = (data) => placeFromAddress(fieldOf(data, 'address'));
