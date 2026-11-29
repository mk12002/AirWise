import helmet from 'helmet';
import { OPEN_METEO_ORIGINS } from '../../public/js/shared/airScale.js';

/*
 * Security headers. The CSP allows only same-origin scripts and styles (no
 * inline code), enforces Trusted Types so DOM-injection sinks are blocked, and
 * lists the only external hosts the browser may call.
 */

/** Helmet with a strict Content-Security-Policy. */
export const securityHeaders = () =>
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'"],
        'img-src': ["'self'", 'data:'],
        // Open-Meteo is allowed so the browser can fetch open air data itself if the server is refused.
        'connect-src': ["'self'", ...OPEN_METEO_ORIGINS],
        'object-src': ["'none'"],
        'worker-src': ["'none'"],
        'frame-src': ["'none'"],
        'media-src': ["'none'"],
        'manifest-src': ["'self'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
        // The UI never uses HTML-string sinks (innerHTML, eval), so Trusted Types can forbid them outright.
        'require-trusted-types-for': ["'script'"],
        'trusted-types': ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  });

/**
 * Only same-origin geolocation ("use my location") is allowed; other device APIs are denied.
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function permissionsPolicy(_req, res, next) {
  res.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), bluetooth=(), serial=(), browsing-topics=()',
  );
  next();
}
