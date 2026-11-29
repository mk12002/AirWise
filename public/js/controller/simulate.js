import { simulateImpact } from '../api.js';
import { allActionIds } from '../panels/pillars.js';
import { renderImpactCard } from '../render.js';
import { messageOf, state, toast, withAirFallback } from './state.js';

/*
 * The what-if simulator: recomputes the whole-plan impact for the actions the
 * family keeps in their plan (pure model maths on the server, no AI call).
 */

const SIMULATE_DEBOUNCE_MS = 250;

let simulateTimer;
let simulateSeq = 0;

/** Recomputes impact for the chosen actions on the server (debounced, stale replies ignored). */
export function scheduleSimulate() {
  clearTimeout(simulateTimer);
  const everything = allActionIds(state.plan).every((id) => state.selected.has(id));
  if (everything) {
    state.impact = null;
    renderImpactCard(state.plan, state.plan.impact, state.selected);
    return;
  }
  renderImpactCard(state.plan, state.impact ?? state.plan.impact, state.selected, true);
  simulateTimer = setTimeout(async () => {
    const seq = (simulateSeq += 1);
    try {
      const { profile } = state;
      const { impact } = await withAirFallback(profile.location, (liveAir) =>
        simulateImpact(profile, [...state.selected], liveAir),
      );
      if (seq !== simulateSeq) return;
      state.impact = impact;
      renderImpactCard(state.plan, impact, state.selected);
    } catch (error) {
      if (seq === simulateSeq) toast(`Could not update the impact: ${messageOf(error)}`);
    }
  }, SIMULATE_DEBOUNCE_MS);
}

/** Updates one toggle in place so keyboard focus stays on it. */
export function syncToggle(id) {
  const on = state.selected.has(id);
  const button = document.querySelector(`[data-action="${id}"]`);
  if (!button) return;
  button.setAttribute('aria-pressed', String(on));
  button.classList.toggle('is-on', on);
  button.textContent = on ? '✓ In my plan' : '+ Add to my plan';
}
