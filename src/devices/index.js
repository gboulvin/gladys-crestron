// -----------------------------------------------------------------------------
// Devices: Crestron has no discovery, the installer maps the joins of the
// program in the configuration (see src/config.js) and each mapped join set
// becomes one Gladys device:
//   - light  : on/off (digital join) + optional brightness (analog join);
//   - switch : on/off (digital join), e.g. a relay, a scene toggle;
//   - sensor : read-only binary state (digital join), e.g. a contact;
//   - shade  : position 0-100 % (analog join).
// Analog joins are 16-bit on the Crestron side (0-65535), percent in Gladys.
//
// The external_id is built from the JOIN number, the one stable identifier a
// Crestron program offers: renaming a device in the config keeps its history.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { MAX_ANALOG } from '../xsig.js';

const FEATURE = { ON_OFF: 'on-off', LEVEL: 'level' };

export const percentToAnalog = (percent) =>
  Math.round((Math.max(0, Math.min(100, percent)) * MAX_ANALOG) / 100);
export const analogToPercent = (value) => Math.round((value * 100) / MAX_ANALOG);

function platformId(spec) {
  return spec.kind === 'shade' ? `a${spec.analog}` : `d${spec.digital}`;
}

const onOffFeature = (ids, category, type, readOnly) => ({
  name: 'On/Off',
  external_id: ids.feature(FEATURE.ON_OFF),
  category,
  type,
  min: 0,
  max: 1,
  read_only: readOnly,
  has_feedback: true,
  keep_history: true,
});

const levelFeature = (ids, category, type) => ({
  name: 'Level',
  external_id: ids.feature(FEATURE.LEVEL),
  category,
  type,
  unit: DEVICE_FEATURE_UNITS.PERCENT,
  min: 0,
  max: 100,
  read_only: false,
  has_feedback: true,
  keep_history: true,
});

/** Gladys device payload of one configured spec. */
export function buildDevice(gladys, spec) {
  const ids = gladys.externalIds(spec.kind, platformId(spec));
  const features = [];
  if (spec.kind === 'light') {
    features.push(
      onOffFeature(ids, DEVICE_FEATURE_CATEGORIES.LIGHT, DEVICE_FEATURE_TYPES.LIGHT.BINARY, false),
    );
    if (spec.analog) {
      features.push(
        levelFeature(ids, DEVICE_FEATURE_CATEGORIES.LIGHT, DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS),
      );
    }
  } else if (spec.kind === 'switch' || spec.kind === 'sensor') {
    features.push(
      onOffFeature(
        ids,
        DEVICE_FEATURE_CATEGORIES.SWITCH,
        DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        spec.kind === 'sensor',
      ),
    );
  } else {
    features.push(
      levelFeature(ids, DEVICE_FEATURE_CATEGORIES.SHUTTER, DEVICE_FEATURE_TYPES.SHUTTER.POSITION),
    );
  }
  return { name: spec.name, external_id: ids.device, features };
}

export function buildDiscoveredDevices(gladys, config) {
  return config.devices.map((spec) => buildDevice(gladys, spec));
}

/** The configured spec owning a Gladys device, from its external_id. */
export function findSpec(gladys, config, externalId) {
  return config.devices.find(
    (spec) => gladys.externalIds(spec.kind, platformId(spec)).device === externalId,
  );
}

/**
 * What a signal received from the processor means for Gladys: the states to
 * publish, `{ external_id, state }`. A signal on a join no device uses gives [].
 */
export function statesFromSignal(gladys, config, { kind, join, value }) {
  const states = [];
  for (const spec of config.devices) {
    const ids = gladys.externalIds(spec.kind, platformId(spec));
    if (kind === 'digital' && spec.digital === join) {
      states.push({ external_id: ids.feature(FEATURE.ON_OFF), state: value ? 1 : 0 });
    } else if (kind === 'analog' && spec.analog === join) {
      states.push({ external_id: ids.feature(FEATURE.LEVEL), state: analogToPercent(value) });
    }
  }
  return states;
}

/** The states already known (the processor sends them on connection). */
export function currentStates(gladys, config, client) {
  const states = [];
  for (const kind of ['digital', 'analog']) {
    for (const [join, value] of client.state[kind]) {
      states.push(...statesFromSignal(gladys, config, { kind, join, value }));
    }
  }
  return states;
}

/** Run a command of the user on a feature of a configured device. */
export async function setValue(gladys, { config, client, device, feature, value }) {
  const spec = findSpec(gladys, config, device.external_id);
  if (!spec) {
    throw new Error(`Unknown device ${device.external_id}`);
  }
  const ids = gladys.externalIds(spec.kind, platformId(spec));
  if (feature.external_id === ids.feature(FEATURE.ON_OFF) && spec.kind !== 'sensor') {
    client.sendDigital(spec.digital, value === 1);
    // Optimistic: the processor's feedback, when it comes, has the last word.
    await gladys.publishState(feature.external_id, value === 1 ? 1 : 0);
    return;
  }
  if (feature.external_id === ids.feature(FEATURE.LEVEL)) {
    const percent = Math.max(0, Math.min(100, Number(value)));
    client.sendAnalog(spec.analog, percentToAnalog(percent));
    await gladys.publishState(feature.external_id, percent);
    return;
  }
  throw new Error(`Feature ${feature.external_id} cannot be controlled`);
}
