import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emitEventToRooms, setSocketEmitter } from '../src/sockets/emitter.js';

test('room-targeted socket events are emitted only to the requested rooms', () => {
  const calls = [];
  const server = {
    to(room) {
      return {
        emit(event, payload) {
          calls.push({ room, event, payload });
        }
      };
    }
  };

  setSocketEmitter(server);
  emitEventToRooms(
    'ambulance:updated',
    { request: { id: 'request-1', status: 'requested' } },
    ['role:driver', 'role:admin', 'role:patient']
  );

  assert.deepEqual(
    calls.map((call) => call.room),
    ['role:driver', 'role:admin', 'role:patient']
  );
  assert.ok(calls.every((call) =>
    call.event === 'ambulance:updated' &&
    call.payload.request.id === 'request-1'
  ));
});

test('empty or invalid recipients never trigger a global broadcast', () => {
  let globalCalls = 0;
  let roomCalls = 0;
  setSocketEmitter({
    emit() {
      globalCalls += 1;
    },
    to() {
      roomCalls += 1;
      return { emit() {} };
    }
  });

  emitEventToRooms('ambulance:updated', { request: { id: 'request-1' } }, []);
  emitEventToRooms('ambulance:updated', { request: { id: 'request-1' } }, null);
  emitEventToRooms('ambulance:updated', { request: { id: 'request-1' } }, [' ', null]);

  assert.equal(globalCalls, 0);
  assert.equal(roomCalls, 0);
});

test('missing emitter.to never triggers a global broadcast', () => {
  let globalCalls = 0;
  setSocketEmitter({
    emit() {
      globalCalls += 1;
    }
  });

  emitEventToRooms(
    'ambulance:updated',
    { request: { id: 'request-1' } },
    ['role:driver']
  );

  assert.equal(globalCalls, 0);
});
