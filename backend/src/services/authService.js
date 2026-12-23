import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { auditServiceAction } from '../middleware/audit.js';
import { findUserByEmail } from '../repositories/usersRepository.js';

const AUTH_ERROR = {
  BAD_REQUEST: { status: 400, message: 'Email and password are required.' },
  INVALID_CREDENTIALS: { status: 401, message: 'Invalid email or password.' },
  UNVERIFIED: { status: 403, message: 'Account is not verified.' }
};

function authError(type) {
  const error = new Error(AUTH_ERROR[type].message);
  error.status = AUTH_ERROR[type].status;
  return error;
}

export async function login({ email, password }) {
  if (
    typeof email !== 'string' ||
    !email.trim() ||
    typeof password !== 'string' ||
    password.length === 0
  ) {
    throw authError('BAD_REQUEST');
  }

  const user = await findUserByEmail(email.trim().toLowerCase());
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    await auditServiceAction({
      action: 'denied_access',
      details: { reason: 'invalid_credentials' }
    });
    throw authError('INVALID_CREDENTIALS');
  }

  if (!user.is_verified) {
    await auditServiceAction({
      actor: user,
      action: 'denied_access',
      entityType: 'user',
      entityId: user.id,
      details: { reason: 'account_not_verified' }
    });
    throw authError('UNVERIFIED');
  }

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required to issue access tokens.');
  }

  const publicUser = { id: user.id, name: user.name, role: user.role };
  const token = jwt.sign(publicUser, process.env.JWT_SECRET, { expiresIn: '8h' });
  await auditServiceAction({
    actor: publicUser,
    action: 'login',
    entityType: 'user',
    entityId: user.id
  });

  return { token, user: publicUser };
}
