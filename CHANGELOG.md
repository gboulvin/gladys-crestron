# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-09

### Added

- First version of the Crestron integration, created from the Gladys JavaScript template.
- Local connection to a Crestron control processor (XSIG over a TCP/IP server), with automatic reconnection.
- Lights (on/off and level), switches, binary sensors and shades, mapped from join numbers in the configuration.
- Scene triggers (digital join changed, processor connection changed) and scene actions (press a button, set a digital or analog join, send a text).
- Dashboard widget showing the processor connection, with a reconnect button.
- Descriptions and texts in English, French, German and Spanish, documentation in the four languages and a cover image.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demo devices, the Open-Meteo weather example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-crestron/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-crestron/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-crestron/releases/tag/v1.1.0
