import { h, replaceChildren, svg } from '../dom.js';
import { fmt } from '../labels.js';

/*
 * The 24-hour forecast: best/worst window pills, an hourly PM2.5 bar chart,
 * and the same data as a table for screen-reader and keyboard users.
 */

/**
 * Bar colour from that hour's PM2.5 using the EPA PM2.5 breakpoints (mirrors
 * src/services/aqi.js). The reported hourly AQI is a 24-hour rolling value, so
 * it hides the within-day swings this chart exists to show.
 */
/** @type {Array<[number, string]>} */
const PM25_BANDS = [
  [9, '#00a651'],
  [35.4, '#d4a600'],
  [55.4, '#e86f00'],
  [125.4, '#d6231f'],
  [225.4, '#8f3f97'],
  [Infinity, '#7e0023'],
];
/** @param {number} pm25 */
const colorFor = (pm25) => PM25_BANDS.find(([max]) => pm25 <= max)?.[1] ?? '#7e0023';

const CHART = { width: 720, height: 220, pad: { top: 16, right: 8, bottom: 28, left: 36 } };

/**
 * Renders the forecast section for a plan.
 * @param {HTMLElement} el
 * @param {import('../types.js').Plan} plan
 */
export function renderForecast(el, plan) {
  const { hourly } = plan.conditions;
  const { best, worst, spreadPct } = plan.windows;
  const summary =
    best && worst
      ? `Cleanest daytime window ${best.label} (PM2.5 ${fmt(best.pm25)} µg/m³). Worst ${worst.label} (${fmt(worst.pm25)} µg/m³), ${spreadPct}% dirtier.`
      : 'No daytime hours in the forecast window.';
  replaceChildren(
    el,
    windowPills(best, worst),
    forecastChart(hourly, best, worst, summary),
    h(
      'p',
      { className: 'hint' },
      'Bars show hourly PM2.5 (µg/m³), coloured by AQI band. Outlined bars mark the best (solid) and worst (dashed) daytime windows.',
    ),
    forecastTable(hourly),
  );
}

/**
 * "Best time outside" and "Stay in" pills.
 * @param {import('../types.js').Plan['windows']['best']} best
 * @param {import('../types.js').Plan['windows']['best']} worst
 */
function windowPills(best, worst) {
  return h(
    'div',
    { className: 'window-pills' },
    best &&
      h(
        'p',
        { className: 'pill pill-best' },
        h('strong', null, 'Best time outside: '),
        `${best.label} · ${fmt(best.pm25)} µg/m³`,
      ),
    worst &&
      h(
        'p',
        { className: 'pill pill-worst' },
        h('strong', null, 'Stay in: '),
        `${worst.label} · ${fmt(worst.pm25)} µg/m³`,
      ),
  );
}

/**
 * SVG bar chart with gridlines; the title carries a text summary for assistive tech.
 * @param {import('../types.js').Plan['conditions']['hourly']} hourly
 * @param {import('../types.js').Plan['windows']['best']} best
 * @param {import('../types.js').Plan['windows']['best']} worst
 * @param {string} summary
 */
function forecastChart(hourly, best, worst, summary) {
  const { width, height, pad } = CHART;
  const max = Math.max(...hourly.map((x) => x.pm25), 10) * 1.1;
  const slot = (width - pad.left - pad.right) / hourly.length;
  /** @param {number} v */
  const y = (v) => pad.top + (height - pad.top - pad.bottom) * (1 - v / max);
  const ticks = [0, 0.5, 1].map((f) => {
    const v = Math.round(max * f);
    return svg(
      'g',
      null,
      svg('line', { x1: pad.left, x2: width - pad.right, y1: y(v), y2: y(v), class: 'grid' }),
      svg('text', { x: pad.left - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }, String(v)),
    );
  });
  const bars = hourly.map((item, i) => bar(item, i, { slot, y, marker: markerFor(item, best, worst) }));
  return svg(
    'svg',
    { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-labelledby': 'chart-desc' },
    svg('title', { id: 'chart-desc' }, `Hourly PM2.5 forecast for the next 24 hours. ${summary}`),
    ...ticks,
    ...bars,
  );
}

/**
 * One hour's bar, with an hour label every third bar.
 * @param {import('../types.js').Plan['conditions']['hourly'][number]} item
 * @param {number} i
 * @param {{slot: number, y: (v: number) => number, marker: string}} layout
 */
function bar(item, i, { slot, y, marker }) {
  const { height, pad } = CHART;
  const x = pad.left + i * slot;
  return svg(
    'g',
    { class: `bar ${marker}` },
    svg('rect', {
      x: x + 1,
      y: y(item.pm25),
      width: Math.max(1, slot - 2),
      height: Math.max(0, height - pad.bottom - y(item.pm25)),
      fill: colorFor(item.pm25),
      rx: 2,
    }),
    i % 3 === 0
      ? svg('text', { x: x + slot / 2, y: height - 10, 'text-anchor': 'middle', class: 'axis' }, `${item.hour}h`)
      : null,
  );
}

/**
 * @param {import('../types.js').Plan['windows']['best']} win
 * @param {import('../types.js').Plan['conditions']['hourly'][number]} item
 */
const inWindow = (win, item) => win && item.time >= win.start && hoursBetween(win.start, item.time) < 2;
/**
 * @param {import('../types.js').Plan['conditions']['hourly'][number]} item
 * @param {import('../types.js').Plan['windows']['best']} best
 * @param {import('../types.js').Plan['windows']['best']} worst
 */
const markerFor = (item, best, worst) => (inWindow(best, item) && 'best') || (inWindow(worst, item) && 'worst') || '';

/**
 * @param {string} a local ISO hour
 * @param {string} b local ISO hour
 */
function hoursBetween(a, b) {
  return (Date.parse(`${b}:00Z`) - Date.parse(`${a}:00Z`)) / 3_600_000;
}

/**
 * The forecast as a collapsible data table.
 * @param {import('../types.js').Plan['conditions']['hourly']} hourly
 */
function forecastTable(hourly) {
  const headers = ['Time', 'PM2.5 (µg/m³)', 'AQI', 'Wind (km/h)'].map((label) => h('th', { scope: 'col' }, label));
  const rows = hourly.map((item) =>
    h(
      'tr',
      null,
      h('th', { scope: 'row' }, item.time.replace('T', ' ')),
      h('td', null, fmt(item.pm25)),
      h('td', null, String(item.aqi)),
      h('td', null, item.windKmh === null ? '–' : fmt(item.windKmh)),
    ),
  );
  return h(
    'details',
    { className: 'table-toggle' },
    h('summary', null, 'Show forecast as a table'),
    h(
      'div',
      { className: 'table-wrap' },
      h(
        'table',
        null,
        h('caption', { className: 'visually-hidden' }, 'Hourly forecast'),
        h('thead', null, h('tr', null, headers)),
        h('tbody', null, rows),
      ),
    ),
  );
}
