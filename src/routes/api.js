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
 * and `run` receives the parsed, typed input. Declaring routes as data keeps
 * every endpoint on the same validation and error path.
 * @template {import('zod').ZodType} [S=import('zod').ZodType]
 * @typedef {object} RouteSpec
 * @property {'get' | 'post'} method
 * @property {string} path
 * @property {S} schema
 * @property {'query' | 'body'} from
 * @property {number} [status]
 * @property {(advisor: Advisor, input: import('zod').infer<S>) => Promise<unknown>} run
 */

/**
 * Declares a route; the generic ties `run`'s input type to the route's schema.
 * @template {import('zod').ZodType} S
 * @param {RouteSpec<S>} spec
 * @returns {RouteSpec}
 */
const route = (spec) => /** @type {RouteSpec} */ (/** @type {unknown} */ (spec));

/** @type {RouteSpec[]} */
const ROUTES = [
  route({
    method: 'get',
    path: '/geocode',
    schema: geocodeQuerySchema,
    from: 'query',
    run: async (advisor, { q }) => ({ places: await advisor.searchPlaces(q) }),
  }),
  route({
    method: 'get',
    path: '/reverse-geocode',
    schema: coordsQuerySchema,
    from: 'query',
    run: async (advisor, point) => ({ place: await advisor.reversePlace(point) }),
  }),
  route({
    method: 'get',
    path: '/air',
    schema: coordsQuerySchema,
    from: 'query',
    run: async (advisor, point) => ({ conditions: await advisor.getConditions(point) }),
  }),
  route({
    method: 'post',
    path: '/plan',
    schema: planRequestSchema,
    from: 'body',
    status: 201,
    run: async (advisor, { liveAir, ...profile }) => ({ plan: await advisor.buildPlan(profile, { liveAir }) }),
  }),
  route({
    method: 'post',
    path: '/simulate',
    schema: simulateRequestSchema,
    from: 'body',
    run: async (advisor, { profile, actionIds, liveAir }) => ({
      impact: await advisor.simulate(profile, actionIds, { liveAir }),
    }),
  }),
  route({
    method: 'post',
    path: '/chat',
    schema: chatRequestSchema,
    from: 'body',
    run: (advisor, { profile, message, history, liveAir }) => advisor.chat(profile, message, history, { liveAir }),
  }),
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
