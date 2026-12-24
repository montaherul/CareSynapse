// Socket.IO emitter holder. index.js registers the server instance here;
// services call emitEvent() after successful commits. No-op before registration.
let emitter = null;

export function setSocketEmitter(server) {
  emitter = server;
}

export function emitEvent(event, payload) {
  if (!emitter) return;
  try {
    emitter.emit(event, payload);
  } catch {
    // Realtime is best-effort; never fail a committed request because of it.
  }
}
