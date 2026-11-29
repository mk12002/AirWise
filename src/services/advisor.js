import { createHash } from 'node:crypto';
import { silentLogger } from '../logger.js';
import { evaluateActions } from './actions.js';
import { createAiWriter } from './aiWriter.js';
import { normaliseConditions } from './conditions.js';
import { templateChat } from './fallback.js';
import { computeImpact } from './impact.js';
import { assemblePlan, selectActions } from './planAssembly.js';
import { findWindows, pm25AtPreference } from './windows.js';

/** @typedef {import('../types.js').Profile} Profile */
/** @typedef {{liveAir?: import('../types.js').LiveAir}} AirOptions */

/**
 * Orchestrates live air data, the exposure model and Gemini.
 * "The model calculates, the AI explains": every number comes from the
 * deterministic engine; Gemini prioritises and personalises the wording.
 *
 * @param {{airData: ReturnType<import('./airData.js').createAirDataClient>,
 *          ai?: ReturnType<import('./gemini.js').createGeminiClient> | null,
 *          logger?: typeof silentLogger,
 *          cache?: import('./cache.js').TtlCache}} deps
 */
export function createAdvisor({ airData, ai = null, logger = silentLogger, cache }) {
  const writer = createAiWriter({ ai, logger });

  /**
   * Shared analysis for plan, what-if and chat. `liveAir` is browser-fetched
   * Open-Meteo data, used only when the server's own upstream call was refused.
   * @param {Profile} profile
   * @param {import('../types.js').LiveAir} [liveAir]
   * @returns {Promise<import('../types.js').Analysis>}
   */
  async function analyse(profile, liveAir) {
    const conditions = liveAir
      ? { ...normaliseConditions(liveAir.air, liveAir.weather), source: 'open-meteo-browser' }
      : await airData.getConditions(profile.location);
    const windows = findWindows(conditions.hourly);
    const air = {
      avgPm25: conditions.avgPm25,
      exercisePm: pm25AtPreference(conditions.hourly, profile.lifestyle.outdoorExercise),
    };
    const actions = selectActions(evaluateActions({ profile, best: windows.best, air }));
    return { conditions, windows, air, actions };
  }

  return {
    /** @param {{lat: number, lon: number}} coords */
    getConditions: (coords) => airData.getConditions(coords),
    /** @param {string} query */
    searchPlaces: (query) => airData.searchPlaces(query),
    /** @param {{lat: number, lon: number}} point */
    reversePlace: (point) => airData.reversePlace(point),

    /**
     * Builds the full personalised plan for a validated profile.
     * @param {Profile} profile
     * @param {AirOptions} [options]
     */
    async buildPlan(profile, { liveAir } = {}) {
      const analysis = await analyse(profile, liveAir);
      // Plans built from browser-supplied air data are never cached, so they can't reach other users.
      const key = liveAir ? null : `plan:${digest(profile)}:${analysis.conditions.observedAt}`;
      const cached = key && cache?.get(key);
      if (cached) return cached;

      const aiPlan = await writer.planWording(analysis, profile);
      const plan = assemblePlan({ profile, analysis, aiPlan, model: aiPlan ? writer.model : null });
      if (key) cache?.set(key, plan);
      return plan;
    },

    /**
     * Recomputes whole-plan impact for the subset of actions the family commits
     * to ("what-if"). Pure model maths on cached air data: no AI call.
     * @param {Profile} profile
     * @param {string[]} actionIds
     * @param {AirOptions} [options]
     */
    async simulate(profile, actionIds, { liveAir } = {}) {
      const { air, actions } = await analyse(profile, liveAir);
      const chosen = new Set(actionIds);
      return computeImpact(
        profile,
        air,
        actions.filter((a) => chosen.has(a.id)),
      );
    },

    /**
     * Answers a follow-up question in the context of the family's live plan:
     * Gemini when available, otherwise a rule-based answer from the same data.
     * @param {Profile} profile
     * @param {string} message
     * @param {Array<{role: string, text?: string}>} history
     * @param {AirOptions} [options]
     */
    async chat(profile, message, history, { liveAir } = {}) {
      const analysis = await analyse(profile, liveAir);
      const reply = await writer.chatReply({ profile, ...analysis, message, history });
      if (reply) return { ...reply, aiGenerated: true };
      return { ...templateChat(message, analysis), aiGenerated: false, lang: 'en' };
    },
  };
}

/**
 * Stable hash of the profile, so the cache never stores raw personal input as a key.
 * @param {unknown} value
 */
function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('base64url').slice(0, 22);
}
