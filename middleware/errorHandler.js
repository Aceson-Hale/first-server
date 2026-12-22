// Error handler: register it after all routes.
// Logs the full error, but never sends error details to the caller.
export function errorHandler(err, req, res, next) {
  console.error(err);
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON' });
  }
  // A Mongoose model rejected the data: name the bad fields, not the raw message
  if (err.name === 'ValidationError' && err.errors) {
    return res.status(400).json({ error: 'Invalid or missing fields', fields: Object.keys(err.errors) });
  }
  // Same problem, but from an update: a value of the wrong type, like price: 'lots'
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid or missing fields', fields: [err.path] });
  }
  res.status(500).json({ error: 'Something went wrong' });
}
