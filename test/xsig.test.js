import { test } from 'node:test';
import assert from 'node:assert/strict';
import { XsigDecoder, encodeAnalog, encodeDigital, encodeSerial } from '../src/xsig.js';

test('digital joins encode like the Crestron XSIG symbol', () => {
  assert.deepEqual([...encodeDigital(1, true)], [0x80, 0x00]);
  assert.deepEqual([...encodeDigital(1, false)], [0xa0, 0x00]);
  assert.deepEqual([...encodeDigital(129, true)], [0x81, 0x00]);
});

test('analog joins encode on 4 bytes, 16 bits', () => {
  assert.deepEqual([...encodeAnalog(1, 0)], [0xc0, 0x00, 0x00, 0x00]);
  assert.deepEqual([...encodeAnalog(2, 65535)], [0xf0, 0x01, 0x7f, 0x7f]);
});

test('analog values are clamped', () => {
  assert.deepEqual([...encodeAnalog(1, 70000)], [...encodeAnalog(1, 65535)]);
  assert.deepEqual([...encodeAnalog(1, -5)], [...encodeAnalog(1, 0)]);
});

test('serial joins end with 0xFF, which the text cannot contain', () => {
  assert.deepEqual([...encodeSerial(1, 'ok')], [0xc8, 0x00, 0x6f, 0x6b, 0xff]);
  assert.equal(encodeSerial(1, 'aÿb').filter((b) => b === 0xff).length, 1);
});

test('an invalid join is refused', () => {
  assert.throws(() => encodeDigital(0, true), RangeError);
  assert.throws(() => encodeAnalog(1.5, 1), RangeError);
  assert.throws(() => encodeSerial(5000, 'x'), RangeError);
});

test('what is encoded is decoded back', () => {
  const decoder = new XsigDecoder();
  const frame = Buffer.concat([
    encodeDigital(300, true),
    encodeDigital(2, false),
    encodeAnalog(1000, 43210),
    encodeSerial(77, 'Hello'),
  ]);
  assert.deepEqual(decoder.push(frame), [
    { kind: 'digital', join: 300, value: true },
    { kind: 'digital', join: 2, value: false },
    { kind: 'analog', join: 1000, value: 43210 },
    { kind: 'serial', join: 77, value: 'Hello' },
  ]);
});

test('frames split across chunks are reassembled, garbage is skipped', () => {
  const decoder = new XsigDecoder();
  const frame = Buffer.concat([
    Buffer.from([0x01, 0x02]),
    encodeAnalog(5, 1234),
    encodeSerial(6, 'hi'),
  ]);
  const signals = [];
  for (const byte of frame) signals.push(...decoder.push(Buffer.from([byte])));
  assert.deepEqual(signals, [
    { kind: 'analog', join: 5, value: 1234 },
    { kind: 'serial', join: 6, value: 'hi' },
  ]);
});
