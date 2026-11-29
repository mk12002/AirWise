import { randomUUID } from 'node:crypto';

const REQUEST_ID = /^[\w-]{1,64}$/;

/**
 * Per-request id, no-store caching, access logging (method, path, status and
 * duration only, never bodies) and the JSON-only rule for POSTs.
 * @param {{info: Function}} logger
 * @returns {import('express').RequestHandler}
 */
export function requestContext(logger) {
  return (req, res, next) => {
    // Correlate logs with client reports; accept a well-formed upstream id.
    const incoming = req.get('x-request-id');
    const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    const started = process.hrtime.bigint();
    res.set({ 'Cache-Control': 'no-store', 'X-Request-Id': requestId });
    res.on('finish', () => {
      logger.info('request', {
        requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        ms: Number((process.hrtime.bigint() - started) / 1_000_000n),
      });
    });
    // JSON-only API: rejecting other types also blocks cross-site form posts.
    if (req.method === 'POST' && !req.is('application/json')) {
      res.status(415).json({ error: 'Content-Type must be application/json' });
      return;
    }
    next();
  };
}
