import './config/env.js';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import app from './app.js';

const port = Number(process.env.PORT || 3000);
const httpServer = createServer(app);

const io = new Server(httpServer, {
  serveClient: false
});

io.on('connection', (socket) => {
  socket.emit('connected', { status: 'connected' });
});

httpServer.listen(port, () => {
  console.log(`CareSynapse server listening on http://localhost:${port}`);
});
