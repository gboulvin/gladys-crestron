import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, normalizeConfig, parseDeviceList } from '../src/config.js';

test('defaults apply to an empty config', () => {
  const config = normalizeConfig();
  assert.equal(config.host, '');
  assert.equal(config.port, DEFAULT_CONFIG.port);
  assert.deepEqual(config.devices, []);
});

test('a light list gives digital and optional analog joins', () => {
  const { devices, errors } = parseDeviceList('light', 'Living room:11:1, Kitchen:12');
  assert.deepEqual(errors, []);
  assert.deepEqual(devices, [
    { kind: 'light', name: 'Living room', digital: 11, analog: 1 },
    { kind: 'light', name: 'Kitchen', digital: 12, analog: undefined },
  ]);
});

test('a shade has one analog join', () => {
  assert.deepEqual(parseDeviceList('shade', 'Bedroom:5').devices, [
    { kind: 'shade', name: 'Bedroom', analog: 5 },
  ]);
});

test('invalid entries are reported, valid ones kept', () => {
  const { devices, errors } = parseDeviceList(
    'switch',
    'Pump:21; :3; Fan; Bad:abc; Big:99999; Two:1:2',
  );
  assert.equal(devices.length, 1);
  assert.deepEqual(errors, [':3', 'Fan', 'Bad:abc', 'Big:99999', 'Two:1:2']);
});

test('normalizeConfig parses every list and the port', () => {
  const config = normalizeConfig({
    host: ' 10.0.0.5 ',
    port: '50002',
    lights: 'A:1',
    switches: 'B:2',
    sensors: 'C:3',
    shades: 'D:4',
  });
  assert.equal(config.host, '10.0.0.5');
  assert.equal(config.port, 50002);
  assert.deepEqual(
    config.devices.map((d) => d.kind),
    ['light', 'switch', 'sensor', 'shade'],
  );
  assert.equal(normalizeConfig({ port: 'x' }).port, DEFAULT_CONFIG.port);
});
