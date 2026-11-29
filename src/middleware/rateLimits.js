import rateLimit from 'express-rate-limit';

const WINDOW_MS = 60_000;
/** The what-if simulator is pure maths on cached data, so it gets a roomier budget. */
const SIMULATE_MULTIPLIER = 5;

/**
 * Per-IP limiter that answers with a JSON error.
 * @param {number} limit requests per minute
 */
const limiter = (limit) =>
  rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a minute and try again.' },
  });

/**
 * Mounts per-IP rate limits: AI and data endpoints share the base budget.
 * @param {import('express').Express} app
 * @param {number} perMinute
 */
export function applyRateLimits(app, perMinute) {
  app.use(['/api/plan', '/api/chat', '/api/geocode', '/api/reverse-geocode', '/api/air'], limiter(perMinute));
  app.use('/api/simulate', limiter(perMinute * SIMULATE_MULTIPLIER));
}
