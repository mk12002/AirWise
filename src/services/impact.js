import { BUDGET_TIERS, GROUPS, HEALTH } from '../constants.js';
import { measure, mergeMods } from './actions.js';
import { householdCo2, householdExposure, mostVulnerable } from './exposure.js';

/*
 * Whole-plan impact and health framing. Everything here is deterministic
 * model output; the LLM never produces these numbers.
 */

/** @param {number} value */
const round1 = (value) => Math.round(value * 10) / 10;

/**
 * Health framing for one group: exposure as a multiple of the WHO 24-hour
 * guideline, and the AQLI life-expectancy figure if the reduction were sustained.
 * @param {import('../types.js').GroupId} id
 * @param {import('../types.js').GroupExposure} before
 * @param {import('../types.js').GroupExposure} after
 */
export function healthSummary(id, before, after) {
  const who = HEALTH.whoDailyGuideline;
  // AQLI is calibrated on long-run concentrations from the WHO guideline up to about 120 µg/m³;
  // clamping keeps extreme indoor-smoke cases from producing implausible numbers.
  const [low, high] = HEALTH.aqliRange;
  /** @param {number} v */
  const clamp = (v) => Math.min(high, Math.max(low, v));
  const reduction = Math.max(0, clamp(before.meanUgM3) - clamp(after.meanUgM3));
  return {
    id,
    label: GROUPS[id].label,
    count: before.count,
    before: { ...before, whoMultiple: round1(before.meanUgM3 / who) },
    after: { ...after, whoMultiple: round1(after.meanUgM3 / who) },
    lifeMonthsIfSustained: round1(reduction * HEALTH.aqliYearsPerUg * 12),
  };
}

/**
 * Whole-plan impact: every group's exposure before/after all recommended
 * actions together (mods merged, not naively summed), plus a "free actions
 * only" scenario so families on any budget see what they can do today.
 * @param {import('../types.js').Profile} profile
 * @param {import('../types.js').AirSummary} air
 * @param {import('../types.js').EvaluatedAction[]} actions
 */
export function computeImpact(profile, air, actions) {
  const baseline = householdExposure(profile, air);
  const baseCo2 = householdCo2(profile);
  const focus = mostVulnerable(profile);
  const ctx = { profile, air, baseline, baseCo2, focus };

  const allMods = mergeMods(actions.map((a) => a.mods));
  const freeMods = mergeMods(actions.filter((a) => a.tier === BUDGET_TIERS[0]).map((a) => a.mods));
  const after = householdExposure(profile, air, allMods);
  const all = measure(ctx, allMods);
  const free = measure(ctx, freeMods);

  return {
    focusGroup: focus,
    outdoorAvgPm25: air.avgPm25,
    indoor: { before: baseline.indoor, after: after.indoor },
    groups: Object.entries(baseline.groups).map(([id, before]) =>
      healthSummary(/** @type {import('../types.js').GroupId} */ (id), before, after.groups[id]),
    ),
    dosePctReduction:
      baseline.totalDoseUg > 0
        ? Math.round(((baseline.totalDoseUg - after.totalDoseUg) / baseline.totalDoseUg) * 100)
        : 0,
    all: { pctReduction: all.pctReduction, co2KgPerMonth: all.co2KgPerMonth },
    freeOnly: { pctReduction: free.pctReduction, co2KgPerMonth: free.co2KgPerMonth },
    co2BaselineKgPerMonth: baseCo2,
  };
}
