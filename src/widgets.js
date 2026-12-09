// -----------------------------------------------------------------------------
// Dashboard widget: the state of the link with the Crestron processor.
// Computed rows are served from the core cache until the TTL or a nudge
// (`refreshWidgets`, called on every connection change).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const PROCESSOR_STATUS_WIDGET = 'processor_status';

const ACTIONS = { RECONNECT: 'reconnect' };

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const WIDGETS = {
  [PROCESSOR_STATUS_WIDGET]: {
    async get(gladys, { config, client }) {
      logger.debug(`onWidgetGet <- ${PROCESSOR_STATUS_WIDGET}`);
      const connected = client.connected;
      return {
        ttl_seconds: 300,
        components: [
          {
            type: 'status',
            items: [
              {
                label: text('Processor', 'Processeur', 'Prozessor', 'Procesador'),
                icon: 'wifi',
                value: connected
                  ? text('Connected', 'Connecté', 'Verbunden', 'Conectado')
                  : text('Disconnected', 'Déconnecté', 'Getrennt', 'Desconectado'),
                color: connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
              },
              {
                label: text('Address', 'Adresse', 'Adresse', 'Dirección'),
                icon: 'server',
                value: config.host ? `${config.host}:${config.port}` : '-',
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: text('Devices', 'Appareils', 'Geräte', 'Dispositivos'),
                icon: 'cpu',
                value: String(config.devices.length),
                color: WIDGET_COLORS.NEUTRAL,
              },
            ],
          },
          {
            type: 'button',
            label: text('Reconnect', 'Reconnecter', 'Neu verbinden', 'Reconectar'),
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.RECONNECT },
          },
        ],
      };
    },

    async action(gladys, { actionKey, client }) {
      logger.info(`onWidgetAction <- ${PROCESSOR_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.RECONNECT) {
        client.reconnect();
        return text(
          'Reconnecting to the processor.',
          'Reconnexion au processeur.',
          'Verbindung zum Prozessor wird neu aufgebaut.',
          'Reconectando con el procesador.',
        );
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
