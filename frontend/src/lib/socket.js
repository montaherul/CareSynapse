import { io } from 'socket.io-client';

export function createSocket(options = {}) {
  return io({ autoConnect: false, ...options });
}
