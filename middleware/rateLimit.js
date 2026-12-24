import { rateLimit } from 'express-rate-limit';

// Allows 5 tries per minute from one IP address, then answers 429.
// Each route gets its own limiter, so signups don't use up login tries.
export function createAuthLimiter() {
  return rateLimit({
    windowMs: 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many attempts. Please try again in a minute.' },
    // Jest sets NODE_ENV to "test", and the tests log in more than 5 times
    skip: () => process.env.NODE_ENV === 'test',
  });
}
