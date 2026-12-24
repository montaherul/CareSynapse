import { io } from 'socket.io-client';

export function createSocket(options = {}) {
  return io({ autoConnect: false, ...options });
}

export function createAuthenticatedSocket(token, options = {}) {
  if (!token) {
    throw new Error('A CareSynapse JWT is required for Socket.IO.');
  }

  return createSocket({
    ...options,
    auth: {
      ...(options.auth ?? {}),
      token
    }
  });
}
