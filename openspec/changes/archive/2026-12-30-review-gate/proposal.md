# Proposal: review-gate

## Why

AI Hero's `/implement-spec` runs an internal `code-review` (step 7). OpenSpec verify must remain the authoritative gate before adversarial review, enforced via `openspec-aihero review-gate` on the preset's `change.apply.completed` trigger, with AI Hero's internal review explicitly non-binding.

## What Changes

- Add `src/review-gate.mjs` wired to `openspec-aihero review-gate`.
- Add Review Gate Override to `schemas/aihero/schema.yaml` `apply.instruction` and `change.apply.completed` (`mode: auto`) to `presets/aihero.yaml`.
- Add behavioral test `test/11-review-gate.test.mjs` and complete `README.md` for the global CLI + preset architecture.

- Make the review gate use git for ticket comparisons, including optional `--base`, and document the setup, doctor, splitting, and terminal archive commands in the complete README.

- Keep `check-layout` in the review gate, including the ticket-location audit, and update the README to describe the config-first layout approach without the PreToolUse hook.

- Keep bugfix and docs-only simple: they keep `tasks.md`, and bugfix uses no AI Hero main flow. The review gate checks their `tasks.md` and does not apply ticket rules.

- Treat the AI Hero spec as `design.md`, and make the review gate run spec coverage for aihero changes.

- Invoke OpenSpec from the review gate without a POSIX shell, and document Windows support and the confirmation commands. The review gate owns its own Windows-aware OpenSpec invocation; the archive, change-set, and ticket-check call sites are hardened in the slices that introduce them.

- Document that setup enables missing OpenSpec workflows, and expect the project change-set archive action in lifecycle output.

- Make the review gate lifecycle action instruct the agent to judge each contract section for unconfirmed assumptions and block if any are found. The review-gate command remains structural.
- Make the review gate run the structural glossary-delta parse and merge check for aihero changes.
- Document the standing invariant in the README section Deterministic vs agentic checks: every judgment call is agentic, never keyword or phrase matching; deterministic code performs only structural checks.

- Name duplicate metadata keys and the metadata file when review-gate reports an unreadable preset.

## Capabilities

### New Capabilities

- `review-gate`: Enforces OpenSpec verify as the authoritative gate before adversarial review via `openspec-aihero review-gate` and `presets/aihero.yaml` `change.apply.completed`.

### Modified Capabilities

## Impact

- New `src/review-gate.mjs`, updated `src/cli.mjs`, `schemas/aihero/schema.yaml`, `presets/aihero.yaml`, `README.md`, new `test/11-review-gate.test.mjs`.

- Refuse the review gate when a new capability spec in an aihero or bugfix change has a ## Purpose shorter than 50 characters. Name the spec and tell the agent to expand the Purpose. This is a character-count check.
- Document readable change-set progress, the pre-archive order confirmation, and glossary subheading placement.
