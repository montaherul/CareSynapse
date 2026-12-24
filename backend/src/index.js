import './config/env.js';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import app from './app.js';
import { setSocketEmitter } from './sockets/emitter.js';

const port = Number(process.env.PORT || 3000);
const httpServer = createServer(app);

const io = new Server(httpServer, {
  serveClient: false
});

setSocketEmitter(io);

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!process.env.JWT_SECRET) {
    return next(new Error('JWT_SECRET is required for Socket.IO authentication.'));
  }
  if (typeof token !== 'string' || token.length === 0) {
    return next(new Error('Authentication required.'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (
      !payload ||
      typeof payload !== 'object' ||
      typeof payload.id !== 'string' ||
      typeof payload.name !== 'string' ||
      !['patient', 'doctor', 'driver', 'admin'].includes(payload.role)
    ) {
      return next(new Error('Invalid authentication.'));
    }
    socket.data.user = {
      id: payload.id,
      name: payload.name,
      role: payload.role
    };
    return next();
  } catch {
    return next(new Error('Invalid or expired authentication.'));
  }
});

io.on('connection', (socket) => {
  const user = socket.data.user;
  if (user?.id) socket.join(`user:${user.id}`);
  if (user?.role) socket.join(`role:${user.role}`);
  socket.emit('connected', { status: 'connected' });
});

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`CareSynapse server listening on http://0.0.0.0:${port}`);
});
