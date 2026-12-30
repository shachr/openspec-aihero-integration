# Proposal: openspec-aihero-setup

## Why

Integrating OpenSpec with AI Hero requires aligned configuration across AI Hero skills, the local markdown issue tracker, shared OpenSpec schemas, and `openspec/config.yaml`. Configuring these by hand is error-prone and leads to silent drift.

## What Changes

- Add an opinionated setup skill (`skills/openspec-aihero-setup/SKILL.md`) as the single entry point for repo owners.
- Add a deterministic setup script (`scripts/setup.mjs`) that verifies required AI Hero skills, forces `docs/agents/issue-tracker.md` to `openspec/changes/<id>/`, copies or symlinks shared OpenSpec schemas into `openspec/schemas/`, writes `docs/agents/domain.md`, and writes `openspec/config.yaml`.
- Fail clearly with non-zero exit code when required skills are missing or required settings are overridden without `--force`.

## Capabilities

### New Capabilities

- `openspec-aihero-setup`: Single opinionated setup skill and script that installs/verifies AI Hero skills, forces the local markdown issue tracker path, installs shared OpenSpec schemas, and writes required project config.

### Modified Capabilities

## Impact

- New files under `skills/openspec-aihero-setup/`, `scripts/`, and `templates/`.
