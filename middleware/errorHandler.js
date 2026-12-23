import { sendError } from '../utils/sendError.js';

// Error handler: register it after all routes.
// Catches errors from outside the routes, like broken JSON in the request body.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON' });
  }
  sendError(err, res);
}
