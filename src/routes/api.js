import { Router } from 'express';
import { silentLogger } from '../logger.js';
import { UpstreamError } from '../services/errors.js';
import {
  chatRequestSchema,
  coordsQuerySchema,
  formatIssues,
  geocodeQuerySchema,
  planRequestSchema,
  simulateRequestSchema,
} from '../validation.js';

/** @typedef {ReturnType<import('../services/advisor.js').createAdvisor>} Advisor */

/**
 * A validated JSON endpoint: the input (query or body) is parsed with `schema`
 * and `run` produces the response body. Declaring routes as data keeps every
 * endpoint on the same validation and error path.
 * @typedef {object} RouteSpec
 * @property {'get' | 'post'} method
 * @property {string} path
 * @property {import('zod').ZodType} schema
 * @property {'query' | 'body'} from
 * @property {number} [status]
 * @property {(advisor: Advisor, input: any) => Promise<unknown>} run
 */

/** @type {RouteSpec[]} */
const ROUTES = [
  {
    method: 'get',
    path: '/geocode',
    schema: geocodeQuerySchema,
    from: 'query',
    run: async (advisor, { q }) => ({ places: await advisor.searchPlaces(q) }),
  },
  {
    method: 'get',
    path: '/reverse-geocode',
    schema: coordsQuerySchema,
    from: 'query',
    run: async (advisor, point) => ({ place: await advisor.reversePlace(point) }),
  },
  {
    method: 'get',
    path: '/air',
    schema: coordsQuerySchema,
    from: 'query',
    run: async (advisor, point) => ({ conditions: await advisor.getConditions(point) }),
  },
  {
    method: 'post',
    path: '/plan',
    schema: planRequestSchema,
    from: 'body',
    status: 201,
    run: async (advisor, { liveAir, ...profile }) => ({ plan: await advisor.buildPlan(profile, { liveAir }) }),
  },
  {
    method: 'post',
    path: '/simulate',
    schema: simulateRequestSchema,
    from: 'body',
    run: async (advisor, { profile, actionIds, liveAir }) => ({
      impact: await advisor.simulate(profile, actionIds, { liveAir }),
    }),
  },
  {
    method: 'post',
    path: '/chat',
    schema: chatRequestSchema,
    from: 'body',
    run: (advisor, { profile, message, history, liveAir }) => advisor.chat(profile, message, history, { liveAir }),
  },
];

/**
 * Express handler for one route spec. Invalid input gets a 400 with field-level
 * details; upstream (air data) outages become a 502 whose `AIR_UNAVAILABLE`
 * code tells the browser it may fetch the open data itself.
 * @param {RouteSpec} spec
 * @param {Advisor} advisor
 * @param {{warn: Function}} logger
 * @returns {import('express').RequestHandler}
 */
function validatedHandler(spec, advisor, logger) {
  return async (req, res, next) => {
    const parsed = spec.schema.safeParse(req[spec.from]);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request', details: formatIssues(parsed.error) });
      return;
    }
    try {
      res.status(spec.status ?? 200).json(await spec.run(advisor, parsed.data));
    } catch (error) {
      if (!(error instanceof UpstreamError)) {
        next(error);
        return;
      }
      // The message names the host and status (e.g. "air-quality-api.open-meteo.com returned 429"), never user data.
      logger.warn('upstream air data unavailable', { path: req.path, reason: error.message });
      res.status(502).json({
        error: 'Live air quality data is unavailable right now. Please try again shortly.',
        code: 'AIR_UNAVAILABLE',
      });
    }
  };
}

/**
 * JSON API routes.
 * @param {{advisor: Advisor, aiEnabled: boolean, model: string, fallbackModel?: string,
 *          logger?: typeof silentLogger}} deps
 */
export function createApiRouter({ advisor, aiEnabled, model, fallbackModel = '', logger = silentLogger }) {
  const router = Router();
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      ai: aiEnabled,
      model: aiEnabled ? model : null,
      fallbackModel: aiEnabled && fallbackModel ? fallbackModel : null,
    });
  });
  for (const spec of ROUTES) router[spec.method](spec.path, validatedHandler(spec, advisor, logger));
  return router;
}
