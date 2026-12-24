const DEFAULT_CLIENT_URL = 'http://localhost:3000';

// Lets browser code from one website, our frontend, call this API.
// It runs per request because .env is loaded after app.js is imported.
export function corsOptions(req, callback) {
  callback(null, { origin: process.env.CLIENT_URL || DEFAULT_CLIENT_URL });
}
