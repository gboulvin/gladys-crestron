// -----------------------------------------------------------------------------
// Client of a Crestron control processor, over the local network.
//
// The Crestron program exposes its signals through an XSIG symbol connected to
// a TCP/IP server symbol (see docs): this client connects to it, keeps the
// last value of every join received and sends the commands. The processor
// pushes every change, so nothing is polled. The connection is re-established
// by itself (the processor reboots, the network drops...).
// -----------------------------------------------------------------------------

import net from 'node:net';
import { EventEmitter } from 'node:events';
import { createLogger } from '@gladysassistant/integration-sdk';
import { XsigDecoder, encodeAnalog, encodeDigital, encodeSerial } from './xsig.js';

const logger = createLogger({ name: 'crestron' });

const RECONNECT_MIN_MS = 2_000;
const RECONNECT_MAX_MS = 60_000;
// A push-button join must stay high long enough for the SIMPL program to see it.
const PULSE_MS = 250;

/**
 * Events: `connected`, `disconnected`, `signal` ({ kind, join, value, previous, changed }).
 */
export class CrestronClient extends EventEmitter {
  /**
   * @param {{ connect?: (options: { host: string, port: number }) => import('node:net').Socket }} [options]
   * `connect` is injectable so the tests never open a socket.
   */
  constructor({ connect = (options) => net.createConnection(options) } = {}) {
    super();
    this.connectSocket = connect;
    this.connected = false;
    this.state = { digital: new Map(), analog: new Map(), serial: new Map() };
    this.socket = null;
    this.target = null;
    this.retryTimer = null;
    this.retryDelay = RECONNECT_MIN_MS;
    this.decoder = new XsigDecoder();
  }

  /** (Re)start the connection to `host:port`; no host means stay idle. */
  start(host, port) {
    this.stop();
    if (!host) {
      return;
    }
    this.target = { host, port };
    this.retryDelay = RECONNECT_MIN_MS;
    this.open();
  }

  /** Close the connection and stop reconnecting. */
  stop() {
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.target = null;
    this.closeSocket();
  }

  /** Drop the connection and reconnect now: the processor then resends its state. */
  reconnect() {
    if (!this.target) {
      return;
    }
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.retryDelay = RECONNECT_MIN_MS;
    this.closeSocket();
    this.open();
  }

  open() {
    // Never log more than the address: it is the only thing we hold anyway.
    logger.info(`Connecting to ${this.target.host}:${this.target.port}`);
    const socket = this.connectSocket({ host: this.target.host, port: this.target.port });
    this.socket = socket;
    this.decoder = new XsigDecoder();
    socket.on('connect', () => {
      if (this.socket !== socket) return;
      this.connected = true;
      this.retryDelay = RECONNECT_MIN_MS;
      logger.info('Connected to the Crestron processor');
      this.emit('connected');
    });
    socket.on('data', (chunk) => {
      if (this.socket !== socket) return;
      for (const signal of this.decoder.push(chunk)) {
        this.receive(signal);
      }
    });
    socket.on('error', (err) => {
      logger.warn(`Socket error: ${err.message}`);
    });
    socket.on('close', () => {
      if (this.socket !== socket) return; // an old socket we already replaced
      this.socket = null;
      this.handleClose();
    });
  }

  closeSocket() {
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.destroy();
    }
    if (this.connected) {
      this.connected = false;
      this.emit('disconnected');
    }
  }

  handleClose() {
    if (this.connected) {
      this.connected = false;
      logger.warn('Connection to the Crestron processor lost');
      this.emit('disconnected');
    }
    if (!this.target) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.target) this.open();
    }, this.retryDelay);
    this.retryTimer.unref?.();
    this.retryDelay = Math.min(this.retryDelay * 2, RECONNECT_MAX_MS);
  }

  receive({ kind, join, value }) {
    const previous = this.state[kind].get(join);
    this.state[kind].set(join, value);
    this.emit('signal', { kind, join, value, previous, changed: previous !== value });
  }

  write(buffer) {
    if (!this.connected || !this.socket) {
      throw new Error('Not connected to the Crestron processor');
    }
    this.socket.write(buffer);
  }

  sendDigital(join, value) {
    this.write(encodeDigital(join, value));
  }

  sendAnalog(join, value) {
    this.write(encodeAnalog(join, value));
  }

  sendSerial(join, text) {
    this.write(encodeSerial(join, text));
  }

  /** Press and release a digital join, like a touch panel button. */
  async pulse(join) {
    this.sendDigital(join, true);
    await new Promise((resolve) => setTimeout(resolve, PULSE_MS));
    // The link may have dropped meanwhile: the release is then moot.
    if (this.connected) this.sendDigital(join, false);
  }
}
