/**
 * Centralised error handler (4-arity signature): maps body-parser errors to
 * 413/400 and everything else to a generic 500. Stack traces never reach clients.
 * @param {{error: Function}} logger
 * @returns {import('express').ErrorRequestHandler}
 */
export function errorHandler(logger) {
  return (err, _req, res, _next) => {
    if (err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body too large' });
      return;
    }
    if (err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON body' });
      return;
    }
    logger.error('unhandled error', err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  };
}
