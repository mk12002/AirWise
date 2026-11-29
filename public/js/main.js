import { getHealth } from './api.js';
import { ask } from './controller/chat.js';
import { onLocate, onSearch, setLocation } from './controller/location.js';
import { buildPlan, showPlan } from './controller/plan.js';
import { scheduleSimulate } from './controller/simulate.js';
import { $, $field, persist, state } from './controller/state.js';
import { setView, showErrors } from './controller/views.js';
import { DEMO_PROFILE, fillForm, readProfile, setAreaUnit, validateForm } from './form.js';
import { allActionIds } from './panels/pillars.js';
import { loadSession } from './storage.js';
import { setupTabs } from './tabs.js';

/*
 * Entry point: wires the page's controls to the controller modules and
 * restores any saved session.
 */

/** Wires the page and restores any saved session. Exported so tests can boot a fresh document. */
export function init() {
  const form = /** @type {HTMLFormElement} */ ($('profile-form'));
  setupTabs(/** @type {HTMLElement} */ (document.querySelector('[role="tablist"]')));

  $('place-search').addEventListener('click', onSearch);
  $('place-query').addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSearch();
    }
  });
  $('place-locate').addEventListener('click', onLocate);
  $('area-unit').addEventListener('change', (/** @type {Event} */ e) => {
    setAreaUnit(form, /** @type {HTMLSelectElement} */ (e.target).value === 'sqft' ? 'sqft' : 'sqm');
    persist();
  });
  $('purifier').addEventListener('change', (/** @type {Event} */ e) => {
    $('cadr-field').hidden = /** @type {HTMLSelectElement} */ (e.target).value === 'none';
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const problems = validateForm(form, state.location);
    showErrors(problems);
    if (problems.length === 0 && state.location) buildPlan(readProfile(form, state.location));
  });
  $('demo-btn').addEventListener('click', () => {
    fillForm(form, DEMO_PROFILE);
    setLocation(DEMO_PROFILE.location);
    buildPlan(structuredClone(DEMO_PROFILE));
  });
  $('edit-btn').addEventListener('click', () => {
    setView('setup');
    $('setup-title').scrollIntoView?.();
    $('adults').focus();
  });
  $('refresh-btn').addEventListener('click', () => state.profile && buildPlan(state.profile));
  $('chat-form').addEventListener('submit', (/** @type {SubmitEvent} */ e) => {
    e.preventDefault();
    ask($field('chat-input').value);
  });

  restoreSession(form);
  showAiStatus();
}

/**
 * Restores the last profile, plan, ticks, chat and selections saved on this device.
 * @param {HTMLFormElement} form
 */
function restoreSession(form) {
  const saved = loadSession();
  if (saved?.areaUnit === 'sqft') setAreaUnit(form, 'sqft');
  if (saved?.profile) {
    fillForm(form, saved.profile);
    setLocation(saved.profile.location);
    Object.assign(state, {
      profile: saved.profile,
      plan: saved.plan ?? null,
      done: saved.done ?? {},
      chat: saved.chat ?? [],
    });
    if (state.plan) {
      const ids = allActionIds(state.plan);
      state.selected = new Set(Array.isArray(saved.selected) ? saved.selected.filter((id) => ids.includes(id)) : ids);
      showPlan();
      scheduleSimulate();
    }
  }
}

/** Shows whether Gemini is on in the header badge. */
function showAiStatus() {
  getHealth()
    .then(({ ai, model }) => {
      const badge = $('ai-status');
      badge.textContent = ai ? `Gemini AI on · ${model}` : 'AI offline: template mode';
      badge.className = `badge ${ai ? 'badge-ok' : 'badge-muted'}`;
    })
    .catch(() => {
      $('ai-status').textContent = 'Server unreachable';
    });
}

init();
