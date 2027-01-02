# Proposal: openspec-aihero-setup

## Why

Target repositories should adopt the OpenSpec + AI Hero integration by linking a pinned OpenSpec preset rather than copying schemas or helper scripts. A single globally installed setup skill and `openspec-aihero setup` subcommand enforce the preset link, local markdown issue tracker, and doctor checks.

## What Changes

- Add `presets/aihero.yaml` establishing this repo as an OpenSpec preset collection.
- Add `src/setup.mjs` and wire `openspec-aihero setup|link` into `bin/openspec-aihero.mjs`.
- Add `skills/openspec-aihero-setup/SKILL.md` (installed globally by `openspec-aihero install`) and templates `templates/issue-tracker.md` and `templates/domain.md`.
- Add behavioral tests in `test/01-openspec-aihero-setup.test.mjs` verifying real OpenSpec preset resolution and override protection.

- Make setup add or merge a short pointer block into existing `AGENTS.md` and/or `CLAUDE.md` that directs agents to `docs/agents/issue-tracker.md`, without creating the other file.
- Make doctor tell the user to run `openspec-aihero setup` first when the repository does not link the preset.
- Verify that setup leaves OpenSpec-managed `openspec-*` skills unchanged.

- Make setup maintain the tracker pointer in both `AGENTS.md` and `CLAUDE.md`, creating either file when needed, while preserving `CLAUDE.md` files that import `AGENTS.md`.
- Make repository doctor fail when the local tracker configuration or either agent pointer is missing, and make setup print doctor failures and warnings with their fixes.

- Store the AI Hero spec produced by `/to-spec` at `openspec/changes/<id>/design.md`, and make the tracker template and doctor expect that path.

- Write preset paths in `openspec/config.yaml` with forward slashes so Windows paths stay portable.

- Make setup enable missing OpenSpec workflows (propose, explore, apply, update, sync, archive, verify) by reading the current workflows, adding only the missing ones, setting profile custom, and running `openspec update`. Setup prints exactly what changed, never removes existing workflows, invokes OpenSpec without a shell, and uninstall does not revert workflow settings. Doctor still checks workflows and fails when required ones are missing.
- Make setup merge its preset link into an existing `openspec/config.yaml` idempotently, preserving other settings and comments.
- Make the doctor tracker failure name the tracker file path and suggest `openspec-aihero setup --force`.

- Make setup and doctor tracker checks structural only: setup checks for the literal path openspec/changes/, and doctor checks for the required local artifact paths. The setup skill tells the agent to read the existing tracker before setup and judge whether it sends work to GitHub, GitLab, .scratch/, or another external tracker, stopping to ask the user before overwriting it, and to read the resulting tracker after setup. Every judgment call is agentic; deterministic code performs only structural checks.

## Capabilities

### New Capabilities

- `openspec-aihero-setup`: Repo setup skill and `openspec-aihero setup` command that links the pinned OpenSpec preset, forces `docs/agents/issue-tracker.md` to `openspec/changes/<id>/`, and runs `openspec-aihero doctor`.

### Modified Capabilities

## Impact

- New `presets/aihero.yaml`, `src/setup.mjs`, `skills/openspec-aihero-setup/SKILL.md`, `templates/`, `test/01-openspec-aihero-setup.test.mjs`.
