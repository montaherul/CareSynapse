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

export function emitEventToRooms(event, payload, rooms = []) {
  if (!emitter || typeof emitter.to !== 'function') return;
  if (!Array.isArray(rooms) || rooms.length === 0) return;
  try {
    const validRooms = [...new Set(rooms.filter((room) =>
      typeof room === 'string' && room.trim().length > 0
    ))];
    if (validRooms.length === 0) return;
    for (const room of validRooms) {
      emitter.to(room).emit(event, payload);
    }
  } catch {
    // Realtime is best-effort; never fail a committed request because of it.
  }
}
