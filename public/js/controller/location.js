import { reversePlace, searchPlaces } from '../api.js';
import { h, replaceChildren } from '../dom.js';
import { $, $field, messageOf, state, toast } from './state.js';

/*
 * Choosing where the family lives: city search and device geolocation
 * (named at city level by the server).
 */

/**
 * Records the chosen place and shows it under the search box.
 * @param {import('../types.js').Location | null} location
 */
export function setLocation(location) {
  state.location = location;
  $('place-selected').textContent = location
    ? `Selected: ${location.name}${location.region ? `, ${location.region}` : ''}`
    : 'No location selected yet.';
  $('place-query').removeAttribute('aria-invalid');
}

/** Searches places by name; a single match is chosen automatically. */
export async function onSearch() {
  const query = $field('place-query').value.trim();
  if (query.length < 2) return toast('Type at least two letters of your city.');
  const results = $('place-results');
  replaceChildren(results, h('p', { className: 'hint' }, 'Searching…'));
  try {
    const { places } = await searchPlaces(query);
    if (places.length === 0) return replaceChildren(results, h('p', null, 'No matches. Try a nearby larger city.'));
    if (places.length === 1) {
      replaceChildren(results);
      return setLocation(places[0]);
    }
    replaceChildren(
      results,
      h(
        'ul',
        { className: 'place-list', 'aria-label': 'Matching places' },
        places.map((/** @type {import('../types.js').Location} */ place) =>
          h(
            'li',
            null,
            h(
              'button',
              {
                type: 'button',
                className: 'btn btn-ghost place-option',
                onclick: () => {
                  setLocation(place);
                  replaceChildren(results);
                  $('place-selected').focus?.();
                },
              },
              `${place.name}, ${place.region}`,
            ),
          ),
        ),
      ),
    );
  } catch (error) {
    replaceChildren(results, h('p', { className: 'alert alert-error' }, messageOf(error)));
  }
}

/** Uses the device location: coordinates at once, then the city name when known. */
export function onLocate() {
  if (!navigator.geolocation) return toast('Location is not available in this browser.');
  $('place-selected').textContent = 'Finding your location…';
  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      const point = { lat: Number(coords.latitude.toFixed(4)), lon: Number(coords.longitude.toFixed(4)) };
      const fallback = { name: 'My location', region: `${point.lat.toFixed(2)}, ${point.lon.toFixed(2)}`, ...point };
      setLocation(fallback);
      const place = await reversePlace(point.lat, point.lon);
      // Only apply the name if the user hasn't picked another place meanwhile.
      if (place && state.location === fallback) setLocation({ ...place, ...point });
    },
    () => {
      setLocation(state.location);
      toast('Could not get your location. Search for your city instead.');
    },
    { timeout: 10_000, maximumAge: 600_000 },
  );
}
