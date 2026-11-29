import { h, replaceChildren } from '../dom.js';
import { $ } from './state.js';

/*
 * Switching between the setup form, loading state and results, and showing
 * form or service errors.
 */

/**
 * Shows a temporary service problem (not the family's fault) with a retry button.
 * @param {string} message
 */
export function showServiceError(message) {
  const box = $('form-errors');
  for (const el of document.querySelectorAll('[aria-invalid="true"]')) el.removeAttribute('aria-invalid');
  replaceChildren(
    box,
    h('p', null, h('strong', null, 'Something went wrong on our side')),
    h('p', null, message),
    h(
      'button',
      {
        type: 'button',
        className: 'btn btn-secondary',
        onclick: () => /** @type {HTMLFormElement} */ ($('profile-form')).requestSubmit(),
      },
      'Try again',
    ),
  );
  box.hidden = false;
  box.focus();
}

/**
 * Lists form problems, each linking to its field, and marks the fields invalid.
 * @param {import('../types.js').FormProblem[]} problems
 */
export function showErrors(problems) {
  const box = $('form-errors');
  for (const el of document.querySelectorAll('[aria-invalid="true"]')) el.removeAttribute('aria-invalid');
  if (problems.length === 0) {
    box.hidden = true;
    return;
  }
  for (const p of problems) $(p.id)?.setAttribute('aria-invalid', 'true');
  replaceChildren(
    box,
    h('p', null, h('strong', null, 'Please fix the following:')),
    h(
      'ul',
      null,
      problems.map((p) => h('li', null, h('a', { href: `#${p.id}` }, p.message))),
    ),
  );
  box.hidden = false;
  box.focus();
}

/**
 * Shows exactly one of the setup, loading and results views.
 * @param {'setup' | 'loading' | 'results'} view
 */
export function setView(view) {
  $('setup-section').hidden = view !== 'setup';
  $('loading').hidden = view !== 'loading';
  $('results').hidden = view !== 'results';
}
