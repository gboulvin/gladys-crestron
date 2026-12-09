import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ACTIONS } from '../src/actions.js';
import { normalizeConfig } from '../src/config.js';
import { PROCESSOR_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';

const gladys = createFakeGladys();
const widget = WIDGETS[PROCESSOR_STATUS_WIDGET];
const config = normalizeConfig({ host: 'h', lights: 'A:1' });

test('the content is valid, connected or not', async () => {
  for (const connected of [true, false]) {
    const content = await widget.get(gladys, { config, client: { connected } });
    assert.deepEqual(validateWidgetContent(content), []);
    const status = content.components.find((c) => c.type === 'status');
    assert.equal(status.items[0].color, connected ? 'success' : 'danger');
  }
});

test('the content is valid without a host', async () => {
  const content = await widget.get(gladys, {
    config: normalizeConfig(),
    client: { connected: false },
  });
  assert.deepEqual(validateWidgetContent(content), []);
});

test('the reconnect button reconnects the client and answers a toast', async () => {
  let reconnected = 0;
  const client = { reconnect: () => (reconnected += 1) };
  const content = await widget.get(gladys, { config, client: { connected: true } });
  const { action } = content.components.find((c) => c.type === 'button');
  const toast = await widget.action(gladys, { actionKey: action.key, client });
  assert.equal(reconnected, 1);
  assert.ok(toast.en.length <= 200);
});

test('an unknown widget action fails', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'nope', client: {} }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});

test('test_connection reports the three states', async () => {
  const run = (cfg, connected) =>
    ACTIONS.test_connection(gladys, { config: cfg, client: { connected } });
  assert.match((await run(normalizeConfig(), false)).en, /address/);
  assert.match((await run(config, true)).en, /^Connected/);
  assert.match((await run(config, false)).en, /^Not connected/);
});
