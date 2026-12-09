// Manifest `actions`: buttons of the Configuration screen.

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const ACTIONS = {
  /** Say whether the processor link is up, and why not when it is not. */
  async test_connection(gladys, { config, client }) {
    if (!config.host) {
      return text(
        'Enter the processor address first.',
        "Renseignez d'abord l'adresse du processeur.",
        'Geben Sie zuerst die Adresse des Prozessors ein.',
        'Introduzca primero la dirección del procesador.',
      );
    }
    if (client.connected) {
      return text(
        `Connected to ${config.host}:${config.port}.`,
        `Connecté à ${config.host}:${config.port}.`,
        `Verbunden mit ${config.host}:${config.port}.`,
        `Conectado a ${config.host}:${config.port}.`,
      );
    }
    return text(
      `Not connected to ${config.host}:${config.port}: check the address, the port and the TCP server of the Crestron program.`,
      `Non connecté à ${config.host}:${config.port} : vérifiez l'adresse, le port et le serveur TCP du programme Crestron.`,
      `Nicht verbunden mit ${config.host}:${config.port}: Adresse, Port und TCP-Server des Crestron-Programms prüfen.`,
      `Sin conexión con ${config.host}:${config.port}: compruebe la dirección, el puerto y el servidor TCP del programa Crestron.`,
    );
  },
};
