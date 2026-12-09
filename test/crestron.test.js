import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { CrestronClient } from '../src/crestron.js';
import { encodeAnalog, encodeDigital } from '../src/xsig.js';

// A socket double: nothing touches the network.
function createHarness() {
  const sockets = [];
  const client = new CrestronClient({
    connect: (options) => {
      const socket = new EventEmitter();
      socket.options = options;
      socket.written = [];
      socket.destroyed = false;
      socket.write = (buffer) => socket.written.push([...buffer]);
      socket.destroy = () => {
        socket.destroyed = true;
      };
      sockets.push(socket);
      return socket;
    },
  });
  return { client, sockets };
}

test('it stays idle without a host', () => {
  const { client, sockets } = createHarness();
  client.start('', 50001);
  assert.equal(sockets.length, 0);
});

test('it connects, decodes the signals and remembers the last values', () => {
  const { client, sockets } = createHarness();
  const events = [];
  client.on('connected', () => events.push('connected'));
  client.on('signal', (s) => events.push(s));
  client.start('10.0.0.5', 50001);
  assert.deepEqual(sockets[0].options, { host: '10.0.0.5', port: 50001 });
  sockets[0].emit('connect');
  assert.equal(client.connected, true);
  sockets[0].emit('data', Buffer.concat([encodeDigital(3, true), encodeAnalog(4, 100)]));
  sockets[0].emit('data', encodeDigital(3, true));
  sockets[0].emit('data', encodeDigital(3, false));
  assert.equal(events[0], 'connected');
  assert.equal(events[1].previous, undefined);
  assert.equal(events[3].changed, false);
  assert.equal(events[4].previous, true);
  assert.equal(client.state.digital.get(3), false);
  assert.equal(client.state.analog.get(4), 100);
  client.stop();
});

test('commands are written to the socket, and refused when disconnected', () => {
  const { client, sockets } = createHarness();
  assert.throws(() => client.sendDigital(1, true), /Not connected/);
  client.start('h', 1);
  sockets[0].emit('connect');
  client.sendDigital(1, true);
  client.sendAnalog(2, 5);
  assert.deepEqual(sockets[0].written, [
    [0x80, 0],
    [0xc0, 1, 0, 5],
  ]);
  client.stop();
});

test('it reconnects with a backoff after a loss, and stops on stop()', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { client, sockets } = createHarness();
  const events = [];
  client.on('disconnected', () => events.push('disconnected'));
  client.start('h', 1);
  sockets[0].emit('connect');
  sockets[0].emit('close');
  assert.deepEqual(events, ['disconnected']);
  t.mock.timers.tick(1_999);
  assert.equal(sockets.length, 1);
  t.mock.timers.tick(1);
  assert.equal(sockets.length, 2);
  sockets[1].emit('close'); // never connected: no new "disconnected" event
  assert.deepEqual(events, ['disconnected']);
  t.mock.timers.tick(3_999);
  assert.equal(sockets.length, 2);
  t.mock.timers.tick(1);
  assert.equal(sockets.length, 3);
  client.stop();
  assert.equal(sockets[2].destroyed, true);
  t.mock.timers.tick(120_000);
  assert.equal(sockets.length, 3);
});

test('reconnect() drops the socket and opens a new one at once', () => {
  const { client, sockets } = createHarness();
  client.start('h', 1);
  sockets[0].emit('connect');
  client.reconnect();
  assert.equal(sockets[0].destroyed, true);
  assert.equal(client.connected, false);
  assert.equal(sockets.length, 2);
  sockets[0].emit('close'); // late close of the replaced socket: ignored
  assert.equal(sockets.length, 2);
  client.stop();
});

test('pulse presses then releases a join', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { client, sockets } = createHarness();
  client.start('h', 1);
  sockets[0].emit('connect');
  const done = client.pulse(7);
  assert.deepEqual(sockets[0].written, [[0x80, 6]]);
  t.mock.timers.tick(250);
  await done;
  assert.deepEqual(sockets[0].written, [
    [0x80, 6],
    [0xa0, 6],
  ]);
  client.stop();
});
