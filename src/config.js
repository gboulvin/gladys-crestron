// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. This module gives defaults and parses the join lists, so the
// rest of the code never deals with `undefined` or raw strings.
// -----------------------------------------------------------------------------

import { MAX_JOIN } from './xsig.js';

// MUST stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  host: '',
  port: 50001,
};

// How the four device lists of the config map to a device kind.
export const LIST_KEYS = {
  light: 'lights',
  switch: 'switches',
  sensor: 'sensors',
  shade: 'shades',
};

/**
 * Parse a list such as "Living room:11:1, Kitchen:12" into
 * `[{ name, digital, analog }]`. Each entry is `name:join[:join]`; what the
 * joins mean depends on the kind:
 *   - light  : digital join (on/off) then optional analog join (level);
 *   - switch / sensor : one digital join;
 *   - shade  : one analog join (position, 0-100 %).
 * Invalid entries are reported in `errors` instead of failing the whole list.
 */
export function parseDeviceList(kind, raw) {
  const devices = [];
  const errors = [];
  for (const entry of String(raw ?? '')
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)) {
    const parts = entry.split(':').map((part) => part.trim());
    const name = parts[0];
    const joins = parts.slice(1).map(Number);
    const maxJoins = kind === 'light' ? 2 : 1;
    const valid =
      name &&
      joins.length >= 1 &&
      joins.length <= maxJoins &&
      joins.every((j) => Number.isInteger(j) && j >= 1 && j <= MAX_JOIN);
    if (!valid) {
      errors.push(entry);
      continue;
    }
    devices.push(
      kind === 'shade'
        ? { kind, name, analog: joins[0] }
        : { kind, name, digital: joins[0], analog: joins[1] },
    );
  }
  return { devices, errors };
}

/**
 * Merge the user config with the defaults and parse the device lists into
 * `config.devices`. `config.errors` lists the entries that were ignored.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const port = Number(raw.port ?? DEFAULT_CONFIG.port);
  const devices = [];
  const errors = [];
  for (const [kind, key] of Object.entries(LIST_KEYS)) {
    const parsed = parseDeviceList(kind, raw[key]);
    devices.push(...parsed.devices);
    errors.push(...parsed.errors);
  }
  return {
    host: String(raw.host ?? DEFAULT_CONFIG.host).trim(),
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_CONFIG.port,
    devices,
    errors,
  };
}
