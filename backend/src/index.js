import './config/env.js';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import app from './app.js';
import { setSocketEmitter } from './sockets/emitter.js';

const port = Number(process.env.PORT || 3000);
const httpServer = createServer(app);

const io = new Server(httpServer, {
  serveClient: false
});

setSocketEmitter(io);

io.on('connection', (socket) => {
  socket.emit('connected', { status: 'connected' });
});

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`CareSynapse server listening on http://0.0.0.0:${port}`);
});
