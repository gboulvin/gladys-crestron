// -----------------------------------------------------------------------------
// XSIG codec: the binary protocol of the Crestron "XSIG" symbol (TCP/IP
// server on a control processor). Three kinds of signals ("joins"), numbered
// from 1 on the Crestron side:
//   - digital : on/off, 2 bytes;
//   - analog  : 16-bit unsigned integer, 4 bytes;
//   - serial  : text, 0xFF terminated.
// -----------------------------------------------------------------------------

export const MAX_JOIN = 1024; // 3 high bits + 7 low bits per join index in analog/serial, 5+7 in digital: stay safe
export const MAX_ANALOG = 65535;

function checkJoin(join) {
  if (!Number.isInteger(join) || join < 1 || join > MAX_JOIN) {
    throw new RangeError(`Invalid join number: ${join} (1 to ${MAX_JOIN})`);
  }
  return join - 1;
}

/** Encode a digital join. */
export function encodeDigital(join, value) {
  const index = checkJoin(join);
  return Buffer.from([0x80 | (value ? 0 : 0x20) | (index >> 7), index & 0x7f]);
}

/** Encode an analog join (0..65535, clamped). */
export function encodeAnalog(join, value) {
  const index = checkJoin(join);
  const v = Math.max(0, Math.min(MAX_ANALOG, Math.round(Number(value))));
  return Buffer.from([
    0xc0 | ((v >> 10) & 0x30) | (index >> 7),
    index & 0x7f,
    (v >> 7) & 0x7f,
    v & 0x7f,
  ]);
}

/** Encode a serial join. 0xFF ends the frame, so it cannot appear in the text. */
export function encodeSerial(join, text) {
  const index = checkJoin(join);
  const body = Buffer.from(String(text), 'latin1').filter((byte) => byte !== 0xff);
  return Buffer.concat([
    Buffer.from([0xc8 | (index >> 7), index & 0x7f]),
    body,
    Buffer.from([0xff]),
  ]);
}

/**
 * Incremental decoder: feed it the chunks read from the socket, it returns
 * the complete signals `{ kind, join, value }` and keeps the partial frame
 * for the next chunk. Garbage bytes (no start bit) are skipped.
 */
export class XsigDecoder {
  constructor() {
    this.buffer = Buffer.alloc(0);
  }

  push(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    const signals = [];
    let pos = 0;
    while (pos < this.buffer.length) {
      const b0 = this.buffer[pos];
      if ((b0 & 0x80) === 0) {
        pos += 1; // out of sync: resynchronize on the next start byte
        continue;
      }
      if ((b0 & 0xc0) === 0x80) {
        if (pos + 2 > this.buffer.length) break;
        signals.push({
          kind: 'digital',
          join: (((b0 & 0x1f) << 7) | this.buffer[pos + 1]) + 1,
          value: (b0 & 0x20) === 0,
        });
        pos += 2;
      } else if ((b0 & 0xc8) === 0xc0) {
        if (pos + 4 > this.buffer.length) break;
        const [, b1, b2, b3] = this.buffer.subarray(pos, pos + 4);
        signals.push({
          kind: 'analog',
          join: (((b0 & 0x07) << 7) | b1) + 1,
          value: ((b0 & 0x30) << 10) | (b2 << 7) | b3,
        });
        pos += 4;
      } else if ((b0 & 0xf8) === 0xc8) {
        const end = this.buffer.indexOf(0xff, pos + 2);
        if (end === -1 || pos + 2 > this.buffer.length) break;
        signals.push({
          kind: 'serial',
          join: (((b0 & 0x07) << 7) | this.buffer[pos + 1]) + 1,
          value: this.buffer.toString('latin1', pos + 2, end),
        });
        pos = end + 1;
      } else {
        pos += 1;
      }
    }
    this.buffer = this.buffer.subarray(pos);
    return signals;
  }
}
