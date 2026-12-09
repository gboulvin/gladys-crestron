# Crestron

Steuern Sie Ihr Crestron-System über Ihr lokales Netzwerk mit Gladys Assistant.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Crestron** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und tragen Sie ein:

- **Adresse des Prozessors** und **TCP-Port** (standardmäßig 50001) des Crestron-Steuerprozessors;
- die Geräte­listen, ein Eintrag pro Gerät im Format `Name:Join`, durch Kommas getrennt (siehe unten).

**Verbindung testen** prüft die Verbindung. Die Integration verbindet sich selbst neu, wenn der Prozessor neu startet.

## Crestron-Programm

Die Integration spricht lokal mit dem Prozessor, ohne Cloud. Verbinden Sie in Ihrem SIMPL-Programm ein **XSIG**-Symbol mit einem **TCP/IP-Server**-Symbol (Port 50001) und leiten Sie die gewünschten Signale dorthin. Joins sind ab 1 nummeriert: _digital_ (Ein/Aus), _analog_ (0 bis 65535), _seriell_ (Text).

## Geräte

| Liste           | Eintrag                             | Ergebnis                                        |
| --------------- | ----------------------------------- | ----------------------------------------------- |
| Lichter         | `Name:EinAusJoin[:HelligkeitsJoin]` | Licht Ein/Aus, dimmbar über einen analogen Join |
| Schalter        | `Name:Join`                         | Ein/Aus (Relais, Umschalter)                    |
| Binäre Sensoren | `Name:Join`                         | Zustand nur lesbar (Kontakt, Anwesenheit)       |
| Rollläden       | `Name:Join`                         | Position 0 bis 100 % über einen analogen Join   |

Beispiel: `Wohnzimmer:11:1, Küche:12`. Nicht lesbare Einträge werden ignoriert und protokolliert. Die Joins identifizieren die Geräte: Beim Umbenennen bleibt der Verlauf erhalten.

## Szenen und Dashboards

**Auslöser**: _Digitaler Join geändert_ (Filter nach Join und Zustand) und _Prozessorverbindung geändert_.

**Aktionen**: _Crestron-Taste drücken_ (Impuls), _Digitalen Join setzen_, _Analogen Join setzen_ (0 bis 65535) und _Text an seriellen Join senden_.

**Widget**: _Crestron-Prozessor_ zeigt Verbindungsstatus, Adresse und Geräteanzahl mit der Taste **Neu verbinden**.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-crestron/issues).
