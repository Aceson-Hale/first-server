import { rateLimit } from 'express-rate-limit';

// Allows a number of requests per minute from one IP address, then answers 429
function createLimiter(limit, message) {
  return rateLimit({
    windowMs: 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: message },
    // Jest sets NODE_ENV to "test", and the tests send more requests than this
    skip: () => process.env.NODE_ENV === 'test',
  });
}

// Each route gets its own limiter, so signups don't use up login tries
export function createAuthLimiter() {
  return createLimiter(5, 'Too many attempts. Please try again in a minute.');
}

// The weather route needs no login, so this stops one visitor using up our key
export function createWeatherLimiter() {
  return createLimiter(10, 'Too many weather checks. Please try again in a minute.');
}
