import { randomUUID } from 'node:crypto';
import { HEALTH } from '../constants.js';
import { PILLARS } from './actions.js';
import { EMERGENCY_STEPS, aqiBand } from './aqi.js';
import { TEMPLATE_COMMUNITY, templateChecklist, templateHealthNotes, templateIntro, templateWhy } from './fallback.js';
import { computeImpact } from './impact.js';

/*
 * Turns the computed analysis plus (optional) Gemini wording into the plan
 * returned by the API. Missing or unusable AI parts fall back to templates
 * built from the same numbers.
 */

/** Maximum actions shown per pillar (keeps the plan focused and the prompt small). */
const PER_PILLAR = 6;
/** @type {Record<string, number>} */
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

/**
 * Top actions per pillar by computed score.
 * @param {import('../types.js').EvaluatedAction[]} evaluated sorted by score, best first
 */
export function selectActions(evaluated) {
  return Object.keys(PILLARS).flatMap((pillar) => evaluated.filter((a) => a.pillar === pillar).slice(0, PER_PILLAR));
}

/**
 * Actions with AI (or template) wording, grouped by pillar and sorted by priority.
 * @param {import('../types.js').EvaluatedAction[]} actions
 * @param {import('../types.js').AiPlan['actions']} [aiActions]
 */
export function buildPillars(actions, aiActions = []) {
  const aiById = new Map(aiActions.map((a) => [a.id, a]));
  const enriched = actions.map((action) => {
    const fromAi = aiById.get(action.id);
    const { metrics } = action;
    const fallbackPriority = metrics.pctReduction >= 10 || metrics.co2KgPerMonth >= 20 ? 'high' : 'medium';
    return {
      id: action.id,
      pillar: action.pillar,
      tier: action.tier,
      title: action.title,
      steps: action.steps,
      metrics,
      priority: fromAi?.priority ?? fallbackPriority,
      why: fromAi?.why || templateWhy(action),
      tip: fromAi?.tip || '',
    };
  });

  /** @type {Record<string, typeof enriched>} */
  const pillars = {};
  for (const pillar of Object.keys(PILLARS)) {
    pillars[pillar] = enriched
      .filter((a) => a.pillar === pillar)
      .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  }
  return pillars;
}

/**
 * @template T
 * @param {T[]} items
 */
const withIds = (items) => items.map((item, i) => ({ id: `task-${i + 1}`, ...item }));

/**
 * Intro, kid alert, checklist, community and health content: AI when usable, templates otherwise.
 * @param {import('../types.js').PlanInput} input
 * @param {Partial<import('../types.js').AiPlan>} [ai]
 */
function familyContent({ profile, conditions, windows, actions }, ai = {}) {
  const intro = templateIntro({ profile, conditions, windows });
  return {
    headline: ai.headline || intro.headline,
    summary: ai.summary || intro.summary,
    kidAlert: ai.kidAlert || intro.kidAlert,
    checklist: withIds(atLeast(ai.checklist, 3) ?? templateChecklist({ profile, windows, actions })),
    community: atLeast(ai.community, 2) ?? [...TEMPLATE_COMMUNITY],
    healthNotes: atLeast(ai.healthNotes, 1) ?? templateHealthNotes(profile),
  };
}

/** The AI list when it has enough items to be useful; otherwise undefined, so the template is used. */
/**
 * @template T
 * @param {T[] | undefined} list
 * @param {number} min
 * @returns {T[] | undefined}
 */
const atLeast = (list, min) => (Array.isArray(list) && list.length >= min ? list : undefined);

/**
 * Combines the computed analysis with (optional) AI wording into the response.
 * @param {{profile: import('../types.js').Profile, analysis: import('../types.js').Analysis, aiPlan: import('../types.js').AiPlan | null,
 *          model: string | null | undefined, now?: Date}} input
 */
export function assemblePlan({ profile, analysis, aiPlan, model, now = new Date() }) {
  const { conditions, windows, air, actions } = analysis;
  const band = aqiBand(conditions.current.aqi);
  const { kidAlert, ...family } = familyContent({ profile, ...analysis }, aiPlan ?? {});
  return {
    id: randomUUID(),
    generatedAt: now.toISOString(),
    aiGenerated: Boolean(aiPlan),
    model,
    location: profile.location,
    conditions: { ...conditions, band: { id: band.id, label: band.label, color: band.color, advice: band.advice } },
    windows,
    ...family,
    kidAlert: { emoji: band.emoji, message: kidAlert },
    lang: aiPlan?.lang ?? { actions: 'en', family: 'en' },
    emergency: conditions.current.aqi >= HEALTH.emergencyAqi ? { steps: [...EMERGENCY_STEPS] } : null,
    pillars: buildPillars(actions, aiPlan?.actions),
    impact: computeImpact(profile, air, actions),
  };
}
