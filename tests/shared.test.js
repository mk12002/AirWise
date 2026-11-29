import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { OPEN_METEO_ORIGINS, PM25_SCALE, openMeteoUrls, pm25Color } from '../public/js/shared/airScale.js';
import { AQI_BANDS } from '../src/services/aqi.js';
import { UpstreamError, createAirDataClient } from '../src/services/airData.js';
import { clamp, mean, pctReduction, round1, round1OrNull } from '../src/utils/math.js';
import { fakeFetch, openMeteoPayloads } from './helpers.js';

/*
 * Modules shared between server and browser, and the numeric helpers the
 * model relies on.
 */

describe('shared air scale', () => {
  it('colours PM2.5 with the same bands the server uses for AQI', () => {
    assert.deepEqual(
      AQI_BANDS.map((band) => band.color),
      PM25_SCALE.map((row) => row[4]),
      'one source of truth for band colours',
    );
    assert.equal(pm25Color(5), '#00a651');
    assert.equal(pm25Color(35.4), '#d4a600');
    assert.equal(pm25Color(80), '#d6231f');
    assert.equal(pm25Color(900), '#7e0023', 'beyond the scale uses the top band');
  });

  it('builds Open-Meteo requests for only the fields the model uses', () => {
    const { air, weather } = openMeteoUrls({ lat: 28.61394, lon: 77.20902 });
    assert.match(
      air,
      /^https:\/\/air-quality-api\.open-meteo\.com\/v1\/air-quality\?latitude=28\.6139&longitude=77\.2090/,
    );
    assert.match(air, /current=pm2_5,pm10,us_aqi/);
    assert.match(weather, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?.*hourly=wind_speed_10m$/);
    assert.deepEqual(OPEN_METEO_ORIGINS, ['https://air-quality-api.open-meteo.com', 'https://api.open-meteo.com']);
  });
});

describe('numeric helpers', () => {
  it('round, clamp, average and compute reductions', () => {
    assert.equal(round1(2.345), 2.3);
    assert.equal(round1OrNull(Number.NaN), null);
    assert.equal(round1OrNull(7.25), 7.3);
    assert.equal(pctReduction(80, 60), 25);
    assert.equal(pctReduction(0, 10), 0, 'nothing to reduce');
    assert.equal(clamp(150, 5, 120), 120);
    assert.equal(clamp(1, 5, 120), 5);
    assert.equal(
      mean([{ v: 1 }, { v: 3 }], (x) => x.v),
      2,
    );
  });
});

describe('upstream validation', () => {
  it('rejects malformed upstream air data instead of modelling it', async () => {
    const payloads = openMeteoPayloads();
    payloads.air.hourly.pm2_5[3] = 99999;
    const client = createAirDataClient({ fetchImpl: fakeFetch(payloads), retryDelayMs: 0 });
    await assert.rejects(client.getConditions({ lat: 1, lon: 1 }), (error) => {
      assert.ok(error instanceof UpstreamError);
      assert.match(error.message, /unexpected payload/);
      return true;
    });
  });
});
