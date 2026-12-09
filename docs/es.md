# Crestron

Controle su sistema Crestron desde Gladys Assistant, a través de la red local.

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **Crestron** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene:

- la **dirección del procesador** y el **puerto TCP** (50001 por defecto) del procesador de control Crestron;
- las listas de dispositivos, una entrada por dispositivo con el formato `Nombre:join`, separadas por comas (véase abajo).

**Probar la conexión** comprueba el enlace. La integración se reconecta sola si el procesador se reinicia.

## Programa Crestron

La integración habla en local con el procesador, sin nube. En su programa SIMPL, conecte un símbolo **XSIG** a un símbolo **servidor TCP/IP** (puerto 50001) y envíe allí las señales que quiera compartir. Los joins se numeran desde 1: _digitales_ (on/off), _analógicos_ (0 a 65535), _serie_ (texto).

## Dispositivos

| Lista             | Entrada                            | Resultado                                    |
| ----------------- | ---------------------------------- | -------------------------------------------- |
| Luces             | `Nombre:joinEncendido[:joinNivel]` | luz on/off, regulable con un join analógico  |
| Interruptores     | `Nombre:join`                      | on/off (relé, interruptor)                   |
| Sensores binarios | `Nombre:join`                      | estado de solo lectura (contacto, presencia) |
| Persianas         | `Nombre:join`                      | posición de 0 a 100 % en un join analógico   |

Ejemplo: `Salón:11:1, Cocina:12`. Las entradas ilegibles se ignoran y se registran. Los joins identifican los dispositivos: renombrar uno conserva su historial.

## Escenas y paneles

**Disparadores**: _Join digital modificado_ (filtro por join y estado) y _Conexión con el procesador modificada_.

**Acciones**: _Pulsar un botón Crestron_ (pulso), _Fijar un join digital_, _Fijar un join analógico_ (0 a 65535) y _Enviar un texto a un join serie_.

**Widget**: _Procesador Crestron_ muestra el estado de la conexión, la dirección y el número de dispositivos, con un botón **Reconectar**.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-crestron/issues).
