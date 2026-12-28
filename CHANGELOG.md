# Changelog

All notable changes to this project will be documented in this file.

This project follows semantic versioning.

## [0.4.16] - 2026-12-29

### Changed

- Pin Pi SDK development dependencies to 1.10.0 and refresh the health-check baseline, README install pin, and Pi SDK verification report.

## [0.4.15] - 2026-12-07

### Changed

- Drop `@earendil-works/pi-ai`, `@earendil-works/pi-tui` and `typebox` from `peerDependencies`: no shipped file imports them, so `pi install` no longer reports unmet peers for this extension. The four Pi SDK pins and `typebox` stay in `devDependencies` for the smoke.

### Added

- Guard test deriving both sides from source: every peer dependency must be imported by a file listed in `package.json` `files`, and every shipped `@earendil-works/*` import must have a matching peer dependency.

## [0.4.14] - 2026-12-07

### Changed

- Derive the accepted thinking-level list from the SDK `ThinkingLevel` type via an exhaustiveness map, so an SDK level addition fails typecheck instead of silently dropping a stored ref; add a round-trip test over the derived list.

## [0.4.13] - 2026-11-17

### Changed

- Pin Pi SDK development dependencies to 1.5.2 and refresh the health-check baseline, README install pin, and Pi SDK verification report.

## [0.4.12] - 2026-11-07

### Changed

- Pin Pi SDK development dependencies to 1.5.0 and verify sticky model behavior against the real Pi host.

## [0.4.11] - 2026-11-05

### Changed

- Pin Pi SDK development dependencies to 1.4.0 and derive smoke expectations from the manifest pins.

## [0.4.10] - 2026-10-16

### Changed

- Pin Pi SDK development dependencies to 1.2.0 and verify sticky model behavior against the real Pi host.

## [0.4.9] - 2026-10-12

### Changed

- Pin Pi SDK development dependencies to 1.1.0 and verify sticky model behavior against the real Pi host.

## [0.4.8] - 2026-09-30

### Changed

- Update `@earendil-works/pi-*` dependencies to `0.99.1`.

## [0.4.7] - 2026-09-27

- chore: periodic patch bump after 7+ days without npm publish





All notable changes to this project will be documented in this file.

This project follows semantic versioning.
## [0.4.6] - 2026-09-28

- chore: periodic patch bump after 7+ days without npm publish
## [0.4.5] - 2026-09-28

- chore: periodic patch bump after 7+ days without npm publish
## [0.4.4] - 2026-09-28

- chore: periodic patch bump after 7+ days without npm publish
## [0.4.3] - 2026-09-28

- chore: periodic patch bump after 7+ days without npm publish
## [0.4.2] - 2026-08-22

### Changed

- Merge the 2026-08-22 managed OSS dependency and maintenance PR batch.

### Added

- Persist the selected thinking level alongside the model across `/new`, `/resume`, and `/fork`.

### Changed

- Store sticky model state per session file instead of sharing one process-wide model.
- Inherit only the previous session model for `/new` and `/fork`, and restore the target session model for `/resume`.
- Clear only the current session state on Ctrl+C or session shutdown.
- Bump package version to `0.4.0` for the next minor release.
## [0.2.2] - 2026-07-04

### Added

- Add `session_shutdown` handler to clear sticky model state on session exit.
- Add Buy Me a Coffee sponsor button to README and native GitHub funding link via `.github/FUNDING.yml`.

### Changed

- Align package metadata with `pi-extension-template` 0.80.x baseline: add `@earendil-works/pi-agent-core` peer dependency, pin Pi devDependencies to `^0.80.6`, and add `protobufjs` override.
- Guard all `ctx.ui` calls with `ctx.hasUI` for headless/RPC sessions.
## [0.2.1] - 2026-06-27

### Changed

- README aligned with the current Pi OSS extension template: npm version/downloads badges, shipped `Package contents`, and explicit `npm pack --dry-run` guidance via `npm run pack:check`.
## [0.2.0] - 2026-06-08

### Added

- Initial pi-sticky-model implementation:
  - `lib/sticky-model.ts` — process-scoped global state for model persistence
  - `extensions/index.ts` — `model_select` and `session_start` event hooks
  - Model selection persists across `/new`, `/resume`, `/fork`
  - Model resets to `settings.json` default on Ctrl+C / process exit
## Unreleased

### Changed

- Show the sticky thinking level in the status bar: `sticky: <provider>/<model> (thinking: <level>)` whenever the stored ref carries one, refreshed by `model_select`, `thinking_level_select`, and the successful `session_start` restore. A ref without a thinking level keeps the model-only text.
