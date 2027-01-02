# Proposal: global-installer

## Why

Copying AI Hero skills and helper scripts into every target repository causes version drift and boilerplate. A single global CLI (`openspec-aihero`, installed via `npm i -g github:shachr/openspec-aihero-integration#<tag>`) gives users one-command global skill management (`install`, `update`, `uninstall`, `doctor`) with strict manifest ownership and zero files copied into target repositories.

## What Changes

- Add `bin/openspec-aihero.mjs` and register `openspec-aihero` in `package.json` `bin` and `files`.
- Vendor unchanged upstream `mattpocock/skills` at pinned commit `558baad362af1352fb24c7998d758ba15ed8d581` with SHA-256 `MANIFEST.json`.
- Implement `install`, `update`, `uninstall`, and `doctor` with XDG-compliant manifest tracking (`XDG_DATA_HOME`, macOS/Linux/Windows paths), anti-clobber protection, and upstream skill drift detection.
- Add behavioral CLI tests in `test/00-global-installer.test.mjs`.

- Add `npm run vendor:bump -- <sha>` to re-vendor the pinned AI Hero skill set byte-for-byte from upstream, regenerate `MANIFEST.json` and the pinned commit used by doctor, and fail if vendored files differ from upstream.
- Require vendored AI Hero skills and OpenSpec-managed `openspec-*` skills to remain unchanged; only this project's CLI, preset, and schema carry overrides.
- Add `openspec-aihero doctor --global` to run only machine-level checks.

- Resolve Windows `openspec` commands to the underlying JavaScript entry so every caller can run them with an argument array and `shell: false`.

## Capabilities

### New Capabilities

- `global-installer`: Global `openspec-aihero` CLI managing pinned AI Hero skills via a tracked ownership manifest (`install`, `update`, `uninstall`, `doctor`).

### Modified Capabilities

## Impact

- New `bin/`, `src/`, `vendor/mattpocock-skills/`, `test/00-global-installer.test.mjs`, and updated `package.json`.
