import { renderAirCard, renderKidCard } from './panels/air.js';
import { renderForecast } from './panels/forecast.js';
import { renderCommunity, renderFamily } from './panels/family.js';
import { renderImpact } from './panels/impact.js';
import { allActionIds, renderActionPillars } from './panels/pillars.js';

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** @typedef {import('./types.js').Handlers} Handlers */

/**
 * Re-renders only the impact card (used by the what-if simulator).
 * @param {import('./types.js').Plan} plan
 * @param {import('./types.js').Impact} impact
 * @param {Set<string>} selected
 * @param {boolean} [pending]
 */
export function renderImpactCard(plan, impact, selected, pending = false) {
  renderImpact(byId('impact-card'), impact, {
    selected: selected.size,
    total: allActionIds(plan).length,
    pending,
  });
}

/**
 * Draws every section of a plan. Pure DOM output from plan data, so it can
 * be exercised in jsdom tests without a server.
 *
 * @param {import('./types.js').Plan} plan
 * @param {Handlers} handlers
 */
export function renderPlan(plan, handlers) {
  const when = new Date(plan.generatedAt).toLocaleString();
  byId('plan-meta').textContent =
    `${plan.location.name}${plan.location.region ? `, ${plan.location.region}` : ''} · updated ${when} · ${
      plan.aiGenerated ? `explanations by Gemini (${plan.model})` : 'template explanations (AI offline)'
    }`;
  renderAirCard(byId('air-card'), plan);
  renderKidCard(byId('kid-card'), plan);
  renderForecast(byId('forecast'), plan);
  renderImpactCard(plan, handlers.impact ?? plan.impact, handlers.selected);
  renderActionPillars(plan, byId, handlers);
  renderFamily(byId('panel-family'), plan, handlers);
  renderCommunity(byId('panel-community'), plan, handlers);
}
