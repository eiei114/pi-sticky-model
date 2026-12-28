# Maintenance health check (2026-W45)

Compatibility verification for `pi-sticky-model@0.4.16` with Pi SDK 1.10.0.

## Package completeness (pi-extension-template policy)

| Item | Status | Notes |
|------|--------|-------|
| `SECURITY.md` | ✅ | Vulnerability reporting policy present |
| `CODE_OF_CONDUCT.md` | ✅ | Contributor Covenant reference |
| `CONTRIBUTING.md` | ✅ | Dev flow, `npm run ci`, release notes |
| `LICENSE` | ✅ | MIT |
| `CHANGELOG.md` | ✅ | Entries through 0.4.16 |
| README badges | ✅ | Discord, CI, Publish, npm version/downloads, License, Pi package, Trusted Publishing |
| `docs/release.md` | ✅ | Trusted Publishing + explicitly authorized manual release documented |
| `package.json` `files` | ✅ | `extensions/`, `lib/`, README, LICENSE, CHANGELOG only |
| `.editorconfig` | ✅ | Present |
| `.github/dependabot.yml` | ✅ | npm + github-actions, grouped updates |

## CI pipeline

| Check | Status | Notes |
|-------|--------|-------|
| `.github/workflows/ci.yml` | ✅ | `ubuntu-latest`, Node 24 with `cache: npm`, `npm ci` + `npm run ci` |
| Local `npm run ci` | ✅ | typecheck + 87 unit tests + actual Pi SDK 1.10.0 smoke (5/5) + `pack:check` pass |
| Latest main CI (GitHub) | ✅ | Green after 0.4.2 patch release (PR #52) |
| PR CI on recent merges | ✅ | Dependabot (#51), TypeScript 7 (#50), and maintenance PRs green before merge |

## Publish pipeline

| Check | Status | Notes |
|-------|--------|-------|
| `.github/workflows/publish.yml` | ✅ | `id-token: write`, `registry-url`, `npm publish --access public` |
| `.github/workflows/auto-release.yml` | ✅ | Manual-only; both authorization inputs default false and must be enabled to create tags/releases or dispatch `publish.yml` |
| Trusted Publishing docs | ✅ | No `NPM_TOKEN`; workflow filename documented |
| npm published version | ✅ | Package version: `0.4.16`; latest published to npm: `0.4.12` |

## Test inventory

| File | Tests | Coverage |
|------|-------|----------|
| `tests/smoke.test.mjs` | 16 | Package metadata, release workflow contract, policy files, README badges, install pin, release command alignment, health-check baseline |
| `tests/extension-hooks.test.mjs` | 27 | `model_select`, `thinking_level_select`, `session_start`, `session_shutdown` hooks, including thinking-level status text, keyed resume isolation, thinking-only fork inheritance, missing-model, failed/rejected retry, reload, and in-memory-session cases |
| `tests/sticky-model.test.mjs` | 22 | `set/get/clear`, per-session isolation/copy (including inherited and non-enumerable refs), corrupt or rebuilt `globalThis` state guards, and a round-trip over the SDK-derived thinking-level list |
| `tests/pi-sdk-smoke-contract.test.mjs` | 9 | Positive and deliberately missing RPC response assertions, temporary report storage, path redaction, and committed-report manifest-drift guard |
| `tests/package-peers.test.mjs` | 4 | `peerDependencies` derived from shipped-file imports: no peer without a shipped import, and no shipped `@earendil-works/*` import without a peer; plus the smoke SDK pins and `typebox` staying in `devDependencies` |
| `tests/release-protection.test.mjs` | 6 | Manual-only auto-release trigger, default-off authorization gates, stable-tag baseline selection, release-doc contract, and the `github-actions[bot]` double-publish guard |
| `tests/ci-workflow.test.mjs` | 3 | CI installs no toolchain the package scripts do not invoke, `npm run ci` stays the entry point, and the Node major matches this document |
| **Total** | **87** | **87 pass, 0 fail** |

### Coverage gaps (non-trivial)

1. **Provider inference** — Deliberately not exercised: smoke uses actual Pi process/model/session lifecycle calls with an offline provider and makes no paid inference request.

## Docs freshness

| Area | Status | Notes |
|------|--------|-------|
| README vs behavior | ✅ | Features match extension code (model + thinking level, session-scoped) |
| README install pins | ✅ | Example uses `@0.4.16` (guarded by smoke test) |
| `docs/release.md` vs workflows | ✅ | Manual-only, explicitly authorized auto-release path documented |
| Code comments | ✅ | Extension entrypoint documents event intent |

## Behavioral change policy

This update preserves public behavior while verifying the existing session lifecycle hooks against Pi 1.10.0. The breaking changes between 1.7.0 and 1.10.0 do not apply: the 1.8.0 `getShellConfig()` environment transport change, `SessionManager.open()` default session directory change and OpenRouter image API rename, and the 1.10.0 codemode `reachesTools` change concern host internals or codemode rather than this extension. No shipped file references those APIs (the only SDK imports are `type { ExtensionAPI }` in `extensions/index.ts` and `type { ThinkingLevel }` in `lib/sticky-model.ts`), and the actual Pi host smoke passes `extension_load` and `host_shell` (5/5 cases, 0 unhandled errors, 0 extension load errors) against the pinned 1.10.0 CLI.

## Resolved follow-ups (since W32)

- 0.4.2 patch release — shipped via PR #52 (2026-08-22 managed OSS batch)
- TypeScript 7.0.2 devDependency — merged via PR #50
- Pi 0.84.x devDependency group refresh — merged via PR #51
- Dynamic health-check test inventory guard — shipped via PR #47

## Resolved follow-ups (since W33)

- README release command alignment — `git push --follow-tags` documented consistently across README, CONTRIBUTING, and `docs/release.md` (2026-W35 maintenance)
