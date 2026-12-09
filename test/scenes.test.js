import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  CONNECTION_CHANGED_TRIGGER,
  DIGITAL_CHANGED_TRIGGER,
  SCENE_ACTIONS,
  fireConnectionTrigger,
  fireSignalTrigger,
} from '../src/scenes.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

const fakeClient = () => ({
  sent: [],
  sendDigital(join, value) {
    this.sent.push(['digital', join, value]);
  },
  sendAnalog(join, value) {
    this.sent.push(['analog', join, value]);
  },
  sendSerial(join, text) {
    this.sent.push(['serial', join, text]);
  },
  async pulse(join) {
    this.sent.push(['pulse', join]);
  },
});

test('a real change of a digital join fires digital_changed', async () => {
  const gladys = createFakeGladys();
  assert.equal(
    await fireSignalTrigger(gladys, { kind: 'digital', join: 4, value: true, previous: false }),
    true,
  );
  assert.deepEqual(gladys.fake.sceneEvents, [
    { key: DIGITAL_CHANGED_TRIGGER, data: { join: 4, state: 'on' } },
  ]);
});

test('initial values, repeats and analog/serial signals fire nothing', async () => {
  const gladys = createFakeGladys();
  for (const signal of [
    { kind: 'digital', join: 4, value: true, previous: undefined },
    { kind: 'digital', join: 4, value: true, previous: true },
    { kind: 'analog', join: 4, value: 5, previous: 4 },
    { kind: 'serial', join: 4, value: 'a', previous: 'b' },
  ]) {
    assert.equal(await fireSignalTrigger(gladys, signal), false);
  }
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('connection_changed carries the new state', async () => {
  const gladys = createFakeGladys();
  await fireConnectionTrigger(gladys, false);
  assert.deepEqual(gladys.fake.sceneEvents, [
    { key: CONNECTION_CHANGED_TRIGGER, data: { state: 'disconnected' } },
  ]);
});

test('trigger data only carries keys the manifest declares', async () => {
  const gladys = createFakeGladys();
  await fireSignalTrigger(gladys, { kind: 'digital', join: 1, value: true, previous: false });
  await fireConnectionTrigger(gladys, true);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [k, v] of Object.entries(data)) {
      assert.ok(declared.includes(k), `data.${k} is not declared`);
      assert.notEqual(typeof v, 'object');
    }
  }
});

test('the scene actions drive the processor and return their outputs', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  const run = (key, fields) => SCENE_ACTIONS[key](gladys, { fields, client });
  assert.deepEqual(await run('press_button', { join: 9 }), { sent: true });
  await run('set_digital', { join: 2, state: 'on' });
  await run('set_digital', { join: 2, state: 'off' });
  await run('set_analog', { join: 3, value: 1000 });
  await run('send_text', { join: 4, text: 'hello' });
  assert.deepEqual(client.sent, [
    ['pulse', 9],
    ['digital', 2, true],
    ['digital', 2, false],
    ['analog', 3, 1000],
    ['serial', 4, 'hello'],
  ]);
});

test('invalid fields make the action fail', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  await assert.rejects(
    SCENE_ACTIONS.press_button(gladys, { fields: { join: 0 }, client }),
    /Invalid join/,
  );
  await assert.rejects(
    SCENE_ACTIONS.set_analog(gladys, { fields: { join: 1, value: 'x' }, client }),
    /Invalid value/,
  );
});

test('every action output is declared in the manifest', async () => {
  const gladys = createFakeGladys();
  for (const action of manifest.scene_actions) {
    const out = await SCENE_ACTIONS[action.key](gladys, {
      fields: { join: 1, state: 'on', value: 1, text: 't' },
      client: fakeClient(),
    });
    assert.deepEqual(Object.keys(out), keysOf(action.outputs));
  }
});
