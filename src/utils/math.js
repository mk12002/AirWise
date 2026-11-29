/*
 * Small numeric helpers shared by the model and data modules.
 */

/**
 * Rounds to one decimal place.
 * @param {number} value
 */
export const round1 = (value) => Math.round(value * 10) / 10;

/**
 * Rounds to one decimal place, or null for missing/non-finite readings.
 * @param {number} value
 */
export const round1OrNull = (value) => (Number.isFinite(value) ? round1(value) : null);

/**
 * Percentage reduction from `before` to `after` (0 when there is nothing to reduce).
 * @param {number} before
 * @param {number} after
 */
export const pctReduction = (before, after) => (before > 0 ? round1(((before - after) / before) * 100) : 0);

/**
 * Keeps `value` within [min, max].
 * @param {number} value
 * @param {number} min
 * @param {number} max
 */
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Arithmetic mean of a numeric field over items (NaN for an empty list).
 * @template T
 * @param {readonly T[]} items
 * @param {(item: T) => number} pick
 */
export const mean = (items, pick) => items.reduce((sum, item) => sum + pick(item), 0) / items.length;
