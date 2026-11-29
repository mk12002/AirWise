import { BUDGET_TIERS, COMMUTE_MODES, COOKING_FUELS, HEATING } from '../constants.js';
import { ACTIONS } from './actionCatalogue.js';
import { pctReduction } from '../utils/math.js';
import { householdCo2, householdExposure, mostVulnerable } from './exposure.js';

export { ACTIONS, PILLARS, transitAlternative } from './actionCatalogue.js';

/*
 * Evaluation of the action catalogue: each applicable, affordable action is
 * scored by running the exposure and CO2 model with and without its mods.
 */

/** @typedef {import('../types.js').ActionContext} Ctx */

/** @typedef {import('./exposure.js').Mods} Mods */
/** @typedef {import('../types.js').ActionMetrics} ActionMetrics */

/**
 * Ranking weight of 1 kg CO2/month against 1 µg/day of household inhaled PM2.5:
 * health comes first, but a large climate win still lifts an action.
 */
const CO2_SCORE_WEIGHT = 20;

/** @param {import('../types.js').BudgetTier} tier */
const tierRank = (tier) => BUDGET_TIERS.indexOf(tier);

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
    const score = metrics.doseSavedUgPerDay + metrics.co2KgPerMonth * CO2_SCORE_WEIGHT;
    results.push({ id, pillar, tier, title, steps, why, mods, metrics, score });
  }
  return results.sort((a, b) => b.score - a.score);
}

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
  const gain = (id) => pctReduction(baseline.groups[id].meanUgM3, after.groups[id].meanUgM3);
  const group = /** @type {import('../types.js').GroupId} */ (
    Object.keys(baseline.groups).reduce((best, id) => (gain(id) > gain(best) + 0.05 ? id : best), focus)
  );
  const before = baseline.groups[group];
  const now = after.groups[group];
  return {
    group,
    beforeUgM3: before.meanUgM3,
    afterUgM3: now.meanUgM3,
    pctReduction: pctReduction(before.meanUgM3, now.meanUgM3),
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
/** @typedef {import('../types.js').CookingFuel} CookingFuel */
/** @typedef {import('../types.js').Heating} HeatingSource */
/** @typedef {import('../types.js').CommuteMode} CommuteMode */

/** @type {(a: CookingFuel, b: CookingFuel) => CookingFuel} */
const cleanerFuel = (a, b) => (COOKING_FUELS[a].pm25Increment <= COOKING_FUELS[b].pm25Increment ? a : b);
/** @type {(a: HeatingSource, b: HeatingSource) => HeatingSource} */
const cleanerHeat = (a, b) => (HEATING[a].pm25Increment <= HEATING[b].pm25Increment ? a : b);
/** @type {(a: CommuteMode, b: CommuteMode) => CommuteMode} */
const lowerCo2Mode = (a, b) => (COMMUTE_MODES[a].co2PerKm <= COMMUTE_MODES[b].co2PerKm ? a : b);

/**
 * Combines the mods of several actions, keeping the strongest of each kind.
 * @param {Mods[]} modsList
 * @returns {Mods}
 */
export function mergeMods(modsList) {
  /** @type {Record<string, unknown>} */
  const merged = {};
  for (const mods of modsList) {
    for (const [key, value] of Object.entries(mods)) {
      const previous = merged[key];
      merged[key] = previous === undefined ? value : combine(key, previous, value);
    }
  }
  return /** @type {Mods} */ (merged);
}

/**
 * The stronger of two values for one mod key.
 * @param {string} key
 * @param {unknown} a
 * @param {unknown} b
 * @returns {unknown}
 */
function combine(key, a, b) {
  if (MERGE[key]) return MERGE[key](Number(a), Number(b));
  if (key === 'cookingFuel') return cleanerFuel(/** @type {CookingFuel} */ (a), /** @type {CookingFuel} */ (b));
  if (key === 'heating') return cleanerHeat(/** @type {HeatingSource} */ (a), /** @type {HeatingSource} */ (b));
  if (key === 'commuteMode') return lowerCo2Mode(/** @type {CommuteMode} */ (a), /** @type {CommuteMode} */ (b));
  if (typeof b === 'number') return Math.min(Number(a), b);
  return a || b;
}
