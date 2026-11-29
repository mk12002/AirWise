import { ApiError, createPlan } from '../api.js';
import { replaceChildren } from '../dom.js';
import { fieldIdFor } from '../form.js';
import { STARTER_QUESTIONS, appendMessage, renderSuggestions } from '../panels/chat.js';
import { renderFamily } from '../panels/family.js';
import { allActionIds } from '../panels/pillars.js';
import { renderPlan } from '../render.js';
import { ask } from './chat.js';
import { scheduleSimulate, syncToggle } from './simulate.js';
import { $, messageOf, persist, state, toast, withAirFallback } from './state.js';
import { setView, showErrors, showServiceError } from './views.js';

/*
 * Building a plan and rendering it, plus the handlers its panels call
 * (what-if toggles, checklist ticks, print and copy).
 */

/**
 * Requests a plan for the profile and shows it, or explains what went wrong.
 * @param {import('../types.js').Profile} profile
 */
export async function buildPlan(profile) {
  if (state.busy) return;
  state.busy = true;
  setView('loading');
  try {
    const { plan } = await withAirFallback(profile.location, (liveAir) => createPlan(profile, liveAir));
    const isNewDay = state.plan?.generatedAt?.slice(0, 10) !== plan.generatedAt.slice(0, 10);
    state.profile = profile;
    state.plan = plan;
    state.selected = new Set(allActionIds(plan));
    state.impact = null;
    if (isNewDay) state.done = {};
    persist();
    showPlan();
  } catch (error) {
    setView('setup');
    const details = error instanceof ApiError ? error.details : [];
    const mapped = details.map((d) => ({
      id: fieldIdFor(d.field) ?? 'profile-form',
      message: `${d.field}: ${d.message}`,
    }));
    if (mapped.length) showErrors(mapped);
    else showServiceError(messageOf(error));
  } finally {
    state.busy = false;
  }
}

/** Callbacks and live state the rendered panels read. */
export const handlers = {
  get done() {
    return state.done;
  },
  get selected() {
    return state.selected;
  },
  get impact() {
    return state.impact;
  },
  /** @param {string} id */
  onSelect(id) {
    if (state.selected.has(id)) state.selected.delete(id);
    else state.selected.add(id);
    syncToggle(id);
    persist();
    scheduleSimulate();
  },
  onPrint() {
    document.body.classList.add('print-checklist');
    window.print();
    document.body.classList.remove('print-checklist');
  },
  /**
   * @param {string} id
   * @param {boolean} checked
   */
  onToggle(id, checked) {
    state.done[id] = checked;
    persist();
    if (state.plan) renderFamily($('panel-family'), state.plan, handlers);
    document.getElementById(`chk-${id}`)?.focus();
  },
  /** @param {string} text */
  async onCopy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied. Paste it into your group chat.');
    } catch {
      toast('Copy failed. Select the text and copy it manually.');
    }
  },
};

/** Renders the current plan and conversation, and moves focus to the results. */
export function showPlan() {
  if (!state.plan) return;
  renderPlan(state.plan, handlers);
  replaceChildren($('chat-log'));
  for (const message of state.chat) appendMessage($('chat-log'), message);
  renderSuggestions($('chat-suggestions'), STARTER_QUESTIONS, ask);
  setView('results');
  $('results-title').focus();
}
