/** @typedef {Node | string | number | null | undefined | false | ReadonlyArray<unknown>} Child */

/**
 * Tiny hyperscript helper. Children are appended as text nodes, never parsed
 * as HTML, so AI-generated content cannot inject markup (XSS-safe by design).
 *
 * @param {string} tag
 * @param {Record<string, unknown> | null} [props]
 * @param {...Child} children
 * @returns {HTMLElement}
 */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value !== undefined && value !== null && value !== false) setProp(el, key, value);
  }
  append(el, children);
  return el;
}

/**
 * Applies one prop: class, dataset, styles, an `on*` listener, a DOM property or an attribute.
 * @param {HTMLElement} el
 * @param {string} key
 * @param {unknown} value
 */
function setProp(el, key, value) {
  if (key === 'className') el.className = String(value);
  else if (key === 'dataset') Object.assign(el.dataset, value);
  else if (key === 'style') setStyles(el, /** @type {Record<string, string | number>} */ (value));
  else if (key.startsWith('on') && typeof value === 'function') {
    el.addEventListener(key.slice(2), /** @type {EventListener} */ (value));
  } else if (key in el && typeof value !== 'string') Reflect.set(el, key, value);
  else el.setAttribute(key, value === true ? '' : String(value));
}

/**
 * Applies inline styles through the CSSOM (CSP-safe); `--*` keys set custom properties.
 * @param {HTMLElement} el
 * @param {Record<string, string | number>} styles
 */
export function setStyles(el, styles) {
  for (const [name, value] of Object.entries(styles)) {
    if (name.startsWith('--')) el.style.setProperty(name, String(value));
    else Reflect.set(el.style, name, value);
  }
}

/**
 * @param {Element} el
 * @param {ReadonlyArray<unknown>} children
 */
function append(el, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(el, child);
    else el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/**
 * Replaces all children of `el`.
 * @param {Element} el
 * @param {...Child} children
 */
export function replaceChildren(el, ...children) {
  el.replaceChildren();
  append(el, children);
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * SVG counterpart of `h()`: attributes are set verbatim, text is never parsed.
 * @param {string} tag
 * @param {Record<string, string | number> | null} [attrs]
 * @param {...Child} children
 * @returns {SVGElement}
 */
export function svg(tag, attrs, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs ?? {})) el.setAttribute(key, String(value));
  append(el, children);
  return el;
}
