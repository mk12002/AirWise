import { ApiError, fetchLiveAir } from '../api.js';
import { saveSession } from '../storage.js';

/*
 * Shared controller state and small helpers used by every controller module.
 */

/**
 * Element by id. Ids come from index.html, so the element always exists.
 * @param {string} id
 */
export const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * Form control by id (input, select or textarea).
 * @param {string} id
 */
export const $field = (id) => /** @type {HTMLInputElement} */ (document.getElementById(id));

/** App state (single source of truth for the controller). */
export const state = {
  /** @type {import('../types.js').Location | null} */
  location: null,
  /** @type {import('../types.js').Profile | null} Validated profile the current plan was built for. */
  profile: null,
  /** @type {import('../types.js').Plan | null} The plan as returned by the API. */
  plan: null,
  /** @type {Record<string, boolean>} */
  done: {},
  /** @type {import('../types.js').ChatMessage[]} */
  chat: [],
  /** Action ids the family has committed to (drives the what-if impact). */
  /** @type {Set<string>} */
  selected: new Set(),
  /** @type {import('../types.js').Impact | null} Impact for `selected` when it differs from the full plan. */
  impact: null,
  busy: false,
  /** Browser-fetched air data, used only while the server can't reach the provider. */
  liveAir: /** @type {{key: string, at: number, data: import('../types.js').LiveAir} | null} */ (null),
};

/** Browser-fetched air data stays valid for this long (the provider updates hourly). */
const LIVE_AIR_TTL_MS = 30 * 60_000;
/** @param {{lat: number, lon: number}} point */
const pointKey = ({ lat, lon }) => `${lat.toFixed(2)},${lon.toFixed(2)}`;

/**
 * Fresh browser-fetched air data for this location, if any.
 * @param {{lat: number, lon: number}} location
 */
function liveAirFor(location) {
  const live = state.liveAir;
  return live && live.key === pointKey(location) && Date.now() - live.at < LIVE_AIR_TTL_MS ? live.data : undefined;
}

/**
 * Calls the server; if it reports AIR_UNAVAILABLE (its upstream request was
 * refused), fetches the open data from the browser and retries once with it.
 * @template T
 * @param {{lat: number, lon: number}} location
 * @param {(liveAir: import('../types.js').LiveAir | undefined) => Promise<T>} send
 * @returns {Promise<T>}
 */
export async function withAirFallback(location, send) {
  try {
    return await send(liveAirFor(location));
  } catch (error) {
    if (!(error instanceof ApiError && error.code === 'AIR_UNAVAILABLE')) throw error;
    const data = await fetchLiveAir(location);
    state.liveAir = { key: pointKey(location), at: Date.now(), data };
    return send(data);
  }
}

/** Saves the session (profile, plan, ticks, chat, selections, unit) to this device. */
export const persist = () =>
  saveSession({
    profile: state.profile ?? undefined,
    plan: state.plan ?? undefined,
    done: state.done,
    chat: state.chat.slice(-12),
    selected: [...state.selected],
    areaUnit: $field('area-unit').value,
  });

/**
 * Human-readable message for anything thrown.
 * @param {unknown} error
 */
export const messageOf = (error) => (error instanceof Error ? error.message : String(error));

/** Shows a short, auto-hiding status message. */
/** @param {string} message */
export function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3000);
}
