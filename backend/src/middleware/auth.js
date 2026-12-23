import jwt from 'jsonwebtoken';

export function authenticate(request, response, next) {
  const [scheme, token] = (request.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return response.status(401).json({ error: 'Authentication required.' });
  }
  if (!process.env.JWT_SECRET) {
    return next(new Error('JWT_SECRET is required to verify access tokens.'));
  }
  try {
    request.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return response.status(401).json({ error: 'Invalid or expired access token.' });
    }
    return next(error);
  }
}

export function requireRole(...allowedRoles) {
  return (request, response, next) => {
    if (!request.user) return response.status(401).json({ error: 'Authentication required.' });
    if (!allowedRoles.includes(request.user.role)) {
      return response.status(403).json({ error: 'Insufficient permissions.' });
    }
    return next();
  };
}
