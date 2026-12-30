# review-gate Specification

## Purpose

Enforces OpenSpec verify as the authoritative gate before adversarial review via `openspec-aihero review-gate` while marking AI Hero internal review non-binding.

## Requirements

### Requirement: Review gate blocks adversarial review until OpenSpec verify passes
`openspec-aihero review-gate` (wired to `change.apply.completed` in `presets/aihero.yaml`) SHALL block when strict validation, ticket completion, layout, or grilling/spec fails, and SHALL return `verdict: "PASSED"`, `authority: "openspec-verify"`, and `aiheroInternalReview: "non-binding"` once all checks pass.

#### Scenario: Incomplete tasks block review gate
- **WHEN** an `aihero` change has an unchecked acceptance checkbox in `tickets/*.md`
- **THEN** `openspec-aihero review-gate` exits non-zero with `verdict: "BLOCKED"`

#### Scenario: Passing OpenSpec verify unblocks adversarial review
- **WHEN** strict validation, tickets, layout, and grilling/spec all pass
- **THEN** `openspec-aihero review-gate` exits 0 with `verdict: "PASSED"` and `authority: "openspec-verify"`

### Requirement: Review gate checks ticket files and ticket update rules
For `aihero` changes, `openspec-aihero review-gate` SHALL count acceptance checkboxes across `tickets/*.md`, SHALL fail when a non-superseded ticket with every box ticked does not have `Status: done` or a `Status: done` ticket still has open boxes, and SHALL fail when `openspec-aihero check-tickets` fails against git `HEAD` (or `--base <ref>`). Golden-path `bugfix` and `docs-only` changes SHALL keep checking their own `tasks.md`.

#### Scenario: Status and checkbox mismatch blocks review gate
- **WHEN** every acceptance box in a ticket is ticked but its status is not `done`
- **THEN** `openspec-aihero review-gate` exits non-zero with `verdict: "BLOCKED"`
