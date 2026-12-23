import jwt from 'jsonwebtoken';
import { auditServiceAction } from './audit.js';

const ROLES = new Set(['patient', 'doctor', 'driver', 'admin']);

async function auditDenied(request, reason) {
  await auditServiceAction({
    actor: request.user,
    action: 'denied_access',
    details: { reason }
  });
}

export async function authenticate(request, response, next) {
  const authorization = request.headers.authorization || '';
  const match = /^Bearer ([^\s]+)$/i.exec(authorization);
  if (!match) {
    try {
      await auditDenied(request, 'missing_token');
    } catch (error) {
      return next(error);
    }
    return response.status(401).json({ error: 'Authentication required.' });
  }
  if (!process.env.JWT_SECRET) {
    return next(new Error('JWT_SECRET is required to verify access tokens.'));
  }
  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET);
    if (
      !payload ||
      typeof payload !== 'object' ||
      typeof payload.id !== 'string' ||
      typeof payload.name !== 'string' ||
      !ROLES.has(payload.role)
    ) {
      await auditDenied(request, 'invalid_token');
      return response.status(401).json({ error: 'Invalid or expired access token.' });
    }
    request.user = { id: payload.id, name: payload.name, role: payload.role };
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      try {
        await auditDenied(request, 'invalid_token');
      } catch (auditError) {
        return next(auditError);
      }
      return response.status(401).json({ error: 'Invalid or expired access token.' });
    }
    return next(error);
  }
}

export function requireRole(...allowedRoles) {
  return async (request, response, next) => {
    if (!request.user) {
      try {
        await auditDenied(request, 'missing_authenticated_user');
      } catch (error) {
        return next(error);
      }
      return response.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(request.user.role)) {
      try {
        await auditDenied(request, 'insufficient_role');
      } catch (error) {
        return next(error);
      }
      return response.status(403).json({ error: 'Insufficient permissions.' });
    }
    return next();
  };
}
