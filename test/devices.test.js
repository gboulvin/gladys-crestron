import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  analogToPercent,
  buildDiscoveredDevices,
  currentStates,
  findSpec,
  percentToAnalog,
  setValue,
  statesFromSignal,
} from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';

const config = normalizeConfig({
  host: 'crestron.local',
  lights: 'Lamp:11:1, Hall:12',
  switches: 'Pump:21',
  sensors: 'Door:31',
  shades: 'Shade:5',
});

// A client stub that records what is sent.
const fakeClient = () => ({
  sent: [],
  state: { digital: new Map(), analog: new Map(), serial: new Map() },
  sendDigital(join, value) {
    this.sent.push(['digital', join, value]);
  },
  sendAnalog(join, value) {
    this.sent.push(['analog', join, value]);
  },
});

test('Gladys accepts the discovery payload', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 5);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('lights carry a brightness only with an analog join; sensors are read-only', () => {
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, config);
  const byName = Object.fromEntries(devices.map((d) => [d.name, d]));
  assert.equal(byName.Lamp.features.length, 2);
  assert.equal(byName.Hall.features.length, 1);
  assert.equal(byName.Door.features[0].read_only, true);
  assert.equal(byName.Pump.features[0].read_only, false);
});

test('external ids come from the join, not from the name', () => {
  const gladys = createFakeGladys();
  const renamed = normalizeConfig({ lights: 'Renamed:11:1' });
  const [before] = buildDiscoveredDevices(gladys, normalizeConfig({ lights: 'Lamp:11:1' }));
  const [after] = buildDiscoveredDevices(gladys, renamed);
  assert.equal(before.external_id, after.external_id);
});

test('analog scaling is 0-65535 <-> 0-100 %', () => {
  assert.equal(percentToAnalog(100), 65535);
  assert.equal(percentToAnalog(0), 0);
  assert.equal(percentToAnalog(150), 65535);
  assert.equal(analogToPercent(65535), 100);
  assert.equal(analogToPercent(32768), 50);
});

test('signals become states of the devices mapped on the join', () => {
  const gladys = createFakeGladys();
  const states = statesFromSignal(gladys, config, { kind: 'digital', join: 11, value: true });
  assert.equal(states.length, 1);
  assert.equal(states[0].state, 1);
  assert.match(states[0].external_id, /light:d11:on-off$/);
  const level = statesFromSignal(gladys, config, { kind: 'analog', join: 1, value: 65535 });
  assert.equal(level[0].state, 100);
  assert.deepEqual(
    statesFromSignal(gladys, config, { kind: 'digital', join: 999, value: true }),
    [],
  );
  assert.deepEqual(statesFromSignal(gladys, config, { kind: 'serial', join: 11, value: 'x' }), []);
});

test('currentStates replays what the processor already sent', () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  client.state.digital.set(21, true);
  client.state.analog.set(5, 0);
  assert.equal(currentStates(gladys, config, client).length, 2);
});

test('a command on a switch is sent as a digital join and published', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  const [device] = buildDiscoveredDevices(gladys, normalizeConfig({ switches: 'Pump:21' }));
  const feature = device.features[0];
  await setValue(gladys, {
    config: normalizeConfig({ switches: 'Pump:21' }),
    client,
    device,
    feature,
    value: 1,
  });
  assert.deepEqual(client.sent, [['digital', 21, true]]);
  assert.equal(gladys.fake.states.at(-1).state, 1);
});

test('a brightness command is scaled to the analog join', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  const device = buildDiscoveredDevices(gladys, config).find((d) => d.name === 'Lamp');
  await setValue(gladys, { config, client, device, feature: device.features[1], value: 50 });
  assert.deepEqual(client.sent, [['analog', 1, percentToAnalog(50)]]);
  assert.equal(gladys.fake.states.at(-1).state, 50);
});

test('commands on a sensor or an unknown device are refused', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  const door = buildDiscoveredDevices(gladys, config).find((d) => d.name === 'Door');
  await assert.rejects(
    setValue(gladys, { config, client, device: door, feature: door.features[0], value: 1 }),
    /cannot be controlled/,
  );
  await assert.rejects(
    setValue(gladys, { config, client, device: { external_id: 'nope' }, feature: {}, value: 1 }),
    /Unknown device/,
  );
  assert.equal(client.sent.length, 0);
  assert.equal(findSpec(gladys, config, 'nope'), undefined);
});
