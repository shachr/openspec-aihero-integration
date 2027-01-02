## Why

When `openspec-aihero setup` has to add missing OpenSpec workflows, it runs `openspec update`. OpenSpec 2.5.0 then refreshes the shared global `openspec-*` skills and refuses when it finds skills it cannot verify or that contain edits. Setup passes that refusal through and fails, even though the refusal only concerns shared skills outside the repository, and OpenSpec's advice to "Use --force" does not work because setup's own `--force` is not passed to `openspec update`. Separately, several test fixtures create their own home but inherit the caller's `XDG_CONFIG_HOME`, so plain `npm test` fails 22 of 186 tests depending on the caller's environment.

## What Changes

- When `openspec update` refuses because shared global `openspec-*` skills are unverifiable or edited, setup still completes all repository setup (preset pin, tracker, agent pointers, lifecycle) and exits successfully with a warning. Approved by the user on 2026-12-31 (option A).
- The warning lists the affected files, says the repository is set up but the shared global skills were not refreshed, and tells the user to review those files and run `openspec update --force` themselves if they want OpenSpec's versions, noting that this discards edits and affects every repository on the machine.
- No setup flag passes `--force` through to OpenSpec.
- Other `openspec update` failures keep failing setup as today.
- Every test fixture seeds its own `XDG_CONFIG_HOME` (and other OpenSpec directories it depends on), so `npm test` passes regardless of the caller's environment.
- New tests exercise the refusal path and a different update failure.

## Capabilities

### New Capabilities

### Modified Capabilities
- `openspec-aihero-setup`: setup warns instead of failing when `openspec update` refuses to refresh unverifiable or edited shared global skills.

## Impact

- `src/workflows.mjs`, `src/setup.mjs`
- `test/*.test.mjs` fixtures, new `test/24-setup-global-skills-warning.test.mjs`
- `README.md` test guide note about inherited `XDG_CONFIG_HOME`
