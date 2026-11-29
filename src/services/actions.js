import { BUDGET_TIERS, COMMUTE_MODES, COOKING_FUELS, HEATING } from '../constants.js';
import { ACTIONS } from './actionCatalogue.js';
import { householdCo2, householdExposure, mostVulnerable } from './exposure.js';

export { ACTIONS, PILLARS, transitAlternative } from './actionCatalogue.js';

/*
 * Evaluation of the action catalogue: each applicable, affordable action is
 * scored by running the exposure and CO2 model with and without its mods.
 */

/** @typedef {import('../types.js').ActionContext} Ctx */

/** @typedef {import('./exposure.js').Mods} Mods */
/** @typedef {import('../types.js').ActionMetrics} ActionMetrics */

/** @param {import('../types.js').BudgetTier} tier */
const tierRank = (tier) => BUDGET_TIERS.indexOf(tier);
/** @param {number} value */
const round1 = (value) => Math.round(value * 10) / 10;

/**
 * Evaluates every applicable, affordable action against the model.
 *
 * @param {Ctx} ctx
 * @returns {import('../types.js').EvaluatedAction[]}
 */
export function evaluateActions(ctx) {
  const { profile, air } = ctx;
  const budget = tierRank(profile.lifestyle.budget);
  const baseline = householdExposure(profile, air);
  const baseCo2 = householdCo2(profile);
  const focus = mostVulnerable(profile);

  const results = [];
  for (const def of ACTIONS) {
    if (tierRank(def.tier) > budget || !def.applies(ctx)) continue;
    const mods = def.mods(ctx);
    const metrics = measure({ profile, air, baseline, baseCo2, focus }, mods);
    // Never recommend something that raises exposure, or that adds CO2 without a health gain.
    // (Wood -> LPG adds a little fossil CO2 but removes the worst indoor smoke: kept, flagged in the UI.)
    if (metrics.doseSavedUgPerDay < 0 || (metrics.co2KgPerMonth < -1 && metrics.doseSavedUgPerDay <= 0)) continue;
    const { id, pillar, tier, title, steps, why } = def;
    const score = metrics.doseSavedUgPerDay + metrics.co2KgPerMonth * 20;
    results.push({ id, pillar, tier, title, steps, why, mods, metrics, score });
  }
  return results.sort((a, b) => b.score - a.score);
}

/**
 * @param {number} before
 * @param {number} after
 */
const pct = (before, after) => (before > 0 ? round1(((before - after) / before) * 100) : 0);

/**
 * Inputs shared by every before/after comparison.
 * @typedef {{profile: import('../types.js').Profile, air: import('../types.js').AirSummary,
 *            baseline: import('../types.js').HouseholdExposure, baseCo2: number,
 *            focus: import('../types.js').GroupId}} Baseline
 */

/**
 * Before/after metrics for one set of mods, reported for the household member
 * who benefits most (ties go to the most vulnerable, `focus`).
 * @param {Baseline} baselineCtx
 * @param {Mods} mods
 * @returns {ActionMetrics}
 */
export function measure({ profile, air, baseline, baseCo2, focus }, mods) {
  const after = householdExposure(profile, air, mods);
  /** @param {string} id */
  const gain = (id) => pct(baseline.groups[id].meanUgM3, after.groups[id].meanUgM3);
  const group = /** @type {import('../types.js').GroupId} */ (
    Object.keys(baseline.groups).reduce((best, id) => (gain(id) > gain(best) + 0.05 ? id : best), focus)
  );
  const before = baseline.groups[group];
  const now = after.groups[group];
  return {
    group,
    beforeUgM3: before.meanUgM3,
    afterUgM3: now.meanUgM3,
    pctReduction: pct(before.meanUgM3, now.meanUgM3),
    doseSavedUgPerDay: baseline.totalDoseUg - after.totalDoseUg,
    co2KgPerMonth: baseCo2 - householdCo2(profile, mods),
  };
}

/**
 * Rules for merging numeric mods from several actions into one "whole plan" scenario.
 * @type {Record<string, (a: number, b: number) => number>}
 */
const MERGE = {
  bedroomCadr: Math.max,
  homeCadrExtra: Math.max,
  cookingCut: Math.max,
  heatingCut: Math.max,
  achMultiplier: Math.min,
  carpoolShare: Math.max,
  kwhSavedPerDay: Math.max,
};
/** @type {(a: import('../types.js').CookingFuel, b: import('../types.js').CookingFuel) => import('../types.js').CookingFuel} */
const cleanerFuel = (a, b) => (COOKING_FUELS[a].pm25Increment <= COOKING_FUELS[b].pm25Increment ? a : b);
/** @type {(a: import('../types.js').Heating, b: import('../types.js').Heating) => import('../types.js').Heating} */
const cleanerHeat = (a, b) => (HEATING[a].pm25Increment <= HEATING[b].pm25Increment ? a : b);
/** @type {(a: import('../types.js').CommuteMode, b: import('../types.js').CommuteMode) => import('../types.js').CommuteMode} */
const lowerCo2Mode = (a, b) => (COMMUTE_MODES[a].co2PerKm <= COMMUTE_MODES[b].co2PerKm ? a : b);

/**
 * Combines the mods of several actions, keeping the strongest of each kind.
 * @param {Mods[]} modsList
 * @returns {Mods}
 */
export function mergeMods(modsList) {
  /** @type {Record<string, any>} */
  const merged = {};
  for (const mods of modsList) {
    for (const [key, value] of /** @type {Array<[string, any]>} */ (Object.entries(mods))) {
      if (merged[key] === undefined) merged[key] = value;
      else if (MERGE[key]) merged[key] = MERGE[key](merged[key], value);
      else if (key === 'cookingFuel') merged[key] = cleanerFuel(merged[key], value);
      else if (key === 'heating') merged[key] = cleanerHeat(merged[key], value);
      else if (key === 'commuteMode') merged[key] = lowerCo2Mode(merged[key], value);
      else if (typeof value === 'number') merged[key] = Math.min(merged[key], value);
      else merged[key] = merged[key] || value;
    }
  }
  return merged;
}
