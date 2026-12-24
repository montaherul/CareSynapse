import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { auditServiceAction } from '../middleware/audit.js';
import { createPatientAccount, findUserByEmail } from '../repositories/usersRepository.js';

const AUTH_ERROR = {
  BAD_REQUEST: { status: 400, message: 'Email and password are required.' },
  INVALID_CREDENTIALS: { status: 401, message: 'Invalid email or password.' },
  UNVERIFIED: { status: 403, message: 'Account is not verified.' },
  PATIENT_SIGNUP_ONLY: { status: 403, message: 'Public registration is limited to patient accounts.' },
  INVALID_NAME: { status: 400, message: 'A name of at most 120 characters is required.' },
  INVALID_EMAIL: { status: 400, message: 'A valid email address is required.' },
  INVALID_PASSWORD: { status: 400, message: 'Password must be at least 8 characters and at most 72 UTF-8 bytes.' },
  EMAIL_TAKEN: { status: 409, message: 'An account already exists for this email.' }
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

export async function registerPatient({ name, email, password, role = 'patient' }) {
  if (role !== 'patient') {
    throw authError('PATIENT_SIGNUP_ONLY');
  }
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
    throw authError('INVALID_NAME');
  }
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw authError('INVALID_EMAIL');
  }
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw authError('INVALID_PASSWORD');
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await findUserByEmail(normalizedEmail)) {
    throw authError('EMAIL_TAKEN');
  }

  let user;
  try {
    user = await createPatientAccount({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 12)
    });
  } catch (error) {
    if (error.code === '23505') {
      throw authError('EMAIL_TAKEN');
    }
    throw error;
  }

  await auditServiceAction({
    actor: user,
    action: 'create',
    entityType: 'user',
    entityId: user.id,
    details: { role: 'patient', selfRegistration: true }
  });
  return login({ email: normalizedEmail, password });
}
