import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import { createLogger } from './logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { applyRateLimits } from './middleware/rateLimits.js';
import { requestContext } from './middleware/requestContext.js';
import { permissionsPolicy, securityHeaders } from './middleware/security.js';
import { createApiRouter } from './routes/api.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const JSON_BODY_LIMIT = '50kb';

/**
 * Builds the Express application. Dependencies are injected so tests can run
 * the full HTTP stack with a fake advisor.
 *
 * @param {{advisor: ReturnType<import('./services/advisor.js').createAdvisor>,
 *          config: ReturnType<import('./config.js').loadConfig>,
 *          logger?: ReturnType<import('./logger.js').createLogger>}} deps
 */
export function createApp({ advisor, config, logger = createLogger() }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(securityHeaders(), permissionsPolicy, compression());

  app.use('/api', requestContext(logger), express.json({ limit: JSON_BODY_LIMIT, strict: true }));
  applyRateLimits(app, config.rateLimitPerMinute);
  app.use(
    '/api',
    createApiRouter({
      advisor,
      aiEnabled: Boolean(config.geminiApiKey),
      model: config.geminiModel,
      fallbackModel: config.geminiFallbackModel,
      logger,
    }),
  );
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  app.use(
    express.static(PUBLIC_DIR, {
      extensions: ['html'],
      // Revalidate every asset (cheap 304s via ETag) so HTML, CSS and JS
      // from one deploy are never mixed with stale files from the last.
      setHeaders(res) {
        res.setHeader('Cache-Control', 'no-cache');
      },
    }),
  );
  app.use(errorHandler(logger));
  return app;
}
