import jwt from 'jsonwebtoken';

// Only lets a request through if it has a valid login token
export function requireAuth(req, res, next) {
  // The header should look like: Bearer <token>
  const [type, token] = (req.headers.authorization ?? '').split(' ');
  if (type !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  next();
}
