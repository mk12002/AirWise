/*
 * Mapping of geocoding responses to the compact place shape the app uses.
 * Every field is length-limited and validated, because it is shown in the UI
 * and echoed back in profiles.
 */

const COUNTRY_CODE = /^[A-Z]{2}$/;

/**
 * Open-Meteo search results → places with finite coordinates.
 * @param {unknown} data raw `/v1/search` response
 * @returns {Array<{name: string, region: string, countryCode?: string, lat: number, lon: number}>}
 */
export function placesFromSearch(data) {
  const results = Array.isArray(/** @type {any} */ (data)?.results) ? /** @type {any} */ (data).results : [];
  return results
    .map((/** @type {any} */ place) => ({
      name: String(place.name ?? '').slice(0, 80),
      region: [place.admin1, place.country].filter(Boolean).join(', ').slice(0, 120),
      countryCode: COUNTRY_CODE.test(place.country_code ?? '') ? place.country_code : undefined,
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
  const code = String(a.country_code ?? '').toUpperCase();
  return {
    name: name.trim().slice(0, 80),
    region: [a.state, a.country]
      .filter((part) => typeof part === 'string' && part && part !== name)
      .join(', ')
      .slice(0, 120),
    countryCode: COUNTRY_CODE.test(code) ? code : undefined,
  };
}
