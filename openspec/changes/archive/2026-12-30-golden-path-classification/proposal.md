# Proposal: golden-path-classification

## Why

Isolated bug fixes and documentation-only edits should be classified at the end of the proposal stage and switched by the agent to a lighter golden-path preset/schema when it judges that one matches, without copying schemas into target repos.

## What Changes

- Add schemas/bugfix/, schemas/docs-only/, presets/bugfix.yaml, and presets/docs-only.yaml to the preset collection, and link them by default during setup.
- Make golden-path classification and the fit check agent judgment calls. Remove all keyword and phrase matching from the CLI, including --check-fit.
- Keep only mechanics in openspec-aihero classify-schema: list available golden-path schemas with match criteria and disqualifiers from their descriptions, --schema <name> to switch, and --reason "<text>" to record x-classification-reason.
- Keep --promote <id> to switch back to aihero, keeping proposal.md, dropping golden-path tasks.md, refusing if any task or ticket is ticked, and reminding the agent to revisit existing delta specs after grilling.
- Tell the agent at the end of the aihero proposal stage to judge the proposal against each golden-path schema, pick a schema, state a one-line reason, and switch via the CLI; when in doubt, stay on aihero.
- Make the bugfix and docs-only auto change.apply.before actions run the deterministic check-layout and then ask the agent to judge fit. Use the same agentic wording in bugfix specs and tasks and docs-only tasks. Do not add the fit check to the review gate or archive.
- Add behavioral tests for the mechanics and document that judgment quality is covered by future agentic evals.

- Tell the bugfix specs instruction that a new capability's spec needs a ## Purpose of at least 50 characters, which OpenSpec strict validation requires.

- Tell proposal-writing agents to preserve existing metadata keys and avoid adding a second copy.

## Capabilities

### New Capabilities

- `golden-path-classification`: Agent classification at the proposal stage, with mechanical listing and switching via the classify-schema CLI.

### Modified Capabilities

## Impact

- New golden-path schemas and presets, `src/classify-schema.mjs`, updated `schemas/aihero/schema.yaml`, `test/06-golden-path-classification.test.mjs`.
