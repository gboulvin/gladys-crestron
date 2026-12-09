// -----------------------------------------------------------------------------
// Scene triggers and actions (manifest `scene_triggers` / `scene_actions`).
//
// Triggers say "this happened": a digital join changed, the processor link went
// up or down. They are fired from the signals the client receives (index.js).
// Actions are what a scene asks of the processor: press a button, set a join,
// send a text. Never fire a trigger as a consequence of an action: the
// processor's own feedback does it, and a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

// Keys are forever: scenes store them.
export const DIGITAL_CHANGED_TRIGGER = 'digital_changed';
export const CONNECTION_CHANGED_TRIGGER = 'connection_changed';
export const SCENE_TRIGGER_KEYS = [DIGITAL_CHANGED_TRIGGER, CONNECTION_CHANGED_TRIGGER];

/**
 * Fire `digital_changed` for a digital signal whose value really changed. The
 * first value received after a connection (nothing known before) is the
 * initial state, not an event.
 */
export async function fireSignalTrigger(gladys, { kind, join, value, previous }) {
  if (kind !== 'digital' || previous === undefined || previous === value) {
    return false;
  }
  await gladys.publishSceneEvent(DIGITAL_CHANGED_TRIGGER, { join, state: value ? 'on' : 'off' });
  return true;
}

export async function fireConnectionTrigger(gladys, connected) {
  await gladys.publishSceneEvent(CONNECTION_CHANGED_TRIGGER, {
    state: connected ? 'connected' : 'disconnected',
  });
}

const sentOutput = { sent: true };

const join = (value) => {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    throw new Error(`Invalid join: ${value}`);
  }
  return number;
};

export const SCENE_ACTIONS = {
  async press_button(gladys, { fields, client }) {
    logger.info(`Scene action press_button <- join ${fields.join}`);
    await client.pulse(join(fields.join));
    return sentOutput;
  },

  async set_digital(gladys, { fields, client }) {
    logger.info(`Scene action set_digital <- join ${fields.join} = ${fields.state}`);
    client.sendDigital(join(fields.join), fields.state === 'on');
    return sentOutput;
  },

  async set_analog(gladys, { fields, client }) {
    logger.info(`Scene action set_analog <- join ${fields.join} = ${fields.value}`);
    const value = Number(fields.value);
    if (!Number.isFinite(value)) {
      throw new Error(`Invalid value: ${fields.value}`);
    }
    client.sendAnalog(join(fields.join), value);
    return sentOutput;
  },

  async send_text(gladys, { fields, client }) {
    // The text itself may be private (a code, a name): log the join only.
    logger.info(`Scene action send_text <- join ${fields.join}`);
    client.sendSerial(join(fields.join), String(fields.text ?? ''));
    return sentOutput;
  },
};
