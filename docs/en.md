# Crestron

Control your Crestron system from Gladys Assistant, over your local network.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Crestron** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **Processor address** and **TCP port** (50001 by default) of the Crestron control processor;
- the device lists, one entry per device as `Name:join`, separated by commas (see below).

Use **Test the connection** to check the link. The integration reconnects by itself if the processor restarts.

## Crestron program

The integration talks to the processor locally, with no cloud. In your SIMPL program, connect an **XSIG** symbol to a **TCP/IP Server** symbol (port 50001) and route the signals you want to share to it. Joins are numbered from 1: _digital_ joins are on/off, _analog_ joins are 0 to 65535, _serial_ joins are text.

## Devices

| List           | Entry                        | Result                                     |
| -------------- | ---------------------------- | ------------------------------------------ |
| Lights         | `Name:onOffJoin[:levelJoin]` | on/off light, dimmable with an analog join |
| Switches       | `Name:join`                  | on/off (relay, toggle)                     |
| Binary sensors | `Name:join`                  | read-only state (contact, presence)        |
| Shades         | `Name:join`                  | position 0 to 100 % on an analog join      |

Example: `Living room:11:1, Kitchen:12`. Entries that cannot be read are ignored and logged. Joins identify the devices: renaming one keeps its history.

## Scenes and dashboards

**Triggers**: _Digital join changed_ (filter by join and state) and _Processor connection changed_.

**Actions**: _Press a Crestron button_ (pulse), _Set a digital join_, _Set an analog join_ (0 to 65535) and _Send a text to a serial join_.

**Widget**: _Crestron processor_ shows the connection state, the address and the number of devices, with a **Reconnect** button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-crestron/issues).
