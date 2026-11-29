import { h, replaceChildren, setStyles } from '../dom.js';
import { fmt } from '../labels.js';

/**
 * @param {string} label
 * @param {string} value
 */
const stat = (label, value) => h('div', { className: 'stat' }, h('dt', null, label), h('dd', null, value));
/**
 * @param {number | null | undefined} value
 * @param {string} unit
 */
const orDash = (value, unit) => (value === null || value === undefined ? '–' : `${fmt(value)} ${unit}`);

/**
 * Current AQI card.
 * @param {HTMLElement} el
 * @param {import('../types.js').Plan} plan
 */
export function renderAirCard(el, plan) {
  const { current, band, observedAt, timezone } = plan.conditions;
  const emergency =
    plan.emergency &&
    h(
      'div',
      { className: 'emergency', role: 'alert' },
      h('p', { className: 'emergency-title' }, 'Smog emergency: protect your family now'),
      h(
        'ol',
        null,
        plan.emergency.steps.map((step) => h('li', null, step)),
      ),
    );
  replaceChildren(
    el,
    h('h2', { id: 'air-title' }, `Air right now in ${plan.location.name}`),
    emergency,
    h(
      'div',
      { className: 'aqi-row' },
      h(
        'div',
        { className: 'aqi-dial', style: { '--band': band.color } },
        h('span', { className: 'aqi-value' }, String(current.aqi)),
        h('span', { className: 'aqi-unit' }, 'US AQI'),
      ),
      h('div', null, h('p', { className: 'band-label' }, band.label), h('p', null, band.advice)),
    ),
    h(
      'dl',
      { className: 'stats' },
      stat('PM2.5', orDash(current.pm25, 'µg/m³')),
      stat('PM10', orDash(current.pm10, 'µg/m³')),
      stat('NO₂', orDash(current.no2, 'µg/m³')),
      stat('Temperature', orDash(current.temperatureC, '°C')),
      stat('Wind', orDash(current.windKmh, 'km/h')),
      stat('Humidity', orDash(current.humidity, '%')),
    ),
    h(
      'p',
      { className: 'hint' },
      `Observed ${observedAt.replace('T', ' ')} (${timezone}). Low wind traps smog near the ground.`,
    ),
  );
}

/**
 * Kid-friendly alert card.
 * @param {HTMLElement} el
 * @param {import('../types.js').Plan} plan
 */
export function renderKidCard(el, plan) {
  replaceChildren(
    el,
    h('h2', { id: 'kid-title' }, 'Kid alert'),
    h(
      'p',
      { className: 'kid-message', lang: plan.lang?.family ?? 'en' },
      h('span', { className: 'kid-emoji', 'aria-hidden': 'true' }, plan.kidAlert.emoji),
      ' ',
      plan.kidAlert.message,
    ),
    h('p', { className: 'hint' }, 'Read this one out at breakfast.'),
  );
}

/** Sets a bar width as a CSS custom property (CSP-safe, no inline style attribute). */
/**
 * @param {number} pct 0–100
 * @param {string} [className]
 */
export const meter = (pct, className = 'meter') => {
  const fill = h('span', { className: 'meter-fill' });
  setStyles(fill, { '--pct': `${Math.max(0, Math.min(100, pct))}%` });
  return h('span', { className, 'aria-hidden': 'true' }, fill);
};
