import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import { openMeteoPayloads } from './helpers.js';

/*
 * Unit tests for browser modules that need a DOM but not the whole page:
 * storage resilience, the direct Open-Meteo fallback fetch, impact chips and
 * the DOM helpers.
 */

let dom;
const saved = {};

before(() => {
  dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
  for (const key of ['window', 'document', 'Node', 'localStorage', 'fetch']) saved[key] = globalThis[key];
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    Node: dom.window.Node,
    localStorage: dom.window.localStorage,
  });
});

after(() => Object.assign(globalThis, saved));

describe('session storage', () => {
  it('round-trips a session and survives broken or blocked storage', async () => {
    const { loadSession, saveSession } = await import('../public/js/storage.js');
    assert.equal(loadSession(), null);
    saveSession({ profile: { a: 1 } });
    assert.deepEqual(loadSession(), { profile: { a: 1 } });
    localStorage.setItem('airwise.session.v1', '{not json');
    assert.equal(loadSession(), null, 'corrupt data is ignored');
    localStorage.setItem('airwise.session.v1', '42');
    assert.equal(loadSession(), null, 'non-objects are ignored');
    const blocked = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };
    globalThis.localStorage = blocked;
    assert.equal(loadSession(), null);
    assert.doesNotThrow(() => saveSession({ profile: {} }));
    globalThis.localStorage = dom.window.localStorage;
  });
});

describe('direct Open-Meteo fallback', () => {
  it('fetches air and optional weather, keeping only what the server reads', async () => {
    const { ApiError, fetchLiveAir, reversePlace } = await import('../public/js/api.js');
    const { air, weather } = openMeteoPayloads();
    const urls = [];
    globalThis.fetch = async (url) => {
      urls.push(String(url));
      const isAir = String(url).includes('air-quality');
      return { ok: true, status: 200, json: async () => ({ ...(isAir ? air : weather), latitude: 1 }) };
    };
    const live = await fetchLiveAir({ lat: 28.61394, lon: 77.20902 });
    assert.match(urls[0], /latitude=28\.6139&longitude=77\.2090/);
    assert.equal(live.air.latitude, undefined);
    assert.equal(live.air.hourly.pm2_5.length, 48);
    assert.ok(live.weather.hourly);

    globalThis.fetch = async (url) =>
      String(url).includes('air-quality')
        ? { ok: true, status: 200, json: async () => air }
        : { ok: false, status: 503, json: async () => ({}) };
    assert.equal((await fetchLiveAir({ lat: 1, lon: 2 })).weather, null, 'weather is optional');

    globalThis.fetch = async () => ({ ok: false, status: 429, json: async () => ({}) });
    await assert.rejects(
      fetchLiveAir({ lat: 1, lon: 2 }),
      (error) => error instanceof ApiError && error.status === 502,
    );

    globalThis.fetch = async () => {
      throw new TypeError('offline');
    };
    assert.equal(await reversePlace(1, 2), null, 'naming failures fall back to coordinates');

    const { getHealth } = await import('../public/js/api.js');
    globalThis.fetch = async () => ({
      ok: false,
      status: 500,
      json: async () => {
        throw new SyntaxError('not JSON');
      },
    });
    await assert.rejects(getHealth(), /Request failed \(500\)/, 'non-JSON error bodies still give a message');
  });
});

describe('action card impact chips', () => {
  const card = async (metrics) => {
    const { actionCard } = await import('../public/js/panels/actions.js');
    const action = {
      id: 'x',
      pillar: 'swap',
      tier: 'low',
      title: 'Swap',
      steps: ['One'],
      why: 'Because',
      tip: '',
      priority: 'medium',
      metrics: { group: 'adult', beforeUgM3: 50, afterUgM3: 50, pctReduction: 0, doseSavedUgPerDay: 0, ...metrics },
    };
    return actionCard(action, { selected: new Set(), onSelect() {} }).textContent;
  };

  it('labels health-first CO2 trade-offs and actions with little measurable effect', async () => {
    assert.match(await card({ co2KgPerMonth: -12 }), /Adds ~12 kg CO₂ \/ month: a health-first trade-off/);
    assert.match(await card({ co2KgPerMonth: 0 }), /Little measurable PM2\.5 effect/);
  });
});

describe('DOM helpers', () => {
  it('sets plain and custom style properties through the CSSOM', async () => {
    const { setStyles } = await import('../public/js/dom.js');
    const el = dom.window.document.createElement('div');
    setStyles(el, { width: '40%', '--fill': 0.5 });
    assert.equal(el.style.width, '40%');
    assert.equal(el.style.getPropertyValue('--fill'), '0.5');
  });
});
