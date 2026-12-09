// -----------------------------------------------------------------------------
// Entry point of the Crestron integration: SDK wiring only. The protocol lives
// in src/xsig.js and src/crestron.js, the devices in src/devices/.
// Handlers are registered BEFORE connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './src/actions.js';
import { normalizeConfig } from './src/config.js';
import { CrestronClient } from './src/crestron.js';
import {
  buildDiscoveredDevices,
  currentStates,
  setValue,
  statesFromSignal,
} from './src/devices/index.js';
import { SCENE_ACTIONS, fireConnectionTrigger, fireSignalTrigger } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const client = new CrestronClient();
let config = normalizeConfig();

const safely = (label, promise) =>
  Promise.resolve(promise).catch((err) => logger.error(`${label} failed`, err));

// Publish the devices and connect the client to the configured processor.
async function applyConfig(raw) {
  config = normalizeConfig(raw);
  for (const entry of config.errors) {
    logger.warn(`Ignored invalid device entry: "${entry}"`);
  }
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  client.start(config.host, config.port);
  if (!config.host) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter the address of the Crestron processor.',
      fr: "Renseignez l'adresse du processeur Crestron.",
      de: 'Geben Sie die Adresse des Crestron-Prozessors ein.',
      es: 'Introduzca la dirección del procesador Crestron.',
    });
  }
  refreshWidgets(gladys);
}

// --- Processor events --------------------------------------------------------
client.on('connected', () => {
  safely('setConnectionStatus', gladys.setConnectionStatus(true));
  safely('connection trigger', fireConnectionTrigger(gladys, true));
  refreshWidgets(gladys);
});

client.on('disconnected', () => {
  safely(
    'setConnectionStatus',
    gladys.setConnectionStatus(false, {
      en: 'Cannot reach the Crestron processor, retrying.',
      fr: 'Processeur Crestron injoignable, nouvelle tentative en cours.',
      de: 'Crestron-Prozessor nicht erreichbar, neuer Versuch läuft.',
      es: 'Procesador Crestron inaccesible, reintentando.',
    }),
  );
  safely('connection trigger', fireConnectionTrigger(gladys, false));
  refreshWidgets(gladys);
});

client.on('signal', (signal) => {
  for (const state of statesFromSignal(gladys, config, signal)) {
    safely('publishState', gladys.publishState(state.external_id, state.state));
  }
  safely('scene trigger', fireSignalTrigger(gladys, signal));
});

// --- Gladys handlers ---------------------------------------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the configured devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await setValue(gladys, { config, client, device, feature, value });
});

for (const [actionKey, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(actionKey, () => handler(gladys, { config, client }));
}

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, client }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, client }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config, client }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  await applyConfig(newConfig);
});

gladys.on('connected', async () => {
  try {
    await applyConfig(await gladys.getConfig());
    // Values already received from the processor (the Gladys link may be newer).
    for (const state of currentStates(gladys, config, client)) {
      await gladys.publishState(state.external_id, state.state);
    }
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, prüfen Sie die Protokolle der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  client.stop();
});

logger.info('Starting the Crestron integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
